// The weather maze's map: a new maze every day, the same for everyone (from
// the UTC date, as the drift course is). A grid of tiles, walls and floor:
// a maze of corridors one tile wide, with a few walls knocked through so
// there's more than one way round. Start in a corner, the exit at the
// floor farthest from it, and places for the clouds away from the start.
// Pure (no page).

import { seedOf, seededRandom } from '../game-steps';

export interface Point {
  x: number;
  y: number;
}

export interface Maze {
  /** Tiles across and down (square). */
  size: number;
  /** One per tile, row by row: 1 a wall, 0 floor. */
  walls: Uint8Array;
  /** Where you start, in the middle of a tile, facing an open way. */
  start: Point & { angle: number };
  /** The exit tile's middle. */
  exit: Point;
  /** Tile middles for the clouds, away from the start, in the day's order. */
  spawns: Point[];
  /** One per tile: 1 where the ground has a patch (a puddle or a snowdrift). */
  patches: Uint8Array;
}

// Rooms across and down; the tiles are the rooms plus the walls between.
const ROOMS = 7;
export const SIZE = ROOMS * 2 + 1;
// The share of inner walls knocked through after the maze is dug.
const LOOPS = 0.12;
// Clouds keep at least this many tiles' walk from the start.
const SPAWN_AWAY = 6;
const MAX_SPAWNS = 10;
// The share of floor tiles with a puddle or a snowdrift (when it rains or snows).
const PATCHES = 0.2;

/** Is there a wall at this point (a tile's whole square)? Outside is wall. */
export function isWall(maze: Maze, x: number, y: number): boolean {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= maze.size || ty >= maze.size) return true;
  return maze.walls[ty * maze.size + tx] === 1;
}

/** Steps on foot from a tile to every tile (-1: walls and out of reach). */
export function walkingDistances(maze: Maze, from: Point): Int16Array {
  const { size, walls } = maze;
  const distance = new Int16Array(size * size).fill(-1);
  const first = Math.floor(from.y) * size + Math.floor(from.x);
  if (walls[first] === 1) return distance;
  distance[first] = 0;
  const queue = [first];
  for (let head = 0; head < queue.length; head++) {
    const tile = queue[head];
    const x = tile % size;
    for (const next of [tile - 1, tile + 1, tile - size, tile + size]) {
      // Left/right must stay on the same row.
      if ((next === tile - 1 && x === 0) || (next === tile + 1 && x === size - 1)) continue;
      if (next < 0 || next >= walls.length || walls[next] === 1 || distance[next] !== -1) continue;
      distance[next] = distance[tile] + 1;
      queue.push(next);
    }
  }
  return distance;
}

export function makeMaze(day: string): Maze {
  const r = seededRandom(seedOf(`maze:${day}`));
  const size = SIZE;
  const walls = new Uint8Array(size * size).fill(1);
  const open = (x: number, y: number) => (walls[y * size + x] = 0);

  // Dig: a random walk that backs up at dead ends (every room reached once).
  const seen = new Uint8Array(ROOMS * ROOMS);
  const stack: [number, number][] = [[0, 0]];
  seen[0] = 1;
  open(1, 1);
  while (stack.length > 0) {
    const [rx, ry] = stack[stack.length - 1];
    const ways = (
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const
    ).filter(([dx, dy]) => {
      const nx = rx + dx;
      const ny = ry + dy;
      return nx >= 0 && ny >= 0 && nx < ROOMS && ny < ROOMS && !seen[ny * ROOMS + nx];
    });
    if (ways.length === 0) {
      stack.pop();
      continue;
    }
    const [dx, dy] = ways[Math.floor(r() * ways.length)];
    const nx = rx + dx;
    const ny = ry + dy;
    seen[ny * ROOMS + nx] = 1;
    open(rx * 2 + 1 + dx, ry * 2 + 1 + dy);
    open(nx * 2 + 1, ny * 2 + 1);
    stack.push([nx, ny]);
  }

  // A few loops: inner walls between two rooms, knocked through.
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const betweenRooms = (x % 2 === 0) !== (y % 2 === 0);
      if (betweenRooms && walls[y * size + x] === 1 && r() < LOOPS) open(x, y);
    }
  }

  const maze: Maze = {
    size,
    walls,
    start: { x: 1.5, y: 1.5, angle: 0 },
    exit: { x: 1.5, y: 1.5 },
    spawns: [],
    patches: new Uint8Array(size * size),
  };
  maze.start.angle = isWall(maze, 2.5, 1.5) ? Math.PI / 2 : 0;

  // The exit: the room farthest on foot from the start.
  const distance = walkingDistances(maze, maze.start);
  const rooms: { x: number; y: number; d: number }[] = [];
  for (let ry = 0; ry < ROOMS; ry++) {
    for (let rx = 0; rx < ROOMS; rx++) {
      const x = rx * 2 + 1;
      const y = ry * 2 + 1;
      rooms.push({ x, y, d: distance[y * size + x] });
    }
  }
  const farthest = rooms.reduce((best, room) => (room.d > best.d ? room : best));
  maze.exit = { x: farthest.x + 0.5, y: farthest.y + 0.5 };

  // Cloud places: rooms well away from the start, not the exit, shuffled.
  const far = rooms.filter((room) => room.d >= SPAWN_AWAY && room !== farthest);
  for (let i = far.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [far[i], far[j]] = [far[j], far[i]];
  }
  maze.spawns = far.slice(0, MAX_SPAWNS).map((room) => ({ x: room.x + 0.5, y: room.y + 0.5 }));

  // Puddles or snowdrifts on the floor (not at the start or the exit).
  for (let i = 0; i < walls.length; i++) {
    if (walls[i] === 0 && r() < PATCHES) maze.patches[i] = 1;
  }
  for (const p of [maze.start, maze.exit])
    maze.patches[Math.floor(p.y) * size + Math.floor(p.x)] = 0;
  return maze;
}
