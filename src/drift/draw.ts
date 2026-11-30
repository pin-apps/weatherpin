// Draws the drift game's world (physics.ts) on a canvas: the track, its
// tint for snow or ice, puddles, the gates (the next one glowing), skid
// marks, cones (knocked ones lying down), the car, falling rain or snow,
// the drift counter and pops (what just happened), and a red edge after a
// hit. Colours come from the app's CSS
// variables, so every skin, light or dark, has its own track.

import { CAR_RADIUS, HEIGHT, WIDTH, coneDown, type Cone, type Point, type World } from './physics';

export interface Colours {
  track: string;
  edge: string;
  car: string;
  glass: string;
  skid: string;
  gate: string;
  ink: string;
  /** A thin edge round the car (a white or black car on the track). */
  outline?: string;
}

/** The garage's paints (car.ts `CAR_COLOURS`; 'theme' is the app's accent). */
export const PAINT: Record<string, string> = {
  red: '#d62828',
  yellow: '#f2c200',
  green: '#2a9d4b',
  white: '#f7f7f7',
  black: '#1c1c1c',
};

/** The weather around the track: night, fog and the wind. */
export interface Scene {
  night: boolean;
  fog: boolean;
  /** m/s, and where it blows from (degrees). */
  windSpeed: number;
  windFrom: number;
}

/** Words rising from the car for a moment ("Gate +150"). */
export interface Pop extends Point {
  text: string;
  kind: 'good' | 'great' | 'bad';
  age: number;
}
export const POP_STEPS = 60;

/** The app's colours as the page has them now. */
export function readColours(element: HTMLElement): Colours {
  const style = getComputedStyle(element);
  const value = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    track: value('--color-bg', '#eef2f6'),
    edge: value('--color-border', '#c8d1dc'),
    car: value('--color-accent', '#0b63ce'),
    glass: value('--color-surface', '#ffffff'),
    skid: value('--color-text', '#1b2633'),
    gate: '#16a34a',
    ink: value('--color-text', '#1b2633'),
  };
}

interface Flake extends Point {
  speed: number;
}

/** Falling rain or snow, drifting with the wind (fewer with reduced motion). */
export function makeWeatherParticles(world: World, count: number): Flake[] {
  if (world.surface !== 'rain' && world.surface !== 'snow') return [];
  return Array.from({ length: count }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    speed: world.surface === 'rain' ? 6 + Math.random() * 3 : 0.8 + Math.random() * 0.8,
  }));
}

const FLASH_STEPS = 12;

export function draw(
  context: CanvasRenderingContext2D,
  world: World,
  colours: Colours,
  particles: Flake[],
  flash: boolean,
  pops: Pop[] = [],
  counter = '',
  ghost?: { x: number; y: number; heading: number },
  scene: Scene = { night: false, fog: false, windSpeed: 0, windFrom: 0 },
): void {
  context.fillStyle = colours.track;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  if (world.surface === 'snow') tint(context, 'rgb(255 255 255 / 35%)');
  if (world.surface === 'ice') tint(context, 'rgb(120 180 255 / 22%)');
  if (world.surface === 'glare') tint(context, 'rgb(120 180 255 / 35%)');

  context.fillStyle = 'rgb(60 120 210 / 35%)';
  for (const puddle of world.puddles) {
    context.beginPath();
    context.ellipse(puddle.x, puddle.y, 30, 22, 0, 0, Math.PI * 2);
    context.fill();
  }

  drawGates(context, world, colours, flash);
  drawSkids(context, world, colours);
  for (const cone of world.cones) drawCone(context, cone, coneDown(world, cone));
  if (ghost) {
    // A friend's run: a faint car, at the same moment of their run.
    context.save();
    context.globalAlpha = 0.32;
    drawCar(
      context,
      { x: ghost.x, y: ghost.y, heading: ghost.heading },
      { ...colours, car: colours.ink },
    );
    context.restore();
  }
  drawCar(context, world, colours);
  drawParticles(context, world, particles);
  drawDarkness(context, world, scene);
  drawWindsock(context, scene, flash);
  drawWords(context, world, colours, pops, counter, flash);

  context.lineWidth = 4;
  context.strokeStyle = colours.edge;
  context.strokeRect(2, 2, WIDTH - 4, HEIGHT - 4);
  if (flash && world.sinceHit < FLASH_STEPS) {
    context.lineWidth = 8;
    context.strokeStyle = `rgb(220 40 40 / ${Math.round(80 * (1 - world.sinceHit / FLASH_STEPS))}%)`;
    context.strokeRect(4, 4, WIDTH - 8, HEIGHT - 8);
  }
}

