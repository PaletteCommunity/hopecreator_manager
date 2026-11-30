const SCROLL_PIXELS_PER_SECOND = 58;
const SWIPE_PAUSE_MS = 1800;

export function createCardBoard(board) {
  const track = board.querySelector('#card-grid');
  const controls = board.querySelector('.card-board-controls');
  const previous = board.querySelector('#card-board-previous');
  const next = board.querySelector('#card-board-next');
  const play = board.querySelector('#card-board-play');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let columns = [];
  let copies = [];
  let paused = reducedMotion.matches;
  let holdUntil = 0;
  let touching = false;
  let frame = 0;
  let lastTime = 0;
  let fractionalPixels = 0;
  let start = 0;
  let cycle = 0;
  let step = 0;
  let savedOffset = 0;

  function updatePlay() {
    play.textContent = paused ? '자동 재생' : '일시 정지';
  }

  function hold() {
    holdUntil = performance.now() + SWIPE_PAUSE_MS;
  }

  function wrap(offset) {
    return ((offset % cycle) + cycle) % cycle;
  }

  // Only the original cards are in the keyboard order and accessibility tree.
  function copyColumn(column) {
    const copy = column.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    for (const [index, tile] of Array.from(copy.children).entries()) {
      tile.tabIndex = -1;
      tile.addEventListener('click', () => column.children[index].click());
    }
    return copy;
  }

  function rememberOffset() {
    if (!board.hidden && cycle) savedOffset = wrap(track.scrollLeft - start);
  }

  function layout() {
    if (board.hidden) return;
    for (const copy of copies) copy.remove();
    copies = [];
    const [first, second] = columns;
    controls.hidden = !second || track.scrollWidth - track.clientWidth <= 2;
    if (controls.hidden) {
      start = cycle = step = savedOffset = 0;
      track.scrollLeft = 0;
      return;
    }

    step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    const buffer = Math.min(columns.length, Math.ceil(track.clientWidth / step) + 1);
    const before = columns.slice(-buffer).map(copyColumn);
    const after = columns.slice(0, buffer).map(copyColumn);
    copies = [...before, ...after];
    track.prepend(...before);
    track.append(...after);
    const firstLeft = first.getBoundingClientRect().left;
    start = firstLeft - before[0].getBoundingClientRect().left;
    cycle = after[0].getBoundingClientRect().left - firstLeft;
    track.scrollLeft = start + wrap(savedOffset);
  }

  function move(direction) {
    if (!cycle) return;
    const position = start + wrap(track.scrollLeft - start);
    if (Math.abs(position - track.scrollLeft) >= 1) track.scrollLeft = position;
    track.scrollTo({ left: position + direction * step, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    const elapsed = lastTime ? Math.min(now - lastTime, 40) : 0;
    lastTime = now;
    if (!cycle || paused || touching || now < holdUntil || document.hidden || document.querySelector('dialog[open]')) return;
    const focus = document.activeElement;
    if (track.contains(focus) && focus.matches(':focus-visible')) return;

    fractionalPixels += elapsed * SCROLL_PIXELS_PER_SECOND / 1000;
    const pixels = Math.floor(fractionalPixels);
    if (!pixels) return;
    fractionalPixels -= pixels;
    track.scrollLeft = start + wrap(track.scrollLeft - start + pixels);
  }

  previous.addEventListener('click', () => { hold(); move(-1); });
  next.addEventListener('click', () => { hold(); move(1); });
  play.addEventListener('click', () => {
    paused = !paused;
    if (!paused) holdUntil = 0;
    updatePlay();
  });
  reducedMotion.addEventListener('change', event => {
    if (event.matches) { paused = true; updatePlay(); }
  });
  function release() {
    if (!touching) return;
    touching = false;
    hold();
  }
  track.addEventListener('pointerdown', () => { touching = true; hold(); }, { passive: true });
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  track.addEventListener('wheel', hold, { passive: true });
  track.addEventListener('scroll', () => {
    if (performance.now() < holdUntil) hold();
  }, { passive: true });
  track.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    hold();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  new ResizeObserver(() => { rememberOffset(); layout(); }).observe(track);
  updatePlay();

  return {
    replace(tiles) {
      rememberOffset();
      columns = [];
      for (let index = 0; index < tiles.length; index += 2) {
        const column = document.createElement('div');
        column.className = 'card-board-column';
        column.append(...tiles.slice(index, index + 2));
        columns.push(column);
      }
      copies = [];
      track.replaceChildren(...columns);
      layout();
    },
    setVisible(visible) {
      if (visible === !board.hidden) return;
      rememberOffset();
      board.hidden = !visible;
      if (visible) {
        layout();
        lastTime = 0;
        frame = requestAnimationFrame(animate);
      } else {
        cancelAnimationFrame(frame);
        touching = false;
      }
    },
  };
}
