// ---------- Everything the township remembers, and the rules that move it ----------
//
// One serialisable object plus the rules that mutate it. No THREE, no DOM: the
// scene is rebuilt from this and only this, which is why a reload puts every
// crop back at exactly the height it was.
//
// Time is real seconds accumulated per building, not wall-clock deadlines, so
// pausing the tab pauses the farm rather than silently finishing it.
import {
  CROPS, GOODS, MATS, MAT_IDS, BUILDINGS, ITEMS,
  CELL, HALF, START_COINS, START_MATS, townRadius,
  barnCap, barnCost, fieldCost, houseCost, houseCap,
  xpToLevel, MAX_LEVEL, ORDER_SLOTS, ORDER_REFILL, ORDER_PAY, ORDER_XP, happyMult,
  TRAIN_SECS, TRAIN_ITEMS, TRAIN_REWARD, questAt,
} from './econ.js';

const KEY = 'meadowvale.save.v1';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Where a footprint lands when you point at a cell — roughly centred. */
export function originFor(spec, cx, cz){
  return { x0: cx - ((spec.w - 1) >> 1), z0: cz - ((spec.d - 1) >> 1) };
}

/** World-space centre of a building sitting at cell origin x0,z0. */
export function centreOf(spec, x0, z0){
  return {
    x: (x0 + (spec.w - 1) / 2) * CELL,
    z: (z0 + (spec.d - 1) / 2) * CELL,
  };
}

export class GameState {
  constructor(){ this.reset(); }

  reset(){
    this.coins = START_COINS;
    this.xp = 0;
    this.level = 1;
    this.barnUps = 0;
    this.barn = {};                 // crops + goods, capped
    this.shed = { ...START_MATS };  // building materials, uncapped
    this.buildings = [];
    this.orders = [];
    this.orderTimer = 0;
    this.train = { status: 'idle', t: 0, want: [], reward: null };
    this.questIndex = 0;
    this.clock = 0.28;              // fraction of a day — opens mid-morning
    this.seenIntro = false;
    this.uid = 1;
    this.stat = { planted: 0, harvested: 0, made: {}, orders: 0, trains: 0, sold: 0, earned: 0 };

    this.seedTown();
    this.refillOrders();
  }

  /** The land you are given: a hall, a barn, a helipad and five ploughed squares. */
  seedTown(){
    this.add('hall', -1, -4);
    this.add('barn', 2, -4);
    this.add('helipad', -4, -4);
    for (let i = -2; i <= 2; i++) this.add('field', i, 1);
  }

  // ------------------------------------------------------------------ buildings
  add(type, x0, z0){
    const spec = BUILDINGS[type];
    const b = { uid: this.uid++, type, x0, z0 };
    if (spec.kind === 'field'){ b.crop = null; b.t = 0; }
    if (spec.kind === 'factory'){ b.queue = []; b.ready = []; }
    this.buildings.push(b);
    return b;
  }

  byUid(uid){ return this.buildings.find((b) => b.uid === uid); }
  count(type){ return this.buildings.reduce((n, b) => n + (b.type === type ? 1 : 0), 0); }
  ofKind(kind){ return this.buildings.filter((b) => BUILDINGS[b.type].kind === kind); }

  /** Every cell a building covers. */
  *cellsOf(b){
    const spec = BUILDINGS[b.type];
    for (let i = 0; i < spec.w; i++) for (let j = 0; j < spec.d; j++) yield [b.x0 + i, b.z0 + j];
  }

  occupied(){
    const set = new Set();
    for (const b of this.buildings) for (const [x, z] of this.cellsOf(b)) set.add(`${x},${z}`);
    return set;
  }

  inTown(x, z){
    const r = townRadius(this.level);
    return Math.abs(x) <= r && Math.abs(z) <= r && Math.abs(x) <= HALF && Math.abs(z) <= HALF;
  }

