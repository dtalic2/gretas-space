// ---------- What the game remembers, and the rules that change it ----------
//
// The save file holds coins, fuel, the cargo hold, how many of each vessel you
// own, flights in progress, and for each world you have touched: how many
// astronauts live there, which satellites orbit it, and whether it has been
// surveyed. The worlds themselves come from universe.js and never need saving.
//
// Time is the wall clock (seconds since 1970), so flights land and mines keep
// digging while the tab is closed.

import {
  VBY, SYS_BY, SYSTEMS, GOALS, ASTRONAUT_COST, FUEL_PACKS, STAR_LOCAL_FUEL,
  basePrice, elementOf,
} from './data.js';
import { getSystem, bodyById, hash } from './universe.js';

const KEY = 'alien.save.v1';
export const MAX_STATIONS = 6;
export const WATER_TO_FUEL = 30;
const AWAY_CAP = 2 * 3600;

export const now = () => Date.now() / 1000;

function fresh(){
  return {
    v: 1,
    coins: 100,
    idle: 2,              // astronauts at home, ready to fly
    fuel: 0,
    owned: {},            // vessel id -> how many you have (satellites leave this when launched)
    missions: [],
    nextId: 1,
    bodies: {},           // body id -> { crew, st: [satellite ids], sv: surveyed }
    unlocked: ['sol'],
    current: 'sol',
    inv: {},              // what is in the cargo hold, z -> amount (0 is water)
    mined: {},            // everything ever mined, z -> amount
    detected: {},         // z -> true once a survey has spotted it
    goals: {},
    stats: { bought: 0, launched: 0, hired: 0, sales: 0, earned: 0, fuelBought: 0 },
    sound: true,
    seenHelp: false,
    last: now(),
  };
}

export class Game {
  constructor(){
    this.s = fresh();
    this.events = [];
    this.version = 0;       // bumped whenever a world changes, so the scene knows to repaint
    this.lastTick = now();
    this.mineClock = 0;
    this.goalClock = 0;
    this._colonies = null;
  }

  // ---------------------------------------------------------------- saving
  load(){
    try {
      const raw = localStorage.getItem(KEY);
      if (raw){
        const d = JSON.parse(raw);
        if (d && d.v === 1){
          const f = fresh();
          this.s = Object.assign(f, d, { stats: Object.assign(f.stats, d.stats || {}) });
        }
      }
    } catch (e){ /* a broken save just means a fresh start */ }
    const away = Math.min(AWAY_CAP, Math.max(0, now() - (this.s.last || now())));
    if (away > 60){
      const before = this.cargoValue();
      this.dig(away, false);
      const gained = this.cargoValue() - before;
      const grant = this.grantPerSec() * away;
      this.s.coins += grant;
      this.events.push({ type: 'away', secs: away, cargo: gained, coins: grant });
    }
    this.lastTick = now();
    this.changed();
  }

  save(){
    this.s.last = now();
    try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch (e){ /* private mode */ }
  }

  reset(){
    try { localStorage.removeItem(KEY); } catch (e){ /* ignore */ }
    this.s = fresh();
    this.changed();
  }

  changed(){
    this.version++;
    this._colonies = null;
  }

  emit(e){ this.events.push(e); }

  // ---------------------------------------------------------------- worlds
  col(id){ return this.s.bodies[id] || null; }
  ensure(id){ return this.s.bodies[id] || (this.s.bodies[id] = { crew: 0, st: [], sv: 0 }); }

  crewAt(id){
    const b = bodyById(id);
    if (b && b.home) return this.s.idle;
    return this.s.bodies[id]?.crew || 0;
  }

  isKnown(id){
    const b = bodyById(id);
    if (!b) return false;
    if (b.home || b.kind === 'gateway') return true;
    const c = this.s.bodies[id];
    return !!(c && (c.sv || c.crew > 0));
  }

  stations(id){ return this.s.bodies[id]?.st || []; }
  crewedStations(id){ return this.stations(id).filter((v) => VBY[v].crew > 0).length; }

  capacity(id){
    const b = bodyById(id);
    let cap = b.cap || 0;
    for (const v of this.stations(id)) cap += VBY[v].crew * 2;
    return cap;
  }

