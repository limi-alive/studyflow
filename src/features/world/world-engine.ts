import type { AvatarTone, WorldPlace, WorldPosition, WorldUnlocks } from './world-model';
import { canOccupy } from './world-model';

export const WORLD_WIDTH = 720;
export const WORLD_HEIGHT = 460;
const TILE_WIDTH = 32;
const TILE_HEIGHT = 16;
const MAP_WIDTH = 18;
const MAP_HEIGHT = 14;
const ORIGIN_X = 360;
const ORIGIN_Y = 126;
const SCENE_ZOOM = 1.34;
const SCENE_CENTER_X = 390;
const SCENE_CENTER_Y = 232;

export interface WorldSceneState {
  position: WorldPosition;
  avatarTone: AvatarTone;
  unlocks: WorldUnlocks;
  level?: number;
  walking?: boolean;
  facing?: 1 | -1;
  celebrating?: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface SceneItem {
  depth: number;
  draw: () => void;
}

const palette = {
  sea: '#4e9da4',
  seaDeep: '#347d8b',
  grass: ['#83b96c', '#78ae63', '#8bc276', '#74a95f'],
  grassEdge: '#5c8e56',
  cliff: '#79543e',
  cliffDark: '#563d35',
  path: '#d5ad75',
  pathLight: '#e6c58d',
  wood: '#9b633f',
  woodDark: '#654331',
  leaf: ['#2f8050', '#3e985b', '#56ad68', '#77c879'],
  flower: ['#f3c86f', '#e88ea8', '#d9c3f3']
};

function tileToScreen(col: number, row: number): Point {
  return {
    x: ORIGIN_X + (col - row) * (TILE_WIDTH / 2),
    y: ORIGIN_Y + (col + row) * (TILE_HEIGHT / 2)
  };
}

function polygon(ctx: CanvasRenderingContext2D, points: Point[], fill: string, stroke?: string) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) ctx.lineTo(points[index].x, points[index].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function diamond(ctx: CanvasRenderingContext2D, center: Point, fill: string, stroke?: string) {
  polygon(ctx, [
    { x: center.x, y: center.y - TILE_HEIGHT / 2 },
    { x: center.x + TILE_WIDTH / 2, y: center.y },
    { x: center.x, y: center.y + TILE_HEIGHT / 2 },
    { x: center.x - TILE_WIDTH / 2, y: center.y }
  ], fill, stroke);
}

function hash(col: number, row: number, seed = 0): number {
  const value = Math.sin((col + 11) * 127.1 + (row + 7) * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

function isLand(col: number, row: number): boolean {
  const dx = (col - 8.5) / 8.8;
  const dy = (row - 6.5) / 6.8;
  return (dx * dx) + (dy * dy) < 1;
}

function isPath(col: number, row: number): boolean {
  return (col === 8 && row >= 5 && row <= 11) || (row === 8 && col >= 8 && col <= 11) || (col === 10 && row >= 7 && row <= 9);
}

function drawSea(ctx: CanvasRenderingContext2D, frame: number) {
  const gradient = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  gradient.addColorStop(0, '#77c2bd');
  gradient.addColorStop(0.52, palette.sea);
  gradient.addColorStop(1, palette.seaDeep);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  for (let row = 0; row < 15; row += 1) {
    for (let col = 0; col < 25; col += 1) {
      const value = hash(col, row, 3);
      if (value < 0.42) continue;
      const x = 12 + col * 31 + (row % 2) * 13;
      const y = 15 + row * 31;
      ctx.fillStyle = value > 0.82 ? 'rgba(206,244,218,.42)' : 'rgba(35,111,128,.22)';
      ctx.fillRect(x + (frame % 3), y, 8 + Math.floor(value * 9), 2);
      if (value > 0.91) ctx.fillRect(x + 7, y - 3, 4, 2);
    }
  }

  ctx.fillStyle = 'rgba(255,238,180,.85)';
  ctx.fillRect(565, 44, 18, 18);
  ctx.fillRect(569, 40, 10, 4);
  ctx.fillRect(569, 62, 10, 4);
  ctx.fillStyle = 'rgba(255,255,255,.34)';
  ctx.fillRect(532, 78, 42, 3);
  ctx.fillRect(542, 84, 24, 2);
}

function drawTile(ctx: CanvasRenderingContext2D, col: number, row: number, frame: number) {
  const center = tileToScreen(col, row);
  const eastEdge = !isLand(col + 1, row);
  const southEdge = !isLand(col, row + 1);
  const right = { x: center.x + TILE_WIDTH / 2, y: center.y };
  const bottom = { x: center.x, y: center.y + TILE_HEIGHT / 2 };
  const left = { x: center.x - TILE_WIDTH / 2, y: center.y };
  const drop = 18;

  if (eastEdge) polygon(ctx, [right, bottom, { x: bottom.x, y: bottom.y + drop }, { x: right.x, y: right.y + drop }], palette.cliff, palette.cliffDark);
  if (southEdge) polygon(ctx, [bottom, left, { x: left.x, y: left.y + drop }, { x: bottom.x, y: bottom.y + drop }], palette.cliffDark, '#4d3b34');

  if (eastEdge || southEdge) {
    // Small exposed stones on the raised coastline.
    ctx.fillStyle = '#af8561';
    ctx.fillRect(center.x + (eastEdge ? 5 : -9), center.y + 9, 4, 2);
    ctx.fillStyle = '#4f443b';
    ctx.fillRect(center.x + (eastEdge ? 8 : -6), center.y + 14, 3, 2);
  }
  if (isPath(col, row)) {
    diamond(ctx, center, palette.path, '#b88d5f');
    if (hash(col, row, 5) > 0.42) {
      ctx.fillStyle = palette.pathLight;
      ctx.fillRect(center.x - 6, center.y - 2, 4, 2);
      ctx.fillRect(center.x + 4, center.y + 2, 3, 2);
    }
  } else {
    const shade = Math.floor(hash(col, row, 1) * palette.grass.length);
    diamond(ctx, center, palette.grass[shade], eastEdge || southEdge ? '#557d4b' : '#79a86a');
    const detail = hash(col, row, 9);
    if (detail > 0.35) {
      ctx.fillStyle = detail > 0.78 ? '#b3d88b' : '#5f9c5d';
      ctx.fillRect(center.x - 8 + Math.floor(detail * 5), center.y - 1, 3, 2);
    }
    if (detail > 0.88) {
      ctx.fillStyle = '#e8d68c';
      ctx.fillRect(center.x + 5, center.y - 4, 2, 2);
    }
  }

  if (frame % 4 === 0 && hash(col, row, 12) > 0.985 && !isPath(col, row)) {
    ctx.fillStyle = '#f4e5a1';
    ctx.fillRect(center.x + 3, center.y - 5, 2, 2);
  }
}

function drawTree(ctx: CanvasRenderingContext2D, col: number, row: number, pink = false) {
  const { x, y } = tileToScreen(col, row);
  ctx.fillStyle = 'rgba(44,63,43,.23)';
  ctx.fillRect(x - 20, y - 3, 42, 7);
  ctx.fillStyle = '#704b37';
  ctx.fillRect(x - 5, y - 38, 10, 40);
  ctx.fillRect(x - 10, y - 27, 7, 15);
  const leaves = pink ? ['#c86e9d', '#dc8cb5', '#efaccb', '#f5c3d7'] : palette.leaf;
  const blocks: Array<[number, number, number, number, number]> = [
    [-22, -57, 18, 15, 0], [-8, -70, 20, 16, 2], [7, -57, 18, 15, 1], [-28, -43, 20, 15, 1], [-7, -48, 25, 18, 3], [13, -42, 16, 13, 2], [-17, -32, 20, 12, 0]
  ];
  blocks.forEach(([dx, dy, width, height, shade]) => {
    ctx.fillStyle = leaves[shade];
    ctx.fillRect(x + dx, y + dy, width, height);
  });
  ctx.fillStyle = pink ? '#f8c4d9' : '#9ad47e';
  ctx.fillRect(x - 4, y - 66, 7, 5);
  ctx.fillRect(x + 17, y - 48, 5, 4);
  for (let i = 0; i < 13; i++) {
    const dx = Math.round(hash(col, row, 30 + i) * 34) - 17;
    const dy = -35 - Math.round(hash(row, col, 50 + i) * 20);
    ctx.fillStyle = i % 2 ? leaves[0] : leaves[3];
    ctx.fillRect(x + dx, y + dy, 3, 2);
  }
}

function drawHouse(ctx: CanvasRenderingContext2D, col: number, row: number, level: number) {
  const { x, y } = tileToScreen(col, row);
  ctx.fillStyle = 'rgba(52,53,42,.25)';
  ctx.fillRect(x - 47, y - 7, 94, 13);

  polygon(ctx, [
    { x: x - 37, y: y - 51 }, { x: x + 7, y: y - 66 }, { x: x + 39, y: y - 47 }, { x: x - 5, y: y - 31 }
  ], '#bd794b', '#69452f');
  polygon(ctx, [
    { x: x - 37, y: y - 51 }, { x: x - 5, y: y - 31 }, { x: x - 5, y: y + 2 }, { x: x - 37, y: y - 15 }
  ], '#a86b45', '#704b36');
  polygon(ctx, [
    { x: x - 5, y: y - 31 }, { x: x + 39, y: y - 47 }, { x: x + 39, y: y - 12 }, { x: x - 5, y: y + 2 }
  ], '#d79a60', '#704b36');

  polygon(ctx, [
    { x: x - 46, y: y - 48 }, { x: x - 6, y: y - 87 }, { x: x + 49, y: y - 56 }, { x: x + 8, y: y - 24 }
  ], '#385b76', '#263f59');
  polygon(ctx, [
    { x: x - 46, y: y - 48 }, { x: x - 6, y: y - 87 }, { x: x - 6, y: y - 75 }, { x: x - 38, y: y - 43 }
  ], '#507a91', '#263f59');
  polygon(ctx, [
    { x: x - 6, y: y - 87 }, { x: x + 49, y: y - 56 }, { x: x + 41, y: y - 47 }, { x: x - 6, y: y - 75 }
  ], '#29445f', '#263f59');
  ctx.fillStyle = '#8d563b';
  ctx.fillRect(x + 18, y - 85, 9, 22);
  ctx.fillStyle = '#c37b4c';
  ctx.fillRect(x + 20, y - 91, 8, 7);

  ctx.fillStyle = '#593c34';
  ctx.fillRect(x - 1, y - 29, 15, 31);
  ctx.fillStyle = '#c68c5b';
  ctx.fillRect(x + 1, y - 27, 11, 27);
  ctx.fillStyle = '#f2ca76';
  ctx.fillRect(x + 9, y - 14, 2, 3);
  ctx.fillStyle = '#6c4938';
  ctx.fillRect(x - 27, y - 32, 12, 13);
  ctx.fillRect(x + 22, y - 37, 11, 13);
  ctx.fillStyle = '#f6d58a';
  ctx.fillRect(x - 25, y - 30, 8, 9);
  ctx.fillRect(x + 24, y - 35, 7, 9);
  ctx.fillStyle = '#7c523a';
  ctx.fillRect(x - 22, y - 31, 2, 10);
  ctx.fillRect(x + 27, y - 36, 2, 10);
  ctx.fillStyle = '#e5b66f';
  ctx.fillRect(x - 34, y + 2, 70, 4);
  // Roof shingles and a warm, progressively furnished porch.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = '#52758a';
    ctx.fillRect(x - 17 + i * 7, y - 64 + i * 4, 8, 2);
    ctx.fillStyle = '#263f59';
    ctx.fillRect(x - 27 + i * 7, y - 51 + i * 4, 7, 2);
  }
  if (level >= 3) {
    for (const dx of [-30, 25]) {
      ctx.fillStyle = '#8b563e'; ctx.fillRect(x + dx, y - 7, 10, 8);
      ctx.fillStyle = '#3e985b'; ctx.fillRect(x + dx + 2, y - 15, 6, 9);
      ctx.fillStyle = '#f3c86f'; ctx.fillRect(x + dx + 3, y - 17, 4, 4);
    }
  }
  if (level >= 9) {
    ctx.fillStyle = '#e7bd77'; ctx.fillRect(x - 11, y - 35, 29, 4);
    ctx.fillStyle = '#fff0b1'; ctx.fillRect(x + 15, y - 32, 4, 7);
  }
}

function drawGarden(ctx: CanvasRenderingContext2D, col: number, row: number, unlocked: boolean, level: number) {
  const { x, y } = tileToScreen(col, row);
  ctx.fillStyle = 'rgba(49,57,39,.2)';
  ctx.fillRect(x - 25, y - 3, 52, 7);
  ctx.fillStyle = '#9b7049';
  ctx.fillRect(x - 22, y - 16, 44, 15);
  ctx.fillStyle = '#6b4a37';
  ctx.fillRect(x - 22, y - 16, 44, 3);
  for (let index = 0; index < 3; index += 1) {
    ctx.fillStyle = '#c18b58';
    ctx.fillRect(x - 18 + index * 14, y - 11, 10, 2);
    if (unlocked) {
      ctx.fillStyle = '#397c4a';
      ctx.fillRect(x - 14 + index * 14, y - 22, 3, 11);
      ctx.fillRect(x - 18 + index * 14, y - 21, 5, 3);
      ctx.fillStyle = '#a9d27b';
      ctx.fillRect(x - 13 + index * 14, y - 25, 3, 3);
      if (level >= 2) { ctx.fillStyle = '#f0a08d'; ctx.fillRect(x - 16 + index * 14, y - 29, 7, 5); }
      if (level >= 5) { ctx.fillStyle = '#f8db88'; ctx.fillRect(x - 13 + index * 14, y - 31, 3, 3); }
    }
  }
  if (!unlocked) {
    ctx.fillStyle = '#e2d0a4';
    ctx.fillRect(x - 7, y - 27, 14, 12);
    ctx.fillStyle = '#76533c';
    ctx.fillRect(x - 4, y - 23, 8, 8);
    ctx.fillStyle = '#e2d0a4';
    ctx.fillRect(x - 2, y - 28, 4, 5);
  }
}

function drawDock(ctx: CanvasRenderingContext2D, col: number, row: number) {
  const { x, y } = tileToScreen(col, row);
  ctx.fillStyle = 'rgba(34,65,64,.24)';
  ctx.fillRect(x - 3, y - 1, 60, 8);
  ctx.fillStyle = '#6e4933';
  ctx.fillRect(x + 9, y - 4, 6, 28);
  ctx.fillRect(x + 42, y - 4, 6, 28);
  ctx.fillStyle = '#b47b4d';
  ctx.fillRect(x - 7, y - 14, 62, 9);
  ctx.fillRect(x - 7, y - 4, 62, 9);
  ctx.fillStyle = '#d59b61';
  ctx.fillRect(x - 4, y - 12, 55, 2);
  ctx.fillStyle = '#704a34';
  for (let index = 0; index < 5; index += 1) ctx.fillRect(x + 4 + index * 10, y - 3, 2, 7);
}

function drawLantern(ctx: CanvasRenderingContext2D, col: number, row: number) {
  const { x, y } = tileToScreen(col, row);
  ctx.fillStyle = 'rgba(255,217,125,.13)';
  ctx.fillRect(x - 17, y - 34, 34, 34);
  ctx.fillStyle = '#634631';
  ctx.fillRect(x - 2, y - 30, 4, 30);
  ctx.fillRect(x - 7, y - 31, 14, 3);
  ctx.fillStyle = '#f5d37d';
  ctx.fillRect(x - 5, y - 43, 10, 12);
  ctx.fillStyle = '#fff0b1';
  ctx.fillRect(x - 2, y - 40, 4, 6);
  ctx.fillStyle = '#6c4a35';
  ctx.fillRect(x - 7, y - 45, 14, 3);
}

function drawMailbox(ctx: CanvasRenderingContext2D, col: number, row: number) {
  const { x, y } = tileToScreen(col, row);
  ctx.fillStyle = '#75503a';
  ctx.fillRect(x - 2, y - 16, 4, 18);
  ctx.fillStyle = '#4d82a0';
  ctx.fillRect(x - 10, y - 27, 20, 12);
  ctx.fillStyle = '#9ec5cf';
  ctx.fillRect(x - 7, y - 24, 14, 5);
  ctx.fillStyle = '#d8b46d';
  ctx.fillRect(x + 5, y - 23, 3, 3);
}

function drawCat(ctx: CanvasRenderingContext2D, col: number, row: number) {
  const { x, y } = tileToScreen(col, row);
  ctx.fillStyle = 'rgba(42,47,39,.2)';
  ctx.fillRect(x - 10, y, 20, 3);
  ctx.fillStyle = '#f1e7d3';
  ctx.fillRect(x - 7, y - 14, 14, 11);
  ctx.fillRect(x - 8, y - 19, 5, 7);
  ctx.fillRect(x + 3, y - 19, 5, 7);
  ctx.fillStyle = '#c58b66';
  ctx.fillRect(x - 7, y - 18, 3, 5);
  ctx.fillRect(x + 4, y - 18, 3, 5);
  ctx.fillStyle = '#473d39';
  ctx.fillRect(x - 4, y - 12, 2, 2);
  ctx.fillRect(x + 3, y - 12, 2, 2);
  ctx.fillStyle = '#d58d8d';
  ctx.fillRect(x - 1, y - 9, 2, 2);
  ctx.fillStyle = '#f1e7d3';
  ctx.fillRect(x + 6, y - 6, 8, 3);
  ctx.fillRect(x + 12, y - 9, 3, 4);
}

function drawCharacter(ctx: CanvasRenderingContext2D, position: WorldPosition, tone: AvatarTone, frame: number, walking: boolean, celebrating: boolean, facing: 1 | -1) {
  const point = tileToScreen(position.col, position.row);
  const x = Math.round(point.x);
  const y = Math.round(point.y);
  const shirt = tone === 'ocean' ? '#477da7' : tone === 'coral' ? '#d97868' : '#4d9c7c';
  const shirtLight = tone === 'ocean' ? '#80b5d0' : tone === 'coral' ? '#f2a18a' : '#8ad2a5';
  const rows = [
    '....HHHH....',
    '...HHHHHH...',
    '..HHHHHHHH..',
    '..HSSSSSSH..',
    '..HSESSSEH..',
    '...SSSSSS...',
    '....NN......',
    '...TTTT.....',
    '..TTTTTT....',
    '..TTATTT....',
    '...TTTT.....',
    '...PPPP.....',
    '...PPPP.....',
    '..PP..PP....',
    '..BB..BB....'
  ];
  const colors: Record<string, string> = {
    H: '#5a382b', S: '#f0bd91', E: '#352b2a', N: '#c77e6c', T: shirt, A: shirtLight, P: '#34465b', B: '#49372f'
  };
  const bob = (walking || celebrating) && frame % 2 ? 2 : 0;
  ctx.fillStyle = 'rgba(36,49,39,.25)';
  ctx.fillRect(x - 13, y - 1, 27, 5);
  rows.forEach((line, row) => {
    for (let col = 0; col < line.length; col += 1) {
      const key = line[col];
      if (key === '.') continue;
      ctx.fillStyle = colors[key];
      const px = x - 12 + (facing === 1 ? col : 11 - col) * 2;
      let py = y - 32 + row * 2 + (row < 6 ? 0 : bob);
      if (walking && row >= 13 && ((col < 5) === (frame % 2 === 0))) py -= 2;
      ctx.fillRect(px, py, 2, 2);
    }
  });
  ctx.fillStyle = '#f6d5b3';
  ctx.fillRect(x - 7, y - 20, 2, 2);
  ctx.fillRect(x + 5, y - 20, 2, 2);
  if (celebrating) { ctx.fillStyle = '#ffe2a0'; ctx.fillRect(x - 2, y - 43, 4, 10); ctx.fillRect(x - 5, y - 40, 10, 4); }
}

function drawFlowers(ctx: CanvasRenderingContext2D) {
  const flowers: Array<[number, number, number]> = [[3, 8, 0], [5, 11, 1], [12, 6, 2], [14, 8, 0], [6, 3, 1], [11, 11, 2], [4, 9, 1], [8, 11, 0], [13, 9, 2], [10, 3, 0]];
  flowers.forEach(([col, row, color]) => {
    const { x, y } = tileToScreen(col, row);
    ctx.fillStyle = '#397c4a';
    ctx.fillRect(x, y - 6, 2, 7);
    ctx.fillStyle = palette.flower[color];
    ctx.fillRect(x - 3, y - 8, 3, 3);
    ctx.fillRect(x + 2, y - 8, 3, 3);
    ctx.fillRect(x - 1, y - 11, 3, 3);
  });
}

export function drawWorld(canvas: HTMLCanvasElement, state: WorldSceneState, frame = 0) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  drawSea(ctx, frame);
  ctx.save();
  ctx.translate(SCENE_CENTER_X, SCENE_CENTER_Y);
  ctx.scale(SCENE_ZOOM, SCENE_ZOOM);
  ctx.translate(-SCENE_CENTER_X, -SCENE_CENTER_Y);

  for (let depth = 0; depth < MAP_WIDTH + MAP_HEIGHT; depth += 1) {
    for (let col = 0; col < MAP_WIDTH; col += 1) {
      const row = depth - col;
      if (row < 0 || row >= MAP_HEIGHT || !isLand(col, row)) continue;
      drawTile(ctx, col, row, frame);
    }
  }

  const items: SceneItem[] = [
    { depth: 3 + 7, draw: () => drawTree(ctx, 3, 7) },
    { depth: 6 + 2, draw: () => drawTree(ctx, 6, 2) },
    { depth: 12 + 3, draw: () => drawTree(ctx, 12, 3) },
    { depth: 5 + 10, draw: () => drawTree(ctx, 5, 10) },
    { depth: 4 + 4, draw: () => drawTree(ctx, 4, 4, true) },
    { depth: 8 + 4, draw: () => drawHouse(ctx, 8, 4, state.level ?? 1) },
    { depth: 9 + 5, draw: () => drawCat(ctx, 9, 5) },
    { depth: 7 + 5, draw: () => drawMailbox(ctx, 7, 5) },
    { depth: 10 + 8, draw: () => drawGarden(ctx, 10, 8, state.unlocks.garden, state.level ?? 1) },
    ...(state.unlocks.grove ? [{ depth: 13 + 5, draw: () => drawTree(ctx, 13, 5) }] : []),
    ...(state.unlocks.lantern ? [{ depth: 11 + 10, draw: () => drawLantern(ctx, 11, 10) }] : []),
    ...(state.unlocks.dock ? [{ depth: 15 + 8, draw: () => drawDock(ctx, 15, 8) }] : []),
    { depth: state.position.col + state.position.row, draw: () => drawCharacter(ctx, state.position, state.avatarTone, frame, !!state.walking, !!state.celebrating, state.facing ?? 1) }
  ];
  items.sort((a, b) => a.depth - b.depth).forEach(item => item.draw());
  drawFlowers(ctx);
  ctx.restore();
  // Floating lily pads beyond the shore; never walkable.
  for (const [x,y] of [[56,225],[90,330],[632,354],[652,256]]) {
    ctx.fillStyle = '#386e66'; ctx.fillRect(x,y,16,6);
    ctx.fillStyle = '#75b783'; ctx.fillRect(x+2,y-2,10,5);
    ctx.fillStyle = '#f2c0c6'; ctx.fillRect(x+6,y-5,4,4);
  }


}

function unzoom(x: number, y: number): Point {
  return {x: SCENE_CENTER_X + (x - SCENE_CENTER_X) / SCENE_ZOOM, y: SCENE_CENTER_Y + (y - SCENE_CENTER_Y) / SCENE_ZOOM};
}

export function worldTileToScreen(col: number, row: number): Point {
  const p = tileToScreen(col, row);
  return {x: SCENE_CENTER_X + (p.x - SCENE_CENTER_X) * SCENE_ZOOM, y: SCENE_CENTER_Y + (p.y - SCENE_CENTER_Y) * SCENE_ZOOM};
}

export function screenToTile(x: number, y: number): WorldPosition | null {
  ({x,y} = unzoom(x,y));
  const dx = (x - ORIGIN_X) / (TILE_WIDTH / 2);
  const dy = (y - ORIGIN_Y) / (TILE_HEIGHT / 2);
  const col = Math.round((dx + dy) / 2);
  const row = Math.round((dy - dx) / 2);
  return canOccupy(col, row) ? { col, row } : null;
}

export function hitTestPlace(x: number, y: number): WorldPlace | null {
  ({x,y} = unzoom(x,y));
  const places: Array<{ id: WorldPlace; col: number; row: number; offsetY: number; radius: number }> = [
    { id: 'mailbox', col: 7, row: 5, offsetY: -20, radius: 22 },
    { id: 'home', col: 8, row: 4, offsetY: -48, radius: 48 },
    { id: 'garden', col: 10, row: 8, offsetY: -12, radius: 34 },
    { id: 'grove', col: 13, row: 5, offsetY: -35, radius: 38 },
    { id: 'dock', col: 15, row: 8, offsetY: -12, radius: 38 }
  ];
  for (const place of places) {
    const anchor = tileToScreen(place.col, place.row);
    const distance = Math.hypot(x - anchor.x, y - (anchor.y + place.offsetY));
    if (distance <= place.radius) return place.id;
  }
  return null;
}
