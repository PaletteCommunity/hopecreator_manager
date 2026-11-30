const tips = {
  welcome: '내 카드 만들기를 눌러 섬에 첫발을 내디뎌 보세요!',
  fields: '빈칸을 모두 채우고, 나와 닮은 메이트와 되고 싶은 메이트를 골라 주세요.',
  character: '잠금이 풀린 캐릭터 칸을 눌러 내 캐릭터를 그려 주세요.',
  drawing: '내 캐릭터를 그리고 ‘완료’를 눌러 주세요.',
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