  /** Room left once every flight already heading there has landed. */
  room(id){
    let incoming = 0, incomingCap = 0;
    for (const m of this.s.missions){
      if (m.to !== id || m.arrived) continue;
      incoming += m.crew;
      if (m.kind === 'sat') incomingCap += VBY[m.v].crew * 2;
    }
    return this.capacity(id) + incomingCap - this.crewAt(id) - incoming;
  }

  incoming(id){
    let n = 0;
    for (const m of this.s.missions) if (m.to === id && !m.arrived) n += m.crew;
    return n;
  }

  satsHeading(id){ return this.s.missions.filter((m) => m.to === id && !m.arrived && m.kind === 'sat').length; }

  /** Bodies with people on them (not counting home). */
  colonies(){
    if (!this._colonies){
      this._colonies = Object.keys(this.s.bodies).filter((id) => this.s.bodies[id].crew > 0);
    }
    return this._colonies;
  }

  colonyCount(){
    return this.colonies().filter((id) => bodyById(id)?.kind !== 'gateway').length;
  }

  asteroidColonies(sys){
    return this.colonies().filter((id) => {
      const b = bodyById(id);
      return b && b.kind === 'asteroid' && (!sys || b.sys === sys);
    }).length;
  }

  solPlanets(){
    return getSystem('sol').planets.filter((p) => p.home || this.crewAt(p.id) > 0).length;
  }

  totalCrew(){
    let n = this.s.idle;
    for (const id of this.colonies()) n += this.s.bodies[id].crew;
    for (const m of this.s.missions) if (!m.arrived) n += m.crew;
    return n;
  }

  collected(filter){
    let n = 0;
    for (const [k, v] of Object.entries(this.s.mined)){
      const z = +k;
      if (z > 0 && v >= 1 && (!filter || filter(z))) n++;
    }
    return n;
  }

  /** Places a flight can leave from: home (or the gateway) plus any colony
   *  sitting on water, because water is where you can refuel. */
  bases(sys){
    const S = getSystem(sys);
    const out = [];
    if (S.home && this.s.unlocked.includes(sys)) out.push(S.home);
    for (const id of this.colonies()){
      const b = bodyById(id);
      if (b && b.sys === sys && b.water > 0 && b.kind !== 'gateway' && !b.home) out.push(b);
    }
    return out;
  }

  reach(b){
    let best = null, dist = Infinity;
    for (const base of this.bases(b.sys)){
      if (base.id === b.id) continue;               // a depot can't send ships to itself
      const d = Math.abs(base.au - b.au);
      if (d < dist){ dist = d; best = base; }
    }
    return { dist, base: best };
  }

  /** Mining speed bonus: planets are richer than rocks, far systems richer
   *  still, and every crewed station overhead helps. */
  mult(b){
    const exotic = SYS_BY[b.sys].exotic;
    return (b.kind === 'planet' ? 1.5 : 1) * (1 + 0.5 * exotic) * (1 + 0.2 * this.crewedStations(b.id));
  }

  /** What one world digs per minute, element by element. */
  digRates(id){
    const b = bodyById(id);
    const crew = this.crewAt(id);
    if (!b || b.home || !b.dig || crew <= 0) return [];
    const m = this.mult(b) * crew;
    return b.dig.map((d) => ({ z: d.z, perMin: d.perMin * m }));
  }

  // ---------------------------------------------------------------- the fleet
  idle(vid){
    const owned = this.s.owned[vid] || 0;
    if (VBY[vid].kind === 'sat') return owned;
    let busy = 0;
    for (const m of this.s.missions) if (m.v === vid) busy++;
    return owned - busy;
  }

  travelTime(dist, v){ return 4 + (dist * 6) / v.speed; }
  warpTime(ly, v){ return 40 + (25 * Math.sqrt(ly)) / v.speed; }

  fuelFor(v, dist){
    if (v.kind === 'star') return Math.ceil(STAR_LOCAL_FUEL * (1 + dist) * 2);
    return Math.ceil(v.fuel * (1 + dist) * (v.kind === 'sat' ? 1 : 2));
  }
  warpFuel(v, ly){ return Math.ceil(v.fuel * Math.sqrt(ly) * 2); }

