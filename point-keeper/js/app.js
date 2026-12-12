/* Point Keeper — the screens.

   Two views share the page: everyone (#home) and one account (#account). The
   address hash says which, so the browser's own back button does what it looks
   like it should. Anything a person types reaches the page as text, never as
   markup. */
(function (PK) {
  'use strict';

  const N = PK.numbers;
  const P = PK.pictures;
  const A = PK.avatar;
  const M = PK.milbilArt;
  const store = PK.store;

  const $ = (id) => document.getElementById(id);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const NOT_SAVED = 'That could not be saved. This browser’s storage may be full.';

  /* ---------- small helpers ---------- */

  /* h('button', { class: 'btn', onclick: fn }, 'Label') */
  function h(tag, attrs, ...kids) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value == null || value === false) continue;
      if (key === 'text') node.textContent = value;
      else if (key === 'class') node.className = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? '' : value);
    }
    for (const kid of kids.flat()) {
      if (kid != null && kid !== false) node.append(kid);
    }
    return node;
  }

  const pointWord = (n) => N.plural(n, 'point', 'points');

  function tierChip(tier) {
    return h('span', { class: 'tier tier--' + tier.id, text: tier.name });
  }

  function hint(node, message, bad) {
    node.textContent = message;
    node.classList.toggle('bad', !!bad);
  }

  /* Replay a one-shot CSS animation, even if it is already mid-run. */
  function replay(node, name) {
    node.classList.remove(name);
    void node.offsetWidth;
    node.classList.add(name);
  }

  /* ---------- which screen ---------- */

  const home = $('home');
  const accountView = $('account');
  const grid = $('grid');

  let currentId = null;        // the account on screen, or null for everyone
  let cameFromHome = false;    // true when "Everyone" can simply step back
  let homeScroll = 0;

  const current = () => (currentId ? store.find(currentId) : null);

  function route() {
    let id = null;
    const match = /^#\/a\/([^/]+)$/.exec(location.hash);
    if (match) {
      try { id = decodeURIComponent(match[1]); } catch (err) { id = null; }
    }
    const account = id ? store.find(id) : null;
    if (account) {
      showAccount(account);
      return;
    }
    if (location.hash && location.hash !== '#/') {
      history.replaceState(null, '', location.pathname + location.search);
    }
    showHome();
  }

  function showHome() {
    const arriving = home.hidden;
    const leaving = currentId;
    currentId = null;
    cameFromHome = false;
    closeAmount(true);
    accountView.hidden = true;
    home.hidden = false;
    document.body.append(toastBox);        // floats over the bottom of the list
    document.title = 'Point Keeper';
    renderHome();
    if (arriving) {
      window.scrollTo(0, homeScroll);
      const tile = leaving && findTile(leaving);
      if (tile) tile.focus({ preventScroll: true });
    }
  }

  function showAccount(account) {
    const switching = currentId !== account.id;
    currentId = account.id;
    home.hidden = true;
    accountView.hidden = false;
    $('noteSlot').append(toastBox);        // sits under the buttons, covering nothing
    document.title = account.name + ' · Point Keeper';
    if (switching) closeAmount(true);
    renderAccount();
    if (switching) {
      window.scrollTo(0, 0);
      $('whoName').focus({ preventScroll: true });
    }
  }

  function goHome() {
    if (cameFromHome) {
      cameFromHome = false;
      history.back();          // lands on #home through the hashchange below
      return;
    }
    history.replaceState(null, '', location.pathname + location.search);
    route();
  }

  /* Redraw whatever is showing, without moving the scroll or the focus. */
  function refresh() {
    if (!currentId) renderHome();
    else if (current()) renderAccount();
    else route();
  }

  /* ---------- everyone ---------- */

  function findTile(id) {
    return Array.from(grid.querySelectorAll('.tile')).find((tile) => tile.dataset.id === id) || null;
  }

  function renderHome(freshId) {
    const accounts = store.state.accounts;
    grid.replaceChildren(...accounts.map((account) => tile(account, account.id === freshId)));
    grid.hidden = accounts.length === 0;
    $('empty').hidden = accounts.length > 0;
    $('addAccount').hidden = accounts.length === 0;
    $('tagline').textContent = accounts.length
      ? 'Tap an account to add or subtract points.'
      : 'Keep score for everyone, one account each.';
  }

  function tile(account, fresh) {
    const points = N.big(account.points);
    const link = h('a', {
      class: fresh ? 'tile tile-new' : 'tile',
      href: '#/a/' + encodeURIComponent(account.id),
      'data-id': account.id,
    },
      A.el(account),
      h('span', { class: 'tile-name', text: account.name }),
      h('span', { class: 'tile-points' },
        h('b', { text: N.compact(points) }), ' ', h('small', { text: pointWord(points) })));

    link.addEventListener('click', (event) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      cameFromHome = true;
      homeScroll = window.scrollY;
    });
    return h('li', null, link);
  }

  /* ---------- one account ---------- */

  function renderAccount(keepScore) {
    const account = current();
    if (!account) return;

    $('whoPic').replaceChildren(A.el(account));
    $('whoName').textContent = account.name;

    const have = P.count(N.big(account.best));
    let chip = `🔓 ${have} of ${P.TOTAL} milbils unlocked`;
    if (!have) chip = `🔒 Milbils unlock at ${N.format(P.FIRST.at)} points`;
    if (have === P.TOTAL) chip = `🏆 All ${P.TOTAL} milbils unlocked`;
    $('picsChip').textContent = chip;

    if (!keepScore) setScore(N.big(account.points));
    renderGoal(account);
    if (mode) refreshAmount();
  }

  /* The bar under the points: how far to the next set of milbils. */
  function renderGoal(account) {
    const points = N.big(account.points);
    const best = N.big(account.best);
    const next = P.next(best);
    const fill = $('goalFill');
    const text = $('goalText');

    if (!next) {
      fill.style.width = '100%';
      text.textContent = 'Every milbil is unlocked!';
      return;
    }

    const opened = P.reached(best);
    const floor = opened.length ? opened[opened.length - 1].at : 0n;
    const need = next.at - points;
    const done = points > floor ? Number(((points - floor) * 1000n) / (next.at - floor)) / 10 : 0;

    fill.style.width = Math.min(100, Math.max(0, done)) + '%';
    text.replaceChildren(
      h('b', { text: N.format(need) }),
      ` more ${pointWord(need)} to unlock ${next.pics.length} `,
      tierChip(next),
      ' milbils');
  }

  /* ---------- the big number ---------- */

  const scoreNum = $('scoreNum');
  const SAFE = BigInt(Number.MAX_SAFE_INTEGER);
  let scoreFrame = 0;
  let scoreTimer = 0;

  /* Draws the digits with a break allowed after every separator, so a truly
     enormous number wraps between groups instead of mid-group. `chars` sizes
     the text; passing it keeps the size steady while the number is rolling. */
  function paintScore(n, chars) {
    const s = N.split(n);
    const kids = [];
    if (s.negative) kids.push('−');
    s.groups.forEach((group, i) => {
      const last = i === s.groups.length - 1;
      kids.push(last ? group : group + N.groupSep);
      if (!last) kids.push(document.createElement('wbr'));
    });
    scoreNum.replaceChildren(...kids);
    scoreNum.style.setProperty('--chars', String(Math.max(3, chars || N.format(n).length)));
  }

  function stopRolling() {
    cancelAnimationFrame(scoreFrame);
    clearTimeout(scoreTimer);
    scoreFrame = 0;
    scoreTimer = 0;
  }

  function setScore(n) {
    stopRolling();
    paintScore(n);
    const name = N.named(n);
    $('scoreName').textContent = name ? (name.exact ? '' : 'about ') + name.text : '';
  }

  function rollScore(from, to) {
    stopRolling();
    const small = (v) => v <= SAFE && v >= -SAFE;
    if (calm.matches || document.visibilityState !== 'visible' || !small(from) || !small(to)) {
      setScore(to);
      return;
    }

    const a = Number(from);
    const b = Number(to);
    const chars = Math.max(N.format(from).length, N.format(to).length);
    const started = performance.now();
    const length = 500;

    const frame = (now) => {
      const t = Math.min(1, (now - started) / length);
      if (t >= 1) {
        setScore(to);
        return;
      }
      paintScore(BigInt(Math.round(a + (b - a) * (1 - Math.pow(1 - t, 3)))), chars);
      scoreFrame = requestAnimationFrame(frame);
    };
    scoreFrame = requestAnimationFrame(frame);
    // A tab that stops painting part-way still has to end on the right number.
    scoreTimer = setTimeout(() => setScore(to), length + 250);
    replay(scoreNum, 'pop');
  }

  /* The little "+25" that floats up off the number. */
  function floatDelta(signed) {
    if (calm.matches || !signed) return;
    const size = signed < 0n ? -signed : signed;
    const chip = h('span', {
      class: signed > 0n ? 'delta delta-add' : 'delta delta-sub',
      text: (signed > 0n ? '+' : '−') + N.compact(size),
      'aria-hidden': 'true',
    });
    $('score').append(chip);
    const done = () => chip.remove();
    chip.addEventListener('animationend', done);
    setTimeout(done, 1600);
  }

  /* ---------- typing an amount ---------- */

  const amount = $('amount');
  const amountInput = $('amountInput');
  const addBtn = $('addBtn');
  const subBtn = $('subBtn');
  let mode = null;             // 'add', 'sub', or null while the box is shut

  function openAmount(next) {
    if (mode === next) {
      closeAmount();
      return;
    }
    mode = next;
    amount.hidden = false;
    amount.dataset.mode = next;
    addBtn.parentElement.classList.add('is-open');
    addBtn.setAttribute('aria-expanded', String(next === 'add'));
    subBtn.setAttribute('aria-expanded', String(next === 'sub'));
    $('amountLabel').textContent = next === 'add' ? 'How many points to add?' : 'How many points to subtract?';
    hint($('amountHint'), '');
    refreshAmount();
    amountInput.focus();
  }

  function closeAmount(quietly) {
    const was = mode;
    mode = null;
    amount.hidden = true;
    amountInput.value = '';
    addBtn.parentElement.classList.remove('is-open');
    addBtn.setAttribute('aria-expanded', 'false');
    subBtn.setAttribute('aria-expanded', 'false');
    if (was && !quietly) (was === 'add' ? addBtn : subBtn).focus();
  }

  /* Keeps the button label and the sum under the box in step with the typing. */
  function refreshAmount() {
    const account = current();
    if (!account || !mode) return;
    const n = N.parse(amountInput.value);
    const verb = mode === 'add' ? 'Add' : 'Subtract';
    $('amountGo').textContent = n ? `${verb} ${N.compact(n)} ${pointWord(n)}` : `${verb} points`;
    if (!n) {
      $('amountMath').textContent = '';
      return;
    }
    const now = N.big(account.points);
    const then = mode === 'add' ? now + n : now - n;
    $('amountMath').textContent =
      `${N.format(now)} ${mode === 'add' ? '+' : '−'} ${N.format(n)} = ${N.format(then)}`;
  }

  amountInput.addEventListener('input', () => {
    const typed = amountInput.value;
    const digits = N.digitsOnly(typed);
    const kept = digits.slice(0, N.MAX_DIGITS);
    if (typed !== kept) amountInput.value = kept;

    // "5,000" and "5 000" are fine and need no comment; "5.5" or "five" do.
    let message = '';
    if (digits.length > N.MAX_DIGITS) message = `That is as big as one go can be: ${N.MAX_DIGITS} digits.`;
    else if (/[^0-9,\s'_]/.test(typed)) message = 'Only whole numbers work here.';
    hint($('amountHint'), message);
    refreshAmount();
  });

  amount.addEventListener('submit', (event) => {
    event.preventDefault();
    const account = current();
    if (!account || !mode) return;
    const n = N.parse(amountInput.value);
    if (!n) {
      hint($('amountHint'), 'Type a number bigger than zero first.', true);
      replay(amountInput, 'shake');
      amountInput.focus();
      return;
    }
    const signed = mode === 'add' ? n : -n;
    closeAmount();
    changePoints(account.id, signed);
  });

  amount.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeAmount();
    }
  });

  /* ---------- changing points ---------- */

  function changePoints(id, signed) {
    const res = store.changePoints(id, signed);
    if (!res.ok || !res.result) {
      toast(NOT_SAVED);
      return;
    }
    const { was, points, opened } = res.result;
    const account = store.find(id);
    showMove(id, was.points, points, signed);

    const size = signed < 0n ? -signed : signed;
    const what = `${N.compact(size)} ${pointWord(size)}`;
    const message = signed > 0n
      ? `Added ${what} to ${account.name}.`
      : `Subtracted ${what} from ${account.name}.`;
    const undo = { label: 'Undo', run: () => undoPoints(id, was) };

    // The party covers the page, so the message (and its Undo) waits for it.
    if (opened.length) celebrate(account, opened, () => toast(message, undo));
    else toast(message, undo);
  }

  function undoPoints(id, was) {
    const account = store.find(id);
    if (!account) return;
    const from = N.big(account.points);
    const res = store.restorePoints(id, was);
    if (!res.ok || !res.result) {
      toast(NOT_SAVED);
      return;
    }
    showMove(id, from, was.points, 0n);
    toast('Undone.');
  }

  function showMove(id, from, to, signed) {
    if (currentId !== id) {
      refresh();
      return;
    }
    renderAccount(true);
    rollScore(from, to);
    floatDelta(signed);
  }

  /* ---------- milbils ---------- */

  const picturesBox = $('pictures');

  function wear(id, picId) {
    const res = store.setPic(id, picId);
    if (!res.ok || !res.result) return false;
    refresh();
    return true;
  }

  function openPictures() {
    if (!current()) return;
    paintPictures();
    picturesBox.showModal();
    picturesBox.querySelector('.dialog-body').scrollTop = 0;
    const chosen = $('picsForm').querySelector('input:checked');
    if (chosen) {
      chosen.focus({ preventScroll: true });
      chosen.parentElement.scrollIntoView({ block: 'nearest' });
    }
  }

  function paintPictures() {
    const account = current();
    if (!account) return;
    const best = N.big(account.best);
    const points = N.big(account.points);
    const next = P.next(best);

    $('picturesTitle').textContent = `Milbils for ${account.name}`;
    $('picsPreview').replaceChildren(A.el(account));
    $('picsCount').textContent = `${P.count(best)} of ${P.TOTAL} unlocked`;
    $('picsNext').textContent = next
      ? `${N.format(next.at - points)} more ${pointWord(next.at - points)} for the next ${next.pics.length}.`
      : 'That is every single one!';

    const kids = [
      h('label', { class: 'pick pick-letter' },
        picRadio(account, null),
        h('span', { class: 'pick-face' },
          A.el({ name: account.name, color: account.color, pic: null }),
          h('span', { text: 'Just the letter' }))),
    ];

    for (const tier of P.TIERS) {
      const open = tier.at <= best;
      const at = `${N.format(tier.at)} points`;
      kids.push(h('div', { class: 'tier-head' },
        tierChip(tier),
        h('span', { class: 'tier-at', text: at }),
        h('span', {
          class: open ? 'tier-state is-open' : 'tier-state',
          text: open ? 'Unlocked' : `${N.format(tier.at - points)} to go`,
        })));
      if (tier.note) kids.push(h('p', { class: 'tier-note', text: tier.note }));

      kids.push(h('div', { class: 'picks' }, tier.pics.map((pic) => (open
        ? h('label', { class: 'pick', title: pic.name },
            picRadio(account, pic),
            h('span', { class: 'pick-face' }, milbilCard(pic)))
        : h('span', {
            class: 'pick is-locked',
            role: 'img',
            title: `${pic.name} unlocks at ${at}`,
            'aria-label': `${pic.name}. Locked: unlocks at ${at}.`,
          },
            h('span', { class: 'pick-face' }, milbilCard(pic)),
            h('span', { class: 'pick-lock', text: '🔒' }))))));
    }
    $('picsForm').replaceChildren(...kids);
  }

  /* All of one milbil in its dark window, with its name underneath. */
  function milbilCard(pic) {
    return [
      h('span', { class: 'pick-art' }, M.el(pic, 'whole')),
      h('span', { class: 'pick-name', text: pic.short }),
    ];
  }

  /* One choice in the milbil list. Choosing it puts it on straight away. */
  function picRadio(account, pic) {
    const picId = pic ? pic.id : null;
    const input = h('input', { type: 'radio', name: 'pic', value: picId || '', 'aria-label': pic ? pic.name : null });
    input.checked = account.pic === picId;
    input.addEventListener('change', () => {
      if (!input.checked || !wear(account.id, picId)) return;
      const now = store.find(account.id);
      if (now) $('picsPreview').replaceChildren(A.el(now));
    });
    return input;
  }

  /* ---------- unlocking ---------- */

  const unlockedBox = $('unlocked');
  let afterParty = null;

  function celebrate(account, tiers, after) {
    const count = tiers.reduce((sum, tier) => sum + tier.pics.length, 0);
    const top = tiers[tiers.length - 1];

    $('unlockedTitle').textContent = `${count} new milbils unlocked!`;
    $('unlockedBody').replaceChildren(
      `${account.name} reached `, h('b', { text: `${N.format(top.at)} points` }), '.');
    $('unlockedPics').replaceChildren(...tiers.map((tier) => h('div', { class: 'party-tier' },
      tierChip(tier),
      h('div', { class: 'party-row' }, tier.pics.map((pic, i) => h('button', {
        class: 'party-pic',
        type: 'button',
        title: pic.name,
        'aria-label': `Put ${pic.name} on the profile`,
        style: `--i:${i}`,
        onclick: () => {
          wear(account.id, pic.id);
          unlockedBox.close();
        },
      }, milbilCard(pic)))))));

    const open = () => {
      if (!store.find(account.id)) return;
      afterParty = after;
      if (unlockedBox.open) return;
      unlockedBox.showModal();
      // Focus the card, not the first milbil, so a stray Enter picks nothing.
      $('partyCard').focus({ preventScroll: true });
      confetti();
    };
    // Let the number finish rolling first, so the points land before the party.
    if (calm.matches) open();
    else setTimeout(open, 650);
  }

  unlockedBox.addEventListener('close', () => {
    const next = afterParty;
    afterParty = null;
    $('confetti').replaceChildren();
    if (next) next();
  });

  // The party fills the screen; a tap outside the card means "not now".
  unlockedBox.addEventListener('click', (event) => {
    if (event.target === unlockedBox) unlockedBox.close();
  });

  function confetti() {
    if (calm.matches) return;
    const colors = ['#ffc83d', '#e64980', '#4dabf7', '#51cf66', '#b197fc', '#ff922b'];
    const bits = [];
    for (let i = 0; i < 80; i++) {
      const bit = document.createElement('i');
      bit.style.cssText = [
        `left:${(Math.random() * 100).toFixed(1)}%`,
        `width:${(7 + Math.random() * 6).toFixed(1)}px`,
        `height:${(10 + Math.random() * 8).toFixed(1)}px`,
        `background:${colors[i % colors.length]}`,
        `--fall:${(1.7 + Math.random() * 1.6).toFixed(2)}s`,
        `--wait:${(Math.random() * 0.6).toFixed(2)}s`,
        `--lean:${((Math.random() * 2 - 1) * 14).toFixed(1)}vw`,
        `--turn:${Math.round((Math.random() * 2 - 1) * 900)}deg`,
      ].join(';');
      bits.push(bit);
    }
    const layer = $('confetti');
    layer.replaceChildren(...bits);
    setTimeout(() => {
      if (layer.firstChild === bits[0]) layer.replaceChildren();
    }, 4500);
  }

  /* ---------- new and edit ---------- */

  const editor = $('editor');
  const nameInput = $('nameInput');
  let draft = null;            // { id, color, pic } while the editor is open

  function openEditor(account) {
    draft = account
      ? { id: account.id, color: account.color, pic: account.pic }
      : { id: null, color: A.pickColor(store.state.accounts), pic: null };

    $('editorTitle').textContent = account ? 'Edit account' : 'New account';
    $('saveBtn').textContent = account ? 'Save' : 'Add account';
    $('deleteBtn').hidden = !account;
    $('starterNote').hidden = !!account;
    nameInput.value = account ? account.name : '';
    hint($('nameHint'), '');
    paintDraft();

    editor.showModal();
    nameInput.focus();
    if (account) nameInput.select();
  }

  function paintDraft() {
    if (!draft) return;
    $('preview').replaceChildren(A.el({ name: nameInput.value, color: draft.color, pic: draft.pic }));
  }

  nameInput.addEventListener('input', () => {
    hint($('nameHint'), '');
    paintDraft();
  });

  $('reroll').addEventListener('click', () => {
    if (!draft) return;
    draft.color = A.pickColor(store.state.accounts, draft.color, true);
    paintDraft();
  });

  $('editorForm').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!draft) return;

    const name = nameInput.value.replace(/\s+/g, ' ').trim();
    if (!name) {
      hint($('nameHint'), 'Type a name first.', true);
      replay(nameInput, 'shake');
      nameInput.focus();
      return;
    }

    const adding = !draft.id;
    const fields = { name, color: draft.color };
    const res = adding ? store.addAccount(fields) : store.updateAccount(draft.id, fields);
    if (!res.ok) {
      hint($('nameHint'), NOT_SAVED, true);
      return;
    }
    editor.close();

    if (!adding) {
      route();                 // redraws the account, or goes home if it has gone
      return;
    }
    renderHome(res.result);
    const fresh = findTile(res.result);
    if (fresh) fresh.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
    toast(`${name} is in. Tap the account to add points.`);
  });

  $('deleteBtn').addEventListener('click', async () => {
    const account = draft && store.find(draft.id);
    if (!account) return;
    const points = N.big(account.points);
    const sure = await ask({
      title: `Delete ${account.name}?`,
      body: `${account.name} and their ${N.compact(points)} ${pointWord(points)} will be gone for good.`,
      yes: 'Delete',
      no: 'Keep',
    });
    if (!sure) return;

    const res = store.removeAccount(account.id);
    if (!res.ok) {
      hint($('nameHint'), NOT_SAVED, true);
      return;
    }
    editor.close();
    goHome();
    toast(`Deleted ${account.name}.`);
  });

  editor.addEventListener('close', () => {
    draft = null;
  });

  /* ---------- are you sure? ---------- */

  function ask(question) {
    return new Promise((resolve) => {
      const box = $('confirm');
      $('confirmTitle').textContent = question.title;
      $('confirmBody').textContent = question.body;
      $('confirmYes').textContent = question.yes;
      $('confirmNo').textContent = question.no;
      box.returnValue = '';
      box.addEventListener('close', () => resolve(box.returnValue === 'yes'), { once: true });
      box.showModal();
      $('confirmNo').focus();
    });
  }

  /* ---------- little messages ---------- */

  // One message at a time. It is a single element that moves with the screen
  // (see showHome and showAccount), so an Undo survives going back to everyone.
  const toastBox = $('toast');
  let toastTimer = 0;

  function hideToast() {
    clearTimeout(toastTimer);
    toastBox.hidden = true;
  }

  /* action: { label, run } adds a button, and keeps the message up longer. */
  function toast(message, action) {
    clearTimeout(toastTimer);
    toastBox.replaceChildren(h('span', { text: message }));
    if (action) {
      toastBox.append(h('button', {
        type: 'button',
        text: action.label,
        onclick: () => {
          hideToast();
          action.run();
        },
      }));
    }
    toastBox.hidden = false;
    replay(toastBox, 'in');
    toastTimer = setTimeout(hideToast, action ? 8000 : 3500);
  }

  /* ---------- wiring ---------- */

  $('addAccount').addEventListener('click', () => openEditor(null));
  $('addFirst').addEventListener('click', () => openEditor(null));
  $('editBtn').addEventListener('click', () => {
    const account = current();
    if (account) openEditor(account);
  });
  $('back').addEventListener('click', (event) => {
    event.preventDefault();
    goHome();
  });
  $('picBtn').addEventListener('click', openPictures);
  $('picsChip').addEventListener('click', openPictures);
  $('picsForm').addEventListener('submit', (event) => event.preventDefault());
  addBtn.addEventListener('click', () => openAmount('add'));
  subBtn.addEventListener('click', () => openAmount('sub'));
  $('amountClose').addEventListener('click', () => closeAmount());

  for (const button of document.querySelectorAll('[data-close]')) {
    button.addEventListener('click', () => button.closest('dialog').close());
  }

  window.addEventListener('hashchange', route);

  // Another tab or window changed the points: show what it saved.
  window.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== store.KEY) return;
    store.reload();
    if (picturesBox.open && current()) paintPictures();
    route();
  });

  /* ---------- go ---------- */

  $('starterNote').textContent =
    `Everyone starts as their first letter in a coloured circle. Milbils unlock from ${N.format(P.FIRST.at)} points.`;
  // The picture over "No accounts yet": a letter, and two of what it can become.
  $('emptyArt').replaceChildren(
    A.el({ name: 'A', color: '#d6336c', pic: null }),
    A.el({ name: 'B', color: '#1971c2', pic: 'giggle' }),
    A.el({ name: 'C', color: '#1f7a37', pic: 'chomp' }));
  store.load();
  $('unsaved').hidden = store.isPersistent();
  route();
})(window.PK = window.PK || {});