  /** null if you may build here, otherwise the reason you may not. */
  blocked(type, cx, cz, taken = this.occupied()){
    const spec = BUILDINGS[type];
    const { x0, z0 } = originFor(spec, cx, cz);
    for (let i = 0; i < spec.w; i++){
      for (let j = 0; j < spec.d; j++){
        const x = x0 + i, z = z0 + j;
        if (!this.inTown(x, z)) return 'outside the fence';
        if (taken.has(`${x},${z}`)) return 'something is already there';
      }
    }
    return null;
  }

  /** Coins the next one of these costs, with the scaling rules applied. */
  priceOf(type){
    const spec = BUILDINGS[type];
    if (spec.kind === 'field') return fieldCost(this.count('field'));
    if (spec.kind === 'house') return houseCost(spec, this.houseCount);
    return spec.cost ?? 0;
  }

  matsFor(type){ return BUILDINGS[type].mats ?? {}; }

  get houseCount(){ return this.ofKind('house').length; }
  get civicCount(){ return this.ofKind('civic').length; }

  /** null if you may buy it, otherwise why not. Checked before placement starts. */
  cannotBuy(type){
    const spec = BUILDINGS[type];
    if (spec.fixed) return 'not for sale';
    if (this.level < (spec.lvl ?? 1)) return `unlocks at level ${spec.lvl}`;
    if (spec.kind === 'house' && this.houseCount >= houseCap(this.civicCount)){
      return 'build a community building first';
    }
    if (this.coins < this.priceOf(type)) return 'not enough coins';
    for (const [id, n] of Object.entries(this.matsFor(type))){
      if ((this.shed[id] ?? 0) < n) return `short on ${MATS[id].name.toLowerCase()}`;
    }
    return null;
  }

  build(type, cx, cz){
    if (this.cannotBuy(type) || this.blocked(type, cx, cz)) return null;
    this.coins -= this.priceOf(type);
    for (const [id, n] of Object.entries(this.matsFor(type))) this.shed[id] -= n;
    const { x0, z0 } = originFor(BUILDINGS[type], cx, cz);
    return this.add(type, x0, z0);
  }

  /** Bulldoze. Half your coins back; materials are gone for good. */
  demolish(uid){
    const i = this.buildings.findIndex((b) => b.uid === uid);
    if (i < 0) return false;
    const b = this.buildings[i];
    if (BUILDINGS[b.type].fixed) return false;
    this.buildings.splice(i, 1);
    const back = Math.round(this.priceOf(b.type) * 0.4);
    this.coins += back;
    return back;
  }

  // ------------------------------------------------------------------ town figures
  get population(){ return this.ofKind('house').reduce((n, b) => n + BUILDINGS[b.type].pop, 0); }

  get happy(){
    let h = 0;
    for (const b of this.buildings) h += BUILDINGS[b.type].happy ?? 0;
    // A township that outgrows its facilities gets grumpy.
    return Math.max(0, Math.round(h - Math.max(0, this.population - this.civicCount * 25) * 0.25));
  }

  get payMult(){ return happyMult(this.happy); }

  // ------------------------------------------------------------------ barn
  get barnCap(){ return barnCap(this.barnUps); }
  get stored(){ return Object.values(this.barn).reduce((a, b) => a + b, 0); }
  get barnFree(){ return Math.max(0, this.barnCap - this.stored); }
  get barnUpgrade(){ return barnCost(this.barnUps); }

  /** Adds what fits and reports it — the caller decides how loudly to complain. */
  give(id, n = 1){
    const room = Math.min(n, this.barnFree);
    if (room > 0) this.barn[id] = (this.barn[id] ?? 0) + room;
    return room;
  }

  held(id){ return this.barn[id] ?? 0; }

  hasAll(need){ return Object.entries(need).every(([id, n]) => this.held(id) >= n); }

  take(need){
    if (!this.hasAll(need)) return false;
    for (const [id, n] of Object.entries(need)){
      this.barn[id] -= n;
      if (this.barn[id] <= 0) delete this.barn[id];
    }
    return true;
  }

