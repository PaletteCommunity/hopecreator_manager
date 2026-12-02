// The on-screen preview and the downloaded PNG use this same measured layout.
import { CARD_VERSION, profileSections } from './profile-contract.js?v=concern-last-1';
import { drawFallbackAvatar } from './avatar-art.js';

const SYSTEM = '"Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const DISPLAY = 'HCDisplay, ' + SYSTEM;
const BODY = 'HCProfileBody, ' + SYSTEM;
const FONT = {
  name: '800 80px ' + DISPLAY,
  job: '500 34px ' + BODY,
  heading: '800 34px ' + DISPLAY,
  answer: '500 39px ' + BODY,
  dopamine: '500 39px ' + BODY,
};
const PAPER = '#fffdfa';
const INK = '#302925';
const SURROUND = '#f1e7de';
const EXPORT_WIDTH = 1000;
const SAFE_CANVAS_HEIGHT = 4096;
const FRAME = { x: 28, y: 28, width: 944, radius: 42 };
const CONTENT = { x: 72, width: 856 };
const SCENE_HEIGHT = 420;
const CHARACTER_SIZE = 394;
const ISLAND_HEIGHT_RATIO = 1040 / 1600;
const islandUrl = new URL('./assets/report-island.svg', import.meta.url).href;
let islandImage;
const SECTION = {
  aspiration: { title: '요즘의 몰입', label: '#983f27', dot: '#d47752' },
  current: { title: '2026년의 성장 경험', label: '#8b451d', dot: '#e0783f', background: '#fff1e3' },
  bucket: { title: '2027년 진로 버킷리스트', label: '#665482', dot: '#a28bbd' },
  concern: { title: '함께 나누고 싶은 진로 고민', label: '#3c625b', dot: '#6c9e8d', background: '#eaf5ef' },
};
const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;

