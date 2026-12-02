const tips = {
  welcome: '내 카드 만들기를 눌러 섬에 첫발을 내디뎌 보세요!',
  fields: '내 조를 고르고 자기소개를 채워 주세요. 캐릭터는 먼저 만들어도 좋아요!',
  character: '캐릭터 칸을 누르고 그림과 사진 중 하나를 골라 주세요.',
  drawing: '캐릭터를 다 그렸으면 ‘그림 사용하기’를 눌러 주세요.',
  save: '‘저장’을 눌러 내 카드를 섬에 올려 주세요.',
  browse: '섬의 캐릭터를 누르거나 카드 모아보기에서 다른 사람의 카드를 둘러보세요!',
};

export function createOnboarding(tip, storageKey) {
  const message = tip.querySelector('p');
  let dismissed = false;
  try { dismissed = localStorage.getItem(storageKey) === 'done'; } catch { /* The guide can still run for this visit. */ }

  function remember() {
    try { localStorage.setItem(storageKey, 'done'); } catch { /* Keep the guide state in memory. */ }
  }

  function show(step, anchor) {
    if (dismissed || !step) { tip.hidden = true; return; }
    if (tip.dataset.step !== step) {
      if (step === 'welcome' || step === 'browse') anchor.append(tip);
      else anchor.after(tip);
      tip.dataset.step = step;
      message.textContent = tips[step];
      if (step === 'browse') remember();
    }
    tip.hidden = false;
  }

  function dismiss() {
    dismissed = true;
    tip.hidden = true;
    remember();
  }
  function reset() {
    dismissed = false;
    tip.hidden = true;
    try { localStorage.removeItem(storageKey); } catch { /* The guide can still run for this visit. */ }
  }
  tip.querySelector('button').addEventListener('click', dismiss);
  return { show, dismiss, reset };
}
