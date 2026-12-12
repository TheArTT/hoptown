import puppeteer from 'puppeteer-core';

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
  const result = await page.evaluate(async () => {
    const { makeMoveState, emptyInput, stepMovement } = await import('/src/movement.js');
    const { SIM_DT } = await import('/src/config.js');
    document.querySelector('#map-sel [data-map="city"]').click();
    document.getElementById('bots').value = 3;
    await window.__start('offline');
    const g = window.__hoptown.game;
    const { nav, stairs, spawns, pickups, floorHeight } = g.map;
    const check = (ok, msg) => { if (!ok) throw Error(msg); };
    const reached = new Set([0]);
    for (const i of reached) for (const j of nav.nodes[i].links) reached.add(j);
    check(reached.size === nav.nodes.length, 'Disconnected nav');
    for (const [x, y, z] of [...spawns, ...nav.nodes.map(n => n.p), ...pickups.map(i => [i.x, i.y, i.z])]) {
      check(!g.world.overlaps([x - .38, y + .05, z - .38], [x + .38, y + 1.8, z + .38]), 'Blocked ' + [x,y,z]);
      check(g.world.overlaps([x - .1, y - .1, z - .1], [x + .1, y + .01, z + .1]), 'Unsupported ' + [x,y,z]);
    }
    // Walk each vertical nav edge in both directions using normal player movement.
    let flights = 0;
    for (const node of nav.nodes) for (const j of node.links) {
      const [x, y, z] = node.p, [tx, ty, tz] = nav.nodes[j].p;
      if (y === ty) continue;
      const state = makeMoveState(node.p);
      const input = { ...emptyInput(), yaw: Math.atan2(x - tx, z - tz), fwd: 1 };
      for (let t = 0; t < 3 && Math.abs(state.pos[2] - tz) > .1; t += SIM_DT) {
        stepMovement(state, input, SIM_DT, g.world);
      }
      check(Math.hypot(state.pos[1] - ty, state.pos[2] - tz) < .2, node.id + ' stopped at ' + state.pos);
      flights++;
    }
    check(flights === 2 * stairs.length && flights === 68, 'Missing stair links');
    for (let level = 0; level < 11; level++) {
      const y = level * floorHeight;
      g.local.ms.pos = [-16, y, 0];
      g.local.ms.onGround = true;
      g.minimap.update(.1);
      const markers = g.minimap._markers().filter(m => m.kind === 'pickup');
      check(g.minimap.level === level && markers.length === pickups.filter(i => i.y === y).length, 'Wrong level ' + level);
    }
    for (const mode of ['tdm', 'ctf', 'plant', 'ffa']) {
      g.applyMatchSettings('city', mode);
      check(g.mapId === 'city' && g.mode === mode, 'Mode ' + mode);
    }
    return { nodes: reached.size, flights, pickups: pickups.length };
  });
  if (errors.length) throw Error(errors.join('\n'));
  console.log(result);
} finally {
  await browser.close();
}
