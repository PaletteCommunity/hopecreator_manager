import * as islandApi from './api-client.js?v=trait-questions-2';
import { subscribeLive, liveConnected } from './live-client.js?v=career-2027-1';
import { DEMOS } from './data.js';
import { UI, FIELDS, REACTIONS } from './ui-config.js?v=career-2027-1';
import { CARD_VERSION, GROUPS, isGroup, PROFILE_TRAITS, TRAIT_MAX, TRAITS_VERSION, profileSections, profileTraitValues } from './profile-contract.js?v=card-export-marks-2';
import { createPhotoCropper } from './photo-crop.js';
import { drawAvatarSilhouette, drawFallbackAvatar } from './avatar-art.js?v=eyes-avatar-1';
import { createConcernNotes } from './concern-notes.js';
import { makeWalker, stepWorld } from './island-motion.js';
import { createImageSaver } from './image-save.js?v=card-export-marks-2';
import { createCardBoard } from './card-board.js?v=career-2027-1';
import { advanceArrival } from './island-arrival.js?v=arrival-guide-1';
import { createOnboarding } from './onboarding.js?v=guide-headings-1';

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
const onboarding = createOnboarding($('onboarding-tip'), `${SCOPE}-onboarding-v2`);
let welcomeReady = !isShared, browseTipPending = false;
const PENS = [
  ['#304b5a', '남색'], ['#ce754a', '주황'], ['#81a9be', '하늘색'], ['#8ba38a', '초록'],
  ['#bd8fa4', '분홍'], ['#ffffff', '흰색'], ['#f4bf23', '노란색'],
];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const state = { cards: [], mine: null, current: null, view: 'world', paused: reducedMotion.matches, strokes: [], avatarPhoto: '', groupOnly: false, pen: PENS[0][0], width: .012, signedIn: false, preview: false };
const walkers = new Map();
let hasGallerySnapshot = false, nextArrivalSide = Math.random() < .5 ? -1 : 1;
const EXTRA_DEMO_NAMES = ['귤조각', '작은등대', '모래별', '종이비행', '동그란꿈', '봄빛연구소', '밤하늘공방', '단단한새싹', '반짝호기심', '바다우체국', '아침노을', '호두연필', '오렌지파도', '두둥실', '말랑도전', '초록노트', '자유로운점', '오늘의발견', '보통의용기', '고요한리듬', '해바라기씨', '조각구름', '소다상상', '반달책상', '지구산책자', '내일한모금', '노란단추', '우연한발명', '첫번째용기', '가벼운시작', '구르는사과', '꿈꾸는빈칸'];
const SAMPLE_CARDS = [...DEMOS, ...EXTRA_DEMO_NAMES.map((name, i) => ({ ...DEMOS[i % DEMOS.length], id: `demo-${String(i + DEMOS.length + 1).padStart(2, '0')}`, name, isDemo: true }))];
for (const [key, value] of Object.entries(UI.colors)) document.documentElement.style.setProperty(`--ui-${key}`, value);
function stored(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } }
function keep(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { toast('기기 저장 공간을 확인해 주세요.'); } }
function toast(message, duration = 3500) { const target = [...document.querySelectorAll('dialog[open]')].at(-1) || $('island-screen'); target.append($('toast')); $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => $('toast').hidden = true, duration); }
function notice(message) { $('connection-notice').textContent = message; $('connection-notice').hidden = !message; }
const own = card => card && state.mine && card.id === state.mine.id;
function showDialog(node) { if (!node.open) node.showModal(); syncOnboarding(); }
function syncOnboarding() {
  if ($('image-save-dialog').open || $('qr-dialog').open) return onboarding.show(null);
  if ($('profile-dialog').open) {
    const step = own(state.current) ? 'cardReady' : 'otherCard';
    return onboarding.show(browseTipPending ? step : null, $('profile-dialog').querySelector('.profile-controls'));
  }
  const needsCard = !state.mine || state.mine.localOnly;
  for (const [id, step] of [['photo-dialog', 'photo'], ['character-dialog', 'drawing'], ['character-mode-dialog', 'choose']]) {
    const dialog = $(id);
    if (dialog.open) return onboarding.show(needsCard ? step : null, dialog.querySelector('.dialog-header'));
  }
  const editor = $('editor');
  if (editor.open) {
    const step = !isComplete() ? 'fields' : hasAvatar() ? 'save' : 'character';
    return onboarding.show(needsCard ? step : null, editor.querySelector('.dialog-header'));
  }
  const island = $('island-screen');
  if (browseTipPending) return onboarding.show(state.view === 'concern' ? 'concerns' : 'browse', island);
  onboarding.show(welcomeReady && !state.mine && state.view !== 'concern' ? 'welcome' : null, island);
}
function finishBrowseTip() {
  if (!browseTipPending) return;
  browseTipPending = false;
  onboarding.dismiss();
}
function traitValueText(trait, value) {
  if (value === TRAIT_MAX / 2) return '가운데';
  const side = value < TRAIT_MAX / 2 ? trait.left : trait.right;
  return value === 0 || value === TRAIT_MAX ? side : side + ' 쪽';
}

