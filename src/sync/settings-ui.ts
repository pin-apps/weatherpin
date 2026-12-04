// Sync in Settings (Your other devices): Off/On; turning it on asks to
// start a new sync or join one with a link; while on, the status ("On ·
// synced 14:05 · Sync now"), the synced devices, "Add a device" (the
// link to open or paste elsewhere), changing the key and deleting the
// synced copy. Calm, like the rest of Settings. Loaded with Settings'
// first opening; the engine (engine.ts) loads with it.

import './sync.css';
import { el } from '../dom';
import { formatDayTimeIn, formatTimeHere } from '../format';
import {
  changeKey,
  deleteSynced,
  isSyncOn,
  joinSync,
  onSyncChange,
  removeDevice,
  renameDevice,
  secretFrom,
  startNewSync,
  startSync,
  syncedDevices,
  syncLink,
  syncNow,
  syncStatus,
  turnOff,
} from './engine';
import { s } from './texts';

let mounted: HTMLElement | undefined;
let rerender: (() => void) | undefined;

function when(time: number): string {
  const date = new Date(time);
  return date.toDateString() === new Date().toDateString()
    ? formatTimeHere(date)
    : formatDayTimeIn(date, Intl.DateTimeFormat().resolvedOptions().timeZone);
}

function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const element = el('button', `button ${className}`, text);
  element.type = 'button';
  element.addEventListener('click', onClick);
  return element;
}

