import { API_BASE } from './server-config.js';
import { GROUPS, CARD_VERSION, QUESTIONS, LEGACY_LABELS, profileSections, isGroup } from './profile-contract.js';
import { drawFallbackAvatar } from './avatar-art.js';
import { subscribeLive, liveConnected } from './live-client.js?v=career-2027-1';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const node = document.createElement(tag); if (cls) node.className = cls; if (text !== undefined) node.textContent = text; return node; };
let csrf = '', snapshot = null, pending = null, groupCard = null, busy = false, refreshing = false, authenticated = false;
function message(id, text = '') { $(id).textContent = text; $(id).hidden = !text; }
function status(text) { message('admin-status', text); clearTimeout(status.timer); status.timer = setTimeout(() => message('admin-status'), 4500); }
function showLogin() {
  authenticated = false; csrf = ''; snapshot = null; pending = groupCard = null;
  $('management').hidden = true; $('login-panel').hidden = false; $('admin-cards').replaceChildren(); $('detail-content').replaceChildren(); $('detail-name').textContent = '';
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
}
async function request(route, { method = 'GET', data } = {}) {
  const response = await fetch(route, { method, credentials: 'same-origin', cache: 'no-store', headers: { ...(data ? { 'Content-Type': 'application/json' } : {}), ...(method !== 'GET' && csrf ? { 'X-HC-CSRF': csrf } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}), signal: AbortSignal.timeout(15000) });
  const result = await response.json();
  if (!response.ok) { if (response.status === 401 && route !== '/api/admin/login') { showLogin(); message('login-error', '로그인이 만료됐습니다. 다시 로그인해 주세요.'); } const error = Error(result.error || '요청을 처리하지 못했습니다.'); error.status = response.status; throw error; }
  return result;
}
function portrait(card) {
  const box = el('div', 'portrait');
  if (card.avatarPhoto) {
    const image = el('img'); image.alt = card.name + '의 캐릭터'; image.src = card.avatarPhoto; box.append(image);
  } else if (card.strokes?.length) {
    const canvas = el('canvas'); canvas.width = canvas.height = 252; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', `${card.name}의 캐릭터`); const ctx = canvas.getContext('2d'); ctx.lineCap = ctx.lineJoin = 'round';
    for (const stroke of card.strokes) { ctx.strokeStyle = ctx.fillStyle = stroke.color; ctx.lineWidth = stroke.width * 252; ctx.beginPath(); const [x, y] = stroke.points[0]; if (stroke.points.length === 1) { ctx.arc(x * 252, y * 252, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill(); } else { ctx.moveTo(x * 252, y * 252); for (const [px, py] of stroke.points.slice(1)) ctx.lineTo(px * 252, py * 252); ctx.stroke(); } }
    box.append(canvas);
  } else {
    const canvas = el('canvas'); canvas.width = canvas.height = 252;
    drawFallbackAvatar(canvas.getContext('2d'), card, 252); box.append(canvas);
  }
  return box;
}
function details(card) {
  $('detail-name').textContent = card.name; const content = $('detail-content'); content.replaceChildren(portrait(card), el('p', 'job', card.jobInterest));
  const labels = card.profileVersion === CARD_VERSION ? QUESTIONS : LEGACY_LABELS;
  for (const { label, value } of [{ label: labels.dopamine, value: card.dopamine }, ...profileSections(card)]) {
    const section = el('section'); section.append(el('h3', '', label), el('p', '', value)); content.append(section);
  }
  $('detail-dialog').showModal();
}
function render() {
  $('card-count').textContent = `등록된 캐릭터 ${snapshot.cards.length}개`; $('empty-message').hidden = snapshot.cards.length !== 0; $('delete-all-button').disabled = snapshot.cards.length === 0;
  const fragment = document.createDocumentFragment();
  const votes = new Map((snapshot.concernVotes || []).map(vote => [vote.cardId, vote.count]));
  const eligible = snapshot.cards.filter(card => !card.isTest && !card.isDemo && card.concern?.trim());
  const top = eligible.reduce((max, card) => Math.max(max, votes.get(card.id) || 0), 0);
  message('concern-leader', top ? '고민 최다 공감 ' + top + '개 · ' + eligible.filter(card => votes.get(card.id) === top).map(card => card.name).join(', ') : '');
  for (const card of snapshot.cards) {
    const tile = el('article', 'admin-card'), actions = el('div', 'card-actions'); const view = el('button', '', '카드 보기'), remove = el('button', 'danger-outline', '삭제'); view.type = remove.type = 'button';
    const edit = el('button', '', '조 변경'); edit.type = 'button'; edit.setAttribute('aria-label', card.name + ' 조 변경');
    edit.addEventListener('click', () => openGroup(card));
    view.addEventListener('click', () => details(card)); remove.setAttribute('aria-label', `${card.name} 캐릭터 삭제`); remove.addEventListener('click', () => confirm(card)); actions.append(view, edit, remove);
    const updated = new Date(card.updatedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const group = isGroup(card.group) ? card.group + '조' : '조 미지정';
    tile.append(portrait(card), el('h2', '', card.name), el('p', 'job', card.jobInterest),
      el('p', 'updated', group + ' · 고민 공감 ' + (votes.get(card.id) || 0) + '개'), el('p', 'updated', `${updated} 수정`), actions);
    fragment.append(tile);
  }
  $('admin-cards').replaceChildren(fragment); $('last-refresh').textContent = `${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} 확인`;
}
function openGroup(card) {
  if (!authenticated || busy) return;
  groupCard = card;
  $('group-title').textContent = card.name + ' 조 변경';
  $('admin-group').value = isGroup(card.group) ? card.group : '';
  message('group-error');
  $('group-dialog').showModal();
}
for (const [value, label] of [['', '조 미지정'], ...Object.keys(GROUPS).map(value => [value, value + '조'])]) {
  const option = el('option', '', label); option.value = value; $('admin-group').append(option);
}
$('group-cancel').addEventListener('click', () => { if (!busy) $('group-dialog').close(); });
$('group-dialog').addEventListener('cancel', event => { if (busy) event.preventDefault(); });
$('group-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!groupCard || busy) return;
  const card = groupCard;
  busy = true; $('group-save').disabled = $('group-cancel').disabled = true;
  try {
    await request('/api/admin/cards/' + encodeURIComponent(card.id), { method: 'PATCH',
      data: { updatedAt: card.updatedAt, group: $('admin-group').value } });
    $('group-dialog').close();
    status('조를 변경했습니다.');
    await refresh();
  } catch (error) {
    if (authenticated && error.status === 409) {
      $('group-dialog').close();
      await refresh(); message('management-error', error.message);
    } else if (authenticated) message('group-error', error.message);
  } finally {
    busy = false; $('group-save').disabled = $('group-cancel').disabled = false;
  }
});
async function refresh() {
  if (refreshing || !authenticated) return;
  refreshing = true; $('refresh-button').disabled = true;
  try { const data = await request('/api/admin/cards'); if (!authenticated) return; snapshot = data; render(); message('management-error'); }
  catch (error) { if (authenticated) message('management-error', error.message || '연결을 확인해 주세요.'); }
  finally { refreshing = false; $('refresh-button').disabled = false; }
}
function confirm(card = null) {
  if (!snapshot || busy) return;
  pending = card ? { card } : { revision: snapshot.revision, generation: snapshot.generation, count: snapshot.cards.length };
  $('delete-title').textContent = card ? '캐릭터 삭제' : '전체 삭제';
  $('delete-description').textContent = card ? `‘${card.name}’ 캐릭터와 소개 카드, 이 캐릭터가 주고받은 반응을 삭제합니다.\n삭제한 내용은 되돌릴 수 없습니다.` : `등록된 캐릭터 ${pending.count}개와 모든 소개 카드·반응을 삭제합니다.\n삭제한 내용은 되돌릴 수 없습니다.`;
  $('confirmation-field').hidden = !!card; $('delete-confirmation').value = ''; $('delete-confirmation').required = !card; $('confirm-delete').textContent = card ? '삭제' : '전체 삭제'; $('confirm-delete').disabled = !card; message('delete-error'); $('delete-dialog').showModal();
}
$('delete-confirmation').addEventListener('input', () => $('confirm-delete').disabled = $('delete-confirmation').value !== '전체 삭제');
$('cancel-delete').addEventListener('click', () => { if (!busy) $('delete-dialog').close(); });
$('delete-dialog').addEventListener('cancel', event => { if (busy) event.preventDefault(); });
$('delete-form').addEventListener('submit', async event => {
  event.preventDefault(); if (busy || !pending) return;
  if (!pending.card && $('delete-confirmation').value !== '전체 삭제') return;
  const target = pending; busy = true; $('confirm-delete').disabled = $('cancel-delete').disabled = true; $('confirm-delete').textContent = '삭제 중';
  try {
    await request(target.card ? `/api/admin/cards/${encodeURIComponent(target.card.id)}` : '/api/admin/cards', { method: 'DELETE', data: target.card ? { updatedAt: target.card.updatedAt } : { confirmation: '전체 삭제', revision: target.revision, generation: target.generation } });
    $('delete-dialog').close(); pending = null; status(target.card ? '캐릭터를 삭제했습니다.' : '전체 삭제했습니다.'); await refresh();
  } catch (error) {
    if (authenticated) { if (error.status === 409) { $('delete-dialog').close(); pending = null; await refresh(); message('management-error', error.message); } else message('delete-error', error.message || '삭제 결과를 확인하지 못했습니다. 목록을 새로 확인해 주세요.'); }
  } finally { busy = false; $('cancel-delete').disabled = false; $('confirm-delete').textContent = target.card ? '삭제' : '전체 삭제'; $('confirm-delete').disabled = !target.card && $('delete-confirmation').value !== '전체 삭제'; }
});
$('login-form').addEventListener('submit', async event => {
  event.preventDefault(); if (busy) return; busy = true; $('login-button').disabled = true; message('login-error');
  try { const data = await request('/api/admin/login', { method: 'POST', data: { password: $('admin-password').value } }); csrf = data.csrf; authenticated = true; $('admin-password').value = ''; $('login-panel').hidden = true; $('management').hidden = false; await refresh(); }
  catch (error) { message('login-error', error.message || '연결을 확인해 주세요.'); }
  finally { busy = false; $('login-button').disabled = false; }
});
$('logout-button').addEventListener('click', async () => {
  $('logout-button').disabled = true;
  try { await request('/api/admin/logout', { method: 'POST', data: {} }); showLogin(); $('admin-password').focus(); }
  catch (error) { if (authenticated) message('management-error', error.message || '로그아웃하지 못했습니다. 다시 시도해 주세요.'); }
  finally { $('logout-button').disabled = false; }
});
$('refresh-button').addEventListener('click', refresh); $('delete-all-button').addEventListener('click', () => confirm()); $('close-detail').addEventListener('click', () => $('detail-dialog').close());
async function initialize() {
  if (!API_BASE) { $('login-button').disabled = true; message('login-error', '공유 서버 연결이 준비되지 않았습니다.'); return; }
  const destination = new URL(API_BASE);
  if (destination.origin !== location.origin) { location.replace(new URL('/admin/', destination)); return; }
  try { const data = await request('/api/admin/session'); if (data.authenticated) { csrf = data.csrf; authenticated = true; $('login-panel').hidden = true; $('management').hidden = false; await refresh(); } }
  catch (error) { message('login-error', error.message || '서버 연결을 확인해 주세요.'); }
}
initialize();
if (API_BASE && new URL(API_BASE).origin === location.origin) subscribeLive(event => { if (['ready', 'cards'].includes(event.kind) && !document.querySelector('dialog[open]') && !busy) refresh(); });
setInterval(() => { if (!liveConnected() && !document.hidden && !document.querySelector('dialog[open]') && !busy) refresh(); }, 30000);
window.addEventListener('focus', () => { if (!document.querySelector('dialog[open]') && !busy) refresh(); });