function traitRow(trait, titleTag) {
  const row = el('div', 'trait-row');
  const title = el(titleTag, 'trait-title', trait.title);
  const ends = el('div', 'trait-ends');
  ends.append(el('span', '', trait.left), el('span', '', trait.right));
  const rail = el('div', 'trait-rail');
  const track = el('div', 'trait-track');
  track.setAttribute('aria-hidden', 'true');
  for (let step = 0; step <= TRAIT_MAX; step++) {
    const tick = el('span', 'trait-tick');
    tick.style.left = `${step / TRAIT_MAX * 100}%`;
    track.append(tick);
  }
  rail.append(track);
  row.append(title, ends, rail);
  return { row, title, ends, rail, track };
}

function showTraitValue(track, value) {
  track.style.setProperty('--trait-progress', `${value / TRAIT_MAX * 100}%`);
  Array.from(track.children).forEach((tick, step) => {
    tick.classList.toggle('is-filled', step <= value);
    tick.classList.toggle('is-selected', step === value);
  });
}

const traitInputs = PROFILE_TRAITS.map((trait, index) => {
  const { row, title, ends, rail, track } = traitRow(trait, 'label');
  row.classList.add('resume-section');
  title.classList.add('resume-prompt');
  title.append('...');
  const range = el('input', 'trait-range');
  range.id = 'trait-range-' + index;
  range.type = 'range';
  range.min = '0';
  range.max = String(TRAIT_MAX);
  range.step = '1';
  range.value = String(TRAIT_MAX / 2);
  title.htmlFor = range.id;
  ends.id = 'trait-ends-' + index;
  range.setAttribute('aria-describedby', ends.id);
  rail.append(range);
  $('trait-fields').append(row);
  return { range, track };
});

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
function portrait(card, draw = drawStrokes) {
  const out = el('span', 'mate-portrait drawn');
  const img = el('img');
  img.alt = card.name ? card.name + '의 캐릭터' : '';
  if (card.avatarPhoto) img.src = card.avatarPhoto;
  else {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 300;
    const ctx = canvas.getContext('2d');
    if (card.strokes?.length) draw(ctx, card.strokes, 300);
    else if (card.id || card.name) drawFallbackAvatar(ctx, card, 300);
    else drawAvatarSilhouette(ctx, 300);
    img.src = canvas.toDataURL();
  }
  out.append(img);
  return out;
}

function cards() {
  const real = state.cards.filter(card => card.id !== state.mine?.id);
  if (state.mine) real.unshift(state.mine);
  return real.length ? real : isShared ? [] : SAMPLE_CARDS;
}

const concerns = createConcernNotes({
  list: concernNotes, empty: $('concern-empty'), apiFetch, getMine: () => state.mine,
  motionOff: () => reducedMotion.matches || state.paused, toast,
});

