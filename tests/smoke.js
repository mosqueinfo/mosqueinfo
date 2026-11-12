require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Headless browser smoke test of the demo app. Usage: node smoke.js <baseUrl> <outDir>
const puppeteer = require('puppeteer-core');
const base = process.argv[2], out = process.argv[3];
(async () => {
  const b = await puppeteer.launch({ executablePath: (process.env.CHROME || '/usr/bin/google-chrome'), args: ['--no-sandbox', '--disable-gpu'] });
  const errs = [];
  const p = await b.newPage();
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const shot = async n => { await new Promise(r => setTimeout(r, 400)); await p.screenshot({ path: `${out}/${n}.png` }); };
  const click = async sel => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }, sel); await new Promise(r => setTimeout(r, 350)); };

  await p.emulateTimezone('Asia/Kolkata');
  await p.goto(base + '/index.html', { waitUntil: 'networkidle2' }); await new Promise(r => setTimeout(r, 500));
  console.log('opens on map:', await p.evaluate(() => document.body.classList.contains('m-map')));
  await p.evaluate(() => { location.hash = 'list'; }); await new Promise(r => setTimeout(r, 400));
  await p.waitForSelector('.mlist .mrow');
  console.log('rows on home:', await p.$$eval('.mlist .mrow', r => r.length), '| hero:', await p.$$eval('.hero', r => r.length));
  await shot('01-home-en');
  await p.type('#q', 'quba'); await new Promise(r => setTimeout(r, 200));
  console.log('rows after search "quba":', await p.$$eval('.mlist .mrow', r => r.length));
  await p.evaluate(() => { const q = document.getElementById('q'); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); });

  await click('.mlist .mrow'); await p.waitForSelector('.gh h1');
  console.log('mosque page title:', await p.$eval('.gh h1', e => e.textContent), '| hash', await p.evaluate(() => location.hash));
  await shot('02-mosque-en');
  await click('[data-act="tab"][data-v="talk"]');
  await p.type('form[data-form="comment"] input[name=name]', 'Test User');
  await p.type('form[data-form="comment"] textarea', 'Is there a women section?');
  await click('form[data-form="comment"] button');
  await new Promise(r => setTimeout(r, 400));
  console.log('comment thanks shown:', await p.$('.notice.ok') !== null);
  await click('[data-act="tab"][data-v="events"]'); await shot('03-mosque-events');

  await click('[data-act="nav"][data-v="map"]'); await new Promise(r => setTimeout(r, 600));
  await p.evaluate(() => { const g = document.querySelector('[data-pin]'); const r = g.getBoundingClientRect(); const o = { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }; g.dispatchEvent(new PointerEvent('pointerdown', o)); g.dispatchEvent(new PointerEvent('pointerup', o)); });
  await new Promise(r => setTimeout(r, 400));
  await new Promise(r => setTimeout(r, 600));
  console.log('pin -> masjid page:', await p.$eval('.gh h1', e => e.textContent));
  await shot('04-map-pin-page');
  await click('[data-act="back"]'); await new Promise(r => setTimeout(r, 700));
  await p.evaluate(() => { const g = document.querySelector('[data-place]'); const r = g.getBoundingClientRect(); const o = { bubbles: true, clientX: r.x + 5, clientY: r.y + 5 }; g.dispatchEvent(new PointerEvent('pointerdown', o)); g.dispatchEvent(new PointerEvent('pointerup', o)); });
  await new Promise(r => setTimeout(r, 300));
  console.log('claim sheet:', await p.$eval('#sheet h2', e => e.textContent));
  await shot('05-map-claim');

  await p.evaluate(() => { location.hash = 'admin'; }); await new Promise(r => setTimeout(r, 400));
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'noor@demo.in'); await p.waitForSelector('.ahead', { timeout: 5000 });
  await new Promise(r => setTimeout(r, 500));
  await shot('06-admin-times');
  // schedule a change: set isha jamat 19:50 from today
  await p.evaluate(() => { document.querySelector('input[name=isha_jamat]').value = '19:50'; });
  await click('form[data-form="times"] button'); await new Promise(r => setTimeout(r, 800));
  console.log('toast after save:', await p.$eval('#toast', e => e.textContent));
  await click('[data-act="atab"][data-v="inbox"]'); await new Promise(r => setTimeout(r, 300));
  const pend = await p.$$eval('[data-act="approve"]', e => e.length); console.log('pending comments:', pend);
  await shot('07-admin-comments');
  await click('[data-act="approve"]'); await new Promise(r => setTimeout(r, 700));
  console.log('pending after approve:', await p.$$eval('[data-act="approve"]', e => e.length));

  await click('[data-act="lang"]'); await new Promise(r => setTimeout(r, 300));
  console.log('dir after lang toggle:', await p.evaluate(() => document.documentElement.dir));
  await shot('08-admin-ur');
  await click('[data-act="poster"]'); await new Promise(r => setTimeout(r, 1500));
  console.log('poster QR svg:', await p.$('#qrbox svg') !== null);
  await shot('09-poster');
  await click('.ptools [data-act="back"]');
  await p.evaluate(() => { location.hash = 'list'; }); await shot('10-home-ur');
  await click('.mlist .mrow'); await shot('11-mosque-ur');

  // desktop
  await p.setViewport({ width: 1280, height: 800 });
  await click('[data-act="lang"]');
  await p.evaluate(() => { location.hash = ''; }); await new Promise(r => setTimeout(r, 600));
  await shot('12-desktop');

  console.log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
