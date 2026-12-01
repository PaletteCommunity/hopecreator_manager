import * as islandApi from './api-client.js?v=mates-copy-1';
import { subscribeLive, liveConnected } from './live-client.js';
import { MATES, DEMOS } from './data.js';
import { UI, FIELDS, REACTIONS, PROFILE_LABELS } from './ui-config.js?v=career-copy-1';
import { MATE_ASSETS } from './mate-assets.js';
import { makeWalker, stepWorld } from './island-motion.js';
import { createImageSaver } from './image-save.js?v=career-copy-1';
import { createCardBoard } from './card-board.js';
import { advanceArrival } from './island-arrival.js?v=arrival-guide-1';
import { createOnboarding } from './onboarding.js?v=mates-copy-1';

const { apiFetch, isDeploymentPreview, isShared } = islandApi;
const $ = id => document.getElementById(id);
const el = (tag, cls, value) => { const node = document.createElement(tag); if (cls) node.className = cls; if (value !== undefined) node.textContent = value; return node; };
const cardBoardElement = $('card-board');
const cardBoard = cardBoardElement && createCardBoard(cardBoardElement);
const views = ['world', 'grid', 'concern'];
const concernBoard = $('concern-board'), concernNotes = $('concern-notes');
const SCOPE = `hc-pages-${new URL('../', import.meta.url).pathname}`;
const KEY = `${SCOPE}-draft`, OWN = `${SCOPE}-own`;
const GENERATION = `${SCOPE}-generation`;
const onboarding = createOnboarding($('onboarding-tip'), `${SCOPE}-onboarding`);
let welcomeReady = !isShared, browseTipPending = false;
const PENS = [
  ['#304b5a', '남색'], ['#ce754a', '주황'], ['#81a9be', '하늘색'], ['#8ba38a', '초록'],
  ['#bd8fa4', '분홍'], ['#ffffff', '흰색'], ['#f4bf23', '노란색'],
];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const state = { cards: [], mine: null, current: null, view: 'world', paused: reducedMotion.matches, mateId: '', aspirationMateId: '', pickerTarget: 'mateId', strokes: [], pen: PENS[0][0], width: .012, signedIn: false, preview: false };
const walkers = new Map();
let hasGallerySnapshot = false, nextArrivalSide = Math.random() < .5 ? -1 : 1;
const EXTRA_DEMO_NAMES = ['귤조각', '작은등대', '모래별', '종이비행', '동그란꿈', '봄빛연구소', '밤하늘공방', '단단한새싹', '반짝호기심', '바다우체국', '아침노을', '호두연필', '오렌지파도', '두둥실', '말랑도전', '초록노트', '자유로운점', '오늘의발견', '보통의용기', '고요한리듬', '해바라기씨', '조각구름', '소다상상', '반달책상', '지구산책자', '내일한모금', '노란단추', '우연한발명', '첫번째용기', '가벼운시작', '구르는사과', '꿈꾸는빈칸'];
const SAMPLE_CARDS = [...DEMOS, ...EXTRA_DEMO_NAMES.map((name, i) => ({ ...DEMOS[i % DEMOS.length], id: `demo-${String(i + DEMOS.length + 1).padStart(2, '0')}`, name, isDemo: true }))];
for (const [key, value] of Object.entries(UI.colors)) document.documentElement.style.setProperty(`--ui-${key}`, value);
function stored(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } }
function keep(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { toast('기기 저장 공간을 확인해 주세요.'); } }
function toast(message, duration = 3500) { const target = [...document.querySelectorAll('dialog[open]')].at(-1) || $('island-screen'); target.append($('toast')); $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => $('toast').hidden = true, duration); }
function notice(message) { $('connection-notice').textContent = message; $('connection-notice').hidden = !message; }
const mate = id => MATES.find(m => m.id === id);
const own = card => card && state.mine && card.id === state.mine.id;
function showDialog(node) { if (!node.open) node.showModal(); syncOnboarding(); }
function syncOnboarding() {
  if (document.querySelector('#profile-dialog[open], #image-save-dialog[open], #mate-dialog[open], #qr-dialog[open]')) return onboarding.show(null);
  const drawing = $('character-dialog'), editor = $('editor');
  if (!state.mine && drawing.open) return onboarding.show('drawing', drawing.querySelector('.dialog-header'));
  if (!state.mine && editor.open) {
    const step = !isComplete() ? 'fields' : state.strokes.length ? 'save' : 'character';
    return onboarding.show(step, editor.querySelector('.dialog-header'));
  }
  if (editor.open || drawing.open) return onboarding.show(null);
  if (browseTipPending) return onboarding.show('browse', $('island-screen'));
  onboarding.show(welcomeReady && !state.mine && state.view !== 'concern' ? 'welcome' : null, $('island-screen'));
}
function finishBrowseTip() {
  if (!browseTipPending) return;
  browseTipPending = false;
  onboarding.dismiss();
}
function drawStrokes(ctx, strokes, size, ox = 0, oy = 0) {
  ctx.save(); ctx.translate(ox, oy); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const stroke of strokes || []) {
    if (!stroke.points?.length) continue;
    ctx.fillStyle = ctx.strokeStyle = stroke.color; ctx.lineWidth = stroke.width * size; ctx.beginPath();
    const [x, y] = stroke.points[0];
    if (stroke.points.length === 1) { ctx.arc(x * size, y * size, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.moveTo(x * size, y * size); for (const p of stroke.points.slice(1)) ctx.lineTo(p[0] * size, p[1] * size); ctx.stroke(); }
  }
  ctx.restore();
}
function drawProfileStrokes(ctx, strokes, size, x = 0, y = 0) {
  let left = 1, top = 1, right = 0, bottom = 0;
  for (const stroke of strokes) {
    const radius = stroke.width / 2;
    for (const [px, py] of stroke.points || []) {
      left = Math.min(left, px - radius);
      right = Math.max(right, px + radius);
      top = Math.min(top, py - radius);
      bottom = Math.max(bottom, py + radius);
    }
  }
  if (right <= left || bottom <= top) return;
  const drawingSize = size * .94 / Math.max(.5, right - left, bottom - top);
  const drawingX = x + (size - (left + right) * drawingSize) / 2;
  const drawingY = y + (size - (top + bottom) * drawingSize) / 2;
  drawStrokes(ctx, strokes, drawingSize, drawingX, drawingY);
}
function portrait(card, forceMate = false, draw = drawStrokes) {
  const selected = mate(card.mateId); const out = el('span', 'mate-portrait');
  if (card.strokes?.length && !forceMate) {
    out.classList.add('drawn'); const canvas = document.createElement('canvas'); canvas.width = canvas.height = 300; draw(canvas.getContext('2d'), card.strokes, 300);
    const img = el('img'); img.alt = `${card.name || ''}의 캐릭터`; img.src = canvas.toDataURL(); out.append(img);
  } else if (selected) {
    const asset = MATE_ASSETS[selected.id];
    if (asset) {
      out.classList.add('official-mate'); const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', asset.viewBox.join(' ')); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', selected.name);
      const image = document.createElementNS('http://www.w3.org/2000/svg', 'image'); image.setAttribute('href', new URL(asset.file, import.meta.url).href); image.setAttribute('width', asset.width); image.setAttribute('height', asset.height); svg.append(image); out.append(svg);
    }
  }
  return out;
}
function cards() {
  const real = [...state.cards]; if (state.mine && !real.some(c => c.id === state.mine.id)) real.unshift(state.mine);
  real.sort((a, b) => Number(own(b)) - Number(own(a))); return real.length ? real : isShared ? [] : SAMPLE_CARDS;
}
const concernItems = new Map();

