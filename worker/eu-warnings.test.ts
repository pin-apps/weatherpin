// Europe's warnings broker (eu-warnings.ts): MeteoGate's list read in
// windows and pages, kept per country, checked again every 10 min and read
// whole every 6 h; warnings' texts and outlines on demand; updates, 429 and
// failures. A fake MeteoGate in the shape of its real answers (fixtures:
// a real DWD warning trimmed to German and English, a real outline).
// Node's own test runner, no network.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  CHECK_EVERY,
  FULL_EVERY,
  PAGES_PER_CALL,
  compactAlert,
  euAlarm,
  euRoute,
  handleEuObject,
  referencesOf,
  ringsOf,
  type EuDeps,
  type EuStorage,
} from './eu-warnings.ts';
import type { EuShape, EuWarning, EuWarningList } from './types.ts';

const ALERT = JSON.parse(
  readFileSync(new URL('fixtures/meteogate-alert.json', import.meta.url), 'utf8'),
);
const SHAPE = JSON.parse(
  readFileSync(new URL('fixtures/meteogate-shape.geojson', import.meta.url), 'utf8'),
);
// The fixture's warning is in effect 09:00–23:00 UTC that day.
const START = Date.parse('2026-12-16T12:00:00Z');
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const STORE = 'https://meteo.fra1.digitaloceanspaces.com/api/archive';

/** A uuid from a small number, so tests read easily. */
const uuid = (n: number, kind = 'a') =>
  `${kind === 'a' ? '0000aaaa' : '0000bbbb'}-0000-4000-8000-${String(n).padStart(12, '0')}`;

interface FakeArea {
  alert: number;
  area: number;
  /** When MeteoGate's hub got it; "sent" is taken as the same. */
  sent: number;
  superseded?: boolean;
  /** [lng, lat] of the box's south-west corner (0.1° square). */
  at?: [number, number];
}

function feature(spec: FakeArea, now: number) {
  const [lng, lat] = spec.at ?? [6.7, 53.6];
  const signed = `?AWSAccessKeyId=TEST&Expires=${Math.floor(now / 1000) + 3600}&Signature=x`;
  return {
    id: uuid(spec.area, 'b'),
    type: 'Feature',
    links: [
      { rel: 'json', href: `${STORE}/warnings/${uuid(spec.alert)}.json${signed}` },
      { rel: 'geometry', href: `${STORE}/features/${uuid(spec.area, 'b')}.geojson${signed}` },
    ],
    properties: {
      alertId: uuid(spec.alert),
      supersededAt: spec.superseded ? '2026-12-16T10:00:00Z' : null,
      hubTime: new Date(spec.sent + MINUTE).toISOString(),
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [lng, lat],
          [lng, lat + 0.1],
          [lng + 0.1, lat + 0.1],
          [lng + 0.1, lat],
          [lng, lat],
        ],
      ],
    },
  };
}

interface Net {
  areas: FakeArea[];
  /** Each warning's CAP file (default: the DWD fixture with its id). */
  files: Map<string, unknown>;
  calls: { url: URL; headers: Record<string, string> }[];
  /** The next MeteoGate answers' status (then 200 again). */
  status: number[];
  remaining: number;
  pageSize: number;
}

