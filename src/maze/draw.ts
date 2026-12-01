// Draws the weather maze in first person on a canvas: the sky and the
// ground, a wall strip per column from the raycaster (world.ts `view`),
// shaded by distance into the fog or the dark, then the clouds, shots,
// puddles, snowdrifts and the exit as flat pictures hidden behind nearer
// walls, the falling rain or snow, lightning, the sun blaster, the ☀️
// pointer toward the exit and the thumb pad. Its own palette (a scene, not the app's UI); 320 × 240.

import type { MazeWeather } from './weather';
import { FIELD_OF_VIEW, exitBearing, view, type MazeWorld } from './world';

export const WIDTH = 320;
export const HEIGHT = 240;
// Wall strips: one ray per two pixels (smooth enough, light on old phones).
const COLUMNS = 160;
const COLUMN_WIDTH = WIDTH / COLUMNS;
const HORIZON = HEIGHT / 2;
// A cleared cloud's sunshine shows for this many steps.
const SUNSHINE_STEPS = 45;

type Rgb = [number, number, number];

const SKY: Record<'clear' | 'grey' | 'snow' | 'fog' | 'night', Rgb> = {
  clear: [140, 196, 236],
  grey: [142, 152, 163],
  snow: [201, 211, 220],
  fog: [185, 191, 198],
  night: [8, 12, 26],
};
const FLOOR: Record<MazeWeather['conditions']['ground'], Rgb> = {
  dry: [138, 129, 112],
  puddles: [111, 116, 122],
  snow: [230, 237, 242],
  ice: [185, 214, 228],
};

/** Walls by the temperature: icy blue, mossy green, warm sand. */
function wallColour(temperature: number | undefined): Rgb {
  if (temperature !== undefined && temperature <= 0) return [143, 179, 207];
  if (temperature !== undefined && temperature >= 20) return [209, 173, 116];
  return [154, 165, 138];
}

function skyColour(weather: MazeWeather): Rgb {
  if (weather.night) return SKY.night;
  if (weather.fog) return SKY.fog;
  if (weather.falling === 'snow') return SKY.snow;
  if (weather.falling === 'rain' || weather.thunder) return SKY.grey;
  return SKY.clear;
}

/** How far you see: fog and night close in (tiles). */
export function sightOf(weather: MazeWeather): number {
  if (weather.fog) return 3.2;
  if (weather.night) return 4.5;
  return 16;
}

const css = ([r, g, b]: Rgb, alpha = 1) =>
  `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${alpha})`;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** The screen's own moving bits, kept by the game between frames. */
export interface Scene {
  /** Rain streaks or snowflakes, in screen pixels. */
  drops: { x: number; y: number; speed: number }[];
  /** Lightning's brightness now, 0…1 (fades). */
  flash: number;
  /** The thumb pad while a finger holds it: where it started and is now. */
  pad?: { x: number; y: number; atX: number; atY: number };
}

export function makeScene(weather: MazeWeather, count: number): Scene {
  const drops =
    weather.falling === 'none'
      ? []
      : Array.from({ length: count }, () => ({
          x: Math.random() * WIDTH,
          y: Math.random() * HEIGHT,
          speed: weather.falling === 'snow' ? 0.6 + Math.random() * 0.8 : 5 + Math.random() * 3,
        }));
  return { drops, flash: 0 };
}

/** Moves the rain or snow and the lightning on by some steps. */
export function moveScene(scene: Scene, weather: MazeWeather, steps: number, calm: boolean) {
  for (const drop of scene.drops) {
    drop.y += drop.speed * steps;
    if (weather.falling === 'snow') drop.x += Math.sin(drop.y / 20) * 0.3 * steps;
    if (drop.y > HEIGHT) {
      drop.y -= HEIGHT;
      drop.x = Math.random() * WIDTH;
    }
  }
  scene.flash = Math.max(0, scene.flash - 0.04 * steps);
  // About one soft flash every 6 s in a thunderstorm; none for reduced motion.
  if (weather.thunder && !calm && Math.random() < steps / 360) scene.flash = 0.45;
}