/** Builds sync's part of Settings into `container` (once) and keeps it current. */
export function showSyncSettings(container: HTMLElement): void {
  if (mounted === container) {
    rerender?.();
    if (isSyncOn()) void startSync();
    return;
  }
  mounted = container;

  const label = el('p', 'settings__label', s('sync'));
  label.id = 'settings-sync';
  const choices = el('div', 'settings__choices');
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-labelledby', label.id);
  const offButton = button(s('off'), 'settings__choice', () => {
    if (isSyncOn()) {
      if (!window.confirm(s('offSure'))) return;
      // The last device: offer to delete the server's copy too.
      const alone = syncedDevices().length <= 1;
      if (alone && window.confirm(s('alsoDelete'))) {
        void deleteSynced().then((done) => {
          message.textContent = done ? '' : s('notDone');
          setupOpen = false;
          render();
        });
        return;
      }
      turnOff();
    }
    setupOpen = false;
    render();
  });
  const onButton = button(s('on'), 'settings__choice', () => {
    if (isSyncOn()) return;
    setupOpen = true;
    render();
    startButton.focus();
  });
  choices.append(offButton, onButton);
  const hint = el('p', 'settings__hint', s('hint'));

  // Turning it on: what happens, then a new sync or joining one.
  const setup = el('div', 'sync__setup');
  // An explicit yes, with what's kept where, before anything is sent.
  const startButton = button(s('startNew'), 'sync__start', () => {
    if (!window.confirm(s('startSure'))) return;
    void act(() => startNewSync());
  });
  const joinInput = el('input', 'sync__join-input');
  joinInput.type = 'url';
  joinInput.id = 'sync-join';
  joinInput.autocomplete = 'off';
  joinInput.spellcheck = false;
  const joinLabel = el('label', 'settings__hint sync__join-label', s('joinLabel'));
  joinLabel.htmlFor = joinInput.id;
  const joinButton = button(s('join'), 'sync__join', () => {
    const secret = secretFrom(joinInput.value);
    if (!secret) {
      message.textContent = s('notLink');
      return;
    }
    if (!window.confirm(s('joinSure'))) return;
    joinInput.value = '';
    void act(() => joinSync(secret));
  });
  const joinRow = el('div', 'sync__join-row');
  joinRow.append(joinInput, joinButton);
  setup.append(el('p', 'settings__hint', s('note')), startButton, joinLabel, joinRow);

  // While on.
  const on = el('div', 'sync__on');
  const statusLine = el('p', 'sync__status');
  statusLine.setAttribute('role', 'status');
  const statusText = el('span');
  const nowButton = button(s('syncNow'), 'sync__now', () => void syncNow());
  statusLine.append(statusText, ' · ', nowButton);
  const devicesTitle = el('p', 'settings__label', s('devices'));
  devicesTitle.id = 'sync-devices';
  const deviceList = el('ul', 'sync__devices');
  deviceList.setAttribute('aria-labelledby', devicesTitle.id);

  const addButton = button(s('addDevice'), 'sync__add', () => {
    addPanel.hidden = !addPanel.hidden;
    addButton.setAttribute('aria-expanded', String(!addPanel.hidden));
    if (!addPanel.hidden) linkInput.value = syncLink() ?? '';
  });
  addButton.setAttribute('aria-expanded', 'false');
  const addPanel = el('div', 'sync__add-panel');
  addPanel.hidden = true;
  addPanel.id = 'sync-add-panel';
  addButton.setAttribute('aria-controls', addPanel.id);
  const linkInput = el('input', 'sync__link');
  linkInput.readOnly = true;
  linkInput.id = 'sync-link';
  linkInput.setAttribute('aria-label', s('linkLabel'));
  const copyButton = button(s('copyLink'), 'sync__copy', () => {
    linkInput.select();
    void navigator.clipboard?.writeText(linkInput.value).then(
      () => (message.textContent = s('copied')),
      () => document.execCommand?.('copy'),
    );
  });
  const linkRow = el('div', 'sync__join-row');
  linkRow.append(linkInput, copyButton);
  if (typeof navigator.share === 'function') {
    linkRow.append(
      button(s('shareLink'), 'sync__share', () => {
        void navigator.share({ url: linkInput.value }).catch(() => {});
      }),
    );
  }
  addPanel.append(
    el('p', 'settings__hint', s('addHow')),
    linkRow,
    el('p', 'sync__warning', s('warning')),
  );

  const keyButton = button(s('changeKey'), 'sync__change-key', () => {
    if (!window.confirm(s('changeKeySure'))) return;
    void changeKey().then((done) => {
      message.textContent = done ? '' : s('notDone');
      if (done && !addPanel.hidden) linkInput.value = syncLink() ?? '';
    });
  });
  const deleteButton = button(s('deleteSynced'), 'sync__delete', () => {
    if (!window.confirm(s('deleteSure'))) return;
    void deleteSynced().then((done) => {
      message.textContent = done ? '' : s('notDone');
      render();
    });
  });
  const tools = el('p', 'sync__tools');
  tools.append(keyButton, deleteButton);
  on.append(statusLine, devicesTitle, deviceList, addButton, addPanel, tools);

  const message = el('p', 'settings__message sync__message');
  message.setAttribute('role', 'status');

  container.replaceChildren(label, choices, hint, setup, on, message);

  let setupOpen = false;

  async function act(job: () => Promise<void>) {
    message.textContent = '';
    setupOpen = false;
    await job();
    render();
  }

  function renderDevices() {
    deviceList.replaceChildren(
      ...syncedDevices().map(({ id, device, here }) => {
        const row = el('li', 'sync__device');
        const name = el('span', 'sync__device-name', device.name);
        if (here) name.append(` ${s('thisOne')}`);
        const seen = el('span', 'sync__device-seen', s('seen', { time: when(device.seen) }));
        const action = here
          ? button(s('rename'), 'sync__rename', () => {
              const next = window.prompt(s('renameAsk'), device.name);
              if (next) void renameDevice(next);
            })
          : button(s('remove'), 'sync__remove', () => {
              if (window.confirm(s('removeSure', { name: device.name }))) void removeDevice(id);
            });
        action.setAttribute('aria-label', `${action.textContent} ${device.name}`);
        row.append(name, seen, action);
        return row;
      }),
    );
  }

  function render() {
    const syncing = isSyncOn();
    offButton.setAttribute('aria-pressed', String(!syncing && !setupOpen));
    onButton.setAttribute('aria-pressed', String(syncing || setupOpen));
    setup.hidden = syncing || !setupOpen;
    on.hidden = !syncing;
    const status = syncStatus();
    nowButton.hidden = false;
    if (status.kind === 'syncing') {
      statusText.textContent = s('syncing');
      nowButton.hidden = true;
    } else if (status.kind === 'synced') {
      statusText.textContent = s('synced', { time: when(status.at) });
      nowButton.textContent = s('syncNow');
    } else if (status.kind === 'failed') {
      statusText.textContent = s(
        status.reason === 'offline' ? 'offline' : status.reason === 'too-big' ? 'tooBig' : 'failed',
      );
      nowButton.textContent = s('tryAgain');
    } else if (status.kind === 'stopped' && status.reason !== 'key-changed') {
      message.textContent = s(status.reason);
    }
    if (syncing) renderDevices();
  }

  onSyncChange(render);
  rerender = render;
  render();
  // Open Settings: show the newest (and sync, if it's on).
  if (isSyncOn()) void startSync();
}
