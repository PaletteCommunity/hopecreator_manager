// A high-resolution export of the same introduction card shown on screen.
// Every answer determines its own measured height; none is shortened for export.
import { CARD_VERSION, QUESTIONS, LEGACY_LABELS, profileSections } from './profile-contract.js';
import { drawFallbackAvatar } from './avatar-art.js';

const SYSTEM = '"Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const DISPLAY = `HCDisplay, ${SYSTEM}`;
const BODY = `HCProfileBody, ${SYSTEM}`;
const COLORS = { paper: '#fffdfa', surround: '#faf7f2', header: '#fff0e2', edge: '#e4ae88', text: '#292a2d', label: '#9e5736', muted: '#755440', accent: '#ed7940', portraitBackdrop: '#ffdfc1', dopamineSpark: '#e67832' };

function rounded(ctx, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + width - r, y); ctx.quadraticCurveTo(x + width, y, x + width, y + r); ctx.lineTo(x + width, y + height - r); ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height); ctx.lineTo(x + r, y + height); ctx.quadraticCurveTo(x, y + height, x, y + height - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

function linesFor(ctx, value, maxWidth, font) {
  ctx.font = font; const text = String(value ?? '').replace(/\r\n?/gu, '\n'); const lines = []; let line = '';
  for (const char of Array.from(text)) {
    if (char === '\n') { lines.push(line); line = ''; continue; }
    if (line && ctx.measureText(line + char).width > maxWidth) { lines.push(line); line = char; }
    else line += char;
  }
  lines.push(line); return lines;
}

async function loadPhoto(source) {
  if (!source) return null;
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

function textLines(ctx, lines, x, y, lineHeight, font, color) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
}

/** Returns a 1000px-wide PNG-ready canvas, including all profile answers. */
export async function createProfileImage(card, { drawStrokes }) {
  const labels = card.profileVersion === CARD_VERSION ? QUESTIONS : LEGACY_LABELS;
  if (document.fonts) {
    await Promise.all([
      document.fonts.load('800 72px HCDisplay', labels.experience).catch(() => {}),
      document.fonts.load('500 44px HCProfileBody', card.experience || labels.experience).catch(() => {}),
    ]);
  }
  const photo = await loadPhoto(card.avatarPhoto);
  const canvas = document.createElement('canvas'); canvas.width = 1000; canvas.height = 1;
  let ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas is unavailable');

  const frame = { x: 28, y: 28, width: 944, radius: 38 };
  const content = { x: 74, width: 852 };
  const fonts = { name: `800 72px ${DISPLAY}`, job: `500 34px ${BODY}`, label: `800 34px ${DISPLAY}`, body: `500 44px ${BODY}`, dopamineLabel: `800 27px ${DISPLAY}`, dopamineText: `500 34px ${BODY}` };
  const avatarSize = 332;
  const avatarX = content.x;
  const identityX = avatarX + avatarSize + 34;
  const identityWidth = content.x + content.width - identityX;
  const dopamineLineHeight = 43;
  const dopamine = card.dopamine?.trim();
  const dopamineLines = dopamine ? linesFor(ctx, card.dopamine, identityWidth, fonts.dopamineText) : [];
  const dopamineLabelLines = dopamine ? linesFor(ctx, labels.dopamine, identityWidth - 28, fonts.dopamineLabel) : [];
  const dopamineLabelHeight = dopamineLabelLines.length * 35;
  const dopamineHeight = dopamineLines.length ? dopamineLabelHeight + 35 + dopamineLines.length * dopamineLineHeight : 0;
  const nameLines = linesFor(ctx, card.name, identityWidth, fonts.name);
  const jobLines = card.jobInterest ? linesFor(ctx, card.jobInterest, identityWidth, fonts.job) : [];
  const identityTextHeight = nameLines.length * 84 + (jobLines.length ? 15 + jobLines.length * 46 : 0);
  const dopamineGap = dopamineLines.length ? 25 : 0;
  const identityHeight = identityTextHeight + dopamineGap + dopamineHeight;
  const headerHeight = Math.max(avatarSize, identityHeight) + 76;
  const sections = profileSections(card).map((section, index) => {
    const lineHeight = 64;
    const labelLines = linesFor(ctx, section.label, content.width, fonts.label);
    const bodyLines = linesFor(ctx, section.value, content.width, fonts.body);
    const labelHeight = labelLines.length * 44;
    const height = labelHeight + 24 + bodyLines.length * lineHeight;
    return { ...section, lineHeight, labelLines, bodyLines, labelHeight, height, gapBefore: index === 0 ? 0 : 34 };
  });

  const bodyTop = frame.y + headerHeight + 40;
  const bodyBottom = bodyTop + sections.reduce((sum, section) => sum + section.gapBefore + section.height, 0);
  canvas.height = Math.ceil(bodyBottom + 44 + frame.y);
  ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = COLORS.surround; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const frameHeight = canvas.height - frame.y * 2;
  ctx.save(); rounded(ctx, frame.x, frame.y, frame.width, frameHeight, frame.radius); ctx.clip();
  ctx.fillStyle = COLORS.paper; ctx.fillRect(frame.x, frame.y, frame.width, frameHeight);
  const headerFade = ctx.createLinearGradient(0, frame.y, 0, frame.y + headerHeight);
  headerFade.addColorStop(0, COLORS.header); headerFade.addColorStop(.55, COLORS.header); headerFade.addColorStop(1, COLORS.paper);
  ctx.fillStyle = headerFade; ctx.fillRect(frame.x, frame.y, frame.width, headerHeight);
  ctx.fillStyle = COLORS.accent; ctx.beginPath(); ctx.moveTo(frame.x + frame.width - 75, frame.y); ctx.lineTo(frame.x + frame.width, frame.y); ctx.lineTo(frame.x + frame.width, frame.y + 75); ctx.closePath(); ctx.fill();

  const avatarY = frame.y + (headerHeight - avatarSize) / 2;
  ctx.beginPath();
  ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize * .42, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.portraitBackdrop; ctx.fill();
  if (card.strokes?.length) drawStrokes(ctx, card.strokes, avatarSize, avatarX, avatarY);
  else if (photo) ctx.drawImage(photo, avatarX, avatarY, avatarSize, avatarSize);
  else drawFallbackAvatar(ctx, card, avatarSize, avatarX, avatarY);
  const identityY = frame.y + (headerHeight - identityHeight) / 2;
  textLines(ctx, nameLines, identityX, identityY + 68, 84, fonts.name, COLORS.text);
  if (jobLines.length) textLines(ctx, jobLines, identityX, identityY + nameLines.length * 84 + 15 + 33, 46, fonts.job, COLORS.muted);
  if (dopamineLines.length) {
    const dopamineY = identityY + identityTextHeight + dopamineGap;
    const starX = identityX + 9, starY = dopamineY + 15;
    ctx.beginPath();
    ctx.moveTo(starX, starY - 9); ctx.lineTo(starX + 3, starY - 3);
    ctx.lineTo(starX + 9, starY); ctx.lineTo(starX + 3, starY + 3);
    ctx.lineTo(starX, starY + 9); ctx.lineTo(starX - 3, starY + 3);
    ctx.lineTo(starX - 9, starY); ctx.lineTo(starX - 3, starY - 3);
    ctx.closePath(); ctx.fillStyle = COLORS.dopamineSpark; ctx.fill();
    textLines(ctx, dopamineLabelLines, identityX + 27, dopamineY + 25, 35, fonts.dopamineLabel, '#864c2d');
    textLines(ctx, dopamineLines, identityX, dopamineY + dopamineLabelHeight + 35, dopamineLineHeight, fonts.dopamineText, '#493226');
  }

  let top = bodyTop;
  for (const section of sections) {
    top += section.gapBefore;
    const innerX = content.x, innerY = top;
    textLines(ctx, section.labelLines, innerX, innerY + 35, 44, fonts.label, section.kind === 'concern' ? '#68615c' : COLORS.label);
    textLines(ctx, section.bodyLines, innerX, innerY + section.labelHeight + 58, section.lineHeight, fonts.body, COLORS.text);
    top += section.height;
  }
  ctx.restore(); rounded(ctx, frame.x, frame.y, frame.width, frameHeight, frame.radius); ctx.strokeStyle = COLORS.edge; ctx.lineWidth = 3; ctx.stroke();
  return canvas;
}