function makeConcernNote(reply, arriving) {
  const item = el('li', 'concern-note-item');
  const bottle = el('span', 'concern-bottle');
  bottle.setAttribute('aria-hidden', 'true');
  bottle.append(el('span', 'concern-bottle-cork'));
  item.append(el('p', 'concern-note', reply), bottle);
  if (arriving) {
    item.classList.add('is-arriving');
    const finish = event => {
      if (event.animationName !== 'hc-concern-arrive') return;
      item.classList.remove('is-arriving');
      item.removeEventListener('animationend', finish);
      item.removeEventListener('animationcancel', finish);
    };
    item.addEventListener('animationend', finish);
    item.addEventListener('animationcancel', finish);
  }
  return item;
}

function renderConcerns(profiles, animateNew) {
  const active = new Set();
  const added = [];
  for (const card of profiles) {
    const reply = typeof card.concern === 'string' ? card.concern.trim() : '';
    if (!reply) continue;
    active.add(card.id);
    const existing = concernItems.get(card.id);
    if (existing) {
      if (existing.firstElementChild.textContent !== reply) existing.firstElementChild.textContent = reply;
      continue;
    }
    const item = makeConcernNote(reply, animateNew && !state.paused && !reducedMotion.matches);
    concernItems.set(card.id, item);
    added.push({ item, time: card.createdAt || '', order: Math.random() });
  }
  for (const [id, item] of concernItems) {
    if (active.has(id)) continue;
    item.remove();
    concernItems.delete(id);
  }
  if (added.length) {
    added.sort(animateNew
      ? (first, second) => second.time.localeCompare(first.time)
      : (first, second) => first.order - second.order);
    concernNotes.prepend(...added.map(note => note.item));
  }
  $('concern-empty').hidden = concernItems.size > 0;
}

