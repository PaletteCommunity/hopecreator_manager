const colors = ['#e4a972', '#9ccabe', '#b5aed9', '#e6a7ac', '#bcce86', '#8ec1db'];

export function drawAvatarSilhouette(ctx, size) {
  ctx.save();
  ctx.scale(size, size);
  ctx.fillStyle = '#bfb7b1';
  ctx.beginPath();
  ctx.moveTo(.31, .37);
  ctx.bezierCurveTo(.32, .23, .40, .15, .53, .15);
  ctx.bezierCurveTo(.66, .15, .72, .25, .72, .38);
  ctx.bezierCurveTo(.72, .42, .71, .44, .70, .47);
  ctx.bezierCurveTo(.77, .46, .80, .41, .81, .34);
  ctx.bezierCurveTo(.82, .28, .88, .26, .91, .31);
  ctx.bezierCurveTo(.95, .37, .90, .51, .75, .57);
  ctx.bezierCurveTo(.77, .66, .73, .72, .67, .76);
  ctx.bezierCurveTo(.69, .82, .69, .88, .62, .89);
  ctx.bezierCurveTo(.55, .90, .53, .84, .54, .79);
  ctx.bezierCurveTo(.51, .80, .47, .80, .43, .79);
  ctx.bezierCurveTo(.43, .85, .40, .89, .34, .88);
  ctx.bezierCurveTo(.27, .87, .27, .81, .31, .75);
  ctx.bezierCurveTo(.25, .72, .22, .66, .23, .60);
  ctx.bezierCurveTo(.19, .64, .13, .66, .10, .62);
  ctx.bezierCurveTo(.06, .57, .15, .47, .28, .45);
  ctx.bezierCurveTo(.30, .43, .30, .41, .31, .37);
  ctx.closePath();
  ctx.fill();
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
