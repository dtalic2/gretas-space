/* The accounts, and keeping them between visits.

   Everything lives in this browser's localStorage under one key. An account is
     { id, name, color, pic, points, best }
   where `points` and `best` are whole numbers kept as text (they can be far
   bigger than a Number holds), `best` is the most points the account has ever
   had, and `pic` is the id of the milbil on the profile (see pictures.js), or
   null for just the letter. */
(function (PK) {
  'use strict';

  const N = PK.numbers;
  const P = PK.pictures;

  const KEY = 'point-keeper.v1';
  const HEX = /^#[0-9a-f]{6}$/i;
  const WHOLE = /^-?\d{1,80}$/;

  const state = { accounts: [] };
  let persistent = true;        // false when the browser refuses to store anything

  function newId() {
    return 'a' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  /* Whatever was in storage -> accounts this page can trust. */
  function clean(data) {
    const accounts = [];
    const seen = new Set();
    const list = data && Array.isArray(data.accounts) ? data.accounts : [];

    for (const raw of list) {
      if (!raw || typeof raw.id !== 'string' || !raw.id || seen.has(raw.id)) continue;
      const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 60) : '';
      if (!name) continue;
      seen.add(raw.id);

      const points = WHOLE.test(raw.points) ? N.big(raw.points) : 0n;
      let best = WHOLE.test(raw.best) ? N.big(raw.best) : 0n;
      if (best < points) best = points;
      if (best < 0n) best = 0n;

      accounts.push({
        id: raw.id,
        name,
        color: HEX.test(raw.color) ? raw.color.toLowerCase() : '#6741d9',
        pic: P.isOpen(raw.pic, best) ? raw.pic : null,
        points: points.toString(),
        best: best.toString(),
      });
    }
    return accounts;
  }

  function read(raw) {
    let data = null;
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch (err) {
        // Not ours to throw away: park the unreadable copy before it is replaced.
        try { localStorage.setItem(KEY + '.unreadable', raw); } catch (err2) { /* nowhere to put it */ }
      }
    }
    state.accounts = clean(data);
  }

  function load() {
    let raw = null;
    try {
      localStorage.setItem(KEY + '.probe', '1');
      localStorage.removeItem(KEY + '.probe');
      raw = localStorage.getItem(KEY);
    } catch (err) {
      persistent = false;
    }
    read(raw);
  }

  /* Another tab changed things: take its word for it. */
  function reload() {
    try { read(localStorage.getItem(KEY)); } catch (err) { /* keep what we have */ }
  }

  function save() {
    if (!persistent) return true;
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, accounts: state.accounts }));
      return true;
    } catch (err) {
      return false;
    }
  }

  /* Run a change and save it. If the save fails the change is rolled back, so
     the page never shows something a reload would lose.
     Returns { ok, result }: `result` is null when the account was not found. */
  function commit(change) {
    const before = JSON.stringify(state.accounts);
    const result = change();
    if (save()) return { ok: true, result };
    state.accounts = JSON.parse(before);
    return { ok: false, result: null };
  }

  function find(id) {
    return state.accounts.find((account) => account.id === id) || null;
  }

  function addAccount(fields) {
    return commit(() => {
      const account = { id: newId(), name: fields.name, color: fields.color, pic: null, points: '0', best: '0' };
      state.accounts.push(account);
      return account.id;
    });
  }

  function updateAccount(id, fields) {
    return commit(() => {
      const account = find(id);
      if (!account) return null;
      account.name = fields.name;
      account.color = fields.color;
      return account.id;
    });
  }

  function removeAccount(id) {
    return commit(() => {
      const at = state.accounts.findIndex((account) => account.id === id);
      if (at < 0) return null;
      state.accounts.splice(at, 1);
      return id;
    });
  }

  /* Add `amount` points (negative to subtract). `opened` lists any tiers this
     took the account past for the first time; `was` is what undo needs. */
  function changePoints(id, amount) {
    return commit(() => {
      const account = find(id);
      if (!account) return null;
      const was = { points: N.big(account.points), best: N.big(account.best), pic: account.pic };
      const points = was.points + amount;
      const best = points > was.best ? points : was.best;
      account.points = points.toString();
      account.best = best.toString();
      return { was, points, best, opened: P.between(was.best, best) };
    });
  }

  /* Undo for changePoints. Puts the count and the high-water mark back. A
     milbil chosen since, from a tier that is locked again, goes back to
     whatever the account was wearing before. */
  function restorePoints(id, was) {
    return commit(() => {
      const account = find(id);
      if (!account) return null;
      account.points = was.points.toString();
      account.best = was.best.toString();
      if (account.pic && !P.isOpen(account.pic, was.best)) account.pic = was.pic;
      return account.id;
    });
  }

  /* Wear a milbil (null for just the letter). Refuses one that is still locked. */
  function setPic(id, picId) {
    return commit(() => {
      const account = find(id);
      if (!account) return null;
      if (picId !== null && !P.isOpen(picId, N.big(account.best))) return null;
      account.pic = picId;
      return account.id;
    });
  }

  PK.store = {
    KEY,
    state,
    isPersistent: () => persistent,
    load,
    reload,
    find,
    addAccount,
    updateAccount,
    removeAccount,
    changePoints,
    restorePoints,
    setPic,
  };
})(window.PK = window.PK || {});