interface Sprite {
  x: number;
  y: number;
  draw: (sx: number, scale: number) => void;
}

export function drawMaze(
  context: CanvasRenderingContext2D,
  world: MazeWorld,
  weather: MazeWeather,
  scene: Scene,
): void {
  const sky = skyColour(weather);
  const sight = sightOf(weather);
  const dark = weather.night || weather.fog;
  const haze: Rgb = weather.night ? SKY.night : sky;
  const hazeAt = (distance: number) =>
    dark ? Math.min(1, Math.pow(distance / sight, 0.8)) : Math.min(1, distance / sight) * 0.45;

  // Sky and ground: the ground fades into the haze toward the horizon.
  context.fillStyle = css(dark ? haze : sky);
  context.fillRect(0, 0, WIDTH, HORIZON);
  const floor = FLOOR[world.conditions.ground];
  const ground = context.createLinearGradient(0, HORIZON, 0, HEIGHT);
  ground.addColorStop(0, css(dark ? haze : mix(floor, haze, 0.45)));
  ground.addColorStop(1, css(mix(floor, haze, dark ? hazeAt(0.6) : 0)));
  context.fillStyle = ground;
  context.fillRect(0, HORIZON, WIDTH, HEIGHT - HORIZON);

  // Walls.
  const wall = wallColour(weather.temperature);
  const hits = view(world, COLUMNS);
  const depths = hits.map((hit) => hit.distance);
  hits.forEach((hit, i) => {
    const height = Math.min(HEIGHT * 4, HEIGHT / Math.max(0.05, hit.distance));
    let colour: Rgb = hit.side === 1 ? mix(wall, [0, 0, 0], 0.22) : wall;
    // A darker line where one wall block meets the next.
    if (hit.along < 0.04 || hit.along > 0.96) colour = mix(colour, [0, 0, 0], 0.15);
    context.fillStyle = css(mix(colour, haze, hazeAt(hit.distance)));
    context.fillRect(i * COLUMN_WIDTH, HORIZON - height / 2, COLUMN_WIDTH + 0.5, height);
  });

  drawSprites(context, world, weather, depths, hazeAt);

  // Rain or snow falling, lightning, rained on.
  if (scene.drops.length > 0) {
    if (weather.falling === 'snow') {
      context.fillStyle = 'rgba(255,255,255,0.85)';
      for (const drop of scene.drops) context.fillRect(drop.x, drop.y, 2, 2);
    } else {
      context.strokeStyle = weather.night ? 'rgba(170,190,220,0.35)' : 'rgba(225,235,250,0.55)';
      context.lineWidth = 1;
      context.beginPath();
      for (const drop of scene.drops) {
        context.moveTo(drop.x, drop.y);
        context.lineTo(drop.x - 1.5, drop.y + 7);
      }
      context.stroke();
    }
  }
  if (scene.flash > 0) {
    context.fillStyle = `rgba(255,255,255,${scene.flash})`;
    context.fillRect(0, 0, WIDTH, HEIGHT);
  }
  if (world.sinceSoaked < 30) {
    context.fillStyle = `rgba(70,130,220,${0.35 * (1 - world.sinceSoaked / 30)})`;
    context.fillRect(0, 0, WIDTH, HEIGHT);
  }

  drawBlaster(context, world);
  if (!world.out) drawSunPointer(context, exitBearing(world));
  if (scene.pad) drawPad(context, scene.pad);
}

