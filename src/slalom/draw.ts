// Draws the slalom (world.ts) on a 320 × 400 canvas, seen from above: the
// slope scrolls up as you ski down it, the skier near the top so the next
// gates show below. Snow looks like snow in light and dark mode alike; the
// skier wears the app's accent colour. Night leaves a headlamp's light,
// fog a small circle; falling snow or rain drifts over it all. A ghost (a
// friend's run, or your best today) skis along, see-through.

import { FENCE, GATE_WIDTH, TREE_RADIUS, WIDTH, type SlalomWorld } from './world';
import type { SlalomWeather } from './weather';

export { WIDTH };
export const HEIGHT = 400;
/** The skier's place on the screen, from the top. */
const SKIER_Y = 110;

const SNOW = '#f3f6fa';
const GROOVE = '#e1e8f0';
const FENCE_COLOUR = '#ef7d1a';
const TREE = '#2f6b45';
const TREE_DARK = '#1f4a30';
const GHOST = '#5b6b7d';
const POLE = { red: '#d7263d', blue: '#1f5fbf' };

interface Flake {
  x: number;
  y: number;
  speed: number;
}

export interface Scene {
  flakes: Flake[];
  /** The skis' marks: the last points, oldest first. */
  trail: { x: number; y: number }[];
  accent: string;
}

export function makeScene(weather: SlalomWeather, canvas: HTMLCanvasElement, calm: boolean): Scene {
  const count = weather.falling === 'none' ? 0 : calm ? 15 : 60;
  const flakes = Array.from({ length: count }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    speed: 0.5 + Math.random(),
  }));
  const accent = getComputedStyle(canvas).getPropertyValue('--color-accent').trim() || '#0b63ce';
  return { flakes, trail: [], accent };
}

/** Moves the weather and the ski marks on by `steps` steps. */
export function moveScene(scene: Scene, world: SlalomWorld, weather: SlalomWeather, steps: number) {
  const fall = weather.falling === 'rain' ? 4 : 1;
  for (const flake of scene.flakes) {
    flake.y += flake.speed * fall * steps - world.speed * steps * 0.6;
    flake.x += weather.wind * 40 * steps * 0.05;
    if (flake.y > HEIGHT) flake.y -= HEIGHT;
    if (flake.y < 0) flake.y += HEIGHT;
    flake.x = (flake.x + WIDTH) % WIDTH;
  }
  if (steps > 0) {
    scene.trail.push({ x: world.x, y: world.y });
    if (scene.trail.length > 90) scene.trail.shift();
  }
}

