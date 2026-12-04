const loader = document.getElementById('site-loading');
const landscape = document.querySelector('.island-landscape');
const timeout = setTimeout(revealSite, 10000);

function revealSite() {
  clearTimeout(timeout);
  loader.hidden = true;
}

try {
  const { initialCardsReady } = await import('./app.js?v=entry-screen-1');
  await Promise.allSettled([initialCardsReady, landscape.decode()]);
} catch {
  const notice = document.getElementById('connection-notice');
  notice.textContent = '사이트를 열지 못했어요. 페이지를 새로고침해 주세요.';
  notice.hidden = false;
} finally {
  revealSite();
}
