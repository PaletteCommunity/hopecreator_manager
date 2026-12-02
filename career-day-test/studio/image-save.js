import { createProfileImages } from './profile-image.js?v=card-faces-1';

async function pngBlob(canvas) {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (blob) return blob;
  }
  const data = canvas.toDataURL('image/png');
  if (!data.startsWith('data:image/png;base64,')) throw Error('PNG could not be created');
  const bytes = Uint8Array.from(atob(data.split(',')[1]), c => c.charCodeAt(0));
  return new Blob([bytes], { type: 'image/png' });
}

const FACE_LABELS = { front: '앞면', back: '뒷면' };

export function createImageSaver(dialog, renderOptions, toast) {
  const preview = dialog.querySelector('#image-save-preview');
  const buttons = Array.from(dialog.querySelectorAll('[data-image-face]'));
  const downloads = Array.from(dialog.querySelectorAll('[data-download-face]'));
  const share = dialog.querySelector('#image-save-share');
  const status = dialog.querySelector('#image-save-status');
  const urls = new Map();
  let files = [];
  let preparing = false;
  let generation = 0;

  function selectFace(face) {
    if (!urls.has(face)) return;
    preview.src = urls.get(face);
    preview.alt = '카드 ' + FACE_LABELS[face] + ' 이미지';
    preview.parentElement.scrollTop = 0;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.imageFace === face)));
  }

  function releaseImages() {
    for (const url of urls.values()) setTimeout(() => URL.revokeObjectURL(url), 60000);
    urls.clear();
    files = [];
    preview.removeAttribute('src');
    for (const download of downloads) download.removeAttribute('href');
  }

  for (const button of buttons) button.addEventListener('click', () => selectFace(button.dataset.imageFace));
  dialog.querySelector('#image-save-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    releaseImages();
    status.textContent = '';
    generation++;
  });

  share.addEventListener('click', () => {
    if (!files.length) return;
    status.textContent = '';
    const attempt = generation;
    const fallback = () => {
      if (!dialog.open || attempt !== generation) return;
      status.textContent = '공유 메뉴를 열지 못했습니다. 앞면과 뒷면 PNG를 각각 저장해 주세요.';
    };
    try {
      // Both files already exist when the share menu opens from the tap.
      const result = navigator.share({ files });
      if (!result) fallback();
      else result.catch(error => { if (error.name !== 'AbortError') fallback(); });
    } catch {
      fallback();
    }
  });

  return async function showImages(card, button, shouldOpen) {
    if (preparing || dialog.open) return;
    preparing = true;
    button.disabled = true;
    button.textContent = '이미지 준비 중';
    try {
      const { front, back } = await createProfileImages(card, renderOptions);
      const pngs = await Promise.all([pngBlob(front), pngBlob(back)]);
      if (!shouldOpen()) return;

      const name = card.name.replace(/[^\p{L}\p{N}_ -]/gu, '').trim();
      const prefix = name ? `HC_${name}_자기소개카드` : 'HC_자기소개카드';
      downloads.forEach((download, index) => {
        const face = download.dataset.downloadFace;
        const url = URL.createObjectURL(pngs[index]);
        urls.set(face, url);
        download.href = url;
        download.download = `${prefix}_${FACE_LABELS[face]}.png`;
      });
      selectFace('front');
      share.hidden = true;
      try {
        if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
          files = downloads.map((download, index) => new File([pngs[index]], download.download, { type: 'image/png' }));
          share.hidden = !navigator.canShare({ files });
        }
      } catch {
        files = [];
      }
      dialog.showModal();
    } catch {
      releaseImages();
      if (shouldOpen()) toast('카드 이미지를 만들지 못했습니다. 다시 시도해 주세요.');
    } finally {
      preparing = false;
      button.disabled = false;
      button.textContent = '이미지 저장';
    }
  };
}
