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
  const p = await b.newPage(); const errs = [];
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

  // ---- masjid page: Donate strip and card only where donations are on
  await go('m-masjid-e-quba');
  console.log('quba strip:', await cnt('.dn-strip'), '| card rows:', await cnt('#g-donate .dn-ap'));
  await shot('d1-masjid');
  await go('m-masjid-e-noor');
  console.log('noor (requested, off) strip:', await cnt('.dn-strip'));

  // ---- donate page
  await go('give-masjid-e-quba');
  console.log('home:', (await text('.dn-pt')).join(' | '));
  await shot('d2-home');
  // area: musalla mats
  await click('.dn-proj[data-v$="/a-hall"]');
  console.log('mats:', await cnt('.dn-hall .mat'), 'sponsored', await cnt('.dn-hall .mat.s'), 'basket', await cnt('.dn-hall .mat.b'), '| cap:', (await text('.dn-cap'))[0]);
  await click('[data-act="dnhset"][data-v="5"]');
  console.log('after 5 places: basket mats', await cnt('.dn-hall .mat.b'), '| price', (await text('.dn-money'))[0]);
  await click('[data-act="dnhadd"]');
  await shot('d3-mats');
  // area: square blocks
  await click('[data-act="dnhmode"][data-v="sq"]');
  console.log('squares:', await cnt('.dn-hall .sq'), 'sponsored', await cnt('.dn-hall .sq.s'), 'basket', await cnt('.dn-hall .sq.b'), '| cap:', (await text('.dn-cap'))[0]);
  await click('[data-act="dnhset"][data-v="25"]');
  console.log('after +25 sqft: basket squares', await cnt('.dn-hall .sq.b'));
  await click('[data-act="dnhadd"]');
  await shot('d4-squares');
  // materials
  await go('give-masjid-e-quba/a-block');
  const before = (await text('.dn-ib .sub.num'))[2];
  await click('[data-act="dnadd"][data-i="i2"][data-q="5"]');
  await click('[data-act="dncat"][data-v="3"]');
  await click('.dn-add');
  await shot('d5-boq');
  await go('give-masjid-e-quba/basket');
  console.log('basket lines:', (await text('.dn-line b:first-child')).join(' / '), '| total', (await text('.dn-money'))[0]);
  await p.type('#dn-name', 'Imran Pasha'); await p.type('#dn-for', 'my late father');
  await shot('d6-basket');
  // the server prices the basket first; over ₹1,00,000 the payment is split into UPI-sized parts
  await click('[data-act="dnbasketpay"]'); await wait(700);
  const amtOf = async () => +((await text('.dn-big-amt'))[0] || '').replace(/[^0-9.]/g, '');
  const am = async () => (await p.$eval('a.dn-upiapp', a => a.getAttribute('href'))).match(/am=([0-9.]+)/)[1];
  console.log('pay: QR drawn', await cnt('#dn-qr svg'), '| parts', (await text('.dn-split .dn-chip')).join(' / '), '| amount', (await text('.dn-big-amt'))[0], '| upi am', await am());
  await shot('d7-pay');
  let partsSum = await amtOf();
  await p.type('#dn-utr', '412345678901');
  while (await cnt('[data-act="dnpart"]')) {
    await click('[data-act="dnpart"]'); await wait(400);
    console.log('next:', (await text('.dn-part'))[0], '| amount', (await text('.dn-big-amt'))[0], '| toast', await toast());
    partsSum += await amtOf();
    await p.type('#dn-utr', '412345678902');
  }
  console.log('parts add up to', partsSum, '| every part <= 1L', partsSum <= 102325 + 1);
  await click('[data-act="dnpaid"]'); await wait(800);
  console.log('receipt:', (await text('.dn-rc-st b'))[0], '| tag', (await text('.dn-rc-st .dn-tag'))[0], '| lines', await cnt('.dn-rc-it'), '| paid by', (await text('.dn-rc-meta dd')).filter(t => /UPI/.test(t))[0], '| in name of', (await text('.dn-rc-meta dd'))[1]);
  console.log('labels:', (await text('.dn-rc-it .sp b')).join(' / '));
  await shot('d8-receipt');
  // another phone (or anyone with the link) sees no UTR and no "in the name of"
  const rid = await p.evaluate(() => location.hash.slice(9));
  await p.evaluate(() => localStorage.setItem('mf_device', 'another-phone-0000000001'));
  await p.reload({ waitUntil: 'networkidle2' }); await wait(900);
  console.log('receipt on another phone: paid by', (await text('.dn-rc-meta dd')).filter(t => /UPI/.test(t))[0], '| rows', (await text('.dn-rc-meta dt')).join(','));
  // a quote that fails (more than one unchecked donation may hold) shows the reason and a way back, not a QR
  await p.evaluate(() => { const b = JSON.parse(localStorage.getItem('mf_don_basket') || '[]'); b.push({ mosque: 'm3', appeal: 'a-block', item: 'i0', name: 'Red clay bricks', unit: 'brick', units: 'bricks', rate: 12, qty: 60000, art: 'bricks' }); localStorage.setItem('mf_don_basket', JSON.stringify(b)); });
  await p.reload({ waitUntil: 'networkidle2' }); await wait(700);
  await go('give-masjid-e-quba/basket'); await click('[data-act="dnbasketpay"]'); await wait(700);
  console.log('quote error:', (await text('.dn-qerr .notice'))[0], '| QR', await cnt('#dn-qr'), '| back', (await text('.dn-qerr .dn-btn'))[0]);
  await click('.dn-qerr .dn-btn');
  await p.evaluate(() => localStorage.removeItem('mf_don_basket')); await p.reload({ waitUntil: 'networkidle2' }); await wait(700);
  await go('give-masjid-e-quba/a-block');
  console.log('cement before/after:', before, '=>', (await text('.dn-ib .sub.num'))[2]);
  await go('give-masjid-e-quba/received');
  console.log('feed top:', (await text('.dn-feed'))[0]);
  // quick donation
  await go('give-masjid-e-quba');
  await click('[data-act="dnquick"][data-v="1000"]');
  console.log('quick:', (await text('[data-act="dnquickpay"]'))[0]);

  // ---- committee
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'quba@demo.in'); await wait(700);
  await go('admin'); await click('[data-act="atab"][data-v="donate"]'); await wait(500);
  console.log('committee: to check', await cnt('[data-act="dndecide"][data-v="confirmed"]'));
  await shot('d9-committee');
  await click('[data-act="dndecide"][data-v="confirmed"]'); await wait(500);
  console.log('confirm toast:', await toast());
  await click('[data-act="dndtab"][data-v="offline"]');
  await p.select('#do-ap', 'a-block'); await wait(300);
  await click('[data-act="dnokind"][data-v="kind"]');
  await p.type('#do-qty', '20'); await p.type('#do-who', 'Al-Ameen Traders');
  await click('form[data-dnform="offline"] .dn-btn'); await wait(500);
  console.log('offline toast:', await toast());
  await shot('d10-offline');
  await click('[data-act="dndtab"][data-v="appeals"]');
  await click('[data-act="dnedit"][data-v="new"]');
  await click('[data-act="dnekind"][data-v="boq"]');
  await p.evaluate(() => { document.getElementById('de-title').value = 'Imam quarters'; const t = document.querySelector('[data-dnrow="0"][data-k="qty_needed"]'); t.value = '600'; });
  await p.evaluate(() => { document.querySelector('details.dn-paste').open = true; document.getElementById('de-paste').value = 'Civil\tMasonry\tRed bricks\tWire cut\tbrick\t12\t40000\nElectrical\tFans\tCeiling fan\t1200 mm\tfan\t2900\t6'; });
  await click('[data-act="dnpaste"]');
  console.log('editor rows:', await cnt('.dn-boq tbody tr'));
  await shot('d11-editor');
  await click('form[data-dnform="appeal"] .dn-btn:not(.o)'); await wait(600);
  console.log('new appeal:', await toast(), '|', (await text('.dn-arow b')).slice(-1)[0]);
  // editing an approved appeal sends it back to the super admin
  await click('[data-act="dnedit"][data-v="a-cooler"]');
  console.log('review note:', (await text('form[data-dnform="appeal"] .dn-trust'))[0]);
  await p.evaluate(() => { document.getElementById('de-title').value = 'Cold water cooler for the wudu area'; });
  await click('form[data-dnform="appeal"] .dn-btn:not(.o)'); await wait(600);
  console.log('edited live appeal:', await toast(), '|', (await text('.dn-arow')).filter(t => /Cold water/.test(t))[0]);

  // committee of a masjid with donations off asks to turn on
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'bilal@demo.in'); await wait(700);
  await go('admin'); await click('[data-act="atab"][data-v="donate"]'); await wait(400);
  console.log('bilal sees:', (await text('.dn-adm h2'))[0]);

  // ---- super admin
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'admin@demo.in'); await wait(700);
  await go('super'); await click('[data-act="stab"][data-v="donations"]'); await wait(500);
  console.log('super: requests', await cnt('[data-act="dnsset"][data-v="on"]'), '| appeals', await cnt('[data-act="dnsapl"][data-v="live"]'));
  await shot('d12-super');
  // the committee changed the payment details after the super admin looked: turning on is refused
  await p.evaluate(() => { MF_APP.state.don.sup.settings.forEach(x => { if (x.status === 'requested') x.details_rev = 7; }); });
  await click('[data-act="dnsset"][data-v="on"]'); await wait(700);
  console.log('stale details:', await toast(), '| still requested', await cnt('[data-act="dnsset"][data-v="on"]'));
  await click('[data-act="dnsset"][data-v="on"]'); await wait(600);
  console.log('turned on:', await toast());
  await click('[data-act="dnsapl"][data-v="live"]'); await wait(500);
  await go('m-masjid-e-noor');
  console.log('noor strip now:', await cnt('.dn-strip'));
  console.log('errors:', errs.length ? errs : 'none');
  await b.close();
})();
