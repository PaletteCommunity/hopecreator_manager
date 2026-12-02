// The on-screen preview and the downloaded PNG use this same measured layout.
import { CARD_VERSION, GROUPS, isGroup, LEGACY_LABELS, profileSections, QUESTIONS } from './profile-contract.js?v=concern-last-1';
import { drawFallbackAvatar } from './avatar-art.js';

const SYSTEM = '"Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const DISPLAY = 'HCDisplay, ' + SYSTEM;
const BODY = 'HCProfileBody, ' + SYSTEM;
const NAME_SIZE = 73;
const nameFontAt = size => `800 ${size}px ${DISPLAY}`;
const FONT = {
  job: '500 32px ' + BODY,
  group: '800 36px ' + DISPLAY,
  heading: '800 31px ' + DISPLAY,
  answer: '500 38px ' + BODY,
};
const INK = '#28372e';
const SURROUND = '#e9ddc8';
const EXPORT_WIDTH = 1000;
const SAFE_CANVAS_HEIGHT = 4096;
const FRAME = { x: 30, y: 30, width: 940, radius: 20 };
const PHOTO = { x: 68, y: 67, width: 864, height: 448, mat: 14 };
const CONTENT = { x: 83, width: 834 };
const CHARACTER_SIZE = 400;
const STAMP_SIZE = 101;
const NAME_STEP = 77;
const JOB_STEP = 42;
const HEADING_STEP = 39;
const ANSWER_STEP = 53;
const ISLAND_HEIGHT_RATIO = 1040 / 1600;
const islandUrl = new URL('./assets/report-island.svg', import.meta.url).href;
let islandImage;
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

function paintScene(ctx, card, photo, island, drawStrokes) {
  const sceneX = PHOTO.x + PHOTO.mat;
  const sceneY = PHOTO.y + PHOTO.mat;
  const sceneWidth = PHOTO.width - PHOTO.mat * 2;
  const sceneHeight = PHOTO.height - PHOTO.mat * 2;
  box(ctx, PHOTO.x - 2, PHOTO.y + 7, PHOTO.width + 4, PHOTO.height, 5, '#dfc8a1');
  box(ctx, PHOTO.x, PHOTO.y, PHOTO.width, PHOTO.height, 5, '#fffdf3');
  ctx.save();
  rounded(ctx, sceneX, sceneY, sceneWidth, sceneHeight, 2);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, sceneY, 0, sceneY + sceneHeight);
  sky.addColorStop(0, '#c3edfa');
  sky.addColorStop(1, '#b9edf4');
  ctx.fillStyle = sky;
  ctx.fillRect(sceneX, sceneY, sceneWidth, sceneHeight);
  if (island) {
    const mapHeight = sceneWidth * ISLAND_HEIGHT_RATIO;
    const offset = (mapHeight - sceneHeight) * .43;
    ctx.drawImage(island, sceneX, sceneY - offset, sceneWidth, mapHeight);
  }
  const x = sceneX + (sceneWidth - CHARACTER_SIZE) / 2;
  const y = sceneY + (sceneHeight - CHARACTER_SIZE) / 2;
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
  const group = isGroup(card.group) ? card.group : '';
  const identityWidth = CONTENT.width - (group ? STAMP_SIZE + 29 : 0);
  ctx.font = nameFontAt(NAME_SIZE);
  const longestNameLine = Math.max(1, ...String(card.name ?? '').split(/\r\n?|\n/u).map(line => ctx.measureText(line).width));
  const nameSize = Math.max(58, Math.min(NAME_SIZE, Math.floor(NAME_SIZE * identityWidth / longestNameLine)));
  const nameFont = nameFontAt(nameSize);
  const name = linesFor(ctx, card.name, identityWidth, nameFont);
  const job = card.jobInterest?.trim() ? linesFor(ctx, card.jobInterest, identityWidth, FONT.job) : [];
  const identityTop = PHOTO.y + PHOTO.height + 40;
  const nameY = identityTop + 68;
  const nameEnd = nameY + (name.length - 1) * NAME_STEP;
  const jobY = nameEnd + 45;
  const identityEnd = job.length ? jobY + (job.length - 1) * JOB_STEP : nameEnd;
  const dividerY = Math.max(identityEnd + 35, identityTop + (group ? STAMP_SIZE + 23 : 0));
  const questions = profileSections(card);
  if (card.dopamine?.trim()) {
    const labels = card.profileVersion === CARD_VERSION ? QUESTIONS : LEGACY_LABELS;
    questions.unshift({ label: labels.dopamine, value: card.dopamine });
  }
  let sectionTop = dividerY + 32;
  const sections = questions.map(({ label, value }) => {
    const heading = linesFor(ctx, label, CONTENT.width, FONT.heading);
    const answer = linesFor(ctx, value, CONTENT.width, FONT.answer);
    const headingY = sectionTop + 30;
    const answerY = headingY + (heading.length - 1) * HEADING_STEP + 55;
    const end = answerY + (answer.length - 1) * ANSWER_STEP;
    sectionTop = end + 49;
    return { heading, answer, headingY, answerY, end };
  });
  const height = sectionTop + FRAME.y + 7;
  return { name, nameFont, job, group, identityTop, nameY, jobY, dividerY, sections, height };
}

