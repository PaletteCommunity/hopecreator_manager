const SCROLL_PIXELS_PER_SECOND = 58;
const SWIPE_PAUSE_MS = 1800;
const DRAG_THRESHOLD = 6;

function createTrack(track, direction) {
  let cards = [];
  let copies = [];
  let start = 0;
  let cycle = 0;
  let step = 0;
  let savedOffset = 0;
  let autoOffset = null;
  let holdUntil = 0;
  let gesture = null;
  let ignoreClick = false;

  function wrap(offset) {
    return ((offset % cycle) + cycle) % cycle;
  }

  function hold() {
    autoOffset = null;
    holdUntil = performance.now() + SWIPE_PAUSE_MS;
  }

  // Repeated cards open the same profile but stay out of the keyboard order.
  function copyCard(card) {
    const copy = card.cloneNode(true);
    copy.tabIndex = -1;
    copy.setAttribute('aria-hidden', 'true');
    copy.addEventListener('mousedown', event => event.preventDefault());
    copy.addEventListener('click', () => card.click());
    return copy;
  }

  function rememberOffset() {
    if (track.clientWidth && cycle) savedOffset = wrap(track.scrollLeft - start);
  }

  function layout() {
    rememberOffset();
    for (const copy of copies) copy.remove();
    copies = [];
    autoOffset = null;
    const [first, second] = cards;
    if (!second || track.scrollWidth - track.clientWidth <= 2) {
      start = cycle = step = savedOffset = 0;
      track.scrollLeft = 0;
      return false;
    }

    step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    const buffer = Math.min(cards.length, Math.ceil(track.clientWidth / step) + 1);
    const before = cards.slice(-buffer).map(copyCard);
    const after = cards.slice(0, buffer).map(copyCard);
    copies = [...before, ...after];
    track.prepend(...before);
    track.append(...after);
    const firstLeft = first.getBoundingClientRect().left;
    start = firstLeft - before[0].getBoundingClientRect().left;
    cycle = after[0].getBoundingClientRect().left - firstLeft;
    track.scrollLeft = start + wrap(savedOffset);
    return true;
  }

  function beginDrag(event) {
    if (!cycle || !event.isPrimary || event.button !== 0) return;
    ignoreClick = false;
    gesture = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offset: track.scrollLeft - start,
      dragging: false,
    };
    hold();
  }

  function drag(event) {
    if (!cycle || gesture?.pointerId !== event.pointerId) return;
    const distance = event.clientX - gesture.x;
    if (!gesture.dragging) {
      if (Math.abs(distance) < DRAG_THRESHOLD || Math.abs(distance) <= Math.abs(event.clientY - gesture.y)) return;
      gesture.dragging = true;
      ignoreClick = true;
      track.setPointerCapture(event.pointerId);
    }
    track.scrollLeft = start + wrap(gesture.offset - distance);
  }

  function endDrag(event) {
    if (gesture?.pointerId !== event.pointerId) return;
    gesture = null;
    hold();
  }

  track.addEventListener('pointerdown', beginDrag, { passive: true });
  window.addEventListener('pointermove', drag, { passive: true });
  window.addEventListener('pointerup', endDrag, { passive: true });
  window.addEventListener('pointercancel', endDrag, { passive: true });
  track.addEventListener('lostpointercapture', event => {
    if (event.target === track) endDrag(event);
  }, { passive: true });
  track.addEventListener('dragstart', event => event.preventDefault());
  track.addEventListener('click', event => {
    if (!ignoreClick || !event.detail) return;
    ignoreClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true });
  track.addEventListener('wheel', hold, { passive: true });
  track.addEventListener('scroll', () => {
    if (performance.now() < holdUntil) hold();
  }, { passive: true });
  track.addEventListener('focusin', () => { autoOffset = null; });
  track.addEventListener('keydown', event => {
    if (!cycle || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    hold();
    const position = start + wrap(track.scrollLeft - start);
    if (Math.abs(position - track.scrollLeft) >= 1) track.scrollLeft = position;
    const delta = event.key === 'ArrowLeft' ? -step : step;
    track.scrollTo({ left: position + delta, behavior: 'instant' });
  });

  return {
    layout,
    replace(tiles) {
      rememberOffset();
      cards = tiles;
      copies = [];
      cycle = 0;
      track.replaceChildren(...tiles);
    },
    stop() {
      rememberOffset();
      cycle = 0;
      gesture = null;
      autoOffset = null;
    },
    resume() {
      holdUntil = 0;
      autoOffset = null;
    },
    advance(pixels, now) {
      if (!cycle || gesture || now < holdUntil || !pixels) return;
      const focus = document.activeElement;
      if (track.contains(focus) && focus.matches(':focus-visible')) return;
      autoOffset = wrap((autoOffset ?? (track.scrollLeft - start)) + direction * pixels);
      track.scrollLeft = start + autoOffset;
    },
  };
}

export function createCardBoard(board) {
  const rows = Array.from(board.querySelectorAll('.card-board-track'));
  const tracks = rows.map((row, index) => createTrack(row, index === 0 ? 1 : -1));
  const controls = board.querySelector('.card-board-controls');
  const play = board.querySelector('#card-board-play');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reducedMotion.matches;
  let frame = 0;
  let lastTime = 0;

  function updatePlay() {
    const label = paused ? '카드 자동 재생' : '카드 일시 정지';
    play.dataset.playing = String(!paused);
    play.setAttribute('aria-label', label);
    play.title = label;
  }

  function layout() {
    if (!board.hidden) controls.hidden = !tracks.map(track => track.layout()).includes(true);
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    const elapsed = lastTime ? Math.min(now - lastTime, 40) : 0;
    lastTime = now;
    if (paused || controls.hidden || document.hidden || document.querySelector('dialog[open]')) return;
    for (const track of tracks) track.advance(elapsed * SCROLL_PIXELS_PER_SECOND / 1000, now);
  }

  play.addEventListener('click', () => {
    paused = !paused;
    if (!paused) for (const track of tracks) track.resume();
    updatePlay();
  });
  reducedMotion.addEventListener('change', event => {
    if (event.matches) { paused = true; updatePlay(); }
  });
  const observer = new ResizeObserver(layout);
  for (const row of rows) observer.observe(row);
  updatePlay();

  return {
    replace(tiles) {
      tracks.forEach((track, index) => track.replace(tiles.filter((_, position) => position % tracks.length === index)));
      layout();
    },
    setVisible(visible) {
      if (visible === !board.hidden) return;
      if (visible) {
        board.hidden = false;
        layout();
        lastTime = 0;
        frame = requestAnimationFrame(animate);
      } else {
        cancelAnimationFrame(frame);
        for (const track of tracks) track.stop();
        board.hidden = true;
      }
    },
  };
}
