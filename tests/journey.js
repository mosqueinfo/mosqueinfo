require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Journey planner test (demo mode). Usage: node journey.js <baseUrl> <outDir>
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const base = process.argv[2], out = process.argv[3];
const wait = ms => new Promise(r => setTimeout(r, ms));
const ADHAN = fs.readFileSync((function(){var p=require('path'),d=p.dirname(require.resolve('adhan'));while(p.basename(d)!=='adhan')d=p.dirname(d);return p.join(d,'lib/bundles/adhan.umd.min.js');})(), 'utf8');
(async () => {
  const b = await puppeteer.launch({ executablePath: (process.env.CHROME || '/usr/bin/google-chrome'), args: ['--no-sandbox', '--disable-gpu'] });
  const p = await b.newPage(); const errs = [];
  await p.setRequestInterception(true);
  p.on('request', r => { if (r.url().includes('cdn.jsdelivr.net/npm/adhan')) r.respond({ status: 200, contentType: 'application/javascript', body: ADHAN }); else r.continue(); });
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load/.test(m.text())) errs.push(m.text()); });
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.emulateTimezone('Asia/Kolkata');
  const shot = async n => { await wait(450); await p.screenshot({ path: `${out}/${n}.png` }); };
  const click = async s => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }, s); await wait(350); };

  await p.goto(base + '/index.html', { waitUntil: 'networkidle2' }); await wait(700);
  await click('#jbtn');
  console.log('picker open:', await p.$eval('#jpick', e => e.className));
  await p.waitForSelector('#jq', { visible: true }); await p.type('#jq', 'chen'); await wait(300);
  console.log('suggestions:', await p.$$eval('#jlist .sg', e => e.map(x => x.textContent.trim()).slice(0, 4).join(' | ')));
  await shot('j1-pick');
  await click('#jlist .sg[data-i="1"]'); // first non-"Your location" suggestion
  await wait(1200);
  console.log('from/to:', await p.$$eval('#jtop .jtx', e => e.map(x => x.textContent).join(' -> ')));
  // leave tomorrow at 10:00
  await p.evaluate(() => { const c = s => document.querySelector(s).click(); c('[data-act="jtime"]'); c('[data-act="jtmode"][data-v="depart"]'); c('[data-act="jtday"][data-v="1"]'); document.getElementById('jtt').value = '10:00'; c('[data-act="jtdone"]'); });
  await wait(700);
  const info = await p.evaluate(() => { const J = window.MF_JOURNEY.state; return { routes: J.routes.map(r => Math.round(r.distanceM / 1000) + 'km/' + Math.round(r.durationMs / 60000) + 'min'), mosques: J.res.cands.length, est: J.res.cands.filter(c => c.est).length, segs: J.res.segs.map(s => s.nm + ' ' + new Date(s.start).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })).join(', ') }; });
  console.log('plan:', JSON.stringify(info));
  console.log('legend:', await p.$eval('.jleg', e => e.textContent));
  await shot('j2-peek');
  await click('.jcta [data-act="sheetfull"]'); await wait(400);
  const rows = await p.$$eval('.jrow', e => e.slice(0, 6).map(x => x.querySelector('.jrn').textContent + ' | ' + x.querySelector('.jrt').textContent + ' | ' + (x.querySelector('.jri') ? x.querySelector('.jri').textContent : '')));
  console.log('rows:\n  ' + rows.join('\n  '));
  console.log('groups:', await p.$$eval('.jgh b', e => e.map(x => x.textContent).join(' > ')));
  await shot('j3-full');
  // add two stops (a registered one in Dhuhr, and one later)
  await p.evaluate(() => { const bs = [...document.querySelectorAll('.jadd')]; bs[1].click(); });
  await wait(400);
  await p.evaluate(() => { const bs = [...document.querySelectorAll('.jadd:not(.on)')]; bs[bs.length - 3].click(); });
  await wait(500);
  console.log('stops:', await p.evaluate(() => window.MF_JOURNEY.state.stops.length), '| arrive line:', await p.$eval('.jsum', e => e.textContent));
  console.log('start url:', await p.$eval('.jcta a', e => e.href));
  await shot('j4-stops');
  await click('.grab'); await wait(400);
  await click('.jr[data-v="1"]'); await wait(600);
  console.log('route 2 selected:', await p.$eval('.jr.on', e => e.textContent), '| mosques', await p.evaluate(() => window.MF_JOURNEY.state.res.cands.length));
  await shot('j5-alt');
  // Urdu: switch language from the List tab, then come back to the map
  await click('[data-act="nav"][data-v="home"]'); await click('[data-act="lang"]'); await click('[data-act="nav"][data-v="map"]'); await wait(500);
  await click('.jr[data-v="0"]'); await wait(500);
  await shot('j6-urdu');
  await click('[data-act="nav"][data-v="home"]'); await click('[data-act="lang"]'); await click('[data-act="nav"][data-v="map"]');
  await p.setViewport({ width: 1280, height: 800 }); await wait(800);
  await shot('j7-desktop');
  console.log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