function rounded(ctx, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function box(ctx, x, y, width, height, radius, color) {
  rounded(ctx, x, y, width, height, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

function linesFor(ctx, value, maxWidth, font) {
  ctx.font = font;
  const lines = [];
  for (const paragraph of String(value ?? '').replace(/\r\n?/gu, '\n').split('\n')) {
    let line = '';
    for (const token of paragraph.match(/\S+\s*/gu) || []) {
      const word = token.trimEnd();
      const space = token.slice(word.length);
      if (line && ctx.measureText(line + word).width > maxWidth) {
        lines.push(line.trimEnd());
        line = '';
      }
      if (ctx.measureText(word).width <= maxWidth) {
        line += token;
        continue;
      }
      const parts = graphemes ? Array.from(graphemes.segment(word), part => part.segment) : Array.from(word);
      for (const part of parts) {
        if (line && ctx.measureText(line + part).width > maxWidth) {
          lines.push(line);
          line = '';
        }
        line += part;
      }
      line += space;
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

async function loadImage(source) {
  if (!source) return null;
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

function loadIsland() {
  islandImage ||= loadImage(islandUrl).catch(() => {
    islandImage = null;
    return null;
  });
  return islandImage;
}

function paintPhoto(ctx, photo, x, y, size) {
  const width = photo.naturalWidth;
  const height = photo.naturalHeight;
  const sample = document.createElement('canvas');
  sample.width = width;
  sample.height = height;
  const copy = sample.getContext('2d');
  copy.drawImage(photo, 0, 0);
  const pixels = copy.getImageData(0, 0, width, height).data;

  let left = width, right = -1, top = height, bottom = -1;
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      if (pixels[(py * width + px) * 4 + 3] === 0) continue;
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
  }
  if (right < left || bottom < top) return;

  const cropWidth = right - left + 1;
  const cropHeight = bottom - top + 1;
  const scale = size * .97 / Math.max(cropWidth, cropHeight, Math.max(width, height) * .55);
  const w = cropWidth * scale;
  const h = cropHeight * scale;
  ctx.drawImage(photo, left, top, cropWidth, cropHeight, x + (size - w) / 2, y + (size - h) / 2, w, h);
}

function paintScene(ctx, card, photo, island, drawStrokes, sceneY) {
  ctx.save();
  rounded(ctx, CONTENT.x, sceneY, CONTENT.width, SCENE_HEIGHT, 23);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, sceneY, 0, sceneY + SCENE_HEIGHT);
  sky.addColorStop(0, '#c3edfa');
  sky.addColorStop(1, '#b9edf4');
  ctx.fillStyle = sky;
  ctx.fillRect(CONTENT.x, sceneY, CONTENT.width, SCENE_HEIGHT);
  if (island) {
    const mapHeight = CONTENT.width * ISLAND_HEIGHT_RATIO;
    const offset = (mapHeight - SCENE_HEIGHT) * .43;
    ctx.drawImage(island, CONTENT.x, sceneY - offset, CONTENT.width, mapHeight);
  }
  const x = CONTENT.x + (CONTENT.width - CHARACTER_SIZE) / 2;
  const y = sceneY + (SCENE_HEIGHT - CHARACTER_SIZE) / 2;
  if (card.strokes?.length) drawStrokes(ctx, card.strokes, CHARACTER_SIZE, x, y);
  else if (photo) paintPhoto(ctx, photo, x, y, CHARACTER_SIZE);
  else drawFallbackAvatar(ctx, card, CHARACTER_SIZE, x, y);
  ctx.restore();
}

function textLines(ctx, lines, x, y, spacing, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * spacing));
}

function measure(ctx, card) {
  const name = linesFor(ctx, card.name, CONTENT.width, FONT.name);
  const job = card.jobInterest?.trim() ? linesFor(ctx, card.jobInterest, CONTENT.width, FONT.job) : [];
  const dopamine = card.dopamine?.trim() ? linesFor(ctx, card.dopamine, 552, FONT.dopamine) : [];
  const titleY = FRAME.y + 87;
  const nameEnd = titleY + (name.length - 1) * 88;
  const jobY = nameEnd + 51;
  const sceneY = job.length ? jobY + (job.length - 1) * 45 + 28 : nameEnd + 32;
  const dopamineY = sceneY + SCENE_HEIGHT + 16;
  const dopamineHeight = dopamine.length ? 36 + dopamine.length * 51 : 0;
  const heroEnd = dopamineY + dopamineHeight + 28;
  const current = card.profileVersion === CARD_VERSION;
  const sections = profileSections(card).map(section => {
    const theme = SECTION[section.kind];
    const heading = linesFor(ctx, current ? theme.title : section.label, CONTENT.width - 72, FONT.heading);
    const answer = linesFor(ctx, section.value, CONTENT.width - 72, FONT.answer);
    const height = 22 + heading.length * 43 + 8 + answer.length * 55 + 16;
    return { theme, heading, answer, height };
  });
  const bodyStart = heroEnd + 19;
  const height = bodyStart + sections.reduce((sum, section) => sum + section.height + 10, 0) + FRAME.y + 23;
  return { name, job, dopamine, titleY, jobY, sceneY, dopamineY, dopamineHeight, heroEnd, sections, bodyStart, height };
}

function paintHero(ctx, card, photo, island, drawStrokes, layout) {
  const { titleY, jobY, name, job, sceneY, dopamine, dopamineY, dopamineHeight, heroEnd } = layout;
  const gradient = ctx.createLinearGradient(0, FRAME.y, 0, heroEnd);
  gradient.addColorStop(0, '#ffead9');
  gradient.addColorStop(1, '#fff6ec');
  ctx.fillStyle = gradient;
  ctx.fillRect(FRAME.x, FRAME.y, FRAME.width, heroEnd - FRAME.y);

  textLines(ctx, name, CONTENT.x, titleY, 88, FONT.name, INK);
  textLines(ctx, job, CONTENT.x + 2, jobY, 45, FONT.job, '#6b5348');
  paintScene(ctx, card, photo, island, drawStrokes, sceneY);

  if (dopamineHeight) {
    box(ctx, CONTENT.x, dopamineY, CONTENT.width, dopamineHeight, 21, '#ffdfbf');
    textLines(ctx, ['요즘 나의 도파민'], CONTENT.x + 23, dopamineY + 51, 1, FONT.heading, '#8e4627');
    textLines(ctx, dopamine, CONTENT.x + 280, dopamineY + 52, 51, FONT.dopamine, INK);
  }
}

function paintSections(ctx, layout) {
  let top = layout.bodyStart;
  for (const { theme, heading, answer, height } of layout.sections) {
    if (theme.background) box(ctx, CONTENT.x, top, CONTENT.width, height, 22, theme.background);
    box(ctx, CONTENT.x + 17, top + 32, 7, 22, 3.5, theme.dot);
    textLines(ctx, heading, CONTENT.x + 37, top + 53, 43, FONT.heading, theme.label);
    textLines(ctx, answer, CONTENT.x + 37, top + 64 + heading.length * 43, 55, FONT.answer, INK);
    top += height + 10;
  }
}

/** Renders every answer, scaling unusually tall exports to fit mobile canvases. */
export async function createProfileImage(card, { drawStrokes }) {
  if (document.fonts) {
    await Promise.all([
      document.fonts.load(FONT.heading, '결과 카드 나의 성장 경험').catch(() => {}),
      document.fonts.load(FONT.answer, card.experience || '자기소개 카드').catch(() => {}),
    ]);
  }
  const [photo, island] = await Promise.all([loadImage(card.avatarPhoto), loadIsland()]);
  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas is unavailable');
  const layout = measure(ctx, card);

  const scale = Math.min(1, SAFE_CANVAS_HEIGHT / layout.height);
  canvas.width = Math.ceil(EXPORT_WIDTH * scale);
  canvas.height = Math.min(SAFE_CANVAS_HEIGHT, Math.ceil(layout.height * scale));
  ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(scale, scale);
  ctx.fillStyle = SURROUND;
  ctx.fillRect(0, 0, canvas.width / scale, canvas.height / scale);
  ctx.save();
  const frameHeight = layout.height - FRAME.y * 2;
  rounded(ctx, FRAME.x, FRAME.y, FRAME.width, frameHeight, FRAME.radius);
  ctx.clip();
  ctx.fillStyle = PAPER;
  ctx.fillRect(FRAME.x, FRAME.y, FRAME.width, frameHeight);
  paintHero(ctx, card, photo, island, drawStrokes, layout);
  paintSections(ctx, layout);
  ctx.restore();
  return canvas;
}
