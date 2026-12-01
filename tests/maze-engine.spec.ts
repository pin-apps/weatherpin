// The weather maze's engine without a browser page: the day's maze
// (src/maze/maze.ts), walking it and the walls (world.ts), and what you see
// (the raycaster).

import { expect, test } from '@playwright/test';
import { SIZE, isWall, makeMaze, walkingDistances, type Maze } from '../src/maze/maze';
import {
  CALM,
  CLOUD_POINTS,
  EXIT_POINTS,
  RADIUS,
  RUN_STEPS,
  blocked,
  castRay,
  finished,
  newWorld,
  secondsLeft,
  step,
  view,
  windOnShots,
  cloudsLeft,
  exitBearing,
  type Input,
  type MazeWorld,
} from '../src/maze/world';
import { seededRandom } from '../src/game-steps';
import { mazeHash, readMazeHash, type SharedMaze } from '../src/maze/link';

const dayOf = (n: number) => new Date(Date.UTC(2027, 0, n)).toISOString().slice(0, 10);

/** A hand-made maze from rows of '#' (wall) and '.' (floor). */
function drawn(rows: string[]): Maze {
  const size = rows.length;
  const walls = new Uint8Array(size * size);
  rows.forEach((row, y) => [...row].forEach((c, x) => (walls[y * size + x] = c === '#' ? 1 : 0)));
  const patches = new Uint8Array(size * size);
  rows.forEach((row, y) => [...row].forEach((c, x) => (patches[y * size + x] = c === '~' ? 1 : 0)));
  return {
    size,
    walls,
    start: { x: 1.5, y: 1.5, angle: 0 },
    exit: { x: 99, y: 99 },
    spawns: [],
    patches,
  };
}

const ROOM = drawn(['#####', '#...#', '#...#', '#...#', '#####']);

const still: Input = { move: 0, turn: 0, strafe: 0 };

function walk(world: MazeWorld, steps: number, input: Input = { ...still, move: 1 }) {
  for (let i = 0; i < steps; i++) step(world, input);
}

