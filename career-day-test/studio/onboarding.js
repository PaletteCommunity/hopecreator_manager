const tips = {
  welcome: ['섬에 오신 걸 환영해요!', '아래 ‘내 카드 만들기’를 눌러 첫인사를 준비해요.'],
  fields: ['나를 소개해 볼까요?', '앞면에 이름·직무·조·성향을 넣고 뒷면 질문에 답해요. 진로 고민은 이름 없는 쪽지에도 올라가요.'],
  character: ['내 캐릭터 만들기', '이름 옆 캐릭터 칸을 눌러 그림이나 사진을 골라요.'],
  choose: ['편한 방법을 골라요', '직접 그리거나, 사진에서 원하는 부분을 오려 쓸 수 있어요.'],
  drawing: ['자유롭게 그려 봐요', '캐릭터를 그리고 아래 ‘그림 사용하기’를 눌러요.'],
  photo: ['사진을 캐릭터로 만들기', '사진을 골라 남길 부분을 둘러 그려요. ‘결과 확인’ 뒤 ‘이 사진 사용하기’를 눌러요.'],
  save: ['이제 섬으로 출발!', '맨 아래 ‘저장’을 누르면 내 카드가 섬에 올라가요.'],
  cardReady: ['내 카드가 완성됐어요!', '회전 화살표로 앞뒷면을 보고, ×를 눌러 섬으로 돌아가요.'],
  browse: ['다른 카드를 만나 봐요', '캐릭터나 카드 아이콘을 눌러요. ‘우리 조 보기’로 같은 조를, 말풍선으로 고민을 찾아요.'],
  otherCard: ['카드를 읽고 인사해요', '회전 화살표로 자기소개를 보고, 아래 버튼으로 반응을 남겨요.'],
  concerns: ['우리들의 고민', '쪽지를 내려 보며 읽고, 마음이 가는 고민에 ‘공감’을 눌러요.'],
};

export function createOnboarding(tip, storageKey) {
  const title = tip.querySelector('strong');
  const message = tip.querySelector('p');
  let dismissed = false;
  try { dismissed = localStorage.getItem(storageKey) === 'done'; } catch { /* The guide can still run for this visit. */ }

  function remember() {
    try { localStorage.setItem(storageKey, 'done'); } catch { /* Keep the guide state in memory. */ }
  }

  function show(step, anchor) {
    if (dismissed || !step) { tip.hidden = true; return; }
    if (tip.dataset.step !== step) {
      if (anchor.id === 'island-screen') anchor.append(tip);
      else anchor.after(tip);
      tip.dataset.step = step;
      const [heading, text] = tips[step];
      title.textContent = heading;
      message.textContent = text;
      if (step === 'concerns') remember();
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
