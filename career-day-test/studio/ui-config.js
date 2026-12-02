import { QUESTIONS, PROFILE_LIMITS } from './profile-contract.js';

// 화면 스타일과 섬의 움직임을 수정하는 곳입니다.
export const UI = {
  colors: { text: '#304b5a', accent: '#cc8055', paper: '#fffdf6' },
  walking: { minSpeed: 12, maxSpeed: 21, runMultiplier: 2.4, pauseAtDestination: 2.5 },
  // Shared Cloudflare mode pushes updates. These intervals only recover a lost connection.
  sharedCardRefreshMs: 30000,
  reactionRefreshMs: 30000,
};
export const FIELDS = Object.entries(PROFILE_LIMITS).map(([key, max]) => ({
  key, id: key + '-input', label: QUESTIONS[key] || (key === 'name' ? '이름' : '나의 관심 직무'), max, required: true,
}));
export const REACTIONS = { empathy: '❤️', cool: '👏', cheer: '🙌', curious: '💭' };
