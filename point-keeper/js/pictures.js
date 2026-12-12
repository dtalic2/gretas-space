/* The unlock ladder: which milbils an account can put on its profile, and the
   points each set needs.

   Everyone starts as a white letter in a coloured circle. Reaching a tier's
   `at` unlocks its milbils for that account, and it keeps them: the ladder
   goes by the most points an account has ever had, so losing points later
   never takes a milbil away.

   This is every milbil that has turned up in the milbil games — the same cast
   as Milbil Books and its Stream (milbil-books/js/cast.js) — with the ids and
   looks they have there. The first four tiers are the ones the AI made: each
   is drawn by js/milbil-art.js from its `look`. The top tier is the traditional five —
   Greta's own drawings, cut out into art/ — which are the rarest, so they need
   the most points. `size` is the picture's width and height, and `frame` is
   the circle (centre x, centre y, radius, in the picture's own pixels) that a
   round profile picture shows of it.

   To retune it, change the `at` numbers or move milbils between tiers, keeping
   the tiers in climbing order. Ids are saved with accounts, so rename a milbil
   freely but leave its id alone. A new tier id also wants a ring and a chip
   colour in css/style.css. */
(function (PK) {
  'use strict';

  const TIERS = [
    { id: 'common', name: 'Common', at: 50n, pics: [
      ['common', 'Common Milbil', { look: { line: '#8b7bff' } }],
      ['sprouty', 'Sprouty', { look: { line: '#4cbb4a', hat: 'sprout' } }],
      ['freckles', 'Freckles', { look: { line: '#ff8a5b', extra: 'freckles' } }],
      ['snooze', 'Snooze', { look: { line: '#7aa7ff', eyes: 'sleepy' } }],
      ['giggle', 'Giggle', { look: { line: '#ff6fae', eyes: 'happy', mouth: 'open' } }],
    ] },
    { id: 'uncommon', name: 'Uncommon', at: 100n, pics: [
      ['farmer', 'Farmer Milbil', { look: { line: '#e0a02c', hat: 'straw' } }],
      ['sporty', 'Sporty', { look: { line: '#e05252', hat: 'cap' } }],
      ['cosy', 'Cosy', { look: { line: '#3f7fe0', hat: 'beanie', extra: 'scarf' } }],
      ['bowtie', 'Bowtie', { look: { line: '#ff5fa2', extra: 'bow' } }],
      ['brainy', 'Brainy', { look: { line: '#2bb5a0', extra: 'glasses' } }],
      ['toothy', 'Toothy', { look: { line: '#7d8cff', mouth: 'teeth', eyes: 'cross' } }],
      ['party', 'Party', { look: { line: '#ff9f1c', hat: 'party', mouth: 'open' } }],
      ['gus', 'Gus', { look: { line: '#5b6cff', mouth: 'teeth' } }],
      ['zig', 'Zig', { look: { line: '#e5484d', eyes: 'wink' } }],
      ['tumble', 'Tumble', { look: { line: '#3fbf6a', hat: 'beanie' } }],
    ] },
    { id: 'rare', name: 'Rare', at: 250n, pics: [
      ['blossom', 'Blossom', { look: { line: '#ff7eb6', hat: 'flowers' } }],
      ['scoopy', 'Scoopy', { look: { line: '#ff8fc8', hold: 'icecream', eyes: 'happy' } }],
      ['floaty', 'Floaty', { look: { line: '#ff4d6d', hold: 'balloon' } }],
      ['starry', 'Starry', { look: { line: '#ffc93c', eyes: 'sparkle', badge: 'star' } }],
      ['wizzle', 'Wizzle', { look: { line: '#6a5cff', hat: 'wizard' } }],
      ['fizz', 'Fizz', { look: { line: '#ff9a3c', hat: 'cap', mouth: 'open' } }],
      ['puddle', 'Puddle', { look: { line: '#38b6ff', hat: 'straw', eyes: 'big' } }],
      ['doodle', 'Doodle', { look: { line: '#14b8a6', hat: 'party', eyes: 'happy' } }],
      ['bobbin', 'Bobbin', { look: { line: '#b05cf0', hat: 'flowers' } }],
      ['marzi', 'Marzi', { look: { line: '#ff6fa5', extra: 'bow', eyes: 'sparkle' } }],
    ] },
    { id: 'epic', name: 'Epic', at: 500n, pics: [
      ['royal', 'Royal Milbil', { look: { line: '#e0b000', hat: 'crown', extra: 'cape' } }],
      ['golden', 'Golden Milbil', { look: { line: '#d99a00', fill: '#ffe27a', eyes: 'sparkle' } }],
      ['rainbow', 'Rainbow Milbil', { look: { line: 'rainbow' } }],
      ['boo', 'Boo', { look: { line: '#9fb4ff', fill: '#eef2ff', ghost: true, eyes: 'big' } }],
      ['chef', 'Chef Bil', { look: { line: '#c86fd8', hat: 'chef', extra: 'apron' } }],
    ] },
    { id: 'legendary', name: 'Legendary', at: 1000n, note: 'The traditional milbils, drawn by hand.', pics: [
      ['petal', 'Petal', { art: 'art/petal.png', size: [283, 307], frame: [150, 150, 168] }],
      ['chomp', 'Chomp', { art: 'art/chomp.png', size: [283, 397], frame: [132, 208, 208] }],
      ['hattie', 'Hattie', { art: 'art/hattie.png', size: [283, 355], frame: [145, 183, 183] }],
      ['sunny', 'Sunny', { art: 'art/sunny.png', size: [283, 331], frame: [122, 160, 186] }],
      ['scoop', 'Scoop', { art: 'art/scoop.png', size: [283, 396], frame: [140, 207, 197] }],
    ] },
  ];

  const byId = new Map();
  for (const tier of TIERS) {
    tier.pics = tier.pics.map(([id, name, how]) => {
      // `short` is the name without the family name, for where space is tight.
      const pic = { id, name, short: name.replace(/ Milbil$/, ''), tier, ...how };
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