export function drawSlalom(
  context: CanvasRenderingContext2D,
  world: SlalomWorld,
  weather: SlalomWeather,
  scene: Scene,
  ghost?: { x: number; y: number; heading: number },
): void {
  const top = world.y - SKIER_Y;
  const y = (worldY: number) => worldY - top;

  context.fillStyle = SNOW;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  // Grooming lines, so the slope moves even between gates.
  context.strokeStyle = GROOVE;
  context.lineWidth = 1;
  for (let line = Math.floor(top / 24) * 24; line < top + HEIGHT; line += 24) {
    context.beginPath();
    context.moveTo(FENCE, y(line));
    context.lineTo(WIDTH - FENCE, y(line));
    context.stroke();
  }

  // Ski marks: wider apart while skidding.
  context.strokeStyle = '#c9d4e0';
  context.lineWidth = 1.5;
  for (const offset of [-2.5, 2.5]) {
    context.beginPath();
    scene.trail.forEach((point, i) => {
      if (i === 0) context.moveTo(point.x + offset, y(point.y));
      else context.lineTo(point.x + offset, y(point.y));
    });
    context.stroke();
  }

  drawFences(context, top);

  const { course } = world;
  // Finish: a checked line across.
  const finish = y(course.finish);
  if (finish > -10 && finish < HEIGHT + 10) {
    for (let x = FENCE, i = 0; x < WIDTH - FENCE; x += 10, i++) {
      context.fillStyle = i % 2 === 0 ? '#1b2633' : '#ffffff';
      context.fillRect(x, finish - 4, 10, 4);
      context.fillStyle = i % 2 === 0 ? '#ffffff' : '#1b2633';
      context.fillRect(x, finish, 10, 4);
    }
  }

  course.gates.forEach((gate, i) => {
    const gy = y(gate.y);
    if (gy < -30 || gy > HEIGHT + 30) return;
    const done = i < world.next;
    context.globalAlpha = done ? 0.45 : 1;
    for (const side of [-1, 1]) {
      const px = gate.x + (side * GATE_WIDTH) / 2;
      context.fillStyle = POLE[gate.colour];
      // The pole's shadow and the panel (flag) between the poles' tops.
      context.fillRect(px - 2, gy - 16, 4, 16);
    }
    context.fillStyle = POLE[gate.colour];
    context.fillRect(gate.x - GATE_WIDTH / 2, gy - 16, GATE_WIDTH, 5);
    context.globalAlpha = 1;
  });

  course.trees.forEach((tree) => {
    const ty = y(tree.y);
    if (ty < -30 || ty > HEIGHT + 30) return;
    context.fillStyle = TREE_DARK;
    context.beginPath();
    context.arc(tree.x + 2, ty + 2, TREE_RADIUS + 2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = TREE;
    context.beginPath();
    context.arc(tree.x, ty, TREE_RADIUS, 0, Math.PI * 2);
    context.fill();
  });

  if (weather.fog) shade(context, world.x, SKIER_Y, 70, 'rgba(225, 231, 238, 0.96)');
  if (weather.night) headlamp(context, world, SKIER_Y);
  if (ghost) drawGhost(context, ghost, y(ghost.y));
  // Over the dark and the fog: you always see yourself.
  drawSkier(context, world, SKIER_Y, scene.accent);

  context.fillStyle = weather.falling === 'rain' ? 'rgba(80, 110, 150, 0.6)' : '#ffffff';
  context.strokeStyle = 'rgba(120, 140, 160, 0.5)';
  for (const flake of scene.flakes) {
    if (weather.falling === 'rain') {
      context.fillRect(flake.x, flake.y, 1, 6);
    } else {
      context.beginPath();
      context.arc(flake.x, flake.y, 1.8, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
  }
}

function drawFences(context: CanvasRenderingContext2D, top: number) {
  context.fillStyle = FENCE_COLOUR;
  for (const x of [0, WIDTH - FENCE]) {
    context.fillRect(x, 0, FENCE, HEIGHT);
  }
  // Posts, moving with the slope.
  context.fillStyle = '#ffffff';
  for (let post = Math.floor(top / 40) * 40; post < top + HEIGHT; post += 40) {
    context.fillRect(0, post - top, FENCE, 4);
    context.fillRect(WIDTH - FENCE, post - top, FENCE, 4);
  }
}

/** The ghost: a see-through skier, or a mark at the edge while it's out of sight. */
function drawGhost(
  context: CanvasRenderingContext2D,
  ghost: { x: number; heading: number },
  at: number,
) {
  context.save();
  context.globalAlpha = 0.5;
  if (at < -12 || at > HEIGHT + 12) {
    // Ahead (below) or behind (above): a small arrow at that edge.
    const edge = at > HEIGHT ? HEIGHT - 4 : 4;
    const point = at > HEIGHT ? 1 : -1;
    context.fillStyle = GHOST;
    context.beginPath();
    context.moveTo(ghost.x - 8, edge - point * 8);
    context.lineTo(ghost.x + 8, edge - point * 8);
    context.lineTo(ghost.x, edge);
    context.closePath();
    context.fill();
  } else {
    drawSkierShape(context, ghost.x, at, ghost.heading, GHOST);
  }
  context.restore();
}

function drawSkier(
  context: CanvasRenderingContext2D,
  world: SlalomWorld,
  at: number,
  accent: string,
) {
  drawSkierShape(context, world.x, at, world.angle, accent);
}

function drawSkierShape(
  context: CanvasRenderingContext2D,
  x: number,
  at: number,
  angle: number,
  accent: string,
) {
  context.save();
  context.translate(x, at);
  // Skis: along `angle` (0 = down the slope, the screen's down).
  context.rotate(-angle);
  context.strokeStyle = '#1b2633';
  context.lineWidth = 2;
  context.lineCap = 'round';
  for (const side of [-3, 3]) {
    context.beginPath();
    context.moveTo(side, -9);
    context.lineTo(side, 11);
    context.stroke();
  }
  // The body and a helmet.
  context.fillStyle = accent;
  context.beginPath();
  context.ellipse(0, 0, 6, 4.5, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#1b2633';
  context.beginPath();
  context.arc(0, 2, 2.6, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/** Covers all but a circle round (x, y). */
function shade(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colour: string,
) {
  const gradient = context.createRadialGradient(x, y, radius * 0.4, x, y, radius);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, colour);
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);
}

/** Night: dark but for a headlamp's cone ahead, the way the skier moves. */
function headlamp(context: CanvasRenderingContext2D, world: SlalomWorld, at: number) {
  context.save();
  context.fillStyle = 'rgba(8, 14, 30, 0.88)';
  context.beginPath();
  context.rect(0, 0, WIDTH, HEIGHT);
  // The lit cone, cut out of the dark (even-odd).
  const reach = 210;
  const spread = 0.45;
  const direction = Math.PI / 2 - world.heading;
  context.moveTo(world.x, at);
  context.lineTo(
    world.x + Math.cos(direction - spread) * reach,
    at + Math.sin(direction - spread) * reach,
  );
  context.lineTo(
    world.x + Math.cos(direction + spread) * reach,
    at + Math.sin(direction + spread) * reach,
  );
  context.closePath();
  context.fill('evenodd');
  context.restore();
}
