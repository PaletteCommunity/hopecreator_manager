import { MAX_PHOTO_LENGTH } from './profile-contract.js';

export function createPhotoCropper(dialog, onDone) {
  const find = id => dialog.querySelector('#' + id);
  const file = find('crop-file'), canvas = find('crop-canvas');
  const outline = find('crop-outline'), result = find('crop-result');
  const review = find('crop-review'), preview = find('crop-preview');
  const error = find('crop-error'), ctx = canvas.getContext('2d');
  let image = null, fit = null, points = [], pointer = null, output = '', loadId = 0;
  const size = canvas.width;

  function message(text = '') { error.textContent = text; error.hidden = !text; }

  function trace(context, polygon) {
    context.beginPath();
    context.moveTo(...polygon[0]);
    for (const point of polygon.slice(1)) context.lineTo(...point);
  }

  function redraw() {
    ctx.clearRect(0, 0, size, size);
    if (!image) return;
    ctx.drawImage(image, fit.x, fit.y, fit.width, fit.height);
    if (points.length < 2) return;
    trace(ctx, points);
    if (pointer === null) ctx.closePath();
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = '#3a2720';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#fff2bf';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function restartOutline() {
    points = [];
    pointer = null;
    output = '';
    review.disabled = true;
    message();
    redraw();
  }

  function reset() {
    loadId++;
    image = null;
    fit = null;
    file.value = '';
    outline.hidden = result.hidden = true;
    preview.removeAttribute('src');
    restartOutline();
  }

  file.addEventListener('change', async () => {
    const selected = file.files[0];
    if (!selected) return;
    const request = ++loadId;
    image = null;
    preview.removeAttribute('src');
    outline.hidden = result.hidden = true;
    restartOutline();
    if (selected.size > 20 * 1024 * 1024) {
      message('20MB 이하의 사진을 선택해 주세요.');
      return;
    }
    const url = URL.createObjectURL(selected);
    try {
      const candidate = new Image();
      candidate.src = url;
      await candidate.decode();
      if (request !== loadId || !dialog.open) return;
      const scale = size / Math.max(candidate.naturalWidth, candidate.naturalHeight);
      if (!Number.isFinite(scale) || !candidate.naturalWidth || !candidate.naturalHeight) throw Error();
      const width = candidate.naturalWidth * scale, height = candidate.naturalHeight * scale;
      fit = { x: (size - width) / 2, y: (size - height) / 2, width, height };
      image = candidate;
      outline.hidden = false;
      redraw();
    } catch {
      if (request === loadId) message('사진을 열 수 없어요. JPG나 PNG 사진을 골라 주세요.');
    } finally { URL.revokeObjectURL(url); }
  });

  function position(event) {
    const area = canvas.getBoundingClientRect();
    const x = (event.clientX - area.left) * size / area.width;
    const y = (event.clientY - area.top) * size / area.height;
    return [Math.min(fit.x + fit.width, Math.max(fit.x, x)), Math.min(fit.y + fit.height, Math.max(fit.y, y))];
  }
  function appendPoint(event) {
    const point = position(event), last = points.at(-1);
    if (!last || Math.hypot(point[0] - last[0], point[1] - last[1]) >= 2) points.push(point);
  }

  canvas.addEventListener('pointerdown', event => {
    if (!image || pointer !== null || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    restartOutline();
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    appendPoint(event);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer || points.length >= 1500) return;
    appendPoint(event);
    redraw();
  });
  canvas.addEventListener('pointerup', event => {
    if (event.pointerId !== pointer) return;
    appendPoint(event);
    pointer = null;
    review.disabled = points.length < 3;
    redraw();
  });
  canvas.addEventListener('pointercancel', event => { if (event.pointerId === pointer) restartOutline(); });
  find('crop-retry').addEventListener('click', restartOutline);
  review.addEventListener('click', () => {
    const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
    const left = Math.min(...xs), top = Math.min(...ys);
    const width = Math.max(...xs) - left, height = Math.max(...ys) - top;
    if (width < 12 || height < 12) { message('남길 부분을 조금 더 넓게 둘러 그려주세요.'); return; }
    const cropped = document.createElement('canvas');
    for (const side of [192, 160, 128]) {
      cropped.width = cropped.height = side;
      const layer = cropped.getContext('2d');
      const scale = side * .93 / Math.max(width, height);
      layer.save();
      layer.translate((side - width * scale) / 2, (side - height * scale) / 2);
      layer.scale(scale, scale);
      layer.translate(-left, -top);
      trace(layer, points);
      layer.closePath();
      layer.clip('evenodd');
      layer.drawImage(image, fit.x, fit.y, fit.width, fit.height);
      layer.restore();
      const pixels = layer.getImageData(0, 0, side, side).data;
      let visible = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] >= 32) visible++;
      if (visible < 24) { message('사진이 있는 부분을 다시 둘러 그려주세요.'); return; }
      output = cropped.toDataURL('image/png');
      if (output.startsWith('data:image/png;base64,') && output.length <= MAX_PHOTO_LENGTH) break;
      output = '';
    }
    if (!output) { message('사진을 저장할 수 없어요. 조금 작은 부분을 선택해 주세요.'); return; }
    message();
    preview.src = output;
    outline.hidden = true;
    result.hidden = false;
    find('crop-done').focus();
  });
  find('crop-back').addEventListener('click', () => {
    result.hidden = true;
    outline.hidden = false;
    review.focus();
  });
  find('crop-done').addEventListener('click', () => { if (output) { onDone(output); dialog.close(); } });
  find('crop-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', reset);
}
