// Your best creatures follow you around in a little line, hopping along
// behind you up and down the stairs.

import * as THREE from '../vendor/three.module.js';
import { BY_ID, earnOf } from './data.js';
import { state } from './save.js';
import { makeCreature, animateCreature } from './creature.js';
import { damp, dampAngle } from './toon.js';

export const MAX_PETS = 5;

export class Pets {
  constructor(scene) {
    this.scene = scene;
    this.list = [];      // { key, model, pos, yaw, speed }
  }

  // The top few by earnings (a shiny one counts as its own pet).
  best() {
    const all = [];
    for (const [id, rec] of Object.entries(state.owned)) {
      const c = BY_ID[id];
      if (!c) continue;
      if (rec.shinyN) all.push({ c, shiny: true });
      if (rec.n > (rec.shinyN || 0)) all.push({ c, shiny: false });
    }
    all.sort((a, b) => earnOf(b.c, b.shiny) - earnOf(a.c, a.shiny) || b.c.realm - a.c.realm);
    return all.slice(0, MAX_PETS);
  }

  refresh(player) {
    const want = this.best();
    const keys = want.map((w) => `${w.c.id}${w.shiny ? '*' : ''}`);
    const keep = [];
    for (const p of this.list) {
      if (keys.includes(p.key)) keep.push(p);
      else this.scene.remove(p.model);
    }
    const out = [];
    keys.forEach((k, i) => {
      let p = keep.find((x) => x.key === k);
      if (!p) {
        const model = makeCreature(want[i].c, { shiny: want[i].shiny });
        model.scale.multiplyScalar(0.8);
        this.scene.add(model);
        const pos = player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2));
        p = { key: k, model, pos, yaw: 0, speed: 0 };
      }
      out.push(p);
    });
    this.list = out;
  }

  // Drop one in somewhere specific (a fresh hatchling hopping off the stone).
  placeNew(key, pos) {
    const p = this.list.find((x) => x.key === key);
    if (p) p.pos.copy(pos);
  }

  teleport(player) {
    this.list.forEach((p, i) => {
      const a = player.yaw + Math.PI + (i - (this.list.length - 1) / 2) * 0.5;
      p.pos.set(player.pos.x + Math.sin(a) * (1.6 + i * 0.3), player.pos.y, player.pos.z + Math.cos(a) * (1.6 + i * 0.3));
    });
  }

  update(dt, t, player, world) {
    let lead = player.pos;
    let gap = 1.7;
    this.list.forEach((p, i) => {
      const dx = lead.x - p.pos.x, dz = lead.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      let want = 0;
      if (d > gap) want = Math.min(12, (d - gap) * 4 + 1.5);
      p.speed = damp(p.speed, want, 8, dt);
      if (d > 0.01 && p.speed > 0.01) {
        const step = Math.min(d - gap * 0.8, p.speed * dt);
        if (step > 0) {
          p.pos.x += (dx / d) * step;
          p.pos.z += (dz / d) * step;
        }
        p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 8, dt);
      }
      if (d > 25) p.pos.set(lead.x, lead.y, lead.z);
      const g = world.groundAt(p.pos.x, p.pos.z);
      p.pos.y = g ? damp(p.pos.y, g.h, 14, dt) : damp(p.pos.y, lead.y, 6, dt);
      p.model.position.copy(p.pos);
      p.model.rotation.y = p.yaw;
      animateCreature(p.model, t, Math.min(1, p.speed / 4));
      lead = p.pos;
      gap = 1.25;
    });
  }

  setVisible(v) { for (const p of this.list) p.model.visible = v; }
}