function paintIdentity(ctx, { name, nameFont, job, group, identityTop, nameY, jobY, dividerY }) {
  textLines(ctx, name, CONTENT.x, nameY, NAME_STEP, nameFont, INK);
  textLines(ctx, job, CONTENT.x + 2, jobY, JOB_STEP, FONT.job, '#695446');
  if (group) {
    const x = CONTENT.x + CONTENT.width - STAMP_SIZE;
    box(ctx, x, identityTop, STAMP_SIZE, STAMP_SIZE, 4, '#fffdf1');
    box(ctx, x + 10, identityTop + 10, STAMP_SIZE - 20, STAMP_SIZE - 20, 2, GROUPS[group]);
    ctx.save();
    ctx.strokeStyle = '#ae875e';
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 5]);
    ctx.strokeRect(x + 3, identityTop + 3, STAMP_SIZE - 6, STAMP_SIZE - 6);
    ctx.restore();
    ctx.font = FONT.group;
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(group + '조', x + STAMP_SIZE / 2, identityTop + STAMP_SIZE / 2);
  }
  ctx.fillStyle = '#c9a779';
  ctx.fillRect(CONTENT.x, dividerY, CONTENT.width, 2);
}

function paintSections(ctx, layout) {
  for (const { heading, answer, headingY, answerY, end } of layout.sections) {
    textLines(ctx, heading, CONTENT.x, headingY, HEADING_STEP, FONT.heading, '#88523c');
    textLines(ctx, answer, CONTENT.x, answerY, ANSWER_STEP, FONT.answer, INK);
    ctx.fillStyle = '#dcc39c';
    ctx.fillRect(CONTENT.x, end + 23, CONTENT.width, 1.5);
  }
}

/** Renders every answer, scaling unusually tall exports to fit mobile canvases. */
export async function createProfileImage(card, { drawStrokes }) {
  if (document.fonts) {
    await Promise.all([
      document.fonts.load(FONT.heading, '나의 성장 경험 조').catch(() => {}),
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
  const frameHeight = layout.height - FRAME.y * 2;
  box(ctx, FRAME.x + 2, FRAME.y + 8, FRAME.width, frameHeight, FRAME.radius, '#d3bea0');
  ctx.save();
  rounded(ctx, FRAME.x, FRAME.y, FRAME.width, frameHeight, FRAME.radius);
  ctx.clip();
  const paper = ctx.createLinearGradient(FRAME.x, FRAME.y, FRAME.x + FRAME.width, FRAME.y + 480);
  paper.addColorStop(0, '#f4e5c9');
  paper.addColorStop(.42, '#fff5df');
  paper.addColorStop(1, '#fff9ec');
  ctx.fillStyle = paper;
  ctx.fillRect(FRAME.x, FRAME.y, FRAME.width, frameHeight);
  ctx.strokeStyle = '#d7bd97';
  ctx.lineWidth = 2;
  rounded(ctx, FRAME.x + 12, FRAME.y + 12, FRAME.width - 24, frameHeight - 24, FRAME.radius - 6);
  ctx.stroke();
  paintScene(ctx, card, photo, island, drawStrokes);
  paintIdentity(ctx, layout);
  paintSections(ctx, layout);
  ctx.restore();
  return canvas;
}