function meteoGate(
  clock: { now: number },
  areas: FakeArea[] = [],
): Net & { fetch: EuDeps['fetch'] } {
  const net: Net & { fetch: EuDeps['fetch'] } = {
    areas,
    files: new Map(),
    calls: [],
    status: [],
    remaining: 480,
    pageSize: 100,
    async fetch(input: string, init?: RequestInit) {
      const url = new URL(input);
      net.calls.push({ url, headers: { ...(init?.headers as Record<string, string>) } });
      if (url.host === 'api.meteogate.eu') {
        const status = net.status.shift() ?? 200;
        const rate = { 'X-RateLimit-Limit': '500', 'X-RateLimit-Remaining': String(net.remaining) };
        if (status === 429) {
          return new Response('{}', { status, headers: { 'X-RateLimit-Reset': '1200' } });
        }
        if (status !== 200) return new Response('oops', { status });
        const [from, to] = url.searchParams.get('datetime')!.split('/').map(Date.parse);
        assert.ok(to - from < 24 * HOUR, 'MeteoGate takes under 24 h');
        const matching = net.areas.filter((a) => a.sent >= from && a.sent <= to);
        if (matching.length === 0) return new Response(null, { status: 204, headers: rate });
        const page = Number(url.searchParams.get('page') ?? 1);
        const pages = Math.ceil(matching.length / net.pageSize);
        const features = matching
          .slice((page - 1) * net.pageSize, page * net.pageSize)
          .map((a) => feature(a, clock.now));
        return Response.json(
          { type: 'FeatureCollection', features, metadata: { page, total_pages: pages } },
          { headers: rate },
        );
      }
      const expires = Number(url.searchParams.get('Expires')) * 1000;
      if (expires < clock.now) return new Response('expired', { status: 403 });
      const file = /\/warnings\/([0-9a-f-]+)\.json$/.exec(url.pathname)?.[1];
      if (file) return Response.json(net.files.get(file) ?? ALERT);
      return Response.json(SHAPE);
    },
  };
  return net;
}

function memoryStorage(): EuStorage & { data: Map<string, unknown>; alarm: number | null } {
  const data = new Map<string, unknown>();
  const copy = <T>(value: T): T => (value === undefined ? value : structuredClone(value));
  return {
    data,
    alarm: null,
    async get<T>(key: string) {
      return copy(data.get(key)) as T | undefined;
    },
    async put(entries: Record<string, unknown>) {
      for (const [key, value] of Object.entries(entries)) data.set(key, copy(value));
    },
    async delete(keys: string[]) {
      let deleted = 0;
      for (const key of keys) if (data.delete(key)) deleted++;
      return deleted;
    },
    async list<T>({ prefix }: { prefix: string }) {
      const found = new Map<string, T>();
      for (const [key, value] of data) if (key.startsWith(prefix)) found.set(key, copy(value) as T);
      return found;
    },
    async deleteAll() {
      data.clear();
    },
    async getAlarm() {
      return this.alarm;
    },
    async setAlarm(time: number) {
      this.alarm = time;
    },
  };
}

function setup(areas: FakeArea[] = [], country = 'DE', key: string | null = 'test-key') {
  const clock = { now: START };
  const net = meteoGate(clock, areas);
  const storage = memoryStorage();
  const deps: EuDeps = {
    fetch: net.fetch,
    now: () => clock.now,
    key: key ?? undefined,
    timeoutMs: 50,
  };
  const ask = async (path = `/api/eu/warnings/${country}`) =>
    handleEuObject(new Request(`https://weatherpin.app${path}`), storage, deps);
  const list = async () => {
    const response = await ask();
    return { status: response.status, body: (await response.json()) as EuWarningList, response };
  };
  /** Runs the object's alarms while they're due soon, as Cloudflare would. */
  const alarms = async () => {
    for (let i = 0; i < 50 && storage.alarm !== null && storage.alarm - clock.now < MINUTE; i++) {
      clock.now = Math.max(clock.now, storage.alarm);
      await euAlarm(storage, deps);
    }
  };
  const meteoGateCalls = () => net.calls.filter((c) => c.url.host === 'api.meteogate.eu');
  return { clock, net, storage, deps, ask, list, alarms, meteoGateCalls };
}

const ago = (hours: number) => START - hours * HOUR;
const ids = (list: EuWarningList) => list.warnings.map((w) => w.id).sort();

