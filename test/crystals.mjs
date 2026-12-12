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
  await page.waitForSelector('#map-sel [data-map="pier"]');
  await page.evaluate(async () => {
    document.querySelector('#map-sel [data-map="pier"]').click();
    document.getElementById('bots').value = 0;
    await window.__start('offline');
    const g = window.__hoptown.game, p = g.local;
    for (const id of ['pier', 'summit']) {
      g.applyMatchSettings(id, 'ffa');
      const check = (ok, step) => { if (!ok) throw Error(id + ': ' + step); };
      const crystals = g.map.pickups.filter(i => !i.health);
      const touch = item => {
        p.ms.pos = [item.x, item.y, item.z];
        g._updatePickups(p);
      };
      const blink = () => g.blinkAction(p, 0, 0);
      const [first, second, third] = crystals;
      touch(first);
      check(p.blinkReserve && !first.mesh.visible && !first.ring.visible, 'store on ready');
      g._updateHud(0, new Set());
      check(document.getElementById('ab-blink-sub').textContent.includes('2 ready'), 'HUD');
      touch(second);
      check(second.mesh.visible && p.blinkReserve, 'reserve cap');
      blink();
      check(p.blink, 'throw');
      blink();
      check(!p.blink && !p.blinkReserve && !p.blinkCd, 'free warp');
      blink();
      check(p.blink, 'second throw');
      blink();
      check(p.blinkCd > 0, 'normal cooldown');
      touch(second);
      check(!second.mesh.visible && !p.blinkCd && !p.blinkReserve, 'instant recharge');
      blink();
      const disc = p.blink;
      touch(third);
      check(p.blink === disc && p.blinkReserve, 'active disc');
      g._stepProjectile(disc, 3);
      check(!p.blink && !p.blinkReserve && !p.blinkCd, 'expiry');
      g.time = first.readyAt - 0.1;
      touch(first);
      check(!p.blinkReserve, 'no early respawn');
      g.time = first.readyAt;
      touch(first);
      check(p.blinkReserve, 'respawn');
      g.spawn(p);
      check(!p.blinkReserve, 'reset on spawn');
    }
  });
  if (errors.length) throw Error(errors.join('\n'));
  console.log('Crystal tests passed on Sunset Pier and Summit Line');
} finally {
  await browser.close();
}
