// A high-resolution export of the same introduction card shown on screen.
// Every answer determines its own measured height; none is shortened for export.
import { PROFILE_LABELS } from './ui-config.js?v=profile-copy-2';

const imageCache = new Map();
const DISPLAY = 'HCDisplay, "Malgun Gothic", sans-serif';
const BODY = 'HCProfileBody, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const COLORS = { paper: '#fffdf8', surround: '#fff2e1', header: '#fff0dc', edge: '#df947b', rule: '#edd3bc', text: '#35292f', title: '#38252f', label: '#893c43', muted: '#754e49', accent: '#dc8066', portraitBackdrop: '#ffdfc2', tag: '#f9edf7', tagEdge: '#ead1db', experience: '#fff9ed', dopamine: '#fff6dd', dopamineEdge: '#ebba92', dopamineLabel: '#873f37', dopamineText: '#4b3035' };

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

  const frame = { x: 28, y: 28, width: 944, radius: 23 };
  const content = { x: 74, width: 852 };
  const fonts = { name: `800 72px ${DISPLAY}`, job: `500 34px ${BODY}`, label: `800 37px ${DISPLAY}`, body: `500 44px ${BODY}`, tag: `800 28px ${DISPLAY}`, dopamineLabel: `800 27px ${DISPLAY}`, dopamineText: `500 34px ${BODY}` };
  const avatarSize = 280;
  const avatarX = content.x;
  const identityX = avatarX + avatarSize + 34;
  const identityWidth = content.x + content.width - identityX;
  const dopamineBox = { width: identityWidth, inset: 22, lineHeight: 43 };
  const dopamine = card.dopamine?.trim();
  const dopamineLines = dopamine ? linesFor(ctx, card.dopamine, dopamineBox.width - dopamineBox.inset * 2, fonts.dopamineText) : [];
  const dopamineHeight = dopamineLines.length ? 60 + dopamineLines.length * dopamineBox.lineHeight : 0;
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
    const inset = section.kind === 'current' ? 26 : 0;
    const bodyFont = fonts.body;
    const lineHeight = 64;
    const bodyLines = linesFor(ctx, section.value, content.width - inset * 2, bodyFont);
    ctx.font = fonts.label; const labelWidth = ctx.measureText(section.label).width;
    const tagText = section.mate ? `${section.mate.name} · #${section.mate.value}` : '';
    ctx.font = fonts.tag; const tagWidth = tagText ? Math.ceil(ctx.measureText(tagText).width) + 76 : 0;
    const tagOnNextLine = !!tagWidth && labelWidth + tagWidth + 20 > content.width - inset * 2;
    const labelHeight = tagOnNextLine ? 105 : 58;
    const height = inset * 2 + labelHeight + 12 + bodyLines.length * lineHeight;
    return { ...section, inset, bodyFont, lineHeight, bodyLines, labelWidth, tagText, tagWidth, tagOnNextLine, labelHeight, height, gapBefore: index === 0 ? 0 : index === 1 ? 30 : 48 };
  });

  const bodyTop = frame.y + headerHeight + 40;
  const bodyBottom = bodyTop + sections.reduce((sum, section) => sum + section.gapBefore + section.height, 0);
  canvas.height = Math.ceil(bodyBottom + 44 + frame.y);
  ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = COLORS.surround; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const frameHeight = canvas.height - frame.y * 2;
  ctx.save(); rounded(ctx, frame.x, frame.y, frame.width, frameHeight, frame.radius); ctx.clip();
  ctx.fillStyle = COLORS.paper; ctx.fillRect(frame.x, frame.y, frame.width, frameHeight);
  ctx.fillStyle = COLORS.header; ctx.fillRect(frame.x, frame.y, frame.width, headerHeight);
  ctx.strokeStyle = COLORS.accent; ctx.lineWidth = 6;
  for (let index = 0; index < 3; index++) {
    const x = frame.x + frame.width - 88 + index * 17;
    ctx.beginPath(); ctx.moveTo(x, frame.y + 26); ctx.lineTo(x + 10, frame.y + 13); ctx.stroke();
  }
  ctx.strokeStyle = COLORS.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(frame.x, frame.y + headerHeight); ctx.lineTo(frame.x + frame.width, frame.y + headerHeight); ctx.stroke();

  const avatarY = frame.y + (headerHeight - avatarSize) / 2;
  const cut = 29;
  ctx.beginPath();
  ctx.moveTo(avatarX + cut, avatarY); ctx.lineTo(avatarX + avatarSize, avatarY);
  ctx.lineTo(avatarX + avatarSize, avatarY + avatarSize - cut);
  ctx.lineTo(avatarX + avatarSize - cut, avatarY + avatarSize); ctx.lineTo(avatarX, avatarY + avatarSize);
  ctx.lineTo(avatarX, avatarY + cut); ctx.closePath();
  ctx.fillStyle = COLORS.portraitBackdrop; ctx.fill();
  const artInset = 17;
  const artSize = avatarSize - artInset * 2;
  if (card.strokes?.length) drawStrokes(ctx, card.strokes, artSize, avatarX + artInset, avatarY + artInset);
  else assetPortrait(ctx, currentImage, assets[current?.id], avatarX + artInset, avatarY + artInset, artSize);
  const identityY = frame.y + (headerHeight - identityHeight) / 2;
  textLines(ctx, nameLines, identityX, identityY + 68, 84, fonts.name, COLORS.title);
  if (jobLines.length) textLines(ctx, jobLines, identityX, identityY + nameLines.length * 84 + 15 + 33, 46, fonts.job, COLORS.muted);
  if (dopamineLines.length) {
    const dopamineY = identityY + identityTextHeight + dopamineGap;
    const textX = identityX + dopamineBox.inset;
    rounded(ctx, identityX, dopamineY, dopamineBox.width, dopamineHeight, 13);
    ctx.fillStyle = COLORS.dopamine; ctx.fill(); ctx.strokeStyle = COLORS.dopamineEdge; ctx.lineWidth = 2; ctx.stroke();
    const starX = identityX + dopamineBox.width - 26;
    ctx.beginPath();
    ctx.moveTo(starX, dopamineY - 14); ctx.lineTo(starX + 4, dopamineY - 4);
    ctx.lineTo(starX + 14, dopamineY); ctx.lineTo(starX + 4, dopamineY + 4);
    ctx.lineTo(starX, dopamineY + 14); ctx.lineTo(starX - 4, dopamineY + 4);
    ctx.lineTo(starX - 14, dopamineY); ctx.lineTo(starX - 4, dopamineY - 4);
    ctx.closePath(); ctx.fillStyle = COLORS.accent; ctx.fill();
    textLines(ctx, [PROFILE_LABELS.dopamine], textX, dopamineY + 35, 32, fonts.dopamineLabel, COLORS.dopamineLabel);
    textLines(ctx, dopamineLines, textX, dopamineY + 78, dopamineBox.lineHeight, fonts.dopamineText, COLORS.dopamineText);
  }

  let top = bodyTop;
  for (let index = 0; index < sections.length; index++) {
    const section = sections[index];
    if (index >= 2) { ctx.strokeStyle = COLORS.rule; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(content.x, top + section.gapBefore / 2); ctx.lineTo(content.x + content.width, top + section.gapBefore / 2); ctx.stroke(); }
    top += section.gapBefore;
    if (section.kind === 'current') { rounded(ctx, content.x, top, content.width, section.height, 20); ctx.fillStyle = COLORS.experience; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#f0d8c4'; ctx.stroke(); }
    const innerX = content.x + section.inset, innerY = top + section.inset;
    ctx.font = fonts.label; ctx.fillStyle = COLORS.label; ctx.textBaseline = 'alphabetic'; ctx.fillText(section.label, innerX, innerY + 35);
    if (section.mate) {
      const tagX = section.tagOnNextLine ? innerX : content.x + content.width - section.inset - section.tagWidth;
      const tagY = innerY + (section.tagOnNextLine ? 47 : 0);
      rounded(ctx, tagX, tagY, section.tagWidth, 58, 14); ctx.fillStyle = COLORS.tag; ctx.fill(); ctx.strokeStyle = COLORS.tagEdge; ctx.lineWidth = 2; ctx.stroke();
      assetPortrait(ctx, section.image, assets[section.mate.id], tagX + 7, tagY + 5, 48);
      ctx.font = fonts.tag; ctx.fillStyle = '#724d69'; ctx.textBaseline = 'middle'; ctx.fillText(section.tagText, tagX + 62, tagY + 29);
    }
    textLines(ctx, section.bodyLines, innerX, innerY + section.labelHeight + 58, section.lineHeight, section.bodyFont, COLORS.text);
    top += section.height;
  }
  ctx.restore(); rounded(ctx, frame.x, frame.y, frame.width, frameHeight, frame.radius); ctx.strokeStyle = COLORS.edge; ctx.lineWidth = 3; ctx.stroke();
  return canvas;
}
