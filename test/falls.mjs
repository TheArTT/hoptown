import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { World } from '../src/physics.js';
import { makeMoveState, emptyInput, stepMovement, fallDamage } from '../src/movement.js';
import { SIM_DT } from '../src/config.js';

const world = new World();
world.add([-50, -1, -50], [50, 0, 50]);
world.build();
function drop(y, jumpAt = -1) {
  const s = makeMoveState([0, y, 0]);
  const input = emptyInput();
  for (let i = 0; i < 600; i++) {
    input.jump = s.pos[1] < jumpAt && s.vel[1] < 0;
    stepMovement(s, input, SIM_DT, world);
    if (fallDamage(s) || s.onGround) return fallDamage(s);
  }
  throw Error('No landing');
}
const jump = makeMoveState();
jump.onGround = true;
for (let i = 0; i < 120; i++) {
  stepMovement(jump, { ...emptyInput(), jump: i === 0 }, SIM_DT, world);
  assert.equal(fallDamage(jump), 0);
}
assert.ok(jump.onGround);
assert.equal(drop(5), 0);
assert.equal(drop(18, 2), 0);
assert.ok(drop(15) >= 100);
world.ladders = [{ min: [-1, 0, -1], max: [1, 3, 1], dir: [0, 1] }];
const climber = makeMoveState([0, 18, 0]);
for (let i = 0; i < 400; i++) {
  stepMovement(climber, { ...emptyInput(), crouch: true }, SIM_DT, world);
  assert.equal(fallDamage(climber), 0);
  if (climber.onGround) break;
}
assert.ok(climber.onGround);
world.ladders = [];
world.pads.push({ min: [-1, 0, -1], max: [1, .25, 1], vel: [5, 17.4, 0] });
assert.equal(drop(20), 0, 'Pad cushions incoming fall and launch');

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto((process.env.GAME_URL || 'http://localhost:8123/') + '?test&nopreview');
  await page.waitForSelector('#map-sel [data-map="city"]');
  const maps = await page.evaluate(async () => {
    const { makeMoveState, stepMovement, emptyInput } = await import('/src/movement.js');
    const { SIM_DT, MOVE } = await import('/src/config.js');
    const ids = [...document.querySelectorAll('#map-sel [data-map]')].map(b => b.dataset.map);
    document.getElementById('bots').value = 1;
    await window.__start('offline');
    const g = window.__hoptown.game;
    for (const id of ids) {
      g.applyMatchSettings(id, 'ffa');
      const check = (ok, msg) => { if (!ok) throw Error(id + ': ' + msg); };
      // Find a clear column above an actual floor in this map.
      const m = g.map.nav.nodes.find(({ p: [x,y,z] }) =>
        !g.world.overlaps([x-.4,y+.02,z-.4], [x+.4,y+5.4,z+.4]) &&
        g.world.overlaps([x-.4,y-.04,z-.4], [x+.4,y+.01,z+.4]) &&
        !g.world.pads.some(p => x >= p.min[0] && x <= p.max[0] && z >= p.min[2] && z <= p.max[2]));
      check(m, 'no drop location');
      const [x,y,z] = m.p;
      function land(p, height) {
        // Low-ceiling maps start part way down with the corresponding speed.
        const start = g.world.overlaps([x-.4,y+.02,z-.4], [x+.4,y+height+1.8,z+.4]) ? 3.5 : height;
        p.ms = makeMoveState([x, y + start, z]);
        p.ms.vel[1] = -Math.sqrt(2 * MOVE.gravity * (height - start));
        p.hp = 100;
        for (let i = 0; i < 300; i++) {
          stepMovement(p.ms, emptyInput(), SIM_DT, g.world);
          g._moveEvents(p);
          if (p.ms.onGround) return p.hp;
        }
        throw Error(id + ' missed landing');
      }
      const p = g.local;
      check(land(p, 10) === 100, 'warmup');
      g.match.phase = 'play';
      check(land(p, 3.5) === 100, 'short drop');
      check(Math.abs(land(p, 10) - 50) <= 1, 'player damage');
      const hp = p.hp;
      stepMovement(p.ms, emptyInput(), SIM_DT, g.world);
      g._moveEvents(p);
      check(p.hp === hp, 'repeated damage');
      check(Math.abs(land(g.bots[0].p, 7) - 80) <= 1, 'bot damage');
      if (id === 'city') {
        p.ms = makeMoveState([x, y + 3, z]);
        p.ms.vel[1] = -30;
        p.hp = 100;
        g.blinkAction(p, 0, 0);
        g.blinkAction(p, 0, 0);
        for (let i = 0; i < 180 && !p.ms.onGround; i++) {
          stepMovement(p.ms, emptyInput(), SIM_DT, g.world);
          g._moveEvents(p);
        }
        check(p.ms.onGround && p.hp === 100 && p.blinkCd > 0, 'Blink recovery');
      }
      const deaths = p.deaths;
      check(land(p, 16) === 0 && !p.alive && p.deaths === deaths + 1 && !p.kills, 'fatal fall');
    }
    return ids;
  });
  assert.deepEqual(errors, []);
  console.log('Fall tests passed:', maps.join(', '));
} finally {
  await browser.close();
}
