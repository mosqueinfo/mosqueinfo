require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Accounts, roles, settings and live trip (demo mode). Usage: node roles.js <baseUrl> <outDir>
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
  const click = async s => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }, s); await wait(400); };
  const toast = () => p.$eval('#toast', e => e.textContent);
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await wait(600); };
  const text = s => p.$$eval(s, e => e.map(x => x.textContent.trim().replace(/\s+/g, ' ')));

  await p.goto(base + '/index.html', { waitUntil: 'networkidle2' }); await wait(700);
  await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle2' }); await wait(700);

  // ---- signed out
  await go('account');
  console.log('signed-out account:', (await text('.acard.signin b'))[0], '| demo accounts:', (await text('.aopt b')).join(', '));
  await shot('r1-signin');

  // ---- ordinary user
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'aisha@demo.in'); await wait(600);
  console.log('user roles:', (await text('.rc')).join(','), '| rows:', (await text('.arow b')).join(' / '));
  // settings: Shafi'i + MWL
  await go('account-prayer');
  await p.evaluate(() => { const f = document.querySelector('[data-aform="settings"]'); f.querySelector('input[value="shafi"]').click(); const s = f.querySelector('select[name=method]'); s.value = 'MuslimWorldLeague'; });
  await click('[data-aform="settings"] button.btn'); await wait(500);
  console.log('settings toast:', await toast(), '| stored:', JSON.stringify(await p.evaluate(() => window.MF_SETTINGS())));
  await shot('r2-user');
  // follow a mosque with a reminder
  await go('m-masjid-e-noor');
  const fb = await p.$('[data-act="save"], [data-act="follow"], [data-act="followopts"]');
  console.log('follow button:', fb ? await fb.evaluate(e => e.getAttribute('data-act') + ' "' + e.textContent.trim() + '"') : 'missing');
  if (fb) { await fb.click(); await wait(600); }
  console.log('after follow toast:', await toast(), '| modal:', await p.$eval('#modal', e => e.style.display !== 'none' && e.textContent.trim().slice(0, 60)).catch(() => 'none'));
  await shot('r3-follow');
  await p.evaluate(() => window.MF_APP.closeModal && window.MF_APP.closeModal());
  await go('saved');
  console.log('following tab:', (await text('.frow2 .fnm, .frow b')).slice(0, 4).join(' / '));
  // committee request
  await go('account-committee');
  await click('[data-act="request"]'); await wait(400);
  console.log('request modal fields:', await p.$$eval('#modal input, #modal select, #modal textarea', e => e.map(x => x.name || x.type).filter(Boolean).join(',')));
  await shot('r4-request');
  await p.evaluate(() => window.MF_APP.closeModal());
  await go('account'); await click('[data-act="logout"]'); await wait(500);

  // ---- committee
  await go('account');
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'noor@demo.in'); await wait(600);
  console.log('committee roles:', (await text('.rc')).join(','));
  await go('admin'); await wait(500);
  console.log('admin header:', (await text('.ahead'))[0], '| tabs:', (await text('[data-act="atab"]')).join(','));
  await shot('r5-committee');
  await go('account'); await click('[data-act="logout"]'); await wait(500);

  // ---- super admin
  await go('account');
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'admin@demo.in'); await wait(600);
  console.log('super roles:', (await text('.rc')).join(','));
  await go('super'); await wait(700);
  console.log('super tabs:', (await text('[data-act="stab"]')).join(','), '| pending requests:', await p.$$eval('[data-act="sapprove"]', e => e.length));
  await shot('r6-super');
  await click('[data-act="sapprove"]'); await wait(800);
  console.log('approve toast:', await toast(), '| pending now:', await p.$$eval('[data-act="sapprove"]', e => e.length));
  await click('[data-act="stab"][data-v="mosques"]'); await wait(500);
  console.log('mosques listed:', await p.$$eval('[data-act="sstatus"], .adms', e => e.length) > 0, '| has Ibrahim:', (await p.content()).includes('Ibrahim'));
  await shot('r7-super-mosques');

  // ---- live trip with a halt
  await go('map'); await wait(500);
  await click('#jbtn'); await p.type('#jq', 'chen'); await wait(300);
  await click('#jlist .sg[data-i="1"]'); await wait(1200);
  await p.evaluate(() => { const c = s => document.querySelector(s).click(); c('[data-act="jtime"]'); c('[data-act="jtmode"][data-v="depart"]'); c('[data-act="jtday"][data-v="1"]'); document.getElementById('jtt').value = '10:00'; c('[data-act="jtdone"]'); });
  await wait(800);
  await click('.jcta [data-act="sheetfull"]'); await wait(300);
  await p.evaluate(() => { const bs = [...document.querySelectorAll('.jadd')]; bs[4].click(); }); await wait(300);
  await p.evaluate(() => { const bs = [...document.querySelectorAll('.jadd:not(.on)')]; bs[bs.length - 3].click(); }); await wait(400);
  await p.evaluate(() => { const a = document.querySelector('[data-act="jstart"]'); a.removeAttribute('target'); a.addEventListener('click', e => e.preventDefault(), { once: true }); a.click(); });
  await wait(1000);
  const tstate = () => p.evaluate(() => ({ head: (document.querySelector('.tbar') || {}).textContent, stops: [...document.querySelectorAll('.tstop')].map(x => x.textContent.replace(/\s+/g, ' ').trim().slice(0, 140)), alerts: document.querySelectorAll('.tstop.alert').length, alt: document.querySelectorAll('[data-act="tswap"]').length }));
  console.log('trip start:', JSON.stringify(await tstate(), null, 1));
  await shot('r8-trip-start');
  await click('[data-act="there"]'); await wait(400);
  console.log('at first stop, leave button:', !!(await p.$('[data-act="tleave"]')));
  // halt runs long: add delay before leaving
  for (let k = 0; k < 6; k++) await click('[data-act="tsim"][data-v="late"]'); // the halt runs 2 hours
  await click('[data-act="tleave"]'); await wait(500);
  const after = await tstate();
  console.log('after long halt:', JSON.stringify(after, null, 1));
  await shot('r9-trip-late');
  if (after.alt) { await click('[data-act="tswap"]'); await wait(500); console.log('swap toast:', await toast(), '| reopen url:', await p.$eval('[data-act="treopen"]', e => e.href.slice(0, 160))); }
  await click('[data-act="tsim"][data-v="drive"]'); await wait(300);
  await shot('r10-trip-drive');
  // trip bar when the user leaves journey view
  await click('[data-act="jexit"]'); await wait(500);
  console.log('trip bar:', await p.$eval('#tripbar', e => e.className + ' ' + e.textContent.trim()));
  await shot('r11-tripbar');
  await click('#tripbar button'); await wait(500);
  console.log('reopened trip view:', !!(await p.$('.tbar')));
  await click('[data-act="tend"]'); await wait(500);
  console.log('end toast:', await toast(), '| stored trip:', await p.evaluate(() => localStorage.getItem('mf_trip')));
  // Urdu account screen
  await go('account'); await click('[data-act="lang"]'); await wait(400);
  await shot('r12-account-ur');
  await click('[data-act="lang"]');
  console.log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