function tint(context: CanvasRenderingContext2D, colour: string) {
  context.fillStyle = colour;
  context.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawSkids(context: CanvasRenderingContext2D, world: World, colours: Colours) {
  context.save();
  context.globalAlpha = 0.28;
  context.strokeStyle = colours.skid;
  context.lineWidth = 3;
  context.lineCap = 'round';
  context.beginPath();
  let drawing = false;
  for (const point of world.skids) {
    if (!point) {
      drawing = false;
      continue;
    }
    if (drawing) context.lineTo(point.x, point.y);
    else context.moveTo(point.x, point.y);
    drawing = true;
  }
  context.stroke();
  context.restore();
}

function drawGates(
  context: CanvasRenderingContext2D,
  world: World,
  colours: Colours,
  motion: boolean,
) {
  world.course.gates.forEach((gate, i) => {
    const next = i === world.gate;
    context.save();
    context.strokeStyle = colours.gate;
    context.lineWidth = next ? 4 : 2;
    context.globalAlpha = next ? 0.9 : 0.25;
    context.setLineDash(next ? [] : [6, 6]);
    context.beginPath();
    context.moveTo(gate.a.x, gate.a.y);
    context.lineTo(gate.b.x, gate.b.y);
    context.stroke();
    if (next && motion) {
      context.globalAlpha = 0.25 + 0.2 * Math.sin(performance.now() / 150);
      context.lineWidth = 12;
      context.stroke();
    }
    context.restore();
  });
}

function drawWords(
  context: CanvasRenderingContext2D,
  world: World,
  colours: Colours,
  pops: Pop[],
  counter: string,
  motion: boolean,
) {
  context.save();
  context.textAlign = 'center';
  context.font = '700 17px system-ui, sans-serif';
  context.lineWidth = 4;
  context.strokeStyle = colours.glass;
  if (counter) {
    context.strokeText(counter, world.x, world.y - 26);
    context.fillStyle = '#d97706';
    context.fillText(counter, world.x, world.y - 26);
  }
  for (const pop of pops) {
    const k = pop.age / POP_STEPS;
    const y = pop.y - (motion ? k * 24 : 0);
    context.globalAlpha = 1 - k;
    context.strokeText(pop.text, pop.x, y);
    context.fillStyle =
      pop.kind === 'bad' ? '#dc2626' : pop.kind === 'great' ? colours.gate : colours.ink;
    context.fillText(pop.text, pop.x, y);
  }
  context.restore();
}

function drawCone(context: CanvasRenderingContext2D, cone: Cone, down: boolean) {
  if (down) {
    context.save();
    context.globalAlpha = 0.55;
    context.translate(cone.x, cone.y);
    context.rotate(Math.PI / 2);
    context.translate(-cone.x, -cone.y);
  }
  context.fillStyle = '#f28c28';
  context.beginPath();
  context.moveTo(cone.x, cone.y - 9);
  context.lineTo(cone.x + 7, cone.y + 7);
  context.lineTo(cone.x - 7, cone.y + 7);
  context.closePath();
  context.fill();
  context.fillStyle = '#ffffff';
  context.fillRect(cone.x - 3.5, cone.y - 1, 7, 2.5);
  if (down) context.restore();
}

function drawCar(
  context: CanvasRenderingContext2D,
  world: Pick<World, 'x' | 'y' | 'heading'>,
  colours: Colours,
) {
  const length = CAR_RADIUS * 2.4;
  const width = CAR_RADIUS * 1.3;
  context.save();
  context.translate(world.x, world.y);
  context.rotate(world.heading);
  context.fillStyle = colours.car;
  context.fillRect(-length / 2, -width / 2, length, width);
  if (colours.outline) {
    context.lineWidth = 1;
    context.strokeStyle = colours.outline;
    context.strokeRect(-length / 2, -width / 2, length, width);
  }
  // Windscreen towards the front, headlights at it.
  context.fillStyle = colours.glass;
  context.fillRect(length * 0.08, -width / 2 + 2, length * 0.18, width - 4);
  context.fillStyle = '#ffe680';
  context.fillRect(length / 2 - 2, -width / 2 + 1, 2, 3);
  context.fillRect(length / 2 - 2, width / 2 - 4, 2, 3);
  context.restore();
}

function drawParticles(context: CanvasRenderingContext2D, world: World, particles: Flake[]) {
  if (particles.length === 0) return;
  const rain = world.surface === 'rain';
  context.save();
  context.strokeStyle = 'rgb(80 120 190 / 55%)';
  context.fillStyle = 'rgb(255 255 255 / 90%)';
  context.lineWidth = 1;
  // The wind blows the weather across too (much more than the car).
  const sideways = world.wind.x * 60;
  const down = world.wind.y * 60;
  for (const flake of particles) {
    flake.y += flake.speed + down;
    flake.x += sideways;
    if (flake.y > HEIGHT) flake.y -= HEIGHT;
    if (flake.y < 0) flake.y += HEIGHT;
    if (flake.x > WIDTH) flake.x -= WIDTH;
    if (flake.x < 0) flake.x += WIDTH;
    if (rain) {
      context.beginPath();
      context.moveTo(flake.x, flake.y);
      context.lineTo(flake.x - sideways * 0.5, flake.y - flake.speed * 1.5);
      context.stroke();
    } else {
      context.beginPath();
      context.arc(flake.x, flake.y, 1.6, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();
}

// Night: dark but for the headlights. Fog: only a circle around the car.
// Drawn on a layer of its own with the lit parts cut out; dark enough to
// feel, light enough to drive (tuned in the drift lab).
const shade = document.createElement('canvas');
function drawDarkness(context: CanvasRenderingContext2D, world: World, scene: Scene) {
  if (!scene.night && !scene.fog) return;
  const { canvas } = context;
  if (shade.width !== canvas.width || shade.height !== canvas.height) {
    shade.width = canvas.width;
    shade.height = canvas.height;
  }
  const layer = shade.getContext('2d');
  if (!layer) return;
  const scale = canvas.width / WIDTH;
  layer.setTransform(1, 0, 0, 1, 0, 0);
  layer.clearRect(0, 0, shade.width, shade.height);
  layer.setTransform(scale, 0, 0, scale, 0, 0);
  layer.globalCompositeOperation = 'source-over';
  layer.fillStyle =
    scene.night && scene.fog
      ? 'rgb(40 46 56 / 72%)'
      : scene.night
        ? 'rgb(6 10 20 / 62%)'
        : 'rgb(214 220 226 / 68%)';
  layer.fillRect(0, 0, WIDTH, HEIGHT);
  layer.globalCompositeOperation = 'destination-out';
  const glow = (radius: number) => {
    const gradient = layer.createRadialGradient(
      world.x,
      world.y,
      radius * 0.35,
      world.x,
      world.y,
      radius,
    );
    gradient.addColorStop(0, 'rgb(0 0 0 / 100%)');
    gradient.addColorStop(1, 'rgb(0 0 0 / 0%)');
    layer.fillStyle = gradient;
    layer.beginPath();
    layer.arc(world.x, world.y, radius, 0, Math.PI * 2);
    layer.fill();
  };
  if (scene.night) {
    // The headlights: a soft wedge ahead, shorter in fog.
    const reach = (scene.fog ? 140 : 240) * world.stats.nightView;
    const gradient = layer.createRadialGradient(world.x, world.y, 10, world.x, world.y, reach);
    gradient.addColorStop(0, 'rgb(0 0 0 / 100%)');
    gradient.addColorStop(1, 'rgb(0 0 0 / 0%)');
    layer.fillStyle = gradient;
    layer.beginPath();
    layer.moveTo(world.x, world.y);
    layer.arc(world.x, world.y, reach, world.heading - 0.6, world.heading + 0.6);
    layer.closePath();
    layer.fill();
    glow((scene.fog ? 55 : 60) * (scene.fog ? world.stats.fogView : 1));
  } else {
    glow(140 * world.stats.fogView);
  }
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.drawImage(shade, 0, 0);
  context.restore();
  // The next gate stays findable: its line glows through.
  const gate = world.course.gates[world.gate];
  context.save();
  context.strokeStyle = '#16a34a';
  context.globalAlpha = 0.55;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(gate.a.x, gate.a.y);
  context.lineTo(gate.b.x, gate.b.y);
  context.stroke();
  context.restore();
}

// A windsock in the top right corner: downwind, longer and stiffer in a
// stronger wind, hanging down when calm.
function drawWindsock(context: CanvasRenderingContext2D, scene: Scene, motion: boolean) {
  const px = 352;
  const py = 26;
  const strength = Math.min(1, scene.windSpeed / 15);
  const towards = ((scene.windFrom + 180) * Math.PI) / 180;
  let ax = Math.sin(towards) * strength;
  let ay = -Math.cos(towards) * strength + (1 - strength) * 1.2;
  const length = Math.hypot(ax, ay) || 1;
  ax /= length;
  ay /= length;
  const wobble = motion
    ? Math.sin(performance.now() / (120 - strength * 60)) * 0.08 * (0.3 + strength)
    : 0;
  const ux = ax * Math.cos(wobble) - ay * Math.sin(wobble);
  const uy = ax * Math.sin(wobble) + ay * Math.cos(wobble);
  const nx = -uy;
  const ny = ux;
  const sock = 14 + strength * 16;
  context.save();
  context.strokeStyle = '#8e98a4';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(px, py + 14);
  context.lineTo(px, py - 4);
  context.stroke();
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * sock;
    const a1 = ((i + 1) / 3) * sock;
    const w0 = 6 - i * 1.4;
    const w1 = 6 - (i + 1) * 1.4;
    context.fillStyle = i % 2 ? '#ffffff' : '#f97316';
    context.beginPath();
    context.moveTo(px + ux * a0 + nx * w0, py + uy * a0 + ny * w0);
    context.lineTo(px + ux * a1 + nx * w1, py + uy * a1 + ny * w1);
    context.lineTo(px + ux * a1 - nx * w1, py + uy * a1 - ny * w1);
    context.lineTo(px + ux * a0 - nx * w0, py + uy * a0 - ny * w0);
    context.closePath();
    context.fill();
  }
  context.restore();
}

/**
 * The garage's picture of the car: big, in its paint, with the name on its
 * side. Drawn on its own small canvas (`width` × `height` in CSS pixels).
 */
export function drawCarPreview(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  colours: Colours,
  door: string,
): void {
  context.clearRect(0, 0, width, height);
  context.fillStyle = colours.track;
  context.fillRect(0, 0, width, height);
  const scale = Math.min(width / (CAR_RADIUS * 3), height / (CAR_RADIUS * 2));
  context.save();
  context.translate(width / 2, height / 2);
  context.scale(scale, scale);
  drawCar(
    context,
    { x: 0, y: 0, heading: 0 },
    { ...colours, outline: colours.outline && colours.ink },
  );
  context.restore();
  if (!door) return;
  context.save();
  context.font = `700 ${Math.round(scale * 4)}px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineWidth = Math.max(2, scale * 0.6);
  context.strokeStyle = 'rgb(0 0 0 / 55%)';
  context.fillStyle = '#ffffff';
  // On the body behind the windscreen.
  const x = width / 2 - scale * 5;
  context.strokeText(door, x, height / 2, scale * 13);
  context.fillText(door, x, height / 2, scale * 13);
  context.restore();
}