  /** Everything the launch panel needs to know about sending `vid` to `id`. */
  check(vid, id){
    const v = VBY[vid], b = bodyById(id);
    const out = { ok: false, reason: '', minCrew: 0, maxCrew: 0, eta: 0, fuel: 0, dist: 0, base: null };
    if (!b || b.home || b.kind === 'gateway'){ out.reason = 'Nothing to do here'; return out; }
    const { dist, base } = this.reach(b);
    out.dist = dist; out.base = base;
    if (!base){ out.reason = 'No base in this system'; return out; }
    const range = v.kind === 'star' ? Infinity : v.range;
    out.eta = this.travelTime(dist, v);
    out.fuel = this.fuelFor(v, dist);
    if (this.idle(vid) <= 0){ out.reason = 'All of them are busy'; return out; }
    if (dist > range + 1e-6){ out.reason = `Too far: needs ${dist.toFixed(2)} AU, flies ${range} AU`; return out; }
    if (v.kind === 'sat'){
      if (this.stations(id).length + this.satsHeading(id) >= MAX_STATIONS){ out.reason = 'Orbit is full'; return out; }
      out.minCrew = 0;
      out.maxCrew = Math.min(v.crew, this.s.idle);
    } else {
      const room = this.room(id);
      if (room <= 0){
        out.reason = this.capacity(id) === 0 && b.gas ? 'Nowhere to land. Put a crewed station in orbit first'
          : 'Full up. A station in orbit adds room';
        return out;
      }
      if (this.s.idle <= 0){ out.reason = 'No astronauts at home. Hire some in the Shop'; return out; }
      out.minCrew = 1;
      out.maxCrew = Math.min(v.crew, this.s.idle, room);
    }
    if (this.s.fuel < out.fuel){ out.reason = `Needs ${out.fuel} ⛽ fuel. You have ${Math.floor(this.s.fuel)}`; out.noFuel = true; return out; }
    out.ok = true;
    return out;
  }

  launch(vid, id, crew){
    const c = this.check(vid, id);
    if (!c.ok) return false;
    const v = VBY[vid], b = bodyById(id);
    crew = Math.max(c.minCrew, Math.min(c.maxCrew, Math.round(crew)));
    const t = now();
    const m = {
      id: this.s.nextId++, v: vid, kind: v.kind === 'sat' ? 'sat' : 'land', sys: b.sys, to: id, from: c.base.id,
      crew, t0: t, t1: t + c.eta, t2: v.kind === 'sat' ? 0 : t + c.eta * 2, arrived: false,
    };
    this.s.idle -= crew;
    this.s.fuel -= c.fuel;
    if (v.kind === 'sat') this.s.owned[vid]--;
    this.s.missions.push(m);
    this.s.stats.launched++;
    this.changed();
    this.emit({ type: 'launch', m });
    this.save();
    return m;
  }

  /** A quick launch for the Explore list: cheapest vessel of the right kind that can make it. */
  bestVessel(id, kind){
    if (kind === 'probe' && this.isKnown(id)) return null;
    let best = null;
    for (const vid of Object.keys(this.s.owned)){
      const v = VBY[vid];
      if (kind === 'probe' ? !(v.kind === 'sat' && v.crew === 0) : v.kind === 'sat') continue;
      const c = this.check(vid, id);
      if (c.ok && (!best || v.cost < VBY[best.vid].cost)) best = { vid, c };
    }
    return best;
  }

  checkWarp(vid, sys){
    const v = VBY[vid], def = SYS_BY[sys];
    const out = { ok: false, reason: '', eta: this.warpTime(def.ly, v), fuel: this.warpFuel(v, def.ly), minCrew: 2, maxCrew: 0 };
    if (this.s.unlocked.includes(sys)){ out.reason = 'Already unlocked'; return out; }
    if (this.s.missions.some((m) => m.kind === 'warp' && m.to === sys)){ out.reason = 'A saucer is already on its way'; return out; }
    if (this.idle(vid) <= 0){ out.reason = 'That saucer is busy'; return out; }
    if (v.warp < def.ly){ out.reason = `Too far: ${def.ly} light-years, warp reaches ${v.warp}`; return out; }
    if (this.s.idle < 2){ out.reason = 'Needs at least 2 astronauts at home'; return out; }
    out.maxCrew = Math.min(v.crew, this.s.idle);
    if (this.s.fuel < out.fuel){ out.reason = `Needs ${out.fuel.toLocaleString()} ⛽ fuel`; out.noFuel = true; return out; }
    out.ok = true;
    return out;
  }

