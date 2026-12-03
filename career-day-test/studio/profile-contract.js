export const CARD_VERSION = 2;
export const GROUPS = Object.freeze({
  A: '#ffe1cb', B: '#ffdbe2', C: '#e4d9ff', D: '#d5e6ff', E: '#cceff3',
  F: '#cdf3e5', G: '#e0efba', H: '#ffeaa8', I: '#ebd8c8', J: '#e0e7ed',
});
export const isGroup = value => typeof value === 'string' && Object.hasOwn(GROUPS, value);
export const QUESTIONS = Object.freeze({
  dopamine: '남들에게 영업하고 싶은 요즘 나의 최대 도파민은?',
  attempts: '요즘 가장 몰입해서 배우고 있는 것은?',
  experience: '2026년 나를 가장 성장하게 해준 경험은?',
  concern: '진로와 관련해서 남들과 함께 나누고 싶은 고민이 있다면?',
  bucketList: '2027년 진로와 관련해 꼭 이루고 싶은 버킷리스트가 있다면?',
});
const PROFILE_TITLES = {
  dopamine: '요즘 나의 도파민',
  attempts: '몰입해서 배우는 것',
  experience: '2026년의 성장 경험',
  bucketList: '2027년 진로 버킷리스트',
  concern: '함께 나누고 싶은 진로 고민',
};
export const LEGACY_LABELS = Object.freeze({
  dopamine: '요즘 나의 도파민', experience: '나를 소개하는 에피소드',
  attempts: '앞으로 되고 싶은 나', concern: '진로에 대한 요즘의 고민',
});
const legacyLimits = { name: 12, jobInterest: 30, dopamine: 20, experience: 80, attempts: 40, concern: 60 };
export const PROFILE_LIMITS = Object.freeze({
  name: 12, jobInterest: 30, dopamine: 20, attempts: 60, experience: 80, concern: 60, bucketList: 60,
});
const legacyMates = new Set(['flame', 'wiz', 'vini', 'dutti', 'mini', 'inou', 'intoo', 'cloody', 'mmuni', 'inno']);
export const MAX_PHOTO_LENGTH = 140000;
export const TRAIT_MAX = 4;
export const TRAITS_VERSION = 2;
export const PROFILE_TRAITS = Object.freeze([
  { title: '내가 하고 싶은 일은...', left: '내가 잘하는 일', right: '내가 좋아하는 일' },
  { title: '진로 고민을 나누고 싶은 사람은...', left: '새 관점과 조언을 주는 사람', right: '비슷한 고민을 가지고 공감해주는 사람' },
  { title: '진로 탐색을 시작할 때...', left: '큰 목표부터 세우기', right: '작은 체험부터 해 보기' },
  { title: '관심 직무를 알아갈 때...', left: '한 직무를 깊이 파고들기', right: '여러 직무를 폭넓게 살펴보기' },
]);

export function hasProfileTraits(values) {
  return Array.isArray(values) && values.length === PROFILE_TRAITS.length &&
    Array.from(values).every(value => Number.isInteger(value) && value >= 0 && value <= TRAIT_MAX);
}

const SAMPLE_TRAITS = [
  [1, 4, 3, 2], [3, 0, 1, 4], [0, 2, 1, 1], [4, 3, 2, 4],
  [2, 1, 4, 0], [1, 2, 0, 3], [2, 4, 2, 1], [3, 1, 3, 2],
];

export function profileTraitValues(card) {
  if (!card) return null;
  const sample = card.isTest === true || card.isDemo === true;
  if ((sample || card.traitsVersion === TRAITS_VERSION) && hasProfileTraits(card.traits)) return card.traits;
  if (!sample) return null;
  const number = Number(String(card.id ?? '').match(/\d+$/u)?.[0] || 0);
  return SAMPLE_TRAITS[number % SAMPLE_TRAITS.length];
}