describe('which paths it answers', () => {
  it('a known country, a warning or an area by id', () => {
    assert.deepEqual(euRoute('/api/eu/warnings/DE'), { kind: 'warnings', country: 'DE' });
    assert.deepEqual(euRoute(`/api/eu/warning/NL/${uuid(1)}`), {
      kind: 'warning',
      country: 'NL',
      id: uuid(1),
    });
    assert.deepEqual(euRoute(`/api/eu/shape/ES/${uuid(1, 'b')}`), {
      kind: 'shape',
      country: 'ES',
      id: uuid(1, 'b'),
    });
  });

  it('nothing else', () => {
    for (const path of [
      '/api/eu/warnings/XX',
      '/api/eu/warnings/de',
      '/api/eu/warnings/DE/extra',
      '/api/eu/warning/DE',
      '/api/eu/warning/DE/not-a-uuid',
      `/api/eu/warning/DE/${uuid(1)}/x`,
      '/api/eu/warning/DE/..%2F..%2Fsecret',
      '/api/eu/other/DE',
    ]) {
      assert.equal(euRoute(path), undefined, path);
    }
  });
});

describe("a country's list", () => {
  it('first ask reads a few pages, the alarm the rest, then the whole list', async () => {
    // 250 areas of 50 warnings sent today, one warning sent 3 days ago.
    const areas: FakeArea[] = [];
    for (let i = 0; i < 250; i++) areas.push({ alert: 1 + (i % 50), area: i + 1, sent: ago(2) });
    areas.push({ alert: 99, area: 999, sent: ago(70) });
    const { list, alarms, meteoGateCalls } = setup(areas);

    const first = await list();
    assert.equal(first.status, 200);
    assert.equal(first.body.complete, false);
    assert.equal(meteoGateCalls().length, PAGES_PER_CALL);
    assert.equal(first.response.headers.get('Cache-Control'), 'no-store');

    await alarms();
    const whole = await list();
    assert.equal(whole.body.complete, true);
    assert.equal(whole.body.warnings.length, 51);
    // 3 pages of today's window, then the 3 others (one with a warning).
    assert.equal(meteoGateCalls().length, 3 + 3);
    assert.equal(whole.response.headers.get('Cache-Control'), 'public, max-age=60');
    const one = whole.body.warnings.find((w) => w.id === uuid(1))!;
    assert.equal(one.areas.length, 5);
    // 53.6–53.7° N, 6.7–6.8° E in units of 0.005°, rounded outwards.
    assert.deepEqual(one.areas[0].box, [10720, 1340, 10740, 1360]);
  });

  it('asks politely: windows under 24 h, English, in effect or within 2 days, the key only to MeteoGate', async () => {
    const { list, alarms, net, meteoGateCalls } = setup([{ alert: 1, area: 1, sent: ago(1) }]);
    await list();
    await alarms();
    await list();
    const calls = meteoGateCalls();
    assert.equal(calls.length, 4);
    for (const { url, headers } of calls) {
      assert.equal(url.pathname, '/warnings/collections/warnings/locations/DE');
      assert.equal(url.searchParams.get('language'), 'en');
      assert.equal(url.searchParams.get('f'), 'json');
      assert.equal(
        url.searchParams.get('awareness_level'),
        '2; yellow; Moderate|3; orange; Severe|4; red; Extreme',
      );
      const [from, to] = url.searchParams.get('active')!.split('/').map(Date.parse);
      assert.equal(to - from, 48 * HOUR);
      assert.equal(headers.apikey, 'test-key');
      assert.equal(headers['User-Agent'], 'weatherpin.app (+https://weatherpin.app)');
    }
    const files = net.calls.filter((c) => c.url.host !== 'api.meteogate.eu');
    assert.equal(files.length, 0, 'no files read for a list');
  });

  it('other countries ask for en-GB; without a key, none is sent', async () => {
    const { list, meteoGateCalls } = setup([], 'NL', null);
    await list();
    for (const { url, headers } of meteoGateCalls()) {
      assert.equal(url.searchParams.get('language'), 'en-GB');
      assert.equal(headers.apikey, undefined);
    }
  });

  it('leaves out warnings MeteoAlarm marks replaced', async () => {
    const { list, alarms } = setup([
      { alert: 1, area: 1, sent: ago(5), superseded: true },
      { alert: 2, area: 2, sent: ago(1) },
    ]);
    await list();
    await alarms();
    assert.deepEqual(ids((await list()).body), [uuid(2)]);
  });

  it('nothing in any window: an empty, complete list', async () => {
    const { list, alarms } = setup([]);
    await list();
    await alarms();
    const { body } = await list();
    assert.deepEqual(body.warnings, []);
    assert.equal(body.complete, true);
  });

  it('every 10 min only what was sent since (an hour back), else nothing', async () => {
    const { clock, net, list, alarms, meteoGateCalls } = setup([
      { alert: 1, area: 1, sent: ago(3) },
    ]);
    await list();
    await alarms();
    const read = meteoGateCalls().length;

    clock.now += CHECK_EVERY - MINUTE;
    await list();
    assert.equal(meteoGateCalls().length, read, 'nothing within 10 min');

    net.areas.push({ alert: 2, area: 2, sent: clock.now - 30 * MINUTE });
    clock.now += 2 * MINUTE;
    const { body } = await list();
    const calls = meteoGateCalls().slice(read);
    assert.equal(calls.length, 1);
    const [from, to] = calls[0].url.searchParams.get('datetime')!.split('/').map(Date.parse);
    assert.equal(to, clock.now);
    assert.equal(from, START - HOUR, 'from the last look, an hour back');
    assert.deepEqual(ids(body), [uuid(1), uuid(2)]);
  });

  it('reads everything again every 6 h: what has ended goes, with its kept files', async () => {
    const { clock, net, storage, ask, list, alarms } = setup([
      { alert: 1, area: 1, sent: ago(3) },
      { alert: 2, area: 2, sent: ago(3) },
    ]);
    await list();
    await alarms();
    await ask(`/api/eu/warning/DE/${uuid(2)}`);
    await ask(`/api/eu/shape/DE/${uuid(2, 'b')}`);
    assert.ok(storage.data.has(`w:${uuid(2)}`) && storage.data.has(`s:${uuid(2, 'b')}`));

    net.areas.splice(1, 1);
    // Checks every 10 min, up to 5 h 50 min (the alarms moved the clock a few s).
    for (let t = CHECK_EVERY; t < FULL_EVERY; t += CHECK_EVERY) {
      clock.now += CHECK_EVERY;
      await list();
    }
    assert.deepEqual(ids((await list()).body), [uuid(1), uuid(2)], 'not before 6 h');
    clock.now += CHECK_EVERY + MINUTE;
    await list();
    await alarms();
    assert.deepEqual(ids((await list()).body), [uuid(1)]);
    assert.ok(!storage.data.has(`w:${uuid(2)}`) && !storage.data.has(`s:${uuid(2, 'b')}`));
  });

  it('two asks at once never read the same page twice', async () => {
    const { ask, meteoGateCalls } = setup([{ alert: 1, area: 1, sent: ago(1) }]);
    const [a, b] = await Promise.all([ask(), ask()]);
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    const urls = meteoGateCalls().map((c) => c.url.search);
    assert.equal(new Set(urls).size, urls.length);
    assert.equal(urls.length, 4, 'the second goes on with the rest');
  });
});