function renderGallery(animateNew = false) {
  const profiles = cards();
  const tiles = [];
  let arriving = 0;
  $('avatars').replaceChildren();
  $('empty-state').textContent = isShared && !profiles.length ? '아직 등록된 카드가 없습니다.' : '';
  for (const [index, card] of profiles.entries()) {
    const button = el('button', `avatar-button${own(card) ? ' mine' : ''}`); button.type = 'button'; button.setAttribute('aria-label', `${card.isDemo ? '예시 ' : ''}${card.name}의 카드 보기`);
    const art = el('span', 'avatar-art'); art.append(portrait(card)); const greeting = el('span', 'encounter-mark', '👋'); greeting.setAttribute('aria-hidden', 'true');
    const boat = el('span', 'avatar-boat'); boat.setAttribute('aria-hidden', 'true');
    button.append(art, boat, greeting, el('span', 'avatar-name', card.name)); button.addEventListener('click', () => openProfile(card)); $('avatars').append(button);
    const old = walkers.get(card.id); const walker = { ...(old || makeWalker(card.id, index, profiles.length, Math.random, UI.walking)), node: button, hover: false, focused: false };
    if (!old && animateNew && !card.isDemo && !state.paused && !reducedMotion.matches && (own(card) || (!document.hidden && state.view === 'world'))) {
      walker.arrival = { side: nextArrivalSide, elapsed: -Math.floor(arriving++ / 2) * .55, follow: !!own(card) };
      nextArrivalSide *= -1;
    }
    button.addEventListener('pointerenter', () => walker.hover = true); button.addEventListener('pointerleave', () => walker.hover = false); walkers.set(card.id, walker);
    const tile = el('button', 'mini-card'); tile.type = 'button'; tile.setAttribute('aria-label', `${card.isDemo ? '예시 ' : ''}${card.name}의 카드 보기`); tile.append(portrait(card), el('strong', '', card.name)); if (card.jobInterest) tile.append(el('p', 'mini-job', card.jobInterest)); tile.addEventListener('click', () => openProfile(card)); tiles.push(tile);
  }
  for (const id of walkers.keys()) if (!profiles.some(c => c.id === id)) walkers.delete(id);
  if (cardBoard) cardBoard.replace(tiles);
  else $('card-grid').replaceChildren(...tiles);
  renderConcerns(profiles, animateNew);
  renderView();
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); icon.classList.add('hud-icon'); icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('aria-hidden', 'true'); const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', 'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 5a3 3 0 1 0 6 0 3 3 0 0 0-6 0Zm-1 9h8v-1a4 4 0 0 0-8 0v1Z'); path.setAttribute('fill', 'currentColor'); icon.append(path); $('dock-button').replaceChildren(icon, el('span', 'caption', state.mine ? '내 카드' : '내 카드 만들기'));
}