function drawSprites(
  context: CanvasRenderingContext2D,
  world: MazeWorld,
  weather: MazeWeather,
  depths: number[],
  hazeAt: (distance: number) => number,
) {
  const sprites: Sprite[] = [];
  const cold = weather.temperature !== undefined && weather.temperature <= 0;
  const cloudColour = cold ? '#eef3f8' : weather.thunder ? '#6f7781' : '#a3acb6';

  // Puddles or snowdrifts near you.
  const { ground } = world.conditions;
  if (ground === 'puddles' || ground === 'snow') {
    const { size, patches } = world.maze;
    for (let i = 0; i < patches.length; i++) {
      if (patches[i] !== 1) continue;
      const x = (i % size) + 0.5;
      const y = Math.floor(i / size) + 0.5;
      if (Math.hypot(x - world.x, y - world.y) > 7) continue;
      sprites.push({
        x,
        y,
        draw: (sx, scale) => {
          context.fillStyle = ground === 'snow' ? '#ffffff' : 'rgba(70,100,135,0.75)';
          context.beginPath();
          context.ellipse(sx, HORIZON + scale * 0.5, scale * 0.38, scale * 0.07, 0, 0, Math.PI * 2);
          context.fill();
        },
      });
    }
  }

  // The exit: a doorway of sunshine.
  sprites.push({
    ...world.maze.exit,
    draw: (sx, scale) => {
      const glow = context.createRadialGradient(sx, HORIZON, 0, sx, HORIZON, scale * 0.45);
      glow.addColorStop(0, 'rgba(255,236,140,1)');
      glow.addColorStop(1, 'rgba(255,200,60,0)');
      context.fillStyle = glow;
      context.fillRect(sx - scale * 0.45, HORIZON - scale * 0.45, scale * 0.9, scale * 0.95);
      context.fillStyle = '#ffd34d';
      context.beginPath();
      context.arc(sx, HORIZON - scale * 0.05, scale * 0.12, 0, Math.PI * 2);
      context.fill();
    },
  });

  world.clouds.forEach((cloud, index) => {
    const since = cloud.clearedAt === undefined ? -1 : world.steps - cloud.clearedAt;
    if (since >= SUNSHINE_STEPS) return;
    sprites.push({
      x: cloud.x,
      y: cloud.y,
      draw: (sx, scale) => {
        const bob = Math.sin(world.steps / 20 + index) * scale * 0.03;
        const cy = HORIZON - scale * 0.12 + bob;
        if (since >= 0) {
          // Sunshine: a little sun that grows and fades.
          const t = since / SUNSHINE_STEPS;
          context.globalAlpha *= 1 - t;
          context.fillStyle = '#ffd34d';
          context.strokeStyle = '#ffd34d';
          context.lineWidth = Math.max(1, scale * 0.02);
          const r = scale * (0.1 + 0.1 * t);
          context.beginPath();
          context.arc(sx, cy, r, 0, Math.PI * 2);
          context.fill();
          context.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            context.moveTo(sx + Math.cos(a) * r * 1.3, cy + Math.sin(a) * r * 1.3);
            context.lineTo(sx + Math.cos(a) * r * 1.8, cy + Math.sin(a) * r * 1.8);
          }
          context.stroke();
          return;
        }
        const r = scale * 0.12;
        context.fillStyle = cloudColour;
        context.beginPath();
        context.arc(sx - r, cy + r * 0.2, r * 0.8, 0, Math.PI * 2);
        context.arc(sx + r, cy + r * 0.2, r * 0.8, 0, Math.PI * 2);
        context.arc(sx, cy - r * 0.2, r, 0, Math.PI * 2);
        context.fill();
        // A friendly face.
        context.fillStyle = '#2b3440';
        context.beginPath();
        context.arc(sx - r * 0.35, cy, r * 0.12, 0, Math.PI * 2);
        context.arc(sx + r * 0.35, cy, r * 0.12, 0, Math.PI * 2);
        context.fill();
        // Raindrops (snowflakes when it's freezing) under it.
        context.fillStyle = cold ? '#ffffff' : '#5b8fd6';
        for (let k = -1; k <= 1; k++) {
          const fall = ((world.steps * 2 + k * 7 + index * 5) % 20) / 20;
          context.fillRect(sx + k * r * 0.6, cy + r * (0.9 + fall), Math.max(1, r * 0.1), r * 0.25);
        }
      },
    });
  });

  for (const shot of world.shots) {
    sprites.push({
      x: shot.x,
      y: shot.y,
      draw: (sx, scale) => {
        const r = Math.max(1.5, scale * 0.05);
        const glow = context.createRadialGradient(sx, HORIZON, 0, sx, HORIZON, r * 2);
        glow.addColorStop(0, 'rgba(255,240,150,1)');
        glow.addColorStop(1, 'rgba(255,200,60,0)');
        context.fillStyle = glow;
        context.beginPath();
        context.arc(sx, HORIZON, r * 2, 0, Math.PI * 2);
        context.fill();
      },
    });
  }

  // Far ones first, so near ones cover them.
  const cos = Math.cos(world.angle);
  const sin = Math.sin(world.angle);
  const half = Math.tan(FIELD_OF_VIEW / 2);
  const placed = sprites
    .map((sprite) => {
      const dx = sprite.x - world.x;
      const dy = sprite.y - world.y;
      return { sprite, depth: dx * cos + dy * sin, across: -dx * sin + dy * cos };
    })
    .filter((p) => p.depth > 0.15)
    .sort((a, b) => b.depth - a.depth);
  for (const { sprite, depth, across } of placed) {
    const sx = WIDTH / 2 + (across / (depth * half)) * (WIDTH / 2);
    const scale = HEIGHT / depth;
    const reach = scale * 0.5;
    if (sx + reach < 0 || sx - reach > WIDTH) continue;
    // Hidden behind nearer walls: only the columns where it's in front.
    const first = Math.max(0, Math.floor((sx - reach) / COLUMN_WIDTH));
    const last = Math.min(COLUMNS - 1, Math.ceil((sx + reach) / COLUMN_WIDTH));
    context.save();
    context.beginPath();
    let any = false;
    for (let i = first; i <= last; i++) {
      if (depths[i] > depth) {
        context.rect(i * COLUMN_WIDTH, 0, COLUMN_WIDTH + 0.5, HEIGHT);
        any = true;
      }
    }
    if (any) {
      context.clip();
      context.globalAlpha = 1 - hazeAt(depth) * 0.9;
      sprite.draw(sx, scale);
    }
    context.restore();
  }
}