describe('when MeteoGate fails or says enough', () => {
  it('a first ask that fails: an error, and no retry for 2 min', async () => {
    const { clock, net, list, meteoGateCalls } = setup([{ alert: 1, area: 1, sent: ago(1) }]);
    net.status = [500];
    assert.equal((await list()).status, 502);
    const calls = meteoGateCalls().length;
    clock.now += MINUTE;
    assert.equal((await list()).status, 502);
    assert.equal(meteoGateCalls().length, calls);
    clock.now += 2 * MINUTE;
    assert.equal((await list()).status, 200);
  });

  it('later failures: the last list, marked stale', async () => {
    const { clock, net, list, alarms } = setup([{ alert: 1, area: 1, sent: ago(1) }]);
    await list();
    await alarms();
    net.status = [503];
    clock.now += CHECK_EVERY + MINUTE;
    const { status, body } = await list();
    assert.equal(status, 200);
    assert.equal(body.stale, true);
    assert.deepEqual(ids(body), [uuid(1)]);
  });

  it('429: nothing asked until it resets', async () => {
    const { clock, net, list, alarms, meteoGateCalls } = setup([
      { alert: 1, area: 1, sent: ago(1) },
    ]);
    await list();
    await alarms();
    net.status = [429];
    clock.now += CHECK_EVERY + MINUTE;
    assert.equal((await list()).body.stale, true);
    const calls = meteoGateCalls().length;
    clock.now += 15 * MINUTE;
    await list();
    await alarms();
    assert.equal(meteoGateCalls().length, calls, 'still paused (20 min)');
    clock.now += 6 * MINUTE;
    const { body } = await list();
    assert.equal(meteoGateCalls().length, calls + 1);
    assert.equal(body.stale, undefined);
  });

  it("when the hour's count runs low, checks only every 30 min", async () => {
    const { clock, net, list, alarms, meteoGateCalls } = setup([
      { alert: 1, area: 1, sent: ago(1) },
    ]);
    net.remaining = 40;
    await list();
    await alarms();
    const calls = meteoGateCalls().length;
    clock.now += 20 * MINUTE;
    await list();
    assert.equal(meteoGateCalls().length, calls);
    clock.now += 11 * MINUTE;
    await list();
    assert.equal(meteoGateCalls().length, calls + 1);
  });
});