  sell(id, n = 1){
    const have = Math.min(n, this.held(id));
    if (!have) return 0;
    const paid = have * (ITEMS[id].sell ?? 0);
    this.barn[id] -= have;
    if (this.barn[id] <= 0) delete this.barn[id];
    this.coins += paid;
    this.stat.sold += have;
    this.stat.earned += paid;
    this.addXp(Math.round((ITEMS[id].xp ?? 0) * have * 0.35));
    return paid;
  }

  upgradeBarn(){
    const { coins, mats } = this.barnUpgrade;
    if (this.coins < coins) return false;
    for (const [id, n] of Object.entries(mats)) if ((this.shed[id] ?? 0) < n) return false;
    this.coins -= coins;
    for (const [id, n] of Object.entries(mats)) this.shed[id] -= n;
    this.barnUps++;
    return true;
  }

  // ------------------------------------------------------------------ xp
  /** Returns the levels gained, so the caller can celebrate each one. */
  addXp(n){
    if (n <= 0) return [];
    this.xp += n;
    const gained = [];
    while (this.level < MAX_LEVEL && this.xp >= xpToLevel(this.level)){
      this.xp -= xpToLevel(this.level);
      this.level++;
      this.coins += this.level * 90;
      gained.push(this.level);
    }
    if (this.level >= MAX_LEVEL) this.xp = Math.min(this.xp, xpToLevel(MAX_LEVEL));
    return gained;
  }

  get xpNeed(){ return xpToLevel(this.level); }

  // ------------------------------------------------------------------ fields
  cropsOpen(){ return Object.keys(CROPS).filter((id) => CROPS[id].lvl <= this.level); }

  plant(b, cropId){
    if (b.crop) return false;
    const c = CROPS[cropId];
    if (!c || c.lvl > this.level || this.coins < c.seed) return false;
    this.coins -= c.seed;
    b.crop = cropId;
    b.t = 0;
    this.stat.planted++;
    return true;
  }

  /** Plant every empty field with what you can afford. The quality-of-life button. */
  plantAll(cropId){
    let n = 0;
    for (const b of this.ofKind('field')) if (!b.crop && this.plant(b, cropId)) n++;
    return n;
  }

  fieldReady(b){ return b.crop && b.t >= CROPS[b.crop].secs; }

  harvest(b){
    if (!this.fieldReady(b)) return null;
    const c = CROPS[b.crop];
    const got = this.give(b.crop, 1);
    if (!got) return { full: true };
    const id = b.crop;
    b.crop = null; b.t = 0;
    this.stat.harvested++;
    const lv = this.addXp(c.xp);
    return { id, xp: c.xp, levels: lv };
  }

  harvestAll(){
    const out = { items: {}, xp: 0, levels: [], full: false };
    for (const b of this.ofKind('field')){
      if (!this.fieldReady(b)) continue;
      const r = this.harvest(b);
      if (!r) continue;
      if (r.full){ out.full = true; break; }
      out.items[r.id] = (out.items[r.id] ?? 0) + 1;
      out.xp += r.xp;
      out.levels.push(...r.levels);
    }
    return out;
  }

  // ------------------------------------------------------------------ factories
  /** What this building can make, whether or not you have the ingredients. */
  recipesFor(type){ return Object.keys(GOODS).filter((id) => GOODS[id].where === type); }

  canQueue(b, goodId){
    const spec = BUILDINGS[b.type];
    if (b.queue.length >= spec.slots) return 'every bench is busy';
    if (!this.hasAll(GOODS[goodId].in)) return 'not enough in the barn';
    return null;
  }

  queue(b, goodId){
    if (this.canQueue(b, goodId)) return false;
    this.take(GOODS[goodId].in);
    b.queue.push({ id: goodId, t: 0, secs: GOODS[goodId].secs });
    return true;
  }

  /** Cancel the last thing queued and get the ingredients back. */
  unqueue(b){
    if (b.queue.length < 2) return false;      // never cancel the batch in progress
    const job = b.queue.pop();
    for (const [id, n] of Object.entries(GOODS[job.id].in)) this.give(id, n);
    return true;
  }

