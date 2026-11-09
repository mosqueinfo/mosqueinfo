require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Screenshots of the main screens for a visual review. Usage: node look.js <baseUrl> <outDir> <prefix>
const puppeteer = require('puppeteer-core');
const [base, out, pre] = process.argv.slice(2);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: (process.env.CHROME || '/usr/bin/google-chrome'), args: ['--no-sandbox', '--disable-gpu'] });
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 892, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.emulateTimezone('Asia/Kolkata');
  const shot = async n => { await wait(500); await p.screenshot({ path: `${out}/${pre}-${n}.png` }); };
  const click = async s => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }, s); await wait(500); };
  await p.goto(base + '/index.html', { waitUntil: 'networkidle2' });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('mf_jtip', '1'); localStorage.setItem('mf_nudge', '1'); }); await p.reload({ waitUntil: 'networkidle2' }); await wait(1200);
  await shot('1-map');
  await p.evaluate(() => { const m = window.MF_APP.state.list.find(x => /Noor/.test(x.name.en)); window.MF_APP.state && document.querySelector('[data-act]'); }); 
  await p.evaluate(() => { const pin = [...document.querySelectorAll('[data-pin]')].find(x => /Noor/.test(x.textContent)) || document.querySelector('[data-pin]'); const r = pin.getBoundingClientRect(); const o = { bubbles: true, clientX: r.x + 5, clientY: r.y + 5 }; pin.dispatchEvent(new PointerEvent('pointerdown', o)); pin.dispatchEvent(new PointerEvent('pointerup', o)); pin.click && pin.click(); });
  await wait(700); await shot('2-sheet-peek');
  await click('[data-act="sheetfull"]').catch(() => {}); await wait(600); await shot('3-sheet-full');
  await p.evaluate(() => { location.hash = 'list'; }); await wait(700); await shot('4-list');
  await p.evaluate(() => { location.hash = 'm-masjid-e-noor'; }); await wait(800); await shot('5-mosque');
  await p.evaluate(() => { location.hash = 'map'; }); await wait(600); await click('#mq').catch(() => {}); await p.type('#mq', 'ma'); await wait(500); await shot('6-search');
  console.log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.error('FAILED', e); process.exit(1); });