describe("a warning's text and outline", () => {
  async function ready(areas: FakeArea[] = [{ alert: 1, area: 1, sent: ago(1) }]) {
    const t = setup(areas);
    await t.list();
    await t.alarms();
    return t;
  }

  it('the text: English, level, times, the national service; kept a week', async () => {
    const { ask, net } = await ready();
    const response = await ask(`/api/eu/warning/DE/${uuid(1)}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=604800, immutable');
    const warning = (await response.json()) as EuWarning;
    assert.equal(warning.id, uuid(1));
    assert.equal(warning.level, 'yellow');
    assert.equal(warning.type, 'Wind');
    assert.equal(warning.event, 'wind gusts');
    assert.equal(warning.msgType, 'Alert');
    assert.equal(warning.onset, '2026-12-16T10:00:00+01:00');
    assert.equal(warning.expires, '2026-12-17T00:00:00+01:00');
    assert.equal(warning.sender, 'Deutscher Wetterdienst');
    assert.equal(warning.web, 'https://dwd.de/warnungen');
    assert.match(warning.description, /55 km\/h/);
    const reads = net.calls.length;
    await ask(`/api/eu/warning/DE/${uuid(1)}`);
    assert.equal(net.calls.length, reads, 'read once');
    const file = net.calls.find((c) => c.url.pathname.endsWith('.json'))!;
    assert.equal(file.headers.apikey, undefined, 'the key goes only to MeteoGate');
  });

  it('an hour after the list, its link is renewed with one small query', async () => {
    const { clock, ask, meteoGateCalls } = await ready();
    clock.now += HOUR;
    const calls = meteoGateCalls().length;
    const response = await ask(`/api/eu/warning/DE/${uuid(1)}`);
    assert.equal(response.status, 200);
    const renew = meteoGateCalls().slice(calls);
    assert.equal(renew.length, 1);
    const [from, to] = renew[0].url.searchParams.get('datetime')!.split('/').map(Date.parse);
    assert.ok(to - from <= HOUR);
  });

  it('not a warning in effect: 404', async () => {
    const { ask } = await ready();
    assert.equal((await ask(`/api/eu/warning/DE/${uuid(7)}`)).status, 404);
    assert.equal((await ask(`/api/eu/shape/DE/${uuid(7, 'b')}`)).status, 404);
  });

  it('the outline: closed rings in 0.005° units, its box', async () => {
    const { ask } = await ready();
    const response = await ask(`/api/eu/shape/DE/${uuid(1, 'b')}`);
    assert.equal(response.status, 200);
    const shape = (await response.json()) as EuShape;
    assert.equal(shape.polygons.length, 1);
    const ring = shape.polygons[0];
    assert.deepEqual(ring.slice(0, 2), ring.slice(-2));
    assert.deepEqual(shape.box, [10712, 1332, 10723, 1358]);
  });

  it('an update replaces the warning it names; a cancel ends it; an ended one goes', async () => {
    const { ask, list, net } = await ready([
      { alert: 1, area: 1, sent: ago(5) },
      { alert: 2, area: 2, sent: ago(1) },
      { alert: 3, area: 3, sent: ago(4) },
      { alert: 4, area: 4, sent: ago(1) },
      { alert: 5, area: 5, sent: ago(2) },
    ]);
    const cap = (identifier: string, extra: object = {}) => ({
      ...ALERT,
      identifier,
      references: undefined,
      ...extra,
    });
    net.files.set(uuid(1), cap('old'));
    net.files.set(uuid(2), cap('new', { msgType: 'Update', references: 'kn,older,t kn,old,t' }));
    net.files.set(uuid(3), cap('three'));
    net.files.set(uuid(4), cap('stop', { msgType: 'Cancel', references: 'kn,three,t' }));
    net.files.set(uuid(5), {
      ...cap('ended'),
      info: ALERT.info.map((i: object) => ({ ...i, expires: '2026-12-16T12:00:00+01:00' })),
    });
    for (let n = 1; n <= 5; n++) await ask(`/api/eu/warning/DE/${uuid(n)}`);
    assert.deepEqual(ids((await list()).body), [uuid(2)]);
  });
});

describe('the CAP file, compact', () => {
  it('green is no warning; a cancel is kept to end what it names', () => {
    const green = {
      ...ALERT,
      info: ALERT.info.map((i: { parameter: object[] }) => ({
        ...i,
        parameter: [{ valueName: 'awareness_level', value: '1; green; Minor' }],
      })),
    };
    assert.equal(compactAlert(uuid(1), green), null);
    const cancel = compactAlert(uuid(1), { ...green, msgType: 'Cancel', references: 'a,b,c' });
    assert.equal(cancel?.msgType, 'Cancel');
    assert.deepEqual(cancel?.references, ['b']);
  });

  it('only an https page link; no English: the first language', () => {
    const [german] = ALERT.info;
    const warning = compactAlert(uuid(1), {
      ...ALERT,
      info: [{ ...german, web: 'javascript:alert(1)' }],
    });
    assert.equal(warning?.event, 'WINDBÖEN');
    assert.equal(warning?.web, undefined);
  });

  it('references: the identifiers of sender,identifier,sent triples', () => {
    assert.deepEqual(referencesOf(' a,id-1,2026 b,id-2,2026\n'), ['id-1', 'id-2']);
    assert.deepEqual(referencesOf(undefined), []);
  });

  it('outlines: MultiPolygons too, holes and nonsense left out', () => {
    const square = [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ];
    const rings = ringsOf({
      geometry: { type: 'MultiPolygon', coordinates: [[square, square], [[[0, 0]]], [square]] },
    });
    assert.equal(rings.length, 2);
    assert.deepEqual(ringsOf({ geometry: { type: 'Point', coordinates: [1, 2] } }), []);
    assert.deepEqual(ringsOf(null), []);
  });
});

describe('a country nobody asks about', () => {
  it('is deleted after a week', async () => {
    const { clock, storage, list, alarms, deps } = setup([{ alert: 1, area: 1, sent: ago(1) }]);
    await list();
    await alarms();
    assert.ok(storage.data.size > 0);
    clock.now = storage.alarm!;
    assert.ok(clock.now - START >= 7 * 24 * HOUR - MINUTE);
    await euAlarm(storage, deps);
    assert.equal(storage.data.size, 0);
  });
});
