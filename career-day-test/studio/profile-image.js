// The on-screen preview and the downloaded PNG use this same measured layout.
import { CARD_VERSION, profileSections } from './profile-contract.js?v=concern-last-1';
import { drawFallbackAvatar } from './avatar-art.js';

const SYSTEM = '"Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const DISPLAY = 'HCDisplay, ' + SYSTEM;
const BODY = 'HCProfileBody, ' + SYSTEM;
const FONT = {
  brand: '700 25px ' + SYSTEM,
  name: '800 80px ' + DISPLAY,
  job: '500 37px ' + BODY,
  heading: '800 34px ' + DISPLAY,
  answer: '500 43px ' + BODY,
  dopamine: '500 41px ' + BODY,
};
const PAPER = '#fffdfa';
const INK = '#302925';
const SURROUND = '#f1e7de';
const EXPORT_WIDTH = 1000;
const SAFE_CANVAS_HEIGHT = 4096;
const FRAME = { x: 28, y: 28, width: 944, radius: 42 };
const CONTENT = { x: 72, width: 856 };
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

function circle(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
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

async function loadPhoto(source) {
  if (!source) return null;
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

function textLines(ctx, lines, x, y, spacing, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * spacing));
}

function measure(ctx, card) {
  const name = linesFor(ctx, card.name, 530, FONT.name);
  const job = card.jobInterest?.trim() ? linesFor(ctx, card.jobInterest, 530, FONT.job) : [];
  const dopamine = card.dopamine?.trim() ? linesFor(ctx, card.dopamine, 552, FONT.dopamine) : [];
  const titleY = 183;
  const jobY = titleY + (name.length - 1) * 88 + 64;
  const identityEnd = Math.max(322, job.length ? jobY + (job.length - 1) * 49 + 36 : jobY - 18);
  const dopamineY = identityEnd + 8;
  const dopamineHeight = dopamine.length ? 36 + dopamine.length * 51 : 0;
  const heroEnd = dopamineY + dopamineHeight + 28;
  const current = card.profileVersion === CARD_VERSION;
  const sections = profileSections(card).map(section => {
    const theme = SECTION[section.kind];
    const heading = linesFor(ctx, current ? theme.title : section.label, CONTENT.width - 72, FONT.heading);
    const answer = linesFor(ctx, section.value, CONTENT.width - 72, FONT.answer);
    const height = 22 + heading.length * 43 + 9 + answer.length * 60 + 17;
    return { theme, heading, answer, height };
  });
  const bodyStart = heroEnd + 19;
  const height = bodyStart + sections.reduce((sum, section) => sum + section.height + 10, 0) + FRAME.y + 23;
  return { name, job, dopamine, titleY, jobY, identityEnd, dopamineY, dopamineHeight, heroEnd, sections, bodyStart, height };
}

function paintHero(ctx, card, photo, drawStrokes, layout) {
  const { titleY, jobY, name, job, identityEnd, dopamine, dopamineY, dopamineHeight, heroEnd } = layout;
  const gradient = ctx.createLinearGradient(0, FRAME.y, 0, heroEnd);
  gradient.addColorStop(0, '#ffead9');
  gradient.addColorStop(1, '#fff6ec');
  ctx.fillStyle = gradient;
  ctx.fillRect(FRAME.x, FRAME.y, FRAME.width, heroEnd - FRAME.y);

  const centerX = 778;
  const centerY = 67 + (identityEnd - 56) / 2;
  const artSize = 246;
  circle(ctx, centerX, centerY, 125, '#f9d5b6');
  circle(ctx, centerX - 10, centerY - 12, 100, '#ffe9d6');
  circle(ctx, centerX + 121, centerY - 102, 12, '#fffaf1');
  circle(ctx, centerX - 115, centerY + 85, 7, '#e89d72');
  const x = centerX - artSize / 2, y = centerY - artSize / 2;
  if (card.strokes?.length) drawStrokes(ctx, card.strokes, artSize, x, y);
  else if (photo) ctx.drawImage(photo, x, y, artSize, artSize);
  else drawFallbackAvatar(ctx, card, artSize, x, y);

  box(ctx, CONTENT.x, 69, 29, 5, 2.5, '#d0633b');
  textLines(ctx, ['HOPE CREATOR'], CONTENT.x + 42, 83, 1, FONT.brand, '#85533d');
  textLines(ctx, name, CONTENT.x, titleY, 88, FONT.name, INK);
  textLines(ctx, job, CONTENT.x + 2, jobY, 49, FONT.job, '#6b5348');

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
    textLines(ctx, answer, CONTENT.x + 37, top + 70 + heading.length * 43, 60, FONT.answer, INK);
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
  const photo = await loadPhoto(card.avatarPhoto);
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
  paintHero(ctx, card, photo, drawStrokes, layout);
  paintSections(ctx, layout);
  ctx.restore();
  return canvas;
}
