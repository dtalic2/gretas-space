/* Whole-number helpers for Point Keeper.

   Points are BigInt on purpose. "Type in as many points as you want" is an
   invitation to hold down the 9 key, and a plain Number starts rounding at
   9,007,199,254,740,993. */
(function (PK) {
  'use strict';

  const MAX_DIGITS = 50;        // the most digits one Add or Subtract will take

  const BIG_NAMES = [
    'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion',
    'septillion', 'octillion', 'nonillion', 'decillion', 'undecillion',
    'duodecillion', 'tredecillion', 'quattuordecillion', 'quindecillion',
    'sexdecillion', 'septendecillion', 'octodecillion', 'novemdecillion',
    'vigintillion',
  ];
  const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';

  // Borrow the reader's own separators (1,000 here, 1.000 in Berlin), but only
  // when their locale also writes digits the way this file does.
  let groupSep = ',';
  let decimalSep = '.';
  try {
    const parts = new Intl.NumberFormat().formatToParts(1234567.5);
    if (parts.some((p) => p.type === 'integer' && /^[0-9]+$/.test(p.value))) {
      for (const p of parts) {
        if (p.type === 'group') groupSep = p.value;
        if (p.type === 'decimal') decimalSep = p.value;
      }
    }
  } catch (err) { /* the defaults are fine */ }

  /* Anything that was stored -> BigInt. Never throws; rubbish counts as zero. */
  function big(value) {
    if (typeof value === 'bigint') return value;
    try { return BigInt(value); } catch (err) { return 0n; }
  }

  function digitsOnly(text) {
    return String(text == null ? '' : text).replace(/[^0-9]/g, '');
  }

  /* What a person typed -> BigInt, or null when there is nothing to use. */
  function parse(text) {
    const digits = digitsOnly(text).slice(0, MAX_DIGITS);
    return digits ? BigInt(digits) : null;
  }

  /* 1234567n -> { negative: false, groups: ['1', '234', '567'] } */
  function split(n) {
    n = big(n);
    let rest = (n < 0n ? -n : n).toString();
    const groups = [];
    while (rest.length > 3) {
      groups.unshift(rest.slice(-3));
      rest = rest.slice(0, -3);
    }
    groups.unshift(rest);
    return { negative: n < 0n, groups };
  }

  /* 1234567n -> "1,234,567", with a real minus sign when it is below zero. */
  function format(n) {
    const s = split(n);
    return (s.negative ? '−' : '') + s.groups.join(groupSep);
  }

  /* 1234567n -> { text: "1.2 million", exact: false }; null under a million.
     The figure is cut, not rounded, so it never claims more than there is. */
  function named(n) {
    n = big(n);
    const digits = (n < 0n ? -n : n).toString();
    if (digits.length < 7) return null;

    const thousands = Math.floor((digits.length - 1) / 3);
    const lead = digits.slice(0, digits.length - 3 * thousands);
    const tenth = digits[lead.length];
    const figure = lead + (tenth === '0' ? '' : decimalSep + tenth);
    const name = BIG_NAMES[thousands - 2];
    const power = String(3 * thousands).replace(/[0-9]/g, (d) => SUPERSCRIPT[d]);

    return {
      text: (n < 0n ? '−' : '') + (name ? figure + ' ' + name : figure + ' × 10' + power),
      exact: /^0*$/.test(digits.slice(lead.length + 1)),
    };
  }

  /* Short enough for a tile: every digit under a million, a name above it. */
  function compact(n) {
    const name = named(n);
    return name ? name.text : format(n);
  }

  function plural(n, one, many) {
    n = big(n);
    return n === 1n || n === -1n ? one : many;
  }

  PK.numbers = { MAX_DIGITS, groupSep, big, digitsOnly, parse, split, format, named, compact, plural };
})(window.PK = window.PK || {});
