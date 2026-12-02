const colors = ['#e4a972', '#9ccabe', '#b5aed9', '#e6a7ac', '#bcce86', '#8ec1db'];

export function drawAvatarSilhouette(ctx, size) {
  ctx.save();
  ctx.scale(size, size);

  const oval = (x, y, width, height, angle = 0) => {
    ctx.beginPath();
    ctx.ellipse(x, y, width, height, angle, 0, Math.PI * 2);
    ctx.fill();
  };

  ctx.fillStyle = '#d1c9c4';
  oval(.23, .55, .093, .053, -.45);
  oval(.76, .47, .058, .095, .62);
  oval(.39, .765, .075, .063, -.14);
  oval(.61, .765, .075, .063, .14);
  oval(.5, .48, .298, .293);

  ctx.fillStyle = '#796b65';
  oval(.42, .48, .018, .018);
  oval(.58, .48, .018, .018);
  ctx.restore();
}

export function drawFallbackAvatar(ctx, card, size, x = 0, y = 0) {
  const key = String(card.id || card.name || '');
  const index = Array.from(key).reduce((sum, char) => sum + char.codePointAt(0), 0) % colors.length;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = key ? colors[index] : '#ddd3ca';
  ctx.strokeStyle = '#594d48';
  ctx.lineWidth = .029;
  ctx.beginPath();
  ctx.moveTo(.18, .69);
  ctx.bezierCurveTo(.10, .49, .29, .20, .50, .20);
  ctx.bezierCurveTo(.71, .20, .90, .49, .82, .69);
  ctx.bezierCurveTo(.77, .83, .23, .84, .18, .69);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.fillStyle = '#594d48';
  ctx.arc(.42, .49, .019, 0, 2 * Math.PI);
  ctx.arc(.58, .49, .019, 0, 2 * Math.PI);
  ctx.fill();
  ctx.beginPath();
  ctx.lineCap = 'round';
  ctx.moveTo(.45, .56);
  ctx.quadraticCurveTo(.50, .61, .55, .56);
  ctx.stroke();
  ctx.restore();
}
