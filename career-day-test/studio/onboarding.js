const tips = {
  welcome: '내 카드 만들기를 눌러 섬에 첫발을 내디뎌 보세요!',
  fields: '내 조를 고르고 자기소개를 채워 주세요. 캐릭터는 먼저 만들어도 좋아요!',
  character: '캐릭터 칸을 누르고 그림과 사진 중 하나를 골라 주세요.',
  drawing: '캐릭터를 다 그렸으면 ‘그림 사용하기’를 눌러 주세요.',
  save: '‘저장’을 눌러 내 카드를 섬에 올려 주세요.',
  browse: '섬의 캐릭터를 누르거나 카드 모아보기에서 다른 사람의 카드를 둘러보세요!',
  overview: '내 카드 만들기 → 자기소개 작성 → 캐릭터 그리기 또는 사진 올리기 → 섬과 카드 모아보기 둘러보기',
};

export function createOnboarding(tip, storageKey, replayButton) {
  const message = tip.querySelector('p');
  const island = replayButton.closest('#island-screen');
  let dismissed = false;
  let overviewOpen = false;
  try { dismissed = localStorage.getItem(storageKey) === 'done'; } catch { /* The guide can still run for this visit. */ }

  function remember() {
    try { localStorage.setItem(storageKey, 'done'); } catch { /* Keep the guide state in memory. */ }
  }

  function render(step, anchor) {
    if (tip.dataset.step !== step) {
      if (anchor === island) anchor.append(tip);
      else anchor.after(tip);
      tip.dataset.step = step;
      message.textContent = tips[step];
      if (step === 'browse') remember();
    }
    tip.hidden = false;
  }

  function closeOverview() {
    overviewOpen = false;
    replayButton.setAttribute('aria-expanded', 'false');
    tip.hidden = true;
  }

  function show(step, anchor) {
    if (overviewOpen) {
      if (anchor === island) return render('overview', island);
      closeOverview();
    }
    if (dismissed || !step) { tip.hidden = true; return; }
    render(step, anchor);
  }

  function dismiss() {
    dismissed = true;
    tip.hidden = true;
    remember();
  }
  function reset() {
    dismissed = false;
    closeOverview();
    try { localStorage.removeItem(storageKey); } catch { /* The guide can still run for this visit. */ }
  }
  replayButton.addEventListener('click', () => {
    if (overviewOpen) return closeOverview();
    overviewOpen = true;
    replayButton.setAttribute('aria-expanded', 'true');
    render('overview', island);
  });
  tip.querySelector('button').addEventListener('click', () => {
    if (!overviewOpen) return dismiss();
    closeOverview();
    replayButton.focus();
  });
  return { show, dismiss, reset };
}