  collect(b){
    if (!b.ready.length) return null;
    const out = { items: {}, xp: 0, levels: [], full: false };
    while (b.ready.length){
      const id = b.ready[0];
      if (!this.give(id, 1)){ out.full = true; break; }
      b.ready.shift();
      out.items[id] = (out.items[id] ?? 0) + 1;
      const xp = GOODS[id].xp;
      out.xp += xp;
      out.levels.push(...this.addXp(xp));
      this.stat.made[id] = (this.stat.made[id] ?? 0) + 1;
    }
    return out;
  }

  // ------------------------------------------------------------------ orders
  /** Goods and crops the town could plausibly supply right now. */
  supplyPool(){
    const pool = Object.keys(CROPS).filter((id) => CROPS[id].lvl <= this.level);
    for (const [id, g] of Object.entries(GOODS)) if (this.count(g.where)) pool.push(id);
    return pool;
  }

  makeOrder(){
    const pool = this.supplyPool();
    if (!pool.length) return null;
    const kinds = clamp(randInt(1, 3), 1, pool.length);
    const items = [];
    const used = new Set();
    for (let i = 0; i < kinds; i++){
      let id = pick(pool), guard = 0;
      while (used.has(id) && guard++ < 12) id = pick(pool);
      if (used.has(id)) break;
      used.add(id);
      // Cheap things get asked for in bulk, dear things one or two at a time.
      const worth = ITEMS[id].sell;
      const qty = worth < 30 ? randInt(3, 7) : worth < 160 ? randInt(2, 4) : randInt(1, 2);
      items.push({ id, qty });
    }
    const raw = items.reduce((a, it) => a + ITEMS[it.id].sell * it.qty, 0);
    const rawXp = items.reduce((a, it) => a + (ITEMS[it.id].xp ?? 1) * it.qty, 0);
    return {
      uid: this.uid++,
      items,
      coins: Math.round(raw * ORDER_PAY * this.payMult),
      xp: Math.max(2, Math.round(rawXp * ORDER_XP)),
    };
  }

  refillOrders(){
    while (this.orders.length < ORDER_SLOTS){
      const o = this.makeOrder();
      if (!o) break;
      this.orders.push(o);
    }
  }

  canFill(o){ return o.items.every((it) => this.held(it.id) >= it.qty); }

  fillOrder(uid){
    const i = this.orders.findIndex((o) => o.uid === uid);
    if (i < 0) return null;
    const o = this.orders[i];
    if (!this.canFill(o)) return null;
    for (const it of o.items) this.take({ [it.id]: it.qty });
    this.coins += o.coins;
    this.stat.earned += o.coins;
    this.stat.orders++;
    const levels = this.addXp(o.xp);
    this.orders.splice(i, 1);
    this.orderTimer = 0;
    return { ...o, levels };
  }

  skipOrder(uid){
    const i = this.orders.findIndex((o) => o.uid === uid);
    if (i < 0) return false;
    this.orders.splice(i, 1);
    this.orderTimer = 0;
    return true;
  }

  // ------------------------------------------------------------------ train
  get hasStation(){ return this.count('station') > 0; }

  /** What the next load wants — rolled once and kept until it ships. */
  rollTrain(){
    const pool = this.supplyPool();
    if (!pool.length) return;
    const kinds = clamp(randInt(TRAIN_ITEMS[0], TRAIN_ITEMS[1]), 1, pool.length);
    const want = [];
    const used = new Set();
    for (let i = 0; i < kinds; i++){
      let id = pick(pool), guard = 0;
      while (used.has(id) && guard++ < 12) id = pick(pool);
      if (used.has(id)) break;
      used.add(id);
      const worth = ITEMS[id].sell;
      want.push({ id, qty: worth < 30 ? randInt(4, 8) : worth < 160 ? randInt(2, 4) : randInt(1, 2) });
    }
    this.train.want = want;
  }

  canSendTrain(){
    if (!this.hasStation || this.train.status !== 'idle') return false;
    if (!this.train.want.length) this.rollTrain();
    return this.train.want.every((w) => this.held(w.id) >= w.qty);
  }

