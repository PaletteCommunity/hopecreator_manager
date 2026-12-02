const SCROLL_PIXELS_PER_SECOND = 58;
const DRAG_THRESHOLD = 6;

function createTrack(track, direction) {
  let cards = [];
  let copies = [];
  let start = 0;
  let cycle = 0;
  let step = 0;
  let savedOffset = 0;
  let offset = 0;
  let lastScrollLeft = null;
  let gesture = null;
  let ignoreClick = false;

  function wrap(offset) {
    return ((offset % cycle) + cycle) % cycle;
  }

  function shiftBy(pixels) {
    const current = track.scrollLeft;
    // Preserve fractional motion while picking up scrolling done by the browser.
    if (current !== lastScrollLeft) offset = current - start;
    offset = wrap(offset + pixels);
    track.scrollLeft = start + offset;
    lastScrollLeft = track.scrollLeft;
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
    lastScrollLeft = null;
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
    if (!event.isPrimary || event.button !== 0) return;
    if (!cycle && (event.pointerType === 'touch' || track.scrollWidth <= track.clientWidth + 2)) return;
    ignoreClick = false;
    gesture = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      dragging: false,
    };
  }

  function drag(event) {
    if (gesture?.pointerId !== event.pointerId) return;
    if (!gesture.dragging) {
      const distance = Math.abs(event.clientX - gesture.startX);
      if (distance < DRAG_THRESHOLD || distance <= Math.abs(event.clientY - gesture.startY)) return;
      gesture.dragging = true;
      ignoreClick = true;
      track.setPointerCapture(event.pointerId);
    }
    const delta = gesture.lastX - event.clientX;
    if (cycle) shiftBy(delta);
    else track.scrollLeft += delta;
    gesture.lastX = event.clientX;
  }

  function endDrag(event) {
    if (gesture?.pointerId !== event.pointerId) return;
    gesture = null;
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
  track.addEventListener('keydown', event => {
    if (!cycle || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    shiftBy(event.key === 'ArrowLeft' ? -step : step);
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
    },
    advance(pixels) {
      if (!cycle || !pixels) return;
      const focus = document.activeElement;
      if (track.contains(focus) && focus.matches(':focus-visible')) return;
      shiftBy(direction * pixels);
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
  let groupMode = false;

  function updatePlay() {
    const label = paused ? '카드 자동 재생' : '카드 일시 정지';
    play.dataset.playing = String(!paused);
    play.setAttribute('aria-label', label);
    play.title = label;
  }

  function layout() {
    if (board.hidden) return;
    if (groupMode) { controls.hidden = true; return; }
    controls.hidden = !tracks.map(track => track.layout()).includes(true);
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    const elapsed = lastTime ? Math.min(now - lastTime, 40) : 0;
    lastTime = now;
    if (paused || controls.hidden || document.hidden || document.querySelector('dialog[open]')) return;
    for (const track of tracks) track.advance(elapsed * SCROLL_PIXELS_PER_SECOND / 1000);
  }

  play.addEventListener('click', () => {
    paused = !paused;
    updatePlay();
  });
  reducedMotion.addEventListener('change', event => {
    if (event.matches) { paused = true; updatePlay(); }
  });
  const observer = new ResizeObserver(layout);
  for (const row of rows) observer.observe(row);
  updatePlay();

  return {
    replace(tiles, showGroup = false) {
      if (groupMode !== showGroup) for (const row of rows) row.scrollLeft = 0;
      groupMode = showGroup;
      board.classList.toggle('group-mode', groupMode);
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