function renderView() {
  const showWorld = state.view === 'world';
  const showCards = state.view === 'grid';
  const showConcerns = state.view === 'concern';
  $('world').hidden = !showWorld;
  if (cardBoard) cardBoard.setVisible(showCards);
  else $('card-grid').hidden = !showCards;
  concernBoard.hidden = !showConcerns;
  concernBoard.classList.toggle('paused', state.paused);
  $('empty-state').hidden = showConcerns || walkers.size > 0;
  $('motion-toggle').hidden = showCards;
  $('motion-toggle').textContent = state.paused ? '▷' : 'Ⅱ'; $('motion-toggle').setAttribute('aria-label', state.paused ? '움직임 켜기' : '움직임 멈추기'); $('motion-toggle').title = state.paused ? '움직임 켜기' : '움직임 멈추기'; $('motion-toggle').setAttribute('aria-pressed', String(state.paused));
  for (const view of views) { $(`${view}-view`).classList.toggle('selected', state.view === view); $(`${view}-view`).setAttribute('aria-pressed', String(state.view === view)); }
  $('world').classList.toggle('paused', state.paused);
}
let frame = 0, wasMoving = false;
function walk(time) {
  const elapsed = frame ? (time - frame) / 1000 : 0; frame = time;
  const delta = Math.min(elapsed, .05);
  const stage = $('island-stage'), world = $('world'), w = stage.clientWidth, h = stage.clientHeight;
  const moving = !state.paused && !document.hidden && state.view === 'world' && !document.querySelector('dialog[open]');
  const arrivalDelta = moving && wasMoving ? Math.min(elapsed, 1) : 0;
  wasMoving = moving;
  const crowd = [...walkers.values()];
  for (const a of crowd) {
    a.focused = document.activeElement === a.node;
    if (a.arrival && reducedMotion.matches) a.arrival = null;
  }
  stepWorld(crowd.filter(a => !a.arrival), delta, w, h, { active: moving, walking: UI.walking });
  const first = crowd[0]?.node; const anchorX = (first?.offsetWidth || 70) / 2, anchorY = first?.offsetHeight || 94;
  for (const a of crowd) {
    const active = moving && !a.hover && !a.focused;
    const entry = a.arrival && advanceArrival(a.arrival, arrivalDelta, a);
    if (!entry && a.arrival) a.arrival = null;
    const position = entry || a;
    const { x, y } = position;
    a.node.classList.toggle('is-sailing', entry?.sailing === true);
    a.node.classList.toggle('is-waiting-to-arrive', entry?.waiting === true);
    a.node.classList.toggle('is-hopping', active && !entry && a.play === 'hopping');
    a.node.classList.toggle('is-running', active && (entry?.walking || (!entry && a.play === 'running' && a.wait <= 0)));
    a.node.classList.toggle('is-dancing', active && !entry && a.play === 'dancing');
    a.node.classList.toggle('is-greeting', active && !entry && a.play === 'greeting');
    a.node.style.setProperty('--facing', entry ? -a.arrival.side : a.facing || 1);
    if (entry?.sailing) a.node.style.setProperty('--boat-facing', -a.arrival.side);
    a.node.style.transform = `translate(${(x * w - anchorX).toFixed(1)}px,${(y * h - anchorY).toFixed(1)}px)`; a.node.style.zIndex = String(Math.round(y * 100));
    if (entry && !entry.waiting && a.arrival.follow && moving && world.clientWidth < w) {
      const left = Math.max(0, Math.min(w - world.clientWidth, x * w - world.clientWidth * .5));
      const top = Math.max(0, Math.min(h - world.clientHeight, y * h - world.clientHeight * .58));
      const follow = Math.min(1, arrivalDelta * 10);
      world.scrollLeft += (left - world.scrollLeft) * follow;
      world.scrollTop += (top - world.scrollTop) * follow;
    }
  }
  requestAnimationFrame(walk);
}
const hadLegacyProfile = isShared && !!(stored(OWN) || stored(KEY));
let refreshSequence = 0, lastSharedRefresh = 0, liveRefreshTimer = null;
function applyIslandGeneration(generation, serverCard) {
  if (!isShared || !Number.isSafeInteger(generation)) return;
  const previous = stored(GENERATION);
  if (previous === generation) return;
  const staleLegacyProfile = previous === null && generation > 1 && !serverCard && hadLegacyProfile;
  if (previous !== null || staleLegacyProfile) {
    keep(KEY, null);
    keep(OWN, null);
    state.mine = null;
    browseTipPending = false;
    onboarding.reset();
    for (const id of ['character-dialog', 'mate-dialog', 'editor']) if ($(id).open) $(id).close();
  }
  keep(GENERATION, generation);
}
async function refresh() {
  const sequence = ++refreshSequence;
  try {
    const response = await apiFetch('/api/cards', { cache: 'no-store' }); if (!response.ok) throw Error(); const data = await response.json(); if (!Array.isArray(data.cards)) throw Error();
    if (sequence !== refreshSequence) return;
    lastSharedRefresh = Date.now();
    applyIslandGeneration(data.generation, data.mine);
    state.cards = data.cards.filter(c => typeof c.dopamine === 'string'); state.signedIn = !!data.signedIn; state.preview = !!data.preview;
    if (data.mine && typeof data.mine.dopamine === 'string') { state.mine = data.mine; keep(OWN, data.mine); }
    else if (!state.mine?.localOnly) { state.mine = null; keep(OWN, null); }
    if (isShared && state.current && !state.current.localOnly && !data.cards.some(c => c.id === state.current.id)) { closeProfile(); state.current = null; toast('삭제된 카드입니다.'); }
    if (isDeploymentPreview) notice('공유 기능 준비 중 · 이 기기에서만 테스트할 수 있습니다.');
    else notice(isShared ? '' : '기기별 테스트 · 다른 기기와 카드·반응은 공유되지 않습니다.');
    const key = JSON.stringify([state.cards, state.mine]); if (refresh.key !== key) { refresh.key = key; renderGallery(hasGallerySnapshot); }
    hasGallerySnapshot = true;
  } catch { notice('연결을 확인하지 못했습니다.'); }
  finally { if (sequence === refreshSequence) { welcomeReady = true; syncOnboarding(); } }
}

