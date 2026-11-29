/* The unlock ladder.

   Everyone starts as a white letter in a coloured circle. Reaching a tier's
   `at` unlocks its five pictures for that account, and it keeps them: the
   ladder goes by the most points an account has ever had, so losing points
   later never takes a picture away.

   To retune the game, change the `at` numbers or add a tier, keeping the tiers
   in climbing order. Picture ids are saved with accounts, so swap a face or a
   name freely but leave the ids alone. A new tier id also wants a matching
   ring and chip colour in css/style.css. */
(function (PK) {
  'use strict';

  const TIERS = [
    { id: 'common', name: 'Common', at: 50n, pics: [
      ['puppy', '🐶', 'Puppy'], ['kitten', '🐱', 'Kitten'], ['mouse', '🐭', 'Mouse'],
      ['hamster', '🐹', 'Hamster'], ['bunny', '🐰', 'Bunny'],
    ] },
    { id: 'uncommon', name: 'Uncommon', at: 100n, pics: [
      ['bear', '🐻', 'Bear'], ['panda', '🐼', 'Panda'], ['koala', '🐨', 'Koala'],
      ['frog', '🐸', 'Frog'], ['monkey', '🐵', 'Monkey'],
    ] },
    { id: 'rare', name: 'Rare', at: 250n, pics: [
      ['fox', '🦊', 'Fox'], ['lion', '🦁', 'Lion'], ['tiger', '🐯', 'Tiger'],
      ['penguin', '🐧', 'Penguin'], ['owl', '🦉', 'Owl'],
    ] },
    { id: 'epic', name: 'Epic', at: 500n, pics: [
      ['octopus', '🐙', 'Octopus'], ['shark', '🦈', 'Shark'], ['dolphin', '🐬', 'Dolphin'],
      ['trex', '🦖', 'T-Rex'], ['flamingo', '🦩', 'Flamingo'],
    ] },
    { id: 'legendary', name: 'Legendary', at: 1000n, pics: [
      ['robot', '🤖', 'Robot'], ['alien', '👽', 'Alien'], ['ghost', '👻', 'Ghost'],
      ['ninja', '🥷', 'Ninja'], ['wizard', '🧙', 'Wizard'],
    ] },
    { id: 'mythic', name: 'Mythic', at: 2500n, pics: [
      ['unicorn', '🦄', 'Unicorn'], ['dragon', '🐉', 'Dragon'], ['genie', '🧞', 'Genie'],
      ['mermaid', '🧜‍♀️', 'Mermaid'], ['superhero', '🦸', 'Superhero'],
    ] },
    { id: 'champion', name: 'Champion', at: 5000n, pics: [
      ['crown', '👑', 'Crown'], ['diamond', '💎', 'Diamond'], ['trophy', '🏆', 'Trophy'],
      ['star', '🌟', 'Star'], ['rocket', '🚀', 'Rocket'],
    ] },
  ];

  const byId = new Map();
  for (const tier of TIERS) {
    tier.pics = tier.pics.map(([id, face, name]) => {
      const pic = { id, face, name, tier };
      byId.set(id, pic);
      return pic;
    });
  }

  function get(id) {
    return byId.get(id) || null;
  }

  /* Every function below takes `best`: the most points the account ever had. */

  function reached(best) {
    return TIERS.filter((tier) => tier.at <= best);
  }

  function next(best) {
    return TIERS.find((tier) => tier.at > best) || null;
  }

  /* The tiers a climb from `before` to `after` opens, lowest first. */
  function between(before, after) {
    return TIERS.filter((tier) => tier.at > before && tier.at <= after);
  }

  function count(best) {
    return reached(best).reduce((sum, tier) => sum + tier.pics.length, 0);
  }

  function isOpen(id, best) {
    const pic = byId.get(id);
    return !!pic && pic.tier.at <= best;
  }

  PK.pictures = { TIERS, TOTAL: byId.size, FIRST: TIERS[0], get, reached, next, between, count, isOpen };
})(window.PK = window.PK || {});
