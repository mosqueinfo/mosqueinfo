require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Donations (demo mode): visitor (area by musalla mats and sqft squares, materials, basket, UPI QR, receipt),
// committee (confirm, offline, new appeal, ask to turn on) and super admin (turn on, approve). Usage: node donate.js <baseUrl> <outDir>
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const base = process.argv[2], out = process.argv[3];
const wait = ms => new Promise(r => setTimeout(r, ms));
const ADHAN = fs.readFileSync((function(){var p=require('path'),d=p.dirname(require.resolve('adhan'));while(p.basename(d)!=='adhan')d=p.dirname(d);return p.join(d,'lib/bundles/adhan.umd.min.js');})(), 'utf8');
(async () => {
  const b = await puppeteer.launch({ executablePath: (process.env.CHROME || '/usr/bin/google-chrome'), args: ['--no-sandbox', '--disable-gpu'] });
  const p = await b.newPage(); const errs = []; p.on('dialog', d => d.accept()); // delete notice asks first
  await p.setRequestInterception(true);
  p.on('request', r => { if (r.url().includes('cdn.jsdelivr.net/npm/adhan')) r.respond({ status: 200, contentType: 'application/javascript', body: ADHAN }); else r.continue(); });
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load/.test(m.text())) errs.push(m.text()); });
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const shot = async n => { await wait(400); await p.screenshot({ path: `${out}/${n}.png` }); };
  const click = async s => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }, s); await wait(350); };
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await wait(700); };
  const text = s => p.$$eval(s, e => e.map(x => x.textContent.trim().replace(/\s+/g, ' ')));
  const cnt = s => p.$$eval(s, e => e.length);
  const toast = () => p.$eval('#toast', e => e.textContent);


  await p.goto(base + '/index.html', { waitUntil: 'networkidle2' }); await wait(600);
  await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle2' }); await wait(900);

  // ---- appeal share button + item share button
  await go('give-masjid-e-quba');
  console.log('home share btn:', await cnt('.dn-bn-sh'));
  await go('give-masjid-e-quba/a-block');
  console.log('appeal share:', await cnt('.dn-shb'), '| item shares:', await cnt('.dn-ish'));
  await p.evaluate(() => { window.__shared = []; navigator.share = d => { window.__shared.push(d); return Promise.resolve(); }; });
  await click('.dn-shb');
  await click('.dn-ish');
  const sh = await p.evaluate(() => window.__shared);
  console.log('shared:', JSON.stringify(sh.map(x => [x.text, x.url.split('#')[1]])));
  // item deep link: opens on its category, highlighted
  const itemHash = sh[1].url.split('#')[1];
  await go('give-masjid-e-quba'); await go(itemHash); await wait(300);
  console.log('deep link highlighted:', await cnt('.dn-item.hl'), (await text('.dn-item.hl b'))[0]);
  // a later item in another category
  const other = await p.evaluate(() => { const ids = [...document.querySelectorAll('[data-act="dncat"]')]; return ids.length; });
  await shot('s1-item');

  // ---- share picker
  await go('give-masjid-e-quba/share');
  const nA = await cnt('[data-dnsh^="a:"]'), nI = await cnt('[data-dnsh^="i:"]');
  console.log('picker appeals', nA, 'items', nI, '| link:', (await p.$eval('#dn-shurl', e => e.value)).split('#')[1]);
  await shot('s2-picker-all');
  await click('[data-act="dnshall"][data-v=""]');
  console.log('after clear:', (await text('.dn-shout .notice'))[0]);
  // tick 2 items of the BOQ appeal and one simple need
  await p.evaluate(() => { const its = document.querySelectorAll('[data-dnsh^="i:"]'); its[0].click(); });
  await wait(300);
  await p.evaluate(() => { const its = document.querySelectorAll('[data-dnsh^="i:"]'); its[2].click(); });
  await wait(300);
  await p.evaluate(() => { const a = [...document.querySelectorAll('[data-dnsh^="a:"]')].find(x => x.getAttribute('data-dnsh') === 'a:a-cooler'); if (a) a.click(); });
  await wait(300);
  const link = await p.$eval('#dn-shurl', e => e.value);
  console.log('picked link:', link.split('#')[1], '| indeterminate:', await p.$$eval('[data-dnsh^="a:"]', e => e.filter(x => x.indeterminate).length));
  await shot('s3-picker-some');
  // open it
  await go('home'); await go(link.split('#')[1]); await wait(400);
  console.log('pick page items:', await cnt('.dn-main .dn-item'), '| needs rows:', await cnt('.dn-main .dn-ap'), '| projects:', await cnt('.dn-main .dn-proj'));
  await click('.dn-main .dn-add'); 
  console.log('cart lines after add:', await cnt('.dn-cart .dn-cl, .dn-bbar'));
  await shot('s4-pick-page');
  await p.setViewport({ width: 1400, height: 900 }); await go(link.split('#')[1]); await shot('s5-pick-wide');
  await go('give-masjid-e-quba/share'); await shot('s6-picker-wide');

  // ---- notices editor (committee + super)
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'quba@demo.in'); await wait(700);
  await go('admin'); await click('[data-act="atab"][data-v="events"]'); await wait(500);
  console.log('notices form:', await cnt('form[data-form="notice"]'), '| existing:', await cnt('.nt'));
  await p.type('form[data-form="notice"] [name="body_en"]', 'Dars-e-Quran after Isha this Friday.');
  await p.evaluate(() => { document.querySelector('form[data-form="notice"] [name="pinned"]').checked = true; });
  await click('form[data-form="notice"] .btn'); await wait(600);
  console.log('posted:', await toast(), '| list:', (await text('.nt p')).join(' || '));
  await click('[data-act="pinnt"]'); await wait(500);
  console.log('pin toggle:', await toast());
  await p.evaluate(() => document.querySelector('form[data-form="notice"]').scrollIntoView()); await shot('s7-notices');
  const qid = await p.evaluate(() => MF_APP.state.my[0].id);
  await go('m-masjid-e-quba'); await wait(500);
  console.log('public page shows:', (await p.evaluate(() => document.body.innerText.includes('Dars-e-Quran after Isha'))));
  await go('admin'); await click('[data-act="atab"][data-v="events"]'); await wait(500);
  const before = await cnt('.nt');
  await click('[data-act="delnt"]'); await wait(500);
  console.log('deleted:', await toast(), before, '=>', await cnt('.nt'));
  // super admin on demo masjid via Manage
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'admin@demo.in'); await wait(700);
  await go('manage-m2-events'); await wait(800);
  console.log('super manage notices form:', await cnt('form[data-form="notice"]'));
  await p.type('form[data-form="notice"] [name="body_en"]', 'Super admin notice test');
  await click('form[data-form="notice"] .btn'); await wait(600);
  console.log('super posted:', await toast());

  console.log('errors:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
