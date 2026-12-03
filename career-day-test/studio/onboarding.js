const tips = {
  welcome: ['1/6 · 섬에 오신 걸 환영해요!', '여기서는 나만의 캐릭터와 자기소개 카드를 만들고, 다른 사람들과 진로 이야기를 나눌 수 있어요. 아래 ‘내 카드 만들기’부터 눌러 볼까요?'],
  fields: ['2/6 · 나를 소개해 볼까요?', '앞면에 이름과 관심 직무를 쓰고, 지금 앉은 테이블의 조를 골라 주세요. 슬라이더로 내 성향을 표시하고, 뒷면의 다섯 질문에는 편하게 답해 주세요. 진로 고민은 이름 없이 ‘우리들의 고민’에도 올라가요.'],
  character: ['3/6 · 섬에서 만날 내 캐릭터', '이름 옆 캐릭터 칸을 눌러 주세요. 직접 그려도 좋고, 좋아하는 사진으로 만들어도 좋아요.'],
  choose: ['3/6 · 편한 방법을 골라 주세요', '직접 그리면 간단한 낙서도 좋아요. 사진을 고르면 원하는 부분만 오려서 캐릭터로 쓸 수 있어요.'],
  drawing: ['3/6 · 자유롭게 그려 봐요', '펜 색과 굵기를 골라 캐릭터를 그려 주세요. 마음에 들면 아래 ‘그림 사용하기’를 눌러 자기소개 카드로 돌아가요.'],
  photo: ['3/6 · 사진을 캐릭터로 만들기', '사진을 고른 뒤 남기고 싶은 부분을 둘러서 그려 주세요. ‘결과 확인’으로 모양을 살펴보고, 마음에 들면 ‘이 사진 사용하기’를 눌러요.'],
  save: ['4/6 · 이제 섬으로 출발!', '자기소개와 캐릭터가 준비됐어요. 맨 아래 ‘저장’을 누르면 다른 사람도 내 캐릭터와 카드를 볼 수 있어요.'],
  cardReady: ['5/6 · 내 카드가 완성됐어요!', '위의 회전 화살표나 카드 자체를 눌러 앞뒷면을 볼 수 있어요. 확인이 끝나면 오른쪽 위 ×를 눌러 다른 사람을 만나러 가 볼까요?'],
  browse: ['5/6 · 섬에 누가 왔을까요?', '섬에서 캐릭터를 누르거나, 왼쪽 위 카드 아이콘으로 모아 볼 수 있어요. 같은 테이블 사람은 ‘우리 조 보기’에서 찾아요. 둘러본 뒤에는 옆 말풍선 아이콘을 눌러 보세요.'],
  otherCard: ['5/6 · 카드에서 대화의 실마리 찾기', '회전 화살표를 눌러 뒷면의 자기소개를 읽어 보세요. 마음에 드는 이야기가 있다면 아래 반응으로 가볍게 인사해도 좋아요.'],
  concerns: ['6/6 · 우리들의 고민에 공감하기', '해변에 모인 이름 없는 쪽지를 내려 보며 읽어 보세요. 나도 비슷하게 느낀 고민에는 ‘공감’을 눌러 주세요. 테이블에서 함께 이야기 나눠도 좋아요!'],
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