function currentDraft() { const d = { mateId: state.mateId, aspirationMateId: state.aspirationMateId, strokes: state.strokes }; for (const field of FIELDS) d[field.key] = $(field.id).value.trim(); return d; }
function isComplete() { return FIELDS.every(f => !f.required || $(f.id).value.trim()) && !!mate(state.mateId) && !!mate(state.aspirationMateId); }
function updateForm() {
  const complete = isComplete();
  $('photo-lock').hidden = complete;
  $('character-preview').classList.toggle('locked', !complete);
  $('character-preview').setAttribute('aria-label', complete ? '내 캐릭터 그리기' : '모든 칸 작성 후 캐릭터 그리기');

  const preview = portrait({ mateId: state.mateId || 'flame', strokes: state.strokes });
  preview.classList.toggle('preview-silhouette', state.strokes.length === 0);
  $('preview-art').replaceChildren(preview);
  $('choose-mate').textContent = mate(state.mateId) ? `${mate(state.mateId).name} · ${mate(state.mateId).value}` : '선택'; $('choose-aspiration').textContent = mate(state.aspirationMateId) ? `${mate(state.aspirationMateId).name} · ${mate(state.aspirationMateId).value}` : '선택';
  for (const field of FIELDS) {
    const input = $(field.id);
    const count = Array.from(input.value).length;
    const counter = document.querySelector(`[data-count-for="${field.id}"]`);
    if (counter) counter.textContent = `${count}/${field.max}`;
    input.setCustomValidity(count > field.max ? `${field.max}자 이내로 줄여 주세요.` : '');
  }
  keep(KEY, currentDraft());
  syncOnboarding();
}
function openEditor() {
  closeProfile(); const draft = stored(KEY) || state.mine || {}; for (const field of FIELDS) $(field.id).value = draft[field.key] || '';
  state.mateId = mate(draft.mateId) ? draft.mateId : ''; state.aspirationMateId = mate(draft.aspirationMateId) ? draft.aspirationMateId : ''; state.strokes = structuredClone(draft.strokes || []); $('form-error').hidden = true;
  updateForm(); redraw(); showDialog($('editor')); $('editor').scrollTop = 0;
}
function openPicker(target) {
  state.pickerTarget = target; $('mate-picker-title').textContent = target === 'mateId' ? '나를 대표하는 메이츠' : '되고 싶은 메이츠'; $('mate-options').replaceChildren();
  for (const item of MATES) { const b = el('button', `mate-option${state[target] === item.id ? ' selected' : ''}`); b.type = 'button'; b.append(portrait({ mateId: item.id }), el('strong', '', item.name), el('small', '', `#${item.value}`), el('p', 'mate-desc', item.desc)); b.setAttribute('aria-pressed', String(state[target] === item.id)); b.addEventListener('click', () => { state[target] = item.id; updateForm(); $('mate-dialog').close(); }); $('mate-options').append(b); }
  showDialog($('mate-dialog'));
}
function openDrawing() {
  if (!isComplete()) { const lock = $('character-preview'); lock.classList.remove('is-shaking'); void lock.offsetWidth; lock.classList.add('is-shaking'); setTimeout(() => lock.classList.remove('is-shaking'), 500); toast('모든 칸을 전부 채운 후 마지막에 내 캐릭터를 그려주세요!', 5000); return; }
  $('reference-mate').replaceChildren(portrait({ mateId: state.mateId }, true), el('strong', '', mate(state.mateId).name), el('span', '', mate(state.mateId).value)); redraw(); showDialog($('character-dialog'));
}
async function submit(event) {
  event.preventDefault(); if (!$('profile-form').reportValidity() || !isComplete()) { $('form-error').textContent = '필수 문항과 두 메이츠를 확인해 주세요.'; $('form-error').hidden = false; return; }
  const draft = currentDraft(), firstCard = !state.mine; $('submit-profile').disabled = true; $('submit-profile').textContent = '저장 중'; let saved = false;
  try { const response = await apiFetch('/api/cards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) }); const result = await response.json(); if (response.ok) { state.mine = result.card; saved = true; } else if (response.status !== 401 && response.status !== 503) { $('form-error').textContent = result.error || '입력 내용을 확인해 주세요.'; $('form-error').hidden = false; return; } }
  catch { /* The full draft remains on this device until a shared save succeeds. */ }
  finally { $('submit-profile').disabled = false; $('submit-profile').textContent = '저장'; }
  if (!saved) state.mine = { ...draft, id: state.mine?.id || `local-${crypto.randomUUID()}`, localOnly: true };
  browseTipPending ||= firstCard;
  refreshSequence++; keep(OWN, state.mine); keep(KEY, draft); $('editor').close(); renderGallery(true); openProfile(state.mine); toast(saved ? '저장했습니다.' : '이 기기에 임시 저장했습니다.');
  if (saved) await refresh(); else notice('공유 저장은 완료되지 않았습니다. 연결 후 다시 저장해 주세요.');
}

const canvas = $('drawing'), context = canvas.getContext('2d'); let pointer = null, activeStroke = null;
function redraw() { context.clearRect(0, 0, 600, 600); drawStrokes(context, state.strokes, 600); }
function point(event) { const r = canvas.getBoundingClientRect(); return [(event.clientX - r.left) / r.width, (event.clientY - r.top) / r.height].map(v => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000); }
canvas.addEventListener('pointerdown', e => { if (pointer !== null || !isComplete()) return; if (state.strokes.length >= 100 || state.strokes.reduce((n, s) => n + s.points.length, 0) >= 5900) return toast('그림이 복잡해졌어요. 일부를 지워주세요.'); e.preventDefault(); pointer = e.pointerId; canvas.setPointerCapture(pointer); activeStroke = { color: state.pen, width: state.width, points: [point(e)] }; state.strokes.push(activeStroke); redraw(); });
canvas.addEventListener('pointermove', e => { if (pointer !== e.pointerId || !activeStroke || activeStroke.points.length >= 600) return; const p = point(e), last = activeStroke.points.at(-1); if (Math.hypot(p[0] - last[0], p[1] - last[1]) < .002) return; if (state.strokes.reduce((n, s) => n + s.points.length, 0) < 6000) { activeStroke.points.push(p); redraw(); } });
function endStroke(e) { if (pointer !== e.pointerId) return; pointer = null; activeStroke = null; keep(KEY, currentDraft()); }
canvas.addEventListener('pointerup', endStroke); canvas.addEventListener('pointercancel', endStroke);
$('undo-drawing').addEventListener('click', () => { state.strokes.pop(); redraw(); updateForm(); }); $('clear-drawing').addEventListener('click', () => { state.strokes = []; redraw(); updateForm(); });
PENS.forEach(([color, label], i) => {
  const b = el('button', 'pen-color');
  b.type = 'button';
  b.classList.toggle('selected', i === 0);
  b.classList.toggle('is-white', color === '#ffffff');
  b.style.setProperty('--pen-color', color);
  b.setAttribute('aria-label', `${label} 펜`);
  b.setAttribute('aria-pressed', String(i === 0));
  b.addEventListener('click', () => {
    state.pen = color;
    for (const pen of $('pen-colors').children) {
      pen.classList.toggle('selected', pen === b);
      pen.setAttribute('aria-pressed', String(pen === b));
    }
  });
  $('pen-colors').append(b);
});
for (const [id, width] of [['thin-pen', .012], ['thick-pen', .07]]) $(id).addEventListener('click', () => { state.width = width; for (const other of ['thin-pen', 'thick-pen']) { $(other).classList.toggle('selected', other === id); $(other).setAttribute('aria-pressed', String(other === id)); } });

function profileBlock(parent, type, label, value, selected) {
  const block = el('section', `story-block ${type}`), top = el('div', 'story-top'); top.append(el('h3', 'story-label', label));
  block.id = `profile-story-${type}`;
  if (selected) { const tags = el('div', 'story-mates'), tag = el('span', 'mate-tag'), mini = el('span', 'mate-mini'); mini.append(portrait({ mateId: selected.id }, true)); tag.append(mini, el('span', '', `${selected.name} · #${selected.value}`)); tags.append(tag); top.append(tags); }
  block.append(top, el('p', 'story-text', value || '')); parent.append(block);
}
function storyPage(body) {
  return body.clientWidth ? Math.round(body.scrollLeft / body.clientWidth) : 0;
}
function markStoryPage(body) {
  const page = storyPage(body);
  Array.from(body.previousElementSibling.children).forEach((dot, index) => {
    if (index === page) dot.setAttribute('aria-current', 'true');
    else dot.removeAttribute('aria-current');
  });
}
function addStoryPager(container, body) {
  body.id = 'profile-story-pages';
  body.tabIndex = 0;
  body.setAttribute('role', 'group');
  body.setAttribute('aria-label', '자기소개 내용');
  const pager = el('div', 'story-pagination');
  pager.setAttribute('role', 'group');
  pager.setAttribute('aria-label', '내용 페이지 선택');
  const pages = Array.from(body.children);
  function goTo(index) {
    const page = Math.max(0, Math.min(pages.length - 1, index));
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    body.scrollTo({ left: page * body.clientWidth, behavior });
  }
  pages.forEach((panel, index) => {
    const dot = el('button', 'story-dot');
    dot.type = 'button';
    dot.setAttribute('aria-label', panel.querySelector('.story-label').textContent);
    dot.setAttribute('aria-controls', panel.id);
    dot.addEventListener('click', () => goTo(index));
    pager.append(dot);
  });
  body.addEventListener('scroll', () => markStoryPage(body), { passive: true });
  body.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    goTo(storyPage(body) + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  const stories = el('div', 'card-stories');
  stories.append(pager, body);
  container.append(stories);
  markStoryPage(body);
}
let profileFitFrame = 0;
function scheduleProfileFit() { cancelAnimationFrame(profileFitFrame); profileFitFrame = requestAnimationFrame(fitProfile); }
function fitProfile() {
  const dialog = $('profile-dialog'), node = $('profile-card'), viewport = $('profile-viewport'); if (!dialog.open) return;
  const variants = [[18,14,216],[18,12,196],[17,11,180],[16,10,166]];
  let fits = false;
  for (const [font, pad, size] of variants) {
    node.style.setProperty('--card-font-size', `${font}px`); node.style.setProperty('--card-pad', `${pad}px`); node.style.setProperty('--portrait-size', `${size}px`);
    if (node.offsetHeight <= viewport.clientHeight - 7) { fits = true; break; }
  }
  node.dataset.fit = fits ? 'screen' : 'scroll'; positionReactions();
}
function openProfile(card) {
  if (!own(card)) finishBrowseTip();
  stopReactions(); state.current = card; const current = mate(card.mateId), aspiration = mate(card.aspirationMateId), node = $('profile-card'); node.replaceChildren();
  const top = el('header', 'card-identity'), heading = el('div', 'identity-copy');
  const caption = el('div', 'identity-caption');
  const kind = card.isTest ? '테스트 카드' : card.isDemo ? '예시 카드' : own(card) ? card.localOnly ? '기기 임시 저장' : '내 카드' : '';
  $('profile-kind').textContent = kind;
  const job = el('p', 'identity-job', card.jobInterest || '');
  job.setAttribute('aria-label', `관심 직무 ${card.jobInterest || ''}`);
  caption.append(el('h2', '', card.name), job);
  heading.append(caption);
  if (card.dopamine?.trim()) {
    const dopamine = el('div', 'identity-dopamine');
    dopamine.append(el('h3', '', PROFILE_LABELS.dopamine), el('p', '', card.dopamine));
    heading.append(dopamine);
  }
  top.append(portrait(card, false, drawProfileStrokes), heading);
  node.append(top);
  const body = el('div', 'card-body');
  profileBlock(body, 'current', PROFILE_LABELS.experience, card.experience, current);
  profileBlock(body, 'aspiration', PROFILE_LABELS.aspiration, card.attempts, aspiration);
  profileBlock(body, 'concern', PROFILE_LABELS.concern, card.concern);
  addStoryPager(node, body);
  $('profile-actions').hidden = !own(card);
  $('reaction-stage').replaceChildren();
  showDialog($('profile-dialog'));
  $('profile-viewport').scrollTop = 0;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    node.animate?.([
      { opacity: .3, transform: 'translateY(18px) rotate(-2deg) scale(.97)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 250, easing: 'cubic-bezier(.2,.8,.25,1)' });
  }
  scheduleProfileFit(); document.fonts.ready.then(scheduleProfileFit); startReactions(card);
}
function closeProfile() { if ($('profile-dialog').open) $('profile-dialog').close(); stopReactions(); }
const imageSaveDialog = $('image-save-dialog');
const showImageSaver = imageSaveDialog && createImageSaver(imageSaveDialog, { mates: MATES, assets: MATE_ASSETS, drawStrokes: drawProfileStrokes }, toast);
function saveImage() {
  const card = state.current;
  if (!own(card)) return;
  if (!showImageSaver) return toast('페이지를 새로고침한 뒤 다시 시도해 주세요.');
  return showImageSaver(card, $('save-image'), () => state.current === card && $('profile-dialog').open);
}

let reactionTimer = null, reactionCursor = 'latest', reactionBusy = false, reactionGeneration = 0;
const reactionSeen = new Set();
function stopReactions() { clearInterval(reactionTimer); reactionTimer = null; reactionGeneration++; }
function floatReaction(event) {
  if (event.id) { if (reactionSeen.has(event.id)) return; reactionSeen.add(event.id); if (reactionSeen.size > 500) reactionSeen.delete(reactionSeen.values().next().value); }
  if (!state.current || !REACTIONS[event.type]) return; positionReactions(); const bubble = el('div', 'reaction-float'); bubble.style.left = `${10 + Math.random() * 65}%`; bubble.append(portrait(event.actor), el('span', 'reaction-icon', REACTIONS[event.type]), el('span', 'reaction-name', event.actor.name)); $('reaction-stage').append(bubble); setTimeout(() => bubble.remove(), 4200);
}
function positionReactions() { const viewport = $('profile-viewport'); $('reaction-stage').style.top = `${viewport.offsetTop}px`; $('reaction-stage').style.height = `${viewport.clientHeight}px`; }
async function pollReactions(generation = reactionGeneration) {
  if (!state.current || state.current.isDemo || state.current.localOnly || !document.querySelector('#profile-dialog[open]') || document.hidden) return;
  const id = state.current.id;
  try { const response = await apiFetch(`/api/reactions?cardId=${encodeURIComponent(id)}&after=${reactionCursor}`, { cache: 'no-store' }); if (!response.ok) return; const data = await response.json(); if (generation !== reactionGeneration || state.current?.id !== id) return; reactionCursor = data.cursor; for (const event of data.events || []) floatReaction(event); } catch { /* A later poll can recover transient connection failures. */ }
}
function startReactions(card) { reactionCursor = 'latest'; reactionSeen.clear(); const generation = reactionGeneration; pollReactions(generation); if (!card.isDemo && !card.localOnly) reactionTimer = setInterval(() => { if (!liveConnected()) pollReactions(generation); }, UI.reactionRefreshMs); }
async function sendReaction(type) {
  if (reactionBusy || !state.current) return;
  if (!state.mine) return toast('내 캐릭터 카드를 먼저 만들어 주세요.');
  if (state.current.isDemo || state.current.localOnly || state.preview) { floatReaction({ type, actor: state.mine }); return; }
  reactionBusy = true;
  try { const response = await apiFetch('/api/reactions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cardId: state.current.id, type }) }); if (response.ok) { if (!liveConnected()) await pollReactions(); } else if (response.status === 429) toast('잠시 후 다시 눌러주세요.'); else toast('반응을 보내지 못했습니다.'); } catch { toast('연결을 확인해 주세요.'); } finally { setTimeout(() => reactionBusy = false, 800); }
}

for (const field of FIELDS) { $(field.id).maxLength = field.max; $(field.id).required = field.required; }
$('profile-form').addEventListener('input', updateForm); $('profile-form').addEventListener('submit', submit);
$('choose-mate').addEventListener('click', () => openPicker('mateId')); $('choose-aspiration').addEventListener('click', () => openPicker('aspirationMateId')); $('mate-close').addEventListener('click', () => $('mate-dialog').close());
$('character-preview').addEventListener('click', openDrawing); for (const id of ['character-close', 'character-done']) $(id).addEventListener('click', () => { updateForm(); $('character-dialog').close(); });
document.querySelector('.close-editor').addEventListener('click', () => $('editor').close()); $('close-profile').addEventListener('click', closeProfile); $('profile-dialog').addEventListener('close', stopReactions);
$('dock-button').addEventListener('click', () => state.mine ? openProfile(state.mine) : openEditor()); $('edit-profile').addEventListener('click', openEditor); $('save-image').addEventListener('click', saveImage);
$('profile-viewport').addEventListener('scroll', positionReactions, { passive: true }); new ResizeObserver(scheduleProfileFit).observe($('profile-viewport')); window.addEventListener('resize', scheduleProfileFit); window.visualViewport?.addEventListener('resize', scheduleProfileFit); document.fonts.addEventListener('loadingdone', scheduleProfileFit);
for (const view of views) {
  $(`${view}-view`).addEventListener('click', () => {
    finishBrowseTip();
    state.view = view;
    renderView();
    syncOnboarding();
  });
}
$('motion-toggle').addEventListener('click', () => { state.paused = !state.paused; renderView(); });
$('qr-open').addEventListener('click', () => showDialog($('qr-dialog'))); $('qr-close').addEventListener('click', () => $('qr-dialog').close());
for (const button of document.querySelectorAll('[data-reaction]')) button.addEventListener('click', () => sendReaction(button.dataset.reaction));
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click', event => { if (event.target !== dialog) return; const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); });
  dialog.addEventListener('close', syncOnboarding);
}
for (const event of ['pointerdown', 'wheel', 'keydown']) $('world').addEventListener(event, () => {
  for (const walker of walkers.values()) if (walker.arrival) walker.arrival.follow = false;
});
state.mine = isShared ? null : stored(OWN); renderGallery(); syncOnboarding(); refresh(); requestAnimationFrame(walk); requestAnimationFrame(() => { const world = $('world'), stage = $('island-stage'); world.scrollLeft = (stage.clientWidth - world.clientWidth) / 2; world.scrollTop = Math.max(0, stage.clientHeight * .64 - world.clientHeight * .58); });
subscribeLive(event => {
  if (event.kind === 'reaction') {
    if (state.current?.id === event.cardId && $('profile-dialog').open && !document.hidden) { if (reactionCursor !== 'latest') reactionCursor = Math.max(Number(reactionCursor), Number(event.event.id) || 0); floatReaction(event.event); }
  } else if (!document.querySelector('#editor[open]')) {
    clearTimeout(liveRefreshTimer); liveRefreshTimer = setTimeout(refresh, 150);
    if (event.kind === 'ready' && state.current) pollReactions();
  }
});
setInterval(() => { if (!document.hidden && !document.querySelector('#editor[open]') && (!liveConnected() || Date.now() - lastSharedRefresh > 300000)) refresh(); }, UI.sharedCardRefreshMs);
$('editor').addEventListener('close', () => { if (isShared) refresh(); });
window.addEventListener('focus', refresh);

