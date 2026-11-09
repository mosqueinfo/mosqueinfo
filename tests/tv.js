require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Mosque TV screen at different times of day. Usage: node tv.js <baseUrl> <outDir>
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const [base, out] = process.argv.slice(2);
const wait = ms => new Promise(r => setTimeout(r, ms));
const ADHAN = fs.readFileSync((function(){var p=require('path'),d=p.dirname(require.resolve('adhan'));while(p.basename(d)!=='adhan')d=p.dirname(d);return p.join(d,'lib/bundles/adhan.umd.min.js');})(), 'utf8');
async function at(b, iso, url, vp, name, extra) {
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setRequestInterception(true);
  p.on('request', r => { if (r.url().includes('cdn.jsdelivr.net/npm/adhan')) r.respond({ status: 200, contentType: 'application/javascript', body: ADHAN }); else r.continue(); });
  await p.emulateTimezone('Asia/Kolkata');
  await p.evaluateOnNewDocument(t => { const R = Date, off = new R(t).getTime() - R.now(); class F extends R { constructor(...a) { if (!a.length) super(R.now() + off); else super(...a); } static now() { return R.now() + off; } } window.Date = F; }, iso);
  await p.setViewport(vp);
  await p.goto(base + url, { waitUntil: 'networkidle2' }); await wait(1800);
  if (extra) await extra(p);
  const info = await p.evaluate(() => ({ clock: (document.getElementById('tvclk') || {}).textContent, sec: (document.getElementById('tvsec') || {}).textContent, cd: (document.getElementById('tvcd') || {}).textContent,
    cards: [...document.querySelectorAll('.ar')].map(c => (c.classList.contains('on') ? '*' : '') + (c.classList.contains('tom') ? '^' : '') + (c.classList.contains('live') ? '~' : '') + c.querySelector('.ar-n').innerText.split('\n')[0]).join(' | '), theme: (document.getElementById('tvroot') || {}).className,
    over: (document.querySelector('.tva-over') || {}).innerText, big: (document.getElementById('tvbig') || {}).textContent, panel: (document.querySelector('.tva-panel') || {}).innerText,
    dates: (document.querySelector('.tva-dates') || {}).innerText, tick: (document.querySelector('.tv-tr span') || {}).innerText, qr: !!document.querySelector('#tvqr svg'), nav: getComputedStyle(document.getElementById('nav')).display }));
  console.log('\n## ' + name); for (const k in info) if (info[k] !== undefined && info[k] !== '') console.log('  ' + k + ':', String(info[k]).replace(/\n/g, ' / ').slice(0, 260));
  if (errs.length) console.log('  ERRORS:', errs);
  await p.screenshot({ path: `${out}/${name}.png` }); await p.close();
}
(async () => {
  const b = await puppeteer.launch({ executablePath: (process.env.CHROME || '/usr/bin/google-chrome'), args: ['--no-sandbox', '--disable-gpu'] });
  const L = { width: 1920, height: 1080 }, Pt = { width: 1080, height: 1920 };
  await at(b, '2026-11-10T10:20:15+05:30', '/index.html#tv-masjid-e-noor', L, 'tv1-morning');
  await at(b, '2026-11-10T12:41:30+05:30', '/index.html#tv-masjid-e-noor', L, 'tv2-countdown');
  await at(b, '2026-11-10T12:50:00+05:30', '/index.html#tv-masjid-e-noor', L, 'tv3-in-progress');
  await at(b, '2026-11-10T16:11:00+05:30', '/index.html#tv-masjid-e-noor', L, 'tv4-asr-azan');
  await at(b, '2026-11-10T21:00:00+05:30', '/index.html#tv-masjid-e-noor?theme=dark', L, 'tv5-night-black');
  await at(b, '2026-11-13T11:30:00+05:30', '/index.html#tv-masjid-e-noor?lang=en&theme=light', L, 'tv6-friday-light-en');
  await at(b, '2026-11-10T15:00:00+05:30', '/index.html#tv-masjid-e-noor?lang=ur', Pt, 'tv7-portrait-urdu');
  await at(b, '2026-11-10T15:00:00+05:30', '/index.html#tv-masjid-e-quba?hijri=-1&sun=0&alert=0', L, 'tv8-quba-options');
  await at(b, '2026-11-10T18:10:00+05:30', '/index.html#tv-masjid-e-noor', L, 'tv10-auto-after-maghrib');
  await at(b, '2026-11-10T11:58:00+05:30', '/index.html#tv-masjid-e-noor', L, 'tv12-zawal-makruh');
  await at(b, '2027-02-20T14:00:00+05:30', '/index.html#tv-masjid-e-noor', L, 'tv13-ramadan');
  await at(b, '2026-11-10T15:00:00+05:30', '/index.html#tv-masjid-e-noor?theme=dark', Pt, 'tv11-portrait-dark');
  // committee settings card
  await at(b, '2026-11-10T10:00:00+05:30', '/index.html#admin', { width: 412, height: 892, isMobile: true, hasTouch: true }, 'tv9-admin-card', async p => {
    await p.evaluate(() => document.querySelector('[data-act="demosignin"][data-v="noor@demo.in"]').click()); await wait(900);
    await p.evaluate(() => document.querySelector('[data-act="atab"][data-v="details"]').click()); await wait(500);
    await p.evaluate(() => { const f = document.querySelector('[data-tvform]'); f.lang.value = 'ur'; f.theme.value = 'dark'; f.lang.dispatchEvent(new Event('change', { bubbles: true })); f.theme.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('[data-tvform]').scrollIntoView(); });
    await wait(300);
    console.log('  link:', await p.$eval('.tvlink', e => e.textContent));
    await p.screenshot({ path: `${out}/tv9-admin-card.png` });
    await p.evaluate(() => document.querySelector('[data-act="tvopen"]').click()); await wait(1200);
    console.log('  opened:', await p.evaluate(() => location.hash + ' tvmode=' + document.body.classList.contains('tvmode') + ' rtl=' + !!document.querySelector('.tv-rtl') + ' dark=' + !!document.querySelector('.tva-dark')));
    await p.evaluate(() => { location.hash = 'list'; }); await wait(600);
    console.log('  back to app:', await p.evaluate(() => 'tvmode=' + document.body.classList.contains('tvmode') + ' nav=' + getComputedStyle(document.getElementById('nav')).display));
  });
  await b.close();
})().catch(e => { console.error('FAILED', e); process.exit(1); });
