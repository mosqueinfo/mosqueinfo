require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Tests the Google-Maps-style map view on a phone-sized screen. Usage: node map.js <baseUrl> <outDir>
const puppeteer = require('puppeteer-core');
const base = process.argv[2], out = process.argv[3];
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: (process.env.CHROME || '/usr/bin/google-chrome'), args: ['--no-sandbox', '--disable-gpu'] });
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load/.test(m.text())) errs.push(m.text()); });
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.emulateTimezone('Asia/Kolkata');
  const shot = async n => { await wait(400); await p.screenshot({ path: `${out}/${n}.png` }); };
  const click = async s => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }, s); await wait(350); };
  const tapSvg = async s => { await p.evaluate(s => { const g = document.querySelector(s); const r = g.getBoundingClientRect(); const o = { bubbles: true, pointerId: 1, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }; g.dispatchEvent(new PointerEvent('pointerdown', o)); g.dispatchEvent(new PointerEvent('pointerup', o)); }, s); await wait(450); };

  await p.goto(base + '/index.html', { waitUntil: 'networkidle2' }); await wait(700);
  console.log('search bar visible:', await p.$eval('#msearch', e => e.getBoundingClientRect().height > 0));
  console.log('chips:', await p.$$eval('.mchip', e => e.map(x => x.textContent).join(' | ')));
  await shot('m1-map');

  await p.focus('#mq'); await p.keyboard.type('masjid'); await wait(300);
  console.log('suggestions:', await p.$$eval('#msug .sg', e => e.length));
  await shot('m2-suggest');
  await p.keyboard.press('Enter'); await wait(600);
  console.log('results sheet title:', await p.$eval('#sheet h2', e => e.textContent), '| rows', await p.$$eval('.res', e => e.length));
  await shot('m3-results');
  await click('.res'); await wait(700);
  console.log('result -> masjid page:', await p.$eval('.gh h1', e => e.textContent), '| next jamat card:', !!(await p.$('.mnext')), '| directions:', await p.$eval('.g-pills .gp.pri', e => e.href.slice(0, 50)));
  await shot('m4-page');
  await click('[data-act="back"]'); await wait(700);
  console.log('back to map:', await p.evaluate(() => document.body.classList.contains('m-map')));

  await click('.mchip[data-v="parking"]'); await wait(400);
  console.log('parking chip results:', await p.$eval('#sheet h2', e => e.textContent));
  await click('#mback');

  // pan the map -> "Search this area"
  await p.evaluate(() => { const s = document.querySelector('#map svg'); const r = s.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
    s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, clientX: x, clientY: y }));
    window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 2, clientX: x + 120, clientY: y + 60 }));
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2, clientX: x + 120, clientY: y + 60 })); });
  await wait(300);
  console.log('search-this-area shown:', await p.$eval('#marea', e => !e.hidden));
  await shot('m6-area');
  await click('#marea'); await wait(400);
  console.log('area results:', await p.$eval('#sheet h2', e => e.textContent));
  await click('#mback');

  await click('#layerbtn'); await shot('m7-layers');
  await click('#layerbtn');
  await tapSvg('[data-place]');
  console.log('place sheet:', await p.$eval('#sheet h2', e => e.textContent));
  await shot('m8-claim');
  await click('#sheet .sh-x');
  await tapSvg('[data-pin]'); await wait(700);
  console.log('pin -> masjid page:', await p.$eval('.gh h1', e => e.textContent));
  await click('[data-act="back"]'); await wait(700);
  await click('#mlang'); await wait(300);
  await shot('m9-urdu');
  console.log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
