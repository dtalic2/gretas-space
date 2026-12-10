// ---------- Seeded randomness ----------
//
// The simulation never calls Math.random(). Every world gets its own generator,
// so a training run can replay the exact same arena for every candidate brain
// it compares. Without that, "this brain did better" would mostly mean "this
// brain got luckier spawns".

export function mulberry32(seed){
  let a = seed >>> 0;
  return function rand(){
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomSeed = () => (Math.random() * 2 ** 31) | 0;

/** Normally distributed number (mean 0, sd 1) from a uniform generator. */
export function gauss(rand){
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
