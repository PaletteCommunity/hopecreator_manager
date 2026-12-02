// The on-screen preview and the downloaded PNG use this same measured layout.
import { CARD_VERSION, LEGACY_LABELS, profileSections } from './profile-contract.js?v=concern-last-1';
import { drawFallbackAvatar } from './avatar-art.js';

const SYSTEM = '"Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const DISPLAY = 'HCDisplay, ' + SYSTEM;
const BODY = 'HCProfileBody, ' + SYSTEM;
const NAME_SIZE = 104;
const nameFontAt = size => `800 ${size}px ${DISPLAY}`;
const FONT = {
  job: '500 44px ' + BODY,
  heading: '800 29px ' + DISPLAY,
  answer: '500 34px ' + BODY,
  dopamineHeading: '800 31px ' + DISPLAY,
  dopamineAnswer: '500 39px ' + BODY,
};
const POSTCARD_LABELS = {
  dopamine: '남들에게 영업하고 싶은 요즘 나의 최대 도파민',
  aspiration: '요즘 가장 몰입해서 배우고 있는 것',
  current: '2026년 나를 가장 성장하게 해준 경험',
  bucket: '2027년 진로와 관련해 꼭 이루고 싶은 버킷리스트',
  concern: '진로와 관련해서 남들과 함께 나누고 싶은 고민',
};
const INK = '#28372e';
const SURROUND = '#e9ddc8';
const EXPORT_WIDTH = 1000;
const SAFE_CANVAS_HEIGHT = 4096;
const FRAME = { x: 30, y: 30, width: 940, radius: 20 };
const PHOTO = { x: 84, width: 832, height: 448, mat: 14 };
const CONTENT = { x: 98, width: 804 };
const CHARACTER_SIZE = 400;
const NAME_STEP = 110;
const JOB_STEP = 55;
const HEADING_STEP = 39;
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

function paintScene(ctx, card, photo, island, drawStrokes, photoY) {
  const sceneX = PHOTO.x + PHOTO.mat;
  const sceneY = photoY + PHOTO.mat;
  const sceneWidth = PHOTO.width - PHOTO.mat * 2;
  const sceneHeight = PHOTO.height - PHOTO.mat * 2;
  box(ctx, PHOTO.x - 2, photoY + 7, PHOTO.width + 4, PHOTO.height, 5, '#dfc8a1');
  box(ctx, PHOTO.x, photoY, PHOTO.width, PHOTO.height, 5, '#fffdf3');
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
  ctx.font = nameFontAt(NAME_SIZE);
  const longestNameLine = Math.max(1, ...String(card.name ?? '').split(/\r\n?|\n/u).map(line => ctx.measureText(line).width));
  const nameSize = Math.max(70, Math.min(NAME_SIZE, Math.floor(NAME_SIZE * CONTENT.width / longestNameLine)));
  const nameFont = nameFontAt(nameSize);
  const name = linesFor(ctx, card.name, CONTENT.width, nameFont);
  const job = card.jobInterest?.trim() ? linesFor(ctx, card.jobInterest, CONTENT.width, FONT.job) : [];
  const nameY = FRAME.y + 131;
  const nameEnd = nameY + (name.length - 1) * NAME_STEP;
  const jobY = nameEnd + 58;
  const identityEnd = job.length ? jobY + (job.length - 1) * JOB_STEP : nameEnd;
  const photoY = identityEnd + 42;
  const current = card.profileVersion === CARD_VERSION;
  const entries = profileSections(card);
  if (card.dopamine?.trim()) {
    entries.unshift({ kind: 'dopamine', label: LEGACY_LABELS.dopamine, value: card.dopamine });
  }
  let sectionTop = photoY + PHOTO.height + 38;
  const sections = entries.map(({ kind, label, value }) => {
    const highlight = kind === 'dopamine';
    const inset = highlight ? 27 : 0;
    const width = CONTENT.width - inset * 2;
    const headingFont = highlight ? FONT.dopamineHeading : FONT.heading;
    const answerFont = highlight ? FONT.dopamineAnswer : FONT.answer;
    const answerStep = highlight ? 53 : 47;
    const heading = linesFor(ctx, current ? POSTCARD_LABELS[kind] : label, width, headingFont);
    const answer = linesFor(ctx, value, width, answerFont);
    const top = sectionTop;
    const headingY = top + (highlight ? 47 : 29);
    const answerY = headingY + (heading.length - 1) * HEADING_STEP + (highlight ? 53 : 48);
    const end = answerY + (answer.length - 1) * answerStep;
    const bottom = end + (highlight ? 28 : 21);
    sectionTop = bottom + (highlight ? 23 : 22);
    return { highlight, inset, top, bottom, heading, headingY, headingFont, answer, answerY, answerFont, answerStep };
  });
  const height = sectionTop + FRAME.y + 19;
  return { name, nameFont, job, nameY, jobY, photoY, sections, height };
}

function paintSections(ctx, sections) {
  for (const { highlight, inset, top, bottom, heading, headingY, headingFont, answer, answerY, answerFont, answerStep } of sections) {
    if (highlight) {
      box(ctx, CONTENT.x, top, CONTENT.width, bottom - top, 15, '#f7dfbf');
    } else {
      ctx.fillStyle = '#dcc39c';
      ctx.fillRect(CONTENT.x, bottom, CONTENT.width, 1.5);
    }
    const x = CONTENT.x + inset;
    textLines(ctx, heading, x, headingY, HEADING_STEP, headingFont, '#88523c');
    textLines(ctx, answer, x, answerY, answerStep, answerFont, INK);
  }
}

/** Renders every answer, scaling unusually tall exports to fit mobile canvases. */
export async function createProfileImage(card, { drawStrokes }) {
  if (document.fonts) {
    await Promise.all([
      document.fonts.load(FONT.heading, card.name || '나의 성장 경험').catch(() => {}),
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
  textLines(ctx, layout.name, CONTENT.x, layout.nameY, NAME_STEP, layout.nameFont, INK);
  textLines(ctx, layout.job, CONTENT.x + 2, layout.jobY, JOB_STEP, FONT.job, '#695446');
  paintScene(ctx, card, photo, island, drawStrokes, layout.photoY);
  paintSections(ctx, layout.sections);
  ctx.restore();
  return canvas;
}