  sendTrain(){
    if (!this.canSendTrain()) return false;
    for (const w of this.train.want) this.take({ [w.id]: w.qty });
    const n = randInt(TRAIN_REWARD[0], TRAIN_REWARD[1]);
    const reward = {};
    // Nails and planks are common, paint is what you wait for.
    const table = ['plank', 'plank', 'plank', 'nail', 'nail', 'brick', 'brick', 'glass', 'paint'];
    for (let i = 0; i < n; i++){
      const id = pick(table.filter((m) => m !== 'paint' || this.level >= 8));
      reward[id] = (reward[id] ?? 0) + 1;
    }
    reward.coins = Math.round(this.train.want.reduce((a, w) => a + ITEMS[w.id].sell * w.qty, 0) * 0.7);
    this.train = { status: 'out', t: 0, want: [], reward };
    this.stat.trains++;
    return true;
  }

  unloadTrain(){
    if (this.train.status !== 'back') return null;
    const reward = this.train.reward ?? {};
    for (const [id, n] of Object.entries(reward)){
      if (id === 'coins'){ this.coins += n; this.stat.earned += n; }
      else this.shed[id] = (this.shed[id] ?? 0) + n;
    }
    const levels = this.addXp(24);
    this.train = { status: 'idle', t: 0, want: [], reward: null };
    this.rollTrain();
    return { reward, levels };
  }

  // ------------------------------------------------------------------ quests
  get quest(){ return questAt(this.questIndex, this.level); }

  /** Called every tick; hands back the finished quest so the UI can cheer. */
  checkQuest(){
    const q = this.quest;
    if (!q.done(this)) return null;
    this.coins += q.coins;
    const levels = this.addXp(q.xp);
    this.questIndex++;
    return { ...q, levels };
  }

  // ------------------------------------------------------------------ the tick
  /**
   * dt is real seconds, already clamped by the caller. Returns the things that
   * finished this frame so main.js can pop a bubble over the right roof.
   */
  tick(dt){
    const events = { ripened: [], produced: [], newOrder: false, trainIn: false };

    for (const b of this.buildings){
      const spec = BUILDINGS[b.type];

      if (spec.kind === 'field' && b.crop){
        const secs = CROPS[b.crop].secs;
        const was = b.t;
        b.t = Math.min(secs, b.t + dt);
        if (was < secs && b.t >= secs) events.ripened.push(b);
      }

      if (spec.kind === 'factory' && b.queue.length){
        const job = b.queue[0];
        job.t += dt;
        if (job.t >= job.secs){
          b.queue.shift();
          b.ready.push(job.id);
          events.produced.push(b);
        }
      }
    }

    if (this.orders.length < ORDER_SLOTS){
      this.orderTimer += dt;
      if (this.orderTimer >= ORDER_REFILL){
        this.orderTimer = 0;
        const before = this.orders.length;
        this.refillOrders();
        events.newOrder = this.orders.length > before;
      }
    }

    if (this.train.status === 'out'){
      this.train.t += dt;
      if (this.train.t >= TRAIN_SECS){ this.train.status = 'back'; events.trainIn = true; }
    }

    return events;
  }

  // ------------------------------------------------------------------ save
  save(){
    try { localStorage.setItem(KEY, JSON.stringify(this)); } catch {}
  }

  load(){
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!Array.isArray(data?.buildings) || typeof data.coins !== 'number') return false;
      Object.assign(this, data);
      // Anything added to the save shape since a save was written.
      this.shed ??= { ...START_MATS };
      for (const id of MAT_IDS) this.shed[id] ??= 0;
      this.train ??= { status: 'idle', t: 0, want: [], reward: null };
      this.stat ??= { planted: 0, harvested: 0, made: {}, orders: 0, trains: 0, sold: 0, earned: 0 };
      this.stat.made ??= {};
      for (const b of this.buildings){
        const spec = BUILDINGS[b.type];
        if (spec?.kind === 'factory'){ b.queue ??= []; b.ready ??= []; }
      }
      this.refillOrders();
      return true;
    } catch { return false; }
  }

  static clear(){ try { localStorage.removeItem(KEY); } catch {} }
}
