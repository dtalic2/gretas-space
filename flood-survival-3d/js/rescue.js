// ---------- Neighbours caught out on the low ground ----------
//
// This exists because of a hole in the shape of the game. By day 10 every gather
// site is under water, so the only thing left to do is watch the level climb.
// Rescues put the late game's income out on the flood itself: the deeper it
// gets, the more people are stranded and the more they are worth.
//
// Nobody drowns. If you leave somebody too long the county boat gets there
// first — you lose the money, not a person.
import * as THREE from 'three';
import { height, BOUND, SITES } from './terrain.js';
import { RESCUE } from './econ.js';
import { makeVillager, animateFigure } from './world.js';

const HOME = new THREE.Vector2(SITES.homestead.x, SITES.homestead.z);

export class Rescues {
  constructor(scene, audio){
    this.audio = audio;
    this.people = [];
    this.group = new THREE.Group();
    scene.add(this.group);

    // A small pool, reused. Six stranded at once is already a busy evening.
    const looks = [[0xb0764f, 0x5a4030], [0x4f8a6f, 0x2f3a44], [0x8a4f6f, 0x3a2f44],
                   [0x7c6bb0, 0x8f4b3c], [0x4f6f8a, 0x44392f], [0x6f8a4f, 0x443a2f]];
    for (let i = 0; i < 6; i++){
      const fig = makeVillager(...looks[i]);
      fig.visible = false;

      // A flare on a pole, so somebody waving on a shrinking island is findable
      // from across the valley in a downpour.
      const flare = new THREE.Mesh(
        new THREE.SphereGeometry(0.34, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xff7a3c, transparent: true, opacity: 0.95 }),
      );
      flare.position.set(0.5, 2.5, 0);
      fig.add(flare);
      const glow = new THREE.PointLight(0xff8a44, 2.2, 22, 2);
      glow.position.copy(flare.position);
      fig.add(glow);

      this.group.add(fig);
      this.people.push({ fig, flare, glow, state: 'idle', ground: 0, reward: 0, wave: i * 1.1 });
    }
  }

  get waiting(){ return this.people.filter((p) => p.state === 'stranded').length; }
  get following(){ return this.people.filter((p) => p.state === 'following').length; }
  get active(){ return this.people.filter((p) => p.state !== 'idle'); }

  /**
   * Strand somebody on ground that is about to go under. Returns false if there
   * is nowhere suitable left, which is what happens once the valley is all
   * either drowned or above the water line.
   */
  strand(level, day){
    const p = this.people.find((q) => q.state === 'idle');
    if (!p) return false;

    // Ground just above the waterline: high enough to stand on now, low enough
    // that it will not last. Sampled rather than solved — the height function is
    // cheap and this runs once at dawn.
    let best = null;
    for (let i = 0; i < 400; i++){
      const a = Math.random() * Math.PI * 2;
      const r = 26 + Math.random() * (BOUND - 30);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = height(x, z);
      if (y < level + 0.4 || y > level + 2.6) continue;
      if (Math.hypot(x - HOME.x, z - HOME.y) < RESCUE.minFromHome) continue;
      best = { x, y, z };
      break;
    }
    if (!best) return false;

    p.fig.position.set(best.x, best.y, best.z);
    p.fig.visible = true;
    p.ground = best.y;
    p.state = 'stranded';
    p.reward = Math.round(RESCUE.rewardBase + RESCUE.rewardPerDay * day);
    return true;
  }

  /** The nearest person still waiting, for the guide arrow. */
  nearestStranded(from){
    let best = null, bestD = Infinity;
    for (const p of this.people){
      if (p.state !== 'stranded') continue;
      const d = Math.hypot(from.x - p.fig.position.x, from.z - p.fig.position.z);
      if (d < bestD){ bestD = d; best = p; }
    }
    return best ? { person: best, dist: bestD } : null;
  }

  /** Whoever is close enough to pick up right now. */
  pickupCandidate(from){
    for (const p of this.people){
      if (p.state !== 'stranded') continue;
      if (Math.hypot(from.x - p.fig.position.x, from.z - p.fig.position.z) < RESCUE.pickupRadius) return p;
    }
    return null;
  }

  take(p, capacity){
    if (this.following >= capacity) return false;
    p.state = 'following';
    p.flare.visible = false;
    p.glow.visible = false;
    this.audio.ui();
    return true;
  }

  /** Everyone following you is home. Returns what they paid. */
  deliver(){
    let paid = 0, n = 0;
    for (const p of this.people){
      if (p.state !== 'following') continue;
      paid += p.reward;
      n++;
      p.state = 'idle';
      p.fig.visible = false;
      p.flare.visible = true;
      p.glow.visible = true;
    }
    return { paid, n };
  }

  /**
   * @param levelAt  (x, z) => water level there, so the levee is respected
   * @param onGone   called when somebody is picked up by the county boat instead
   */
  update(dt, t, playerPos, levelAt, onGone){
    let lead = playerPos;

    for (const p of this.people){
      if (p.state === 'idle') continue;
      const fig = p.fig;
      const level = levelAt(fig.position.x, fig.position.z);

      if (p.state === 'stranded'){
        // Waving, and the flare pulses so it reads at a distance.
        p.wave += dt * 3;
        fig.rotation.y = Math.sin(p.wave * 0.5) * 0.7;
        const pulse = 0.7 + Math.abs(Math.sin(p.wave)) * 0.6;
        p.flare.scale.setScalar(pulse);
        p.glow.intensity = 1.6 + pulse * 1.4;
        animateFigure(fig, dt, 0.15);
        fig.position.y = Math.max(p.ground, level - 1.05);

        if (level - p.ground > RESCUE.giveUpDepth){
          p.state = 'idle';
          fig.visible = false;
          onGone?.(p);
        }
        continue;
      }

      // Following: a loose queue behind whoever is in front.
      const dx = lead.x - fig.position.x, dz = lead.z - fig.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 2.2){
        const sp = Math.min(d * 1.6, 7.4) * dt;
        fig.position.x += (dx / d) * sp;
        fig.position.z += (dz / d) * sp;
        fig.rotation.y = Math.atan2(dx, dz);
        animateFigure(fig, dt, Math.min(1, d / 3));
      } else {
        animateFigure(fig, dt, 0.2);
      }
      fig.position.y = Math.max(height(fig.position.x, fig.position.z), level - 1.05);
      lead = fig.position;
    }
    void t;
  }

  /** Wipe the board — used when the game restarts. */
  clear(){
    for (const p of this.people){
      p.state = 'idle';
      p.fig.visible = false;
      p.flare.visible = true;
      p.glow.visible = true;
    }
  }
}