export function profileSections(card) {
  const current = card.profileVersion === CARD_VERSION;
  const labels = current ? PROFILE_TITLES : LEGACY_LABELS;
  const sections = current
    ? [['dopamine', 'dopamine'], ['aspiration', 'attempts'], ['current', 'experience'], ['bucket', 'bucketList'], ['concern', 'concern']]
    : [['dopamine', 'dopamine'], ['current', 'experience'], ['aspiration', 'attempts'], ['concern', 'concern']];
  return sections.map(([kind, key]) => ({ kind, label: labels[key], value: card[key] }))
    .filter(({ value }) => typeof value === 'string' && value.trim());
}

function pngPhoto(value) {
  if (typeof value !== 'string' || value.length > MAX_PHOTO_LENGTH ||
      !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/u.test(value)) return false;
  try {
    const decoded = atob(value.slice(22));
    if (!decoded.startsWith('\x89PNG\r\n\x1a\n') || decoded.length < 45 || decoded.slice(12, 16) !== 'IHDR') return false;
    const number = i => Array.from(decoded.slice(i, i + 4)).reduce((n, byte) => n * 256 + byte.charCodeAt(0), 0);
    const size = number(16);
    return size >= 96 && size <= 192 && number(20) === size;
  } catch { return false; }
}

export function parseProfile(payload) {
  const card = {};
  const current = payload.profileVersion === CARD_VERSION;
  if (!current && payload.profileVersion !== undefined) throw Error('페이지를 새로고침해 주세요.');
  for (const [key, max] of Object.entries(current ? PROFILE_LIMITS : legacyLimits)) {
    if (typeof payload[key] !== 'string') throw Error('모든 칸을 채워 주세요.');
    const value = payload[key].normalize('NFC').trim();
    if (!value || Array.from(value).length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value)) throw Error('입력 글자 수와 내용을 확인해 주세요.');
    card[key] = value;
  }
  if (current) {
    if (!isGroup(payload.group)) throw Error('A~J 중 내 조를 선택해 주세요.');
    card.profileVersion = CARD_VERSION;
    card.group = payload.group;
    if (payload.traits !== undefined || payload.traitsVersion !== undefined) {
      if (!hasProfileTraits(payload.traits) ||
          (payload.traitsVersion !== undefined && payload.traitsVersion !== TRAITS_VERSION)) {
        throw Error('성향 슬라이더 값을 확인해 주세요.');
      }
      card.traits = [...payload.traits];
      if (payload.traitsVersion === TRAITS_VERSION) card.traitsVersion = TRAITS_VERSION;
    }
  } else {
    if (!legacyMates.has(payload.mateId) || !legacyMates.has(payload.aspirationMateId)) throw Error('페이지를 새로고침해 주세요.');
    card.mateId = payload.mateId;
    card.aspirationMateId = payload.aspirationMateId;
  }
  if (!Array.isArray(payload.strokes) || payload.strokes.length > 100) throw Error('그림 데이터를 확인해 주세요.');
  let count = 0;
  card.strokes = payload.strokes.map(stroke => {
    if (!stroke || !/^#[0-9a-f]{6}$/i.test(stroke.color) || !Number.isFinite(stroke.width) ||
        stroke.width < .002 || stroke.width > .1 || !Array.isArray(stroke.points) || !stroke.points.length) throw Error('그림 데이터를 확인해 주세요.');
    count += stroke.points.length;
    if (count > 6000) throw Error('그림이 너무 복잡합니다.');
    const points = stroke.points.map(point => {
      if (!Array.isArray(point) || point.length !== 2 || point.some(n => !Number.isFinite(n) || n < 0 || n > 1)) throw Error('그림 데이터를 확인해 주세요.');
      return [...point];
    });
    return { color: stroke.color, width: stroke.width, points };
  });
  if (current && payload.avatarPhoto) {
    if (card.strokes.length || !pngPhoto(payload.avatarPhoto)) throw Error('사진을 다시 자르고 확인해 주세요.');
    card.avatarPhoto = payload.avatarPhoto;
  }
  if (current && !card.avatarPhoto && !card.strokes.length) throw Error('캐릭터를 먼저 만들어 주세요.');
  return card;
}
