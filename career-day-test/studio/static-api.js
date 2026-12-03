// GitHub Pages UI preview: device-local records, no participant data leaves this browser.
const storageKey = `hc-pages-${new URL('../', import.meta.url).pathname}-card`;
import { parseProfile } from './profile-contract.js?v=trait-questions-2';
function load() { try { return JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { return null; } }
function json(value, status = 200) { return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } }); }
export async function apiFetch(resource, init = {}) {
  const pathname = new URL(resource, 'https://local-preview.invalid').pathname;
  if (pathname === '/api/cards') {
    if (!init.method || init.method === 'GET') { const mine = load(); return json({ cards: mine ? [mine] : [], mine, signedIn: true, preview: true }); }
    if (init.method === 'POST') {
      try {
        const fields = parseProfile(JSON.parse(init.body));
        const old = load();
        const now = new Date().toISOString();
        const card = { ...fields, id: old?.id || crypto.randomUUID(), createdAt: old?.createdAt || now, updatedAt: now };
        if (old?.traits && (!fields.traits || (old.traitsVersion !== undefined && fields.traitsVersion === undefined))) {
          card.traits = old.traits;
          if (old.traitsVersion !== undefined) card.traitsVersion = old.traitsVersion;
        }
        localStorage.setItem(storageKey, JSON.stringify(card));
        return json({ card });
      }
      catch (error) { return json({ error: error.name === 'QuotaExceededError' ? '기기 저장 공간이 부족합니다.' : error.message }, 400); }
    }
  }
  if (pathname === '/api/concerns/votes') return !init.method || init.method === 'GET' ? json({ votes: [] }) : json({ error: '공유 섬에서 공감할 수 있어요.' }, 400);
  if (pathname === '/api/reactions') return json({ events: [], cursor: 0 });
  return json({ error: '정적 테스트에서 지원하지 않는 기능입니다.' }, 404);
}