  warp(vid, sys, crew){
    const c = this.checkWarp(vid, sys);
    if (!c.ok) return false;
    crew = Math.max(2, Math.min(c.maxCrew, Math.round(crew)));
    const t = now();
    const m = { id: this.s.nextId++, v: vid, kind: 'warp', sys: 'sol', to: sys, from: 'sol:earth', crew,
      t0: t, t1: t + c.eta, t2: t + c.eta * 2, arrived: false };
    this.s.idle -= crew;
    this.s.fuel -= c.fuel;
    this.s.missions.push(m);
    this.s.stats.launched++;
    this.changed();
    this.emit({ type: 'launch', m });
    this.save();
    return m;
  }

  // ---------------------------------------------------------------- the shop
  buyVessel(vid){
    const v = VBY[vid];
    if (this.s.coins < v.cost) return false;
    this.s.coins -= v.cost;
    this.s.owned[vid] = (this.s.owned[vid] || 0) + 1;
    this.s.stats.bought++;
    this.changed();
    this.save();
    return true;
  }

  hire(n){
    const cost = n * ASTRONAUT_COST;
    if (this.s.coins < cost) return false;
    this.s.coins -= cost;
    this.s.idle += n;
    this.s.stats.hired += n;
    this.changed();
    this.save();
    return true;
  }

  buyFuel(i){
    const p = FUEL_PACKS[i];
    if (!p || this.s.coins < p.cost) return false;
    this.s.coins -= p.cost;
    this.s.fuel += p.n;
    this.s.stats.fuelBought += p.n;
    this.save();
    return true;
  }

  refineWater(){
    const w = Math.floor(this.s.inv[0] || 0);
    if (w < 1) return 0;
    this.s.inv[0] -= w;
    this.s.fuel += w * WATER_TO_FUEL;
    this.save();
    return w;
  }

  // ---------------------------------------------------------------- the market
  /** Prices wander up and down over a few minutes, each element on its own
   *  rhythm, between about 65% and 135% of normal. */
  priceFactor(z, t = now()){
    const h = hash('price' + z);
    const p1 = 140 + (h % 160), p2 = 47 + ((h >> 8) % 50);
    const ph = ((h >> 16) % 1000) / 1000 * Math.PI * 2;
    return 1 + 0.24 * Math.sin(t / p1 + ph) + 0.1 * Math.sin(t / p2 + ph * 1.7);
  }

  price(z, t = now()){
    const p = basePrice(z) * this.priceFactor(z, t);
    return p < 3 ? Math.round(p * 10) / 10 : Math.round(p);
  }

  trend(z){
    const t = now();
    const d = this.priceFactor(z, t) - this.priceFactor(z, t - 15);
    return d > 0.004 ? 1 : d < -0.004 ? -1 : 0;
  }

  cargoValue(){
    let v = 0;
    for (const [k, amt] of Object.entries(this.s.inv)) v += Math.floor(amt) * basePrice(+k);
    return v;
  }

  sell(z, amount){
    const have = Math.floor(this.s.inv[z] || 0);
    const n = Math.min(have, Math.floor(amount ?? have));
    if (n <= 0) return 0;
    const coins = Math.round(n * this.price(z));
    this.s.inv[z] -= n;
    this.s.coins += coins;
    this.s.stats.sales++;
    this.s.stats.earned += coins;
    this.save();
    return coins;
  }

  sellAll(keepWater){
    let total = 0;
    for (const k of Object.keys(this.s.inv)){
      const z = +k;
      if (keepWater && z === 0) continue;
      const n = Math.floor(this.s.inv[z]);
      if (n <= 0) continue;
      const coins = Math.round(n * this.price(z));
      this.s.inv[z] -= n;
      total += coins;
    }
    if (total > 0){
      this.s.coins += total;
      this.s.stats.sales++;
      this.s.stats.earned += total;
      this.save();
    }
    return total;
  }

