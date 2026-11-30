// A high-resolution export of the same introduction card shown on screen.
// Every answer determines its own measured height; none is shortened for export.
import { PROFILE_LABELS } from './ui-config.js?v=profile-copy-2';

const imageCache = new Map();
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

async function sourceFor(asset) {
  if (!asset) return null;
  const href = new URL(asset.file, import.meta.url).href;
  if (!imageCache.has(href)) {
    const promise = new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(Error('Mate image could not be loaded'));
      image.src = href;
    });
    imageCache.set(href, promise); promise.catch(() => imageCache.delete(href));
  }
  return imageCache.get(href);
}

function assetPortrait(ctx, image, asset, x, y, size) {
  if (!image || !asset) return;
  const [sx, sy, sw, sh] = asset.viewBox; const scale = Math.min(size / sw, size / sh);
  ctx.drawImage(image, sx, sy, sw, sh, x + (size - sw * scale) / 2, y + (size - sh * scale) / 2, sw * scale, sh * scale);
}

function textLines(ctx, lines, x, y, lineHeight, font, color) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
}

/** Returns a 1000px-wide PNG-ready canvas, including all profile answers. */
export async function createProfileImage(card, { mates, assets, drawStrokes }) {
  if (document.fonts) {
    await Promise.all([
      document.fonts.load('800 72px HCDisplay', PROFILE_LABELS.experience).catch(() => {}),
      document.fonts.load('500 44px HCProfileBody', card.experience || PROFILE_LABELS.experience).catch(() => {}),
    ]);
  }
  const current = mates.find(item => item.id === card.mateId);
  const aspiration = mates.find(item => item.id === card.aspirationMateId);
  const [currentImage, aspirationImage] = await Promise.all([sourceFor(assets[current?.id]), sourceFor(assets[aspiration?.id])]);
  const canvas = document.createElement('canvas'); canvas.width = 1000; canvas.height = 1;
  let ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas is unavailable');

  const frame = { x: 28, y: 28, width: 944, radius: 38 };
  const content = { x: 74, width: 852 };
  const fonts = { name: `800 72px ${DISPLAY}`, job: `500 34px ${BODY}`, label: `800 34px ${DISPLAY}`, body: `500 44px ${BODY}`, tag: `500 28px ${SYSTEM}`, dopamineLabel: `800 27px ${DISPLAY}`, dopamineText: `500 34px ${BODY}` };
  const avatarSize = 332;
  const avatarX = content.x;
  const identityX = avatarX + avatarSize + 34;
  const identityWidth = content.x + content.width - identityX;
  const dopamineLineHeight = 43;
  const dopamine = card.dopamine?.trim();
  const dopamineLines = dopamine ? linesFor(ctx, card.dopamine, identityWidth, fonts.dopamineText) : [];
  const dopamineHeight = dopamineLines.length ? 44 + dopamineLines.length * dopamineLineHeight : 0;
  const nameLines = linesFor(ctx, card.name, identityWidth, fonts.name);
  const jobLines = card.jobInterest ? linesFor(ctx, card.jobInterest, identityWidth, fonts.job) : [];
  const identityTextHeight = nameLines.length * 84 + (jobLines.length ? 15 + jobLines.length * 46 : 0);
  const dopamineGap = dopamineLines.length ? 25 : 0;
  const identityHeight = identityTextHeight + dopamineGap + dopamineHeight;
  const headerHeight = Math.max(avatarSize, identityHeight) + 76;
  const sections = [
    { kind: 'current', label: PROFILE_LABELS.experience, value: card.experience, mate: current, image: currentImage },
    { kind: 'aspiration', label: PROFILE_LABELS.aspiration, value: card.attempts, mate: aspiration, image: aspirationImage },
    { kind: 'concern', label: PROFILE_LABELS.concern, value: card.concern },
  ].map((section, index) => {
    const bodyFont = fonts.body;
    const lineHeight = 64;
    const bodyLines = linesFor(ctx, section.value, content.width, bodyFont);
    ctx.font = fonts.label; const labelWidth = ctx.measureText(section.label).width;
    const tagText = section.mate ? `${section.mate.name} · #${section.mate.value}` : '';
    ctx.font = fonts.tag; const tagWidth = tagText ? Math.ceil(ctx.measureText(tagText).width) + 58 : 0;
    const tagOnNextLine = !!tagWidth && labelWidth + tagWidth + 20 > content.width;
    const labelHeight = tagOnNextLine ? 105 : 58;
    const height = labelHeight + 12 + bodyLines.length * lineHeight;
    return { ...section, bodyFont, lineHeight, bodyLines, tagText, tagWidth, tagOnNextLine, labelHeight, height, gapBefore: index === 0 ? 0 : 34 };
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
  else assetPortrait(ctx, currentImage, assets[current?.id], avatarX, avatarY, avatarSize);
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
    textLines(ctx, [PROFILE_LABELS.dopamine], identityX + 27, dopamineY + 25, 32, fonts.dopamineLabel, '#864c2d');
    textLines(ctx, dopamineLines, identityX, dopamineY + 68, dopamineLineHeight, fonts.dopamineText, '#493226');
  }

  let top = bodyTop;
  for (const section of sections) {
    top += section.gapBefore;
    const innerX = content.x, innerY = top;
    ctx.font = fonts.label; ctx.fillStyle = section.kind === 'concern' ? '#68615c' : COLORS.label; ctx.textBaseline = 'alphabetic'; ctx.fillText(section.label, innerX, innerY + 35);
    if (section.mate) {
      const tagX = section.tagOnNextLine ? innerX : content.x + content.width - section.tagWidth;
      const tagY = innerY + (section.tagOnNextLine ? 47 : 0);
      assetPortrait(ctx, section.image, assets[section.mate.id], tagX, tagY + 5, 48);
      ctx.font = fonts.tag; ctx.fillStyle = '#81573d'; ctx.textBaseline = 'middle'; ctx.fillText(section.tagText, tagX + 58, tagY + 29);
    }
    textLines(ctx, section.bodyLines, innerX, innerY + section.labelHeight + 58, section.lineHeight, section.bodyFont, COLORS.text);
    top += section.height;
  }
  ctx.restore(); rounded(ctx, frame.x, frame.y, frame.width, frameHeight, frame.radius); ctx.strokeStyle = COLORS.edge; ctx.lineWidth = 3; ctx.stroke();
  return canvas;
}
