/* The round profile picture: a random colour with a white initial. Once an
   account has put a milbil on, the milbil takes the circle, inside a ring for
   its tier, and the coloured initial stays on as a small tag at the corner. */
(function (PK) {
  'use strict';

  // Each of these holds white text at 4.5:1 or better, so the initial always
  // reads, and they are spread around the wheel so neighbours look different.
  const COLORS = [
    '#c92a2a', '#b9530a', '#a16207', '#5c7c0a', '#1f7a37',
    '#087f5b', '#0b7285', '#1971c2', '#364fc7', '#6741d9',
    '#862e9c', '#ae3ec9', '#d6336c', '#8d5524', '#4a5578',
  ];

  /* A random colour. New accounts get one nobody else is using while any are
     left; `anyColor` is for the dice button, where every colour is fair game.
     `avoid` is never returned, so pressing the dice always changes something. */
  function pickColor(accounts, avoid, anyColor) {
    let pool = COLORS.filter((color) => color !== avoid);
    if (!anyColor) {
      const uses = (color) => accounts.filter((a) => a.color === color).length;
      const fewest = Math.min(...pool.map(uses));
      pool = pool.filter((color) => uses(color) === fewest);
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /* "millbill" -> "M". Goes by whole characters, so a name that opens with an
     accent or an emoji keeps it in one piece. */
  function initialOf(name) {
    const text = String(name == null ? '' : name).trim();
    if (!text) return '?';
    let first = Array.from(text)[0];
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      for (const part of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) {
        first = part.segment;
        break;
      }
    }
    return first.toLocaleUpperCase();
  }

  /* who: { name, color, pic }. Size comes from CSS (--s on the avatar). */
  function el(who) {
    const node = document.createElement('span');
    node.className = 'avatar';
    node.style.setProperty('--c', who.color);
    node.setAttribute('aria-hidden', 'true');

    const pic = who.pic ? PK.pictures.get(who.pic) : null;
    const letter = document.createElement('span');
    letter.textContent = initialOf(who.name);
    if (!pic) {
      letter.className = 'avatar-letter';
      node.append(letter);
      return node;
    }

    // The disc clips the milbil and its ring to the circle; the tag sits
    // outside it so it can overlap the edge.
    node.dataset.tier = pic.tier.id;
    const disc = document.createElement('span');
    disc.className = 'avatar-disc';
    disc.append(PK.milbilArt.el(pic, 'round'));
    letter.className = 'avatar-tag';
    node.append(disc, letter);
    return node;
  }

  PK.avatar = { COLORS, pickColor, initialOf, el };
})(window.PK = window.PK || {});