test.describe('weather maze', () => {
  test('a maze a day: the same all day, another tomorrow', () => {
    expect(makeMaze('2026-12-01')).toEqual(makeMaze('2026-12-01'));
    expect(makeMaze('2026-12-02').walls).not.toEqual(makeMaze('2026-12-01').walls);
  });

  test('every day: walled all round, the exit far and reachable, clouds away from the start', () => {
    for (let day = 1; day <= 60; day++) {
      const maze = makeMaze(dayOf(day));
      expect(maze.size).toBe(SIZE);
      for (let i = 0; i < SIZE; i++) {
        for (const [x, y] of [
          [i, 0],
          [i, SIZE - 1],
          [0, i],
          [SIZE - 1, i],
        ]) {
          expect(isWall(maze, x + 0.5, y + 0.5)).toBe(true);
        }
      }
      expect(isWall(maze, maze.start.x, maze.start.y)).toBe(false);
      // Facing an open way at the start.
      const ahead = {
        x: maze.start.x + Math.round(Math.cos(maze.start.angle)),
        y: maze.start.y + Math.round(Math.sin(maze.start.angle)),
      };
      expect(isWall(maze, ahead.x, ahead.y)).toBe(false);

      const distance = walkingDistances(maze, maze.start);
      const at = (p: { x: number; y: number }) =>
        distance[Math.floor(p.y) * SIZE + Math.floor(p.x)];
      // Every floor tile can be reached: no closed-off pockets.
      for (let i = 0; i < maze.walls.length; i++) {
        if (maze.walls[i] === 0) expect(distance[i]).toBeGreaterThanOrEqual(0);
      }
      expect(at(maze.exit)).toBeGreaterThanOrEqual(14);
      expect(maze.spawns.length).toBeGreaterThanOrEqual(6);
      for (const spawn of maze.spawns) {
        expect(at(spawn)).toBeGreaterThanOrEqual(6);
        expect(spawn).not.toEqual(maze.exit);
      }
    }
  });

  test('walking: straight on, turning, sliding along a wall, never into one', () => {
    const world = newWorld(ROOM);
    world.x = 1.5;
    world.y = 2.5;
    walk(world, 10);
    expect(world.x).toBeCloseTo(1.95, 5);
    expect(world.y).toBeCloseTo(2.5, 5);
    // Into the east wall: stops a radius short of it, and says so.
    walk(world, 200);
    expect(world.x).toBeLessThanOrEqual(4 - RADIUS);
    expect(world.x).toBeGreaterThan(4 - RADIUS - 0.05);
    expect(world.events.some((e) => e.type === 'bump')).toBe(true);
    // Half right into the same wall: slides down it.
    world.angle = Math.PI / 4;
    const yBefore = world.y;
    walk(world, 10);
    expect(world.y).toBeGreaterThan(yBefore);

    // Turning: 60 steps at full turn is 2.7 rad; at half pace half that.
    const turning = newWorld(ROOM);
    walk(turning, 60, { ...still, turn: 1 });
    expect(turning.angle).toBeCloseTo(2.7, 5);
    const slow = newWorld(ROOM, CALM, 0.5);
    walk(slow, 60, { ...still, turn: 1 });
    expect(slow.angle).toBeCloseTo(1.35, 5);

    // Forward and sideways at once is no faster than forward.
    const both = newWorld(ROOM);
    both.x = 2.5;
    both.y = 2.5;
    walk(both, 5, { move: 1, turn: 0, strafe: 1 });
    expect(Math.hypot(both.x - 2.5, both.y - 2.5)).toBeCloseTo(5 * 0.045, 5);
  });

  test('random steering on the day’s maze never ends up in a wall', () => {
    const r = seededRandom(7);
    for (let day = 1; day <= 5; day++) {
      const world = newWorld(makeMaze(dayOf(day)));
      world.endAt = Infinity;
      let input = still;
      for (let i = 0; i < 6000; i++) {
        if (i % 30 === 0) {
          input = { move: r() * 2 - 0.5, turn: r() * 2 - 1, strafe: r() * 2 - 1 };
        }
        step(world, input);
        expect(blocked(world.maze, world.x, world.y)).toBe(false);
        if (world.out) break;
      }
    }
  });

  test('the exit: walking the way there gets you out; a minute to do it', () => {
    const maze = makeMaze('2026-12-01');
    const world = newWorld(maze);
    world.endAt = Infinity;
    // Follow the way back from the exit, tile to tile, facing each next one.
    const fromExit = walkingDistances(maze, maze.exit);
    for (let i = 0; i < 20000 && !world.out; i++) {
      const tile = Math.floor(world.y) * maze.size + Math.floor(world.x);
      const nearer = [tile - 1, tile + 1, tile - maze.size, tile + maze.size].find(
        (next) => fromExit[next] >= 0 && fromExit[next] < fromExit[tile],
      );
      const target =
        nearer === undefined
          ? maze.exit
          : { x: (nearer % maze.size) + 0.5, y: Math.floor(nearer / maze.size) + 0.5 };
      // Keep to the corridor's middle: aim for the next tile's middle.
      world.angle = Math.atan2(target.y - world.y, target.x - world.x);
      step(world, { ...still, move: 1 });
    }
    expect(world.out).toBe(true);
    expect(world.events.at(-1)).toMatchObject({ type: 'exit' });
    expect(finished(world)).toBe(true);
    const x = world.x;
    step(world, { ...still, move: 1 });
    expect(world.x).toBe(x);

    const timed = newWorld(maze);
    expect(secondsLeft(timed)).toBe(180);
    walk(timed, RUN_STEPS, still);
    expect(finished(timed)).toBe(true);
    expect(secondsLeft(timed)).toBe(0);
  });

  test('what you see: the nearest wall, its face, and flat walls look flat', () => {
    // From the room's middle: walls 1.5 tiles away each way.
    const east = castRay(ROOM, 2.5, 2.5, 0);
    expect(east.distance).toBeCloseTo(1.5, 5);
    expect(east.side).toBe(0);
    expect(east.along).toBeCloseTo(0.5, 5);
    const south = castRay(ROOM, 2.5, 2.5, Math.PI / 2);
    expect(south.distance).toBeCloseTo(1.5, 5);
    expect(south.side).toBe(1);
    // At 45° into a corner: √2 × 1.5.
    expect(castRay(ROOM, 2.5, 2.5, Math.PI / 4).distance).toBeCloseTo(Math.SQRT2 * 1.5, 5);

    // Facing a flat wall square on: every column sees it equally far.
    const world = newWorld(ROOM);
    world.x = 1.5;
    world.y = 2.5;
    const hits = view(world, 32);
    expect(hits).toHaveLength(32);
    for (const hit of hits) expect(hit.distance).toBeCloseTo(2.5, 5);
    // Left to right: the wall's face runs from north (top) to south.
    expect(hits[0].along).toBeLessThan(hits[31].along);
  });
  test('the ground: puddles slide, snowdrifts slow you, ice slides everywhere', () => {
    // A corridor with a patch (~) in the middle.
    const corridor = drawn([
      '#########',
      '#...~...#',
      '#########',
      '#########',
      '#########',
      '#########',
      '#########',
      '#########',
      '#########',
    ]);
    const walkFrom = (ground: 'dry' | 'puddles' | 'snow' | 'ice', x: number, steps: number) => {
      const world = newWorld(corridor, { ground, wind: { x: 0, y: 0 } });
      world.x = x;
      world.y = 1.5;
      walk(world, steps);
      return world;
    };
    // Dry: the same as no weather.
    expect(walkFrom('dry', 4.5, 5).x).toBeCloseTo(4.5 + 5 * 0.045, 5);
    // A snowdrift slows you while you're on it.
    expect(walkFrom('snow', 4.1, 5).x).toBeCloseTo(4.1 + 5 * 0.045 * 0.55, 5);
    expect(walkFrom('snow', 1.5, 5).x).toBeCloseTo(1.5 + 5 * 0.045, 5);
    // In a puddle your steps take hold slowly: slower off the mark…
    expect(walkFrom('puddles', 4.1, 5).x).toBeLessThan(4.1 + 5 * 0.045 * 0.6);
    // …and you keep sliding after you stop.
    const sliding = walkFrom('ice', 1.5, 60);
    const x = sliding.x;
    walk(sliding, 5, still);
    expect(sliding.x).toBeGreaterThan(x + 0.1);
    const dry = walkFrom('dry', 1.5, 20);
    const dryX = dry.x;
    walk(dry, 5, still);
    expect(dry.x).toBe(dryX);
  });

  test('the sun blaster clears a cloud; a cloud rains on you (3 s lost)', () => {
    const maze = drawn([
      '#########',
      '#.......#',
      '#########',
      '#########',
      '#########',
      '#########',
      '#########',
      '#########',
      '#########',
    ]);
    maze.spawns = [{ x: 6.5, y: 1.5 }];
    const world = newWorld(maze);
    expect(cloudsLeft(world)).toBe(1);
    // Facing east down the corridor at the cloud: one shot.
    step(world, { ...still, fire: true });
    expect(world.events).toContainEqual({ type: 'shot' });
    walk(world, 60, still);
    expect(cloudsLeft(world)).toBe(0);
    expect(world.score).toBe(CLOUD_POINTS);
    expect(world.events).toContainEqual({ type: 'cleared', points: CLOUD_POINTS, left: 0 });
    // Holding the blaster shoots every 18 steps, not every step.
    const holding = newWorld(maze);
    holding.clouds = [];
    walk(holding, 40, { ...still, fire: true });
    expect(holding.events.filter((e) => e.type === 'shot')).toHaveLength(3);

    // Not shooting: a cloud near enough sees you and comes; when it reaches
    // you, it rains.
    maze.spawns = [{ x: 4, y: 1.5 }];
    const wet = newWorld(maze);
    for (let i = 0; i < 600 && !wet.events.some((e) => e.type === 'soaked'); i++) step(wet, still);
    expect(wet.events).toContainEqual({ type: 'soaked' });
    expect(wet.endAt).toBe(RUN_STEPS - 180);
    // …and floats back home.
    expect(wet.clouds[0].x).toBe(4);
  });

  test('the wind blows the sunshine sideways', () => {
    // From the south (180°): blows north, up the screen (−y).
    const north = windOnShots(10, 180);
    expect(north.x).toBeCloseTo(0, 8);
    expect(north.y).toBeLessThan(0);
    // From the west: east (+x); stronger wind, more push, capped at 20 m/s.
    expect(windOnShots(10, 270).x).toBeGreaterThan(0);
    expect(windOnShots(20, 270).x).toBeCloseTo(2 * windOnShots(10, 270).x, 8);
    expect(windOnShots(40, 270).x).toBeCloseTo(windOnShots(20, 270).x, 8);

    const world = newWorld(ROOM, { ground: 'dry', wind: windOnShots(15, 180) });
    world.x = 1.5;
    world.y = 2.5;
    step(world, { ...still, fire: true });
    walk(world, 10, still);
    expect(world.shots[0].y).toBeLessThan(2.5);
  });

  test('getting out scores 500 and 10 a second left', () => {
    const maze = drawn(['#####', '#...#', '#####', '#####', '#####']);
    maze.exit = { x: 3.5, y: 1.5 };
    const world = newWorld(maze);
    walk(world, 60);
    expect(world.out).toBe(true);
    // Under a second gone: 180 whole seconds still left.
    expect(world.score).toBe(EXIT_POINTS + 180 * 10);
  });

  test('the ☀️ pointer: which way the exit is from where you face', () => {
    const maze = drawn(['#####', '#...#', '#...#', '#...#', '#####']);
    maze.exit = { x: 3.5, y: 1.5 };
    const world = newWorld(maze);
    // Facing east, the exit due east: straight ahead.
    expect(exitBearing(world)).toBeCloseTo(0, 8);
    // Facing south (y grows down): the exit is to the left.
    world.angle = Math.PI / 2;
    expect(exitBearing(world)).toBeCloseTo(-Math.PI / 2, 8);
    // Facing north: to the right; facing west: behind, kept within −π…π.
    world.angle = -Math.PI / 2;
    expect(exitBearing(world)).toBeCloseTo(Math.PI / 2, 8);
    world.angle = Math.PI + 4 * Math.PI;
    expect(Math.abs(exitBearing(world))).toBeCloseTo(Math.PI, 8);
  });

  test('a run as a link: read back the same; odd links ignored', () => {
    const run: SharedMaze = {
      day: '2026-12-01',
      lat: 60.17,
      lng: 24.94,
      ground: 'puddles',
      temperature: 4.6,
      windSpeed: 5.7,
      windFrom: 225,
      night: false,
      fog: true,
      thunder: true,
      falling: 'rain',
      score: 1820,
      name: 'Helsinki. Kamppi',
    };
    expect(readMazeHash(mazeHash(run))).toEqual(run);
    const nameless: SharedMaze = {
      ...run,
      temperature: undefined,
      fog: false,
      thunder: false,
      falling: 'none',
      name: undefined,
    };
    delete nameless.temperature;
    delete nameless.name;
    expect(mazeHash(nameless)).toBe('#maze=1.20261201.6017,2494.puddles.n.57.225.-.1820');
    expect(readMazeHash(mazeHash(nameless))).toEqual(nameless);
    for (const odd of [
      '#maze=1.nonsense',
      '#maze=2.20261201.6017,2494.puddles.46.57.225.-.1820',
      '#maze=1.20261201.6017,2494.lava.46.57.225.-.1820',
      '#maze=1.20261201.9100,2494.dry.46.57.225.-.1820',
      '#maze=1.20261201.6017,2494.dry.46.57.400.-.1820',
      '#maze=1.20261201.6017,2494.dry.46.57.225.rn.1820',
      '#maze=1.20261201.6017,2494.dry.46.57.225..1820',
      '#maze=1.20261201.6017,2494.dry.46.57.225.-.-5',
      '#drift=1.20261201',
    ]) {
      expect(readMazeHash(odd), odd).toBeUndefined();
    }
  });
});