  // ---------------------------------------------------------------- the clock
  grantPerSec(){
    let g = 1;
    for (const sys of this.s.unlocked) if (sys !== 'sol') g += 2 * SYS_BY[sys].exotic;
    return g;
  }

  /** Coins per minute the mines would make if you sold at normal prices. */
  miningWorthPerMin(){
    let w = 0;
    for (const id of this.colonies()){
      const b = bodyById(id);
      if (b && b.worth) w += b.worth * this.mult(b) * this.s.bodies[id].crew;
    }
    return w;
  }

  dig(dt, announce = true){
    const inv = this.s.inv, mined = this.s.mined;
    for (const id of this.colonies()){
      const b = bodyById(id);
      if (!b || !b.dig || !b.dig.length) continue;
      const k = this.mult(b) * this.s.bodies[id].crew * dt / 60;
      for (const d of b.dig){
        const amt = d.perMin * k;
        const before = mined[d.z] || 0;
        inv[d.z] = (inv[d.z] || 0) + amt;
        mined[d.z] = before + amt;
        if (before < 1 && before + amt >= 1){
          this.emit({ type: d.z === 0 ? 'water' : 'discover', z: d.z, where: b.name, quiet: !announce });
        }
      }
    }
  }

  survey(b){
    const c = this.ensure(b.id);
    const first = !c.sv;
    c.sv = 1;
    let fresh = 0;
    for (const d of b.deposits){
      if (!this.s.detected[d.z]){ this.s.detected[d.z] = true; fresh++; }
    }
    if (first) this.emit({ type: 'survey', id: b.id, fresh, water: b.water > 0 });
  }

  arrive(m){
    if (m.kind === 'warp'){
      if (!this.s.unlocked.includes(m.to)) this.s.unlocked.push(m.to);
      const gw = getSystem(m.to).gateway;
      this.ensure(gw.id).crew += m.crew;
      this.emit({ type: 'unlock', sys: m.to });
      return;
    }
    const b = bodyById(m.to);
    const c = this.ensure(m.to);
    if (m.kind === 'sat') c.st.push(m.v);
    const room = this.capacity(m.to) - c.crew;
    const land = Math.max(0, Math.min(m.crew, room));
    this.s.idle += m.crew - land;              // anyone who cannot fit flies home
    const founded = c.crew === 0 && land > 0;
    c.crew += land;
    this.survey(b);
    this.emit({ type: 'arrive', m, body: b, founded, landed: land });
  }

  tick(t){
    // A hidden tab gets no frames, so the gap can be long: mining is linear, so
    // catching up in one go is exact (capped like time away from the game).
    const dt = Math.min(AWAY_CAP, Math.max(0, t - this.lastTick));
    this.lastTick = t;

    let dirty = false;
    const due = this.s.missions.filter((m) => !m.arrived && t >= m.t1).sort((a, b) => a.t1 - b.t1);
    for (const m of due){ m.arrived = true; this.arrive(m); dirty = true; }
    const keep = [];
    for (const m of this.s.missions){
      if (m.arrived && (m.kind === 'sat' || t >= m.t2)){
        if (m.kind !== 'sat') this.emit({ type: 'home', m });
        dirty = true;
      } else keep.push(m);
    }
    this.s.missions = keep;
    if (dirty){ this.changed(); this.save(); }

    this.s.coins += this.grantPerSec() * dt;

    this.mineClock += dt;
    if (this.mineClock >= 0.25){ this.dig(this.mineClock); this.mineClock = 0; }

    this.goalClock += dt;
    if (this.goalClock >= 0.5){ this.goalClock = 0; this.checkGoals(); }
  }

  checkGoals(){
    for (const g of GOALS){
      if (this.s.goals[g.id]) continue;
      const [have, need] = g.prog(this);
      if (have >= need){
        this.s.goals[g.id] = true;
        this.s.coins += g.reward;
        this.emit({ type: 'goal', goal: g });
        this.save();
      }
    }
  }

  nextGoals(n = 1){
    return GOALS.filter((g) => !this.s.goals[g.id]).slice(0, n);
  }
}

export { elementOf, SYSTEMS };