function renderCardBoard(profiles = cards()) {
  const group = state.mine?.group;
  if (!isGroup(group)) state.groupOnly = false;
  const filtered = state.groupOnly ? profiles.filter(card => card.group === group) : profiles;
  const tiles = filtered.map(card => {
    const button = el('button', 'mini-card');
    button.type = 'button';
    button.setAttribute('aria-label', card.name + '의 카드 보기');
    button.append(portrait(card), el('strong', '', card.name));
    if (card.jobInterest) button.append(el('p', 'mini-job', card.jobInterest));
    button.addEventListener('click', () => openProfile(card));
    return button;
  });
  $('my-group-view').textContent = state.groupOnly ? '전체 보기' : '우리 조 보기';
  $('my-group-view').setAttribute('aria-pressed', String(state.groupOnly));
  const empty = $('card-group-empty');
  empty.textContent = '우리 조에 올라온 카드가 없어요.';
  empty.hidden = !state.groupOnly || !!tiles.length;
  cardBoard.replace(tiles, state.groupOnly);
}

function renderGallery(animateNew = false) {
  const profiles = cards();
  let arriving = 0;
  $('avatars').replaceChildren();
  $('empty-state').textContent = isShared && !profiles.length ? '아직 등록된 카드가 없습니다.' : '';
  for (const [index, card] of profiles.entries()) {
    const button = el('button', `avatar-button${own(card) ? ' mine' : ''}`); button.type = 'button'; button.setAttribute('aria-label', `${card.isDemo ? '예시 ' : ''}${card.name}의 카드 보기`);
    if (isGroup(card.group)) { button.classList.add('has-group'); button.style.setProperty('--team-badge', GROUPS[card.group]); }
    const art = el('span', 'avatar-art'); art.append(portrait(card)); const greeting = el('span', 'encounter-mark', '👋'); greeting.setAttribute('aria-hidden', 'true');
    const boat = el('span', 'avatar-boat'); boat.setAttribute('aria-hidden', 'true');
    button.append(art, boat, greeting, el('span', 'avatar-name', card.name)); button.addEventListener('click', () => openProfile(card)); $('avatars').append(button);
    const old = walkers.get(card.id); const walker = { ...(old || makeWalker(card.id, index, profiles.length, Math.random, UI.walking)), node: button, hover: false, focused: false };
    if (!old && animateNew && !card.isDemo && !state.paused && !reducedMotion.matches && (own(card) || (!document.hidden && state.view === 'world'))) {
      walker.arrival = { side: nextArrivalSide, elapsed: -Math.floor(arriving++ / 2) * .55, follow: !!own(card) };
      nextArrivalSide *= -1;
    }
    button.addEventListener('pointerenter', () => walker.hover = true); button.addEventListener('pointerleave', () => walker.hover = false); walkers.set(card.id, walker);
  }
  for (const id of walkers.keys()) if (!profiles.some(c => c.id === id)) walkers.delete(id);
  renderCardBoard(profiles);
  concerns.replace(profiles, animateNew);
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
  concerns.setVisible(showConcerns);
  concernBoard.classList.toggle('paused', state.paused);
  $('empty-state').hidden = showConcerns || walkers.size > 0;
  $('motion-toggle').hidden = showCards;
  $('qr-open').hidden = !showWorld;
  $('my-group-view').hidden = !showCards;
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
    for (const id of ['photo-dialog', 'character-dialog', 'character-mode-dialog', 'editor']) if ($(id).open) $(id).close();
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

let editorVersion = '';
function hasAvatar() { return Boolean(state.avatarPhoto || state.strokes.length); }
function currentDraft() {
  const draft = { profileVersion: CARD_VERSION, group: $('group-input').value, strokes: state.strokes, avatarPhoto: state.avatarPhoto, baseUpdatedAt: editorVersion };
  draft.traits = traitInputs.map(({ range }) => range.valueAsNumber);
  draft.traitsVersion = TRAITS_VERSION;
  for (const field of FIELDS) draft[field.key] = $(field.id).value.trim();
  return draft;
}
function isComplete() {
  return isGroup($('group-input').value) && FIELDS.every(field => !field.required || $(field.id).value.trim());
}
let previewPhoto, previewStrokes;
function updateForm() {
  $('character-preview').setAttribute('aria-label', hasAvatar() ? '내 캐릭터 바꾸기' : '내 캐릭터 만들기');
  if (previewPhoto !== state.avatarPhoto || previewStrokes !== state.strokes) {
    $('preview-art').replaceChildren(portrait({ avatarPhoto: state.avatarPhoto, strokes: state.strokes }));
    previewPhoto = state.avatarPhoto;
    previewStrokes = state.strokes;
  }
  for (const field of FIELDS) {
    const input = $(field.id);
    const count = Array.from(input.value).length;
    const counter = document.querySelector('[data-count-for="' + field.id + '"]');
    if (counter) counter.textContent = count + '/' + field.max;
    input.setCustomValidity(count > field.max ? field.max + '자 이내로 줄여 주세요.' : '');
  }
  traitInputs.forEach(({ range, track }, index) => {
    const value = range.valueAsNumber;
    range.setAttribute('aria-valuetext', traitValueText(PROFILE_TRAITS[index], value));
    showTraitValue(track, value);
  });
  keep(KEY, currentDraft());
  syncOnboarding();
}

function openEditor() {
  closeProfile();
  const draft = stored(KEY) || state.mine || {};
  editorVersion = state.mine?.updatedAt || '';
  for (const field of FIELDS) $(field.id).value = draft[field.key] || '';
  const group = state.mine && draft.baseUpdatedAt !== editorVersion ? state.mine.group : draft.group;
  $('group-input').value = isGroup(group) ? group : '';
  const traits = profileTraitValues(draft) ?? profileTraitValues(state.mine) ?? [];
  traitInputs.forEach(({ range }, index) => { range.value = traits[index] ?? TRAIT_MAX / 2; });
  state.strokes = structuredClone(draft.strokes || []);
  state.avatarPhoto = draft.avatarPhoto || '';
  $('form-error').hidden = true;
  updateForm();
  showDialog($('editor'));
  $('editor').scrollTop = 0;
}

function openCharacterPicker() {
  showDialog($('character-mode-dialog'));
}

function openDrawing() {
  drawingStrokes = structuredClone(state.strokes);
  redraw();
  $('character-mode-dialog').close();
  showDialog($('character-dialog'));
}

async function submit(event) {
  event.preventDefault();
  if (!$('profile-form').reportValidity() || !isComplete()) return;
  if (!hasAvatar()) { toast('내 캐릭터를 먼저 만들어 주세요.'); openCharacterPicker(); return; }
  const draft = currentDraft(), firstCard = !state.mine || state.mine.localOnly; $('submit-profile').disabled = true; $('submit-profile').textContent = '저장 중'; let saved = false;
  try { const response = await apiFetch('/api/cards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) }); const result = await response.json(); if (response.ok) { state.mine = result.card; saved = true; } else if (response.status !== 401 && response.status !== 503) { $('form-error').textContent = result.error || '입력 내용을 확인해 주세요.'; $('form-error').hidden = false; if (response.status === 409) refresh(); return; } }
  catch { /* The full draft remains on this device until a shared save succeeds. */ }
  finally { $('submit-profile').disabled = false; $('submit-profile').textContent = '저장'; }
  if (!saved) state.mine = { ...draft, id: state.mine?.id || `local-${crypto.randomUUID()}`, localOnly: true };
  browseTipPending ||= saved && firstCard;
  refreshSequence++; keep(OWN, state.mine); keep(KEY, { ...draft, baseUpdatedAt: state.mine.updatedAt || editorVersion }); $('editor').close(); renderGallery(true); openProfile(state.mine); toast(saved ? '저장했습니다.' : '이 기기에 임시 저장했습니다.');
  if (saved) await refresh(); else notice('공유 저장은 완료되지 않았습니다. 연결 후 다시 저장해 주세요.');
}

const canvas = $('drawing'), context = canvas.getContext('2d'); let pointer = null, activeStroke = null, drawingStrokes = [];
function redraw() { context.clearRect(0, 0, 600, 600); drawStrokes(context, drawingStrokes, 600); }
function point(event) { const r = canvas.getBoundingClientRect(); return [(event.clientX - r.left) / r.width, (event.clientY - r.top) / r.height].map(v => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000); }
canvas.addEventListener('pointerdown', e => { if (pointer !== null || !e.isPrimary || e.button !== 0) return; if (drawingStrokes.length >= 100 || drawingStrokes.reduce((n, s) => n + s.points.length, 0) >= 5900) return toast('그림이 복잡해졌어요. 일부를 지워주세요.'); e.preventDefault(); pointer = e.pointerId; canvas.setPointerCapture(pointer); activeStroke = { color: state.pen, width: state.width, points: [point(e)] }; drawingStrokes.push(activeStroke); redraw(); });
canvas.addEventListener('pointermove', e => { if (pointer !== e.pointerId || !activeStroke || activeStroke.points.length >= 600) return; const p = point(e), last = activeStroke.points.at(-1); if (Math.hypot(p[0] - last[0], p[1] - last[1]) < .002) return; if (drawingStrokes.reduce((n, s) => n + s.points.length, 0) < 6000) { activeStroke.points.push(p); redraw(); } });
function endStroke(e) { if (pointer !== e.pointerId) return; pointer = null; activeStroke = null; }
canvas.addEventListener('pointerup', endStroke); canvas.addEventListener('pointercancel', endStroke); canvas.addEventListener('lostpointercapture', endStroke);
$('undo-drawing').addEventListener('click', () => { drawingStrokes.pop(); redraw(); }); $('clear-drawing').addEventListener('click', () => { drawingStrokes = []; redraw(); });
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

function profileBlock(parent, type, label, value) {
  const block = el('section', `story-block ${type}`);
  block.append(el('h3', 'story-label', label), el('p', 'story-text', value));
  parent.append(block);
}

function makeProfileFront(card) {
  const front = el('section', 'card-face card-front');
  front.id = 'profile-front';
  front.setAttribute('aria-label', '카드 앞면');
  const header = el('header', 'face-heading');
  header.append(el('h2', 'face-name', card.name), el('p', 'face-job', card.jobInterest || ''));
  const scene = el('div', 'face-scene');
  scene.append(portrait(card, drawProfileStrokes));
  const traits = el('section', 'face-traits');
  const values = profileTraitValues(card);
  if (!values) traits.append(el('p', 'trait-state', '미입력'));
  const list = el('div', 'trait-list');
  PROFILE_TRAITS.forEach((trait, index) => {
    const { row, rail, track } = traitRow(trait, 'h3');
    const value = values?.[index];
    rail.setAttribute('role', 'img');
    rail.setAttribute('aria-label', value === undefined ? '미입력' : traitValueText(trait, value));
    if (value !== undefined) showTraitValue(track, value);
    list.append(row);
  });
  traits.append(list);
  front.append(header, scene, traits);
  return front;
}

function makeProfileBack(card) {
  const back = el('section', 'card-face card-back');
  back.id = 'profile-back';
  back.setAttribute('aria-label', '카드 뒷면');
  const header = el('header', 'back-head');
  const identity = el('div', 'back-identity');
  const caption = el('div', 'back-caption');
  caption.append(el('h2', 'face-name', card.name), el('p', 'face-job', card.jobInterest || ''));
  identity.append(caption, portrait(card, drawProfileStrokes));
  header.append(identity);
  const body = el('div', 'card-body');
  for (const { kind, label, value } of profileSections(card)) {
    profileBlock(kind === 'dopamine' ? header : body, kind, label, value);
  }
  back.append(header, body);
  return back;
}

let profileMotion;
function animateProfile(keyframes, duration, easing) {
  profileMotion?.cancel();
  if (!reducedMotion.matches) {
    profileMotion = $('profile-card').animate?.(keyframes, { duration, easing });
  }
}

function setProfileFace(back, animate = false) {
  $('profile-front').hidden = back;
  $('profile-back').hidden = !back;
  const turn = $('profile-turn');
  turn.setAttribute('aria-label', back ? '앞면 보기' : '뒷면 보기');
  $('profile-viewport').setAttribute('aria-label', back ? '카드 뒷면' : '카드 앞면');
  $('profile-viewport').scrollTop = 0;
  if (animate) {
    animateProfile([
      { opacity: .35, transform: `perspective(900px) rotateY(${back ? 17 : -17}deg) scale(.98)` },
      { opacity: 1, transform: 'none' },
    ], 220, 'ease-out');
  }
  positionReactions();
}

function flipProfile() {
  const front = $('profile-front');
  if (front && $('profile-dialog').open) setProfileFace(!front.hidden, true);
}

function openProfile(card) {
  const isOwnCard = own(card);
  stopReactions();
  state.current = card;
  const kind = card.isTest ? '테스트 카드' : card.isDemo ? '예시 카드' : isOwnCard ? card.localOnly ? '기기 임시 저장' : '내 카드' : '';
  $('profile-kind').textContent = kind;
  $('profile-card').replaceChildren(makeProfileFront(card), makeProfileBack(card));
  $('profile-actions').hidden = !isOwnCard;
  $('reaction-buttons').hidden = isOwnCard;
  $('reaction-stage').replaceChildren();
  showDialog($('profile-dialog'));
  setProfileFace(false);
  animateProfile([
    { opacity: .3, transform: 'translateY(18px) rotate(-2deg) scale(.97)' },
    { opacity: 1, transform: 'none' },
  ], 250, 'cubic-bezier(.2,.8,.25,1)');
  startReactions(card);
}
function closeProfile() { if ($('profile-dialog').open) $('profile-dialog').close(); stopReactions(); }
const imageSaveDialog = $('image-save-dialog');
const showImageSaver = imageSaveDialog && createImageSaver(imageSaveDialog, toast);
function saveImage() {
  const card = state.current;
  if (!own(card)) return;
  if (!showImageSaver) return toast('페이지를 새로고침한 뒤 다시 시도해 주세요.');
  return showImageSaver(card, $('profile-card'), $('save-image'), () => state.current === card && $('profile-dialog').open);
}

let reactionTimer = null, reactionCursor = 'latest', reactionBusy = false, reactionGeneration = 0;
const reactionSeen = new Set();
function stopReactions() { clearInterval(reactionTimer); reactionTimer = null; reactionGeneration++; }
function floatReaction(event) {
  if (event.id) { if (reactionSeen.has(event.id)) return; reactionSeen.add(event.id); if (reactionSeen.size > 500) reactionSeen.delete(reactionSeen.values().next().value); }
  if (!state.current || !REACTIONS[event.type]) return; positionReactions(); const bubble = el('div', 'reaction-float'); bubble.style.left = `${10 + Math.random() * 65}%`; bubble.append(portrait(state.cards.find(card => card.id === event.actor.id) || event.actor), el('span', 'reaction-icon', REACTIONS[event.type]), el('span', 'reaction-name', event.actor.name)); $('reaction-stage').append(bubble); setTimeout(() => bubble.remove(), 4200);
}
function positionReactions() { const viewport = $('profile-viewport'); $('reaction-stage').style.top = `${viewport.offsetTop}px`; $('reaction-stage').style.height = `${viewport.clientHeight}px`; }
async function pollReactions(generation = reactionGeneration) {
  if (!state.current || state.current.isDemo || state.current.localOnly || !document.querySelector('#profile-dialog[open]') || document.hidden) return;
  const id = state.current.id;
  try { const response = await apiFetch(`/api/reactions?cardId=${encodeURIComponent(id)}&after=${reactionCursor}`, { cache: 'no-store' }); if (!response.ok) return; const data = await response.json(); if (generation !== reactionGeneration || state.current?.id !== id) return; reactionCursor = data.cursor; for (const event of data.events || []) floatReaction(event); } catch { /* A later poll can recover transient connection failures. */ }
}
function startReactions(card) { reactionCursor = 'latest'; reactionSeen.clear(); const generation = reactionGeneration; pollReactions(generation); if (!card.isDemo && !card.localOnly) reactionTimer = setInterval(() => { if (!liveConnected()) pollReactions(generation); }, UI.reactionRefreshMs); }
async function sendReaction(type) {
  if (reactionBusy || !state.current || own(state.current)) return;
  if (!state.mine) return toast('내 캐릭터 카드를 먼저 만들어 주세요.');
  if (state.current.isDemo || state.current.localOnly || state.preview) { floatReaction({ type, actor: state.mine }); return; }
  reactionBusy = true;
  try { const response = await apiFetch('/api/reactions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cardId: state.current.id, type }) }); if (response.ok) { if (!liveConnected()) await pollReactions(); } else if (response.status === 429) toast('잠시 후 다시 눌러주세요.'); else toast('반응을 보내지 못했습니다.'); } catch { toast('연결을 확인해 주세요.'); } finally { setTimeout(() => reactionBusy = false, 800); }
}

for (const field of FIELDS) { $(field.id).maxLength = field.max; $(field.id).required = field.required; }
$('profile-form').addEventListener('input', updateForm); $('profile-form').addEventListener('submit', submit);
for (const [value, label] of [['', '조를 선택해 주세요'], ...Object.keys(GROUPS).map(value => [value, value + '조'])]) {
  const option = el('option', '', label);
  option.value = value;
  $('group-input').append(option);
}
$('group-input').addEventListener('change', updateForm);
$('my-group-view').addEventListener('click', () => {
  if (!isGroup(state.mine?.group)) { toast('내 카드에서 조를 먼저 선택해 주세요.'); return; }
  state.groupOnly = !state.groupOnly;
  renderCardBoard();
});
$('character-preview').addEventListener('click', openCharacterPicker);
$('character-mode-close').addEventListener('click', () => $('character-mode-dialog').close());
$('choose-drawing').addEventListener('click', openDrawing);
$('choose-photo').addEventListener('click', () => {
  $('character-mode-dialog').close();
  showDialog($('photo-dialog'));
});
$('character-close').addEventListener('click', () => $('character-dialog').close());
$('character-done').addEventListener('click', () => {
  if (!drawingStrokes.length) { toast('캐릭터를 하나 그려 주세요.'); return; }
  state.strokes = drawingStrokes;
  state.avatarPhoto = '';
  $('character-dialog').close();
  updateForm();
});
createPhotoCropper($('photo-dialog'), avatarPhoto => {
  state.strokes = [];
  state.avatarPhoto = avatarPhoto;
  updateForm();
});
document.querySelector('.close-editor').addEventListener('click', () => $('editor').close()); $('close-profile').addEventListener('click', closeProfile); $('profile-dialog').addEventListener('close', stopReactions);
$('dock-button').addEventListener('click', () => state.mine ? openProfile(state.mine) : openEditor()); $('edit-profile').addEventListener('click', openEditor); $('save-image').addEventListener('click', saveImage);
$('profile-turn').addEventListener('click', flipProfile);
$('profile-card').addEventListener('click', () => { if (getSelection()?.isCollapsed !== false) flipProfile(); });
$('profile-viewport').addEventListener('scroll', positionReactions, { passive: true });
new ResizeObserver(positionReactions).observe($('profile-viewport'));
window.visualViewport?.addEventListener('resize', positionReactions);
for (const view of views) {
  $(`${view}-view`).addEventListener('click', () => {
    if (state.view === 'concern' && view !== 'concern') finishBrowseTip();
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
  if (event.kind === 'concerns') { concerns.schedule(); return; }
  if (event.kind === 'ready' || event.kind === 'cards') concerns.schedule();
  if (event.kind === 'reaction') {
    if (state.current?.id === event.cardId && $('profile-dialog').open && !document.hidden) { if (reactionCursor !== 'latest') reactionCursor = Math.max(Number(reactionCursor), Number(event.event.id) || 0); floatReaction(event.event); }
  } else if (!document.querySelector('#editor[open]')) {
    clearTimeout(liveRefreshTimer); liveRefreshTimer = setTimeout(refresh, 150);
    if (event.kind === 'ready' && state.current) pollReactions();
  }
});
setInterval(() => { if (!document.hidden && !document.querySelector('#editor[open]') && (!liveConnected() || Date.now() - lastSharedRefresh > 300000)) { refresh(); concerns.schedule(); } }, UI.sharedCardRefreshMs);
$('editor').addEventListener('close', () => { if (isShared) refresh(); });
window.addEventListener('focus', refresh);