/** The sun blaster at the bottom, kicking back as it shoots, and a sight. */
function drawBlaster(context: CanvasRenderingContext2D, world: MazeWorld) {
  const kick = world.cooldown > 12 ? (world.cooldown - 12) * 1.5 : 0;
  const x = WIDTH / 2;
  const y = HEIGHT - 26 + kick;
  context.fillStyle = '#f2a93b';
  context.fillRect(x - 14, y, 28, 40);
  context.fillStyle = '#ffd34d';
  context.beginPath();
  context.arc(x, y + 2, 9, 0, Math.PI * 2);
  context.fill();
  if (kick > 0) {
    context.fillStyle = 'rgba(255,240,150,0.8)';
    context.beginPath();
    context.arc(x, y - 6, 8 + kick, 0, Math.PI * 2);
    context.fill();
  }
  context.strokeStyle = 'rgba(255,255,255,0.8)';
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(x, HORIZON, 5, 0, Math.PI * 2);
  context.stroke();
}

/**
 * A small sun at the top with an arrow round it toward the exit (up:
 * straight ahead), the way a compass needle points: a straight line, so
 * the route round the walls is still yours to find.
 */
function drawSunPointer(context: CanvasRenderingContext2D, bearing: number) {
  const x = WIDTH / 2;
  const y = 18;
  const dx = Math.sin(bearing);
  const dy = -Math.cos(bearing);
  context.fillStyle = 'rgba(0,0,0,0.3)';
  context.beginPath();
  context.arc(x, y, 15, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#ffd34d';
  context.beginPath();
  context.arc(x, y, 5, 0, Math.PI * 2);
  context.fill();
  // The arrowhead on the ring, pointing out.
  context.beginPath();
  context.moveTo(x + dx * 14, y + dy * 14);
  context.lineTo(x + dx * 8 - dy * 5, y + dy * 8 + dx * 5);
  context.lineTo(x + dx * 8 + dy * 5, y + dy * 8 - dx * 5);
  context.closePath();
  context.fill();
}

function drawPad(context: CanvasRenderingContext2D, pad: NonNullable<Scene['pad']>) {
  context.strokeStyle = 'rgba(255,255,255,0.6)';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(pad.x, pad.y, 28, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = 'rgba(255,255,255,0.5)';
  context.beginPath();
  context.arc(pad.atX, pad.atY, 12, 0, Math.PI * 2);
  context.fill();
}
