export function createConcernNotes({ list, empty, apiFetch, getMine, motionOff, toast }) {
  const items = new Map(), votes = new Map(), pending = new Set();
  let order = 0, readId = 0, visible = false, timer = null;
  const buttonLabel = (cardId, count) => cardId === getMine()?.id ? '내 고민 쪽지' : '공감 ' + count + '개';

  function updateItem(item) {
    const vote = votes.get(item.id);
    const count = vote?.count || 0;
    item.button.textContent = '♥ 공감 ' + count;
    item.button.setAttribute('aria-label', buttonLabel(item.id, count));
    item.button.setAttribute('aria-pressed', String(Boolean(vote?.active)));
    item.button.disabled = pending.has(item.id) || item.id === getMine()?.id;
  }

  function reorder() {
    const sorted = [...items.values()].sort((a, b) =>
      Number(b.arriving) - Number(a.arriving) ||
      (votes.get(b.id)?.count || 0) - (votes.get(a.id)?.count || 0) || a.order - b.order);
    const focused = list.contains(document.activeElement) ? document.activeElement : null;
    let next = list.firstElementChild;
    for (const { node } of sorted) {
      if (node === next) next = next.nextElementSibling;
      else list.insertBefore(node, next);
    }
    if (focused && document.activeElement !== focused) focused.focus({ preventScroll: true });
  }

  async function refresh() {
    if (!visible) return;
    const requestId = ++readId;
    try {
      const response = await apiFetch('/api/concerns/votes');
      if (!response.ok) return;
      const data = await response.json();
      if (requestId !== readId || !Array.isArray(data.votes)) return;
      votes.clear();
      for (const vote of data.votes) votes.set(vote.cardId, vote);
      for (const item of items.values()) updateItem(item);
      reorder();
    } catch { /* A live event or the next fallback refresh will retry. */ }
  }

  async function vote(item) {
    if (!getMine()) { toast('내 카드를 저장한 뒤 공감할 수 있어요.'); return; }
    if (pending.has(item.id) || item.id === getMine().id) return;
    pending.add(item.id);
    updateItem(item);
    try {
      const response = await apiFetch('/api/concerns/votes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: item.id, active: !votes.get(item.id)?.active }),
      });
      const data = await response.json();
      if (!response.ok) { toast(data.error || '공감을 저장하지 못했어요.'); return; }
      if (data.vote) {
        readId++;
        votes.set(item.id, data.vote);
      } else await refresh();
    } catch { toast('연결을 확인해 주세요.'); }
    finally {
      pending.delete(item.id);
      updateItem(item);
      reorder();
    }
  }

  function createItem(id, reply, arriving) {
    const node = document.createElement('li');
    node.className = 'concern-note-item';
    const paper = document.createElement('div');
    paper.className = 'concern-note';
    const text = document.createElement('p');
    text.className = 'concern-reply';
    text.textContent = reply;
    const button = document.createElement('button');
    button.className = 'concern-vote';
    button.type = 'button';
    const bottle = document.createElement('span');
    bottle.className = 'concern-bottle';
    bottle.setAttribute('aria-hidden', 'true');
    const cork = document.createElement('span');
    cork.className = 'concern-bottle-cork';
    bottle.append(cork);
    paper.append(text, button);
    node.append(paper, bottle);
    const item = { id, node, text, button, arriving, order: arriving ? --order : Math.random() };
    updateItem(item);
    button.addEventListener('click', () => vote(item));
    if (arriving) {
      node.classList.add('is-arriving');
      const finish = event => {
        if (event.animationName !== 'hc-concern-arrive') return;
        item.arriving = false;
        node.classList.remove('is-arriving');
        node.removeEventListener('animationend', finish);
        node.removeEventListener('animationcancel', finish);
        reorder();
      };
      node.addEventListener('animationend', finish);
      node.addEventListener('animationcancel', finish);
    }
    return item;
  }

  return {
    replace(cards, animate) {
      const live = new Set();
      for (const card of cards) {
        const reply = typeof card.concern === 'string' ? card.concern.trim() : '';
        if (!reply) continue;
        live.add(card.id);
        let item = items.get(card.id);
        if (!item) {
          item = createItem(card.id, reply, animate && !motionOff());
          items.set(card.id, item);
        } else {
          if (item.text.textContent !== reply) item.text.textContent = reply;
          updateItem(item);
        }
      }
      for (const [id, item] of items) {
        if (live.has(id)) continue;
        item.node.remove();
        items.delete(id);
        votes.delete(id);
      }
      reorder();
      empty.hidden = items.size > 0;
    },
    setVisible(show) {
      if (visible === show) return;
      visible = show;
      if (visible) refresh();
      else { clearTimeout(timer); timer = null; readId++; }
    },
    schedule() {
      if (!visible || timer) return;
      timer = setTimeout(() => { timer = null; refresh(); }, 4000);
    },
  };
}
