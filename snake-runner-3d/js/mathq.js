// ---------- The questions ----------
//
// A run is a stream of `a × b` with three candidate answers, one per lane. The
// only interesting part is the two wrong ones: a distractor you can dismiss at a
// glance teaches nothing, so they are drawn from the mistakes children actually
// make — the neighbouring multiple, the other table, a digit swap — and they get
// closer together as the run speeds up.

export const TABLES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const DEFAULT_TABLES = [2, 3, 4, 5, 10];

const randInt = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[randInt(arr.length)];

/**
 * Wrong answers that look plausible for `a × b`.
 *
 * `heat` runs 0→1 with the speed of the run. At 0 the misses are wide and
 * obvious; at 1 they crowd in around the right answer, so late in a run you have
 * to actually know the fact rather than pick the only number in range.
 */
function distractors(a, b, heat){
  const right = a * b;
  const out = new Set();
  const add = (v) => { if (v > 0 && v !== right && v <= 200) out.add(v); };

  // Off-by-one-step in the table — by far the most common slip.
  add(right + a);
  add(right - a);
  add(right + b);
  add(right - b);

  // The adjacent fact, misremembered.
  add((a + 1) * b);
  add(a * (b + 1));
  add((a - 1) * b);

  // Added instead of multiplied, and the classic near-miss.
  add(a + b);
  add(right + 1);
  add(right - 1);
  add(right + 10);
  add(right - 10);

  // Digits swapped, when that produces a different number.
  if (right >= 10){
    const s = String(right);
    add(Number(s.split('').reverse().join('')));
  }

  const all = [...out];
  // Near misses first when the run is hot, spread out when it is cold.
  all.sort((x, y) => Math.abs(x - right) - Math.abs(y - right));
  const near = all.slice(0, Math.max(4, Math.round(all.length * 0.45)));
  const far = all.slice(near.length);

  const chosen = [];
  while (chosen.length < 2){
    const pool = (Math.random() < 0.35 + heat * 0.5 ? near : far);
    const v = pick(pool.length ? pool : all);
    if (v !== undefined && !chosen.includes(v)) chosen.push(v);
    // `all` is never shorter than 2 for any table pair, so this always settles.
  }
  return chosen;
}

export class Questions {
  constructor(tables){
    this.setTables(tables);
    this.recent = [];          // last few `a×b` keys, to stop immediate repeats
  }

  setTables(tables){
    this.tables = (tables && tables.length) ? [...tables] : [...DEFAULT_TABLES];
  }

  /** `heat` 0→1 tightens the wrong answers. Returns the question and its lanes. */
  next(heat = 0){
    let a, b, key, guard = 0;
    do {
      a = pick(this.tables);
      b = 1 + randInt(12);
      key = `${a}x${b}`;
      guard++;
    } while (this.recent.includes(key) && guard < 24);

    this.recent.push(key);
    if (this.recent.length > 6) this.recent.shift();

    const right = a * b;
    const wrong = distractors(a, b, heat);
    const answers = [right, ...wrong];

    // Shuffle into lanes, then record which lane ended up correct.
    for (let i = answers.length - 1; i > 0; i--){
      const j = randInt(i + 1);
      [answers[i], answers[j]] = [answers[j], answers[i]];
    }

    return {
      a, b, right,
      text: `${a} × ${b}`,
      answers,
      correctLane: answers.indexOf(right),
    };
  }
}
