// ---------- Achievements ----------
//
// The way to earn money. Every game starts with all of them open again, so
// a good game pays out every time, not just the first. Each one pays star
// coins (⭐), and the big ones pay gems (💎) as well.
//
// `test(g)` gets this game's numbers:
//   level   the highest level you've reached this game
//   start   the level you started on
//   heads   heads eaten        boss   boss heads eaten
//   tails   tail bites         balls  snake balls eaten
//   gold    gold coins eaten   secs   seconds alive
//   top     true while you're top of the leaderboard
//
// Level achievements only count if you climbed to them: starting on level 30
// doesn't hand you "Reach level 20" for free.

const reach = (n) => (g) => g.start < n && g.level >= n;

export const ACHIEVEMENTS = [
  { id: 'lv10',  group: 'Levels', icon: '⬆️', name: 'Level 10',  desc: 'Reach level 10',  test: reach(10), stars: 5 },
  { id: 'lv20',  group: 'Levels', icon: '⬆️', name: 'Level 20',  desc: 'Reach level 20',  test: reach(20), stars: 10 },
  { id: 'lv30',  group: 'Levels', icon: '⬆️', name: 'Level 30',  desc: 'Reach level 30',  test: reach(30), stars: 15 },
  { id: 'lv50',  group: 'Levels', icon: '🚀', name: 'Level 50',  desc: 'Reach level 50',  test: reach(50), stars: 25, gems: 1 },
  { id: 'lv75',  group: 'Levels', icon: '🚀', name: 'Level 75',  desc: 'Reach level 75',  test: reach(75), stars: 40, gems: 2 },
  { id: 'lv99',  group: 'Levels', icon: '👑', name: 'Level 99',  desc: 'Reach the top level, 99', test: reach(99), stars: 60, gems: 3 },

  { id: 'head1',  group: 'Heads', icon: '😋', name: 'First bite',  desc: 'Eat a head',          test: (g) => g.heads >= 1,  stars: 5 },
  { id: 'head5',  group: 'Heads', icon: '😋', name: 'Hungry',      desc: 'Eat 5 heads',         test: (g) => g.heads >= 5,  stars: 15 },
  { id: 'head15', group: 'Heads', icon: '🦖', name: 'Monster',     desc: 'Eat 15 heads',        test: (g) => g.heads >= 15, stars: 30, gems: 1 },
  { id: 'boss',   group: 'Heads', icon: '👑', name: 'Boss eater',  desc: 'Eat a boss’s head',   test: (g) => g.boss >= 1,   stars: 20, gems: 2 },

  { id: 'tail10', group: 'Tails & balls', icon: '🦷', name: 'Nibbler',      desc: 'Bite 10 tails',        test: (g) => g.tails >= 10,  stars: 5 },
  { id: 'tail30', group: 'Tails & balls', icon: '🦷', name: 'Chomper',      desc: 'Bite 30 tails',        test: (g) => g.tails >= 30,  stars: 15 },
  { id: 'ball25', group: 'Tails & balls', icon: '🔮', name: 'Ball gobbler', desc: 'Eat 25 snake balls',   test: (g) => g.balls >= 25,  stars: 5 },
  { id: 'ball100', group: 'Tails & balls', icon: '🔮', name: 'Ball hoover', desc: 'Eat 100 snake balls',  test: (g) => g.balls >= 100, stars: 20 },

  { id: 'gold10', group: 'Gold coins', icon: '🪙', name: 'Pocket money', desc: 'Eat 10 gold coins', test: (g) => g.gold >= 10, stars: 5 },
  { id: 'gold30', group: 'Gold coins', icon: '🪙', name: 'Treasure',     desc: 'Eat 30 gold coins', test: (g) => g.gold >= 30, stars: 15 },
  { id: 'gold75', group: 'Gold coins', icon: '💰', name: 'Dragon hoard', desc: 'Eat 75 gold coins', test: (g) => g.gold >= 75, stars: 30, gems: 1 },

  { id: 'live2',  group: 'Staying alive', icon: '⏱️', name: 'Two minutes',  desc: 'Stay alive for 2 minutes',  test: (g) => g.secs >= 120, stars: 10 },
  { id: 'live5',  group: 'Staying alive', icon: '⏱️', name: 'Five minutes', desc: 'Stay alive for 5 minutes',  test: (g) => g.secs >= 300, stars: 25, gems: 1 },
  { id: 'live10', group: 'Staying alive', icon: '🛡️', name: 'Ten minutes',  desc: 'Stay alive for 10 minutes', test: (g) => g.secs >= 600, stars: 50, gems: 2 },
  { id: 'top',    group: 'Staying alive', icon: '🥇', name: 'Number one',   desc: 'Be top of the leaderboard', test: (g) => g.top, stars: 20, gems: 1 },
];

export const achievementById = (id) => ACHIEVEMENTS.find((a) => a.id === id);

/** "+10 ⭐ +1 💎" */
export function rewardText(a){
  return `+${a.stars} ⭐` + (a.gems ? ` +${a.gems} 💎` : '');
}
