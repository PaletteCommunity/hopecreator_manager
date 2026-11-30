const SAIL_TIME = 3.6;
const JUMP_TIME = .55;
const WALK_TIME = 2;

const mix = (from, to, t) => from + (to - from) * t;

export function advanceArrival(arrival, delta, destination) {
  arrival.elapsed += delta;
  const elapsed = arrival.elapsed;
  const xFromShore = x => arrival.side === 1 ? 1 - x : x;
  const shore = { x: xFromShore(.16), y: .91 };
  const sand = { x: xFromShore(.24), y: .87 };

  if (elapsed < SAIL_TIME) {
    const progress = Math.max(0, elapsed / SAIL_TIME);
    const eased = progress * (2 - progress);
    return {
      x: mix(xFromShore(.03), shore.x, eased),
      y: mix(.952, shore.y, eased) + Math.sin(progress * Math.PI * 4) * .003 * (1 - progress),
      sailing: true,
      waiting: elapsed < 0,
    };
  }
  if (elapsed < SAIL_TIME + JUMP_TIME) {
    const progress = (elapsed - SAIL_TIME) / JUMP_TIME;
    return { x: mix(shore.x, sand.x, progress), y: mix(shore.y, sand.y, progress) - Math.sin(Math.PI * progress) * .025 };
  }
  const progress = (elapsed - SAIL_TIME - JUMP_TIME) / WALK_TIME;
  if (progress >= 1) return null;
  const eased = progress * (2 - progress);
  return { x: mix(sand.x, destination.x, eased), y: mix(sand.y, destination.y, eased), walking: true };
}
