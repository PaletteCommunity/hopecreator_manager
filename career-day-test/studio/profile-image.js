const TARGET_WIDTH = 1080;
const MAX_CANVAS_SIDE = 4096;
const MAX_CANVAS_PIXELS = 4_000_000;
const EXPORT_BRANDS = [
  ['footer-hope-studio.png', '스마일게이트 희망스튜디오'],
  ['footer-palette.png', '팔레트'],
];

async function addBrandFooter(face) {
  const doc = face.ownerDocument;
  const footer = doc.createElement('footer');
  footer.className = 'png-brand-footer';
  face.append(footer);
  await Promise.all(EXPORT_BRANDS.map(async ([file, alt]) => {
    const logo = doc.createElement('img');
    logo.alt = alt;
    logo.src = new URL('./assets/' + file, import.meta.url).href;
    footer.append(logo);
    try { await logo.decode(); } catch { logo.remove(); }
  }));
  if (!footer.childElementCount) footer.remove();
}

async function loadCapture() {
  // The pinned browser build is loaded only when a participant saves a card.
  await import('./vendor/html2canvas-1.4.1.min.js');
  if (typeof globalThis.html2canvas !== 'function') throw Error('Card capture is unavailable');
  return globalThis.html2canvas;
}

async function captureFace(render, card, face, width) {
  const head = card.ownerDocument.head;
  const options = {
    backgroundColor: null,
    logging: false,
    imageTimeout: 8000,
    ignoreElements: element => element !== head && !head.contains(element) &&
      !element.contains(card) && !card.contains(element),
    async onclone(doc, clone) {
      const dialog = doc.getElementById('profile-dialog');
      const viewport = doc.getElementById('profile-viewport');
      Object.assign(dialog.style, {
        position: 'absolute', inset: '0 auto auto 0', margin: '0', border: '0', padding: '0',
        width: width + 'px', maxWidth: 'none', maxHeight: 'none', overflow: 'visible',
      });
      Object.assign(viewport.style, {
        flex: 'none', padding: '0', overflow: 'visible', borderRadius: '0',
      });
      Object.assign(clone.style, {
        width: width + 'px', boxSizing: 'border-box', transform: 'none', opacity: '1',
      });
      doc.getElementById('profile-front').hidden = face !== 'front';
      doc.getElementById('profile-back').hidden = face !== 'back';
      const currentFace = doc.getElementById('profile-' + face);
      if (face === 'back') await addBrandFooter(currentFace);
      // The hidden face can need its font for the first time in the cloned document.
      if (doc.fonts) {
        const paragraphs = Array.from(currentFace.querySelectorAll('.story-text'), p => p.textContent).join(' ');
        await doc.fonts.load('700 15px HCAnswerRound', paragraphs || '자기소개').catch(() => {});
        await doc.fonts.ready;
      }
      const height = clone.offsetHeight;
      if (!height) throw Error('Card face is not laid out');
      options.scale = Math.min(3, TARGET_WIDTH / width, MAX_CANVAS_SIDE / height,
        Math.sqrt(MAX_CANVAS_PIXELS / (width * height)));
    },
  };
  return render(card, options);
}

export async function createProfileImages(card) {
  const width = card.offsetWidth;
  if (!width) throw Error('Open the card before saving it');
  const render = await loadCapture();
  if (document.fonts) await document.fonts.ready;
  const front = await captureFace(render, card, 'front', width);
  const back = await captureFace(render, card, 'back', width);
  return { front, back };
}
