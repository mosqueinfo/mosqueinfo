require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Volunteer role + worklist (demo). Usage: node volunteer.js <baseUrl> <outDir>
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
  const shot = async n => { await wait(450); await p.screenshot({ path: `${out}/${n}.png` }); };
  const click = async s => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }, s); await wait(500); };
  const toast = () => p.$eval('#toast', e => e.textContent);
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await wait(700); };
  const text = s => p.$$eval(s, e => e.map(x => x.textContent.trim().replace(/\s+/g, ' ')));
  // the volunteer card on the account page is switched off (Courtyard redesign), so start its actions with a stand-in button
  const act = async (a, v) => { await p.evaluate((a, v) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.act = a; if (v) b.dataset.v = v; document.getElementById('view').appendChild(b); b.click(); b.remove(); }, a, v); await wait(500); };
  const signin = async email => { await go('account'); if (await p.$('[data-act="logout"]')) { await click('[data-act="logout"]'); await go('account'); } await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), `${email}`); await wait(700); };

  await p.goto(base + '/index.html', { waitUntil: 'networkidle2' });
  await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle2' }); await wait(800);
  console.log('demo accounts:', (await text('.aopt .sub')).length ? 'ok' : '', (await (async () => { await go('account'); return (await text('.aopt .sub')).join(' | '); })()));
  // The volunteer programme (account card + worklist) was switched off in the Courtyard redesign: MF_VOL.view() only serves
  // the add-mosque wizard. Skip instead of failing; this suite runs in full again once the programme is switched back on.
  if (!(await p.evaluate(() => !!(window.MF_VOL && window.MF_VOL.accountCard())))) { await go('account'); await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'aisha@demo.in'); await wait(600);
    if (!(await p.evaluate(() => !!window.MF_VOL.accountCard()))) { console.log('volunteer programme is switched off: skipped'); console.log('ERRORS:', errs.length ? errs : 'none'); await b.close(); process.exit(errs.length ? 1 : 0); } }
  console.log('pending mosque hidden from public:', !(await p.evaluate(() => window.MF_APP.state.list.some(m => /Bommasandra/.test(m.name.en)))));

  // ordinary user applies
  await signin('aisha@demo.in');
  await act('vapply');
  await p.evaluate(() => { const f = document.querySelector('[data-vform="apply"]'); f.phone.value = '+91 98450 44444'; f.area.value = 'Electronic City'; f.und.checked = true; });
  await shot('v1-apply');
  await click('[data-vform="apply"] button.btn.g'); await wait(400);
  console.log('applied:', await toast());
  await go('survey'); console.log('worklist blocked for pending:', (await text('.notice'))[0]);

  // volunteer works the list
  await signin('zaid@demo.in');
  console.log('volunteer roles:', (await text('.rc')).join(','));
  await act('vopen'); await wait(300);
  await shot('v2-worklist-empty');
  await p.evaluate(() => { const s = document.querySelector('select[data-act="vradius"]'); s.value = '5000'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await click('[data-act="vsearch"]'); await wait(9500);
  console.log('filters:', (await text('.chip')).join(' | '));
  console.log('to visit:', (await text('.vrow .vb b')).join(', '));
  await click('[data-act="vfilter"][data-v="other"]'); console.log('other:', (await text('.vrow')).map(x => x.slice(0, 70)).join(' ; '));
  await click('[data-act="vfilter"][data-v="waiting"]'); console.log('being checked:', (await text('.vrow .vb b')).join(', '));
  await click('[data-act="vfilter"][data-v="todo"]');
  await shot('v3-worklist');
  await click('[data-act="vclaim"][data-v="demo-sv-5"]'); await wait(400);
  console.log('claim toast:', await toast(), '| first row:', (await text('.vrow'))[0].slice(0, 90));
  await shot('v4-claimed');
  await click('[data-act="vadd"][data-v="demo-sv-5"]'); await wait(700);
  console.log('entry screen:', (await text('.hhead h1'))[0], '| photo button:', !!(await p.$('[data-act="ocr"][data-who="committee"]')));
  await p.evaluate(() => { const f = document.querySelector('[data-xform="vtimes"]'); const v = { fajr: ['05:15', '05:35'], dhuhr: ['12:20', '13:05'], asr: ['16:20', '16:40'], maghrib: ['17:52', '17:57'], isha: ['19:10', '19:35'], jumuah: ['12:45', '13:30'] }; for (const k in v) { f[k + '_azan'].value = v[k][0]; f[k + '_jamat'].value = v[k][1]; } });
  await shot('v5-entry');
  await click('[data-xform="vtimes"] button.btn.g'); await wait(800);
  console.log('sent:', await toast(), '| being checked now:', (await text('.vrow .vb b')).join(', '), '| your entries:', (await text('.h3')).filter(x => /entries/.test(x))[0]);
  console.log('still hidden from public:', !(await p.evaluate(() => window.MF_APP.state.list.some(m => /Hebbagodi Jamia/.test(m.name.en)))));
  await click('[data-act="vfilter"][data-v="todo"]'); await click('[data-act="vclaim"][data-v="demo-sv-8"]'); await click('[data-act="vmark"][data-v="demo-sv-8"][data-s="closed"]');
  console.log('mark toast:', await toast(), '| other tab:', (await (async () => { await click('[data-act="vfilter"][data-v="other"]'); return (await text('.vrow .st')).join(', '); })()));

  // super admin checks
  await signin('admin@demo.in');
  await go('super'); await wait(500);
  console.log('super tabs:', (await text('[data-act="stab"]')).join(' | '));
  await click('[data-act="stab"][data-v="volunteers"]'); await wait(400);
  console.log('stats:', (await text('.vstat span')).join(' | '));
  console.log('to check:', (await text('.ib .ib-h b')).join(', '));
  await shot('v6-super');
  await p.evaluate(() => { const bs = [...document.querySelectorAll('.ib')].filter(x => /Hebbagodi Jamia/.test(x.textContent)); bs[0].querySelector('[data-act="vverify"]').click(); }); await wait(900);
  console.log('verify toast:', await toast(), '| public now:', await p.evaluate(() => window.MF_APP.state.list.some(m => /Hebbagodi Jamia/.test(m.name.en))));
  await p.evaluate(() => { const bs = [...document.querySelectorAll('.ib')].filter(x => /Bommasandra/.test(x.textContent)); bs[0].querySelector('[data-act="vrejentry"]').click(); }); await wait(800);
  console.log('reject toast:', await toast());
  await click('[data-act="vdecide"][data-v="rejected"]'); console.log('reject needs note:', await toast());
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-act="vdecide"][data-v="approved"]')]; b[0].click(); }); await wait(700);
  console.log('team:', (await text('.vteam')).join(' ; '));
  await shot('v7-super-after');
  // Imran's rejected place is back on Zaid's worklist
  await signin('zaid@demo.in'); await go('survey'); await p.evaluate(() => { const s = document.querySelector('select[data-act="vradius"]'); s.value = '5000'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await click('[data-act="vsearch"]'); await wait(9500);
  console.log('second search to-visit:', (await text('.vrow .vb b')).join(', '));
  console.log('Bommasandra back to visit:', (await text('.vrow .vb b')).includes('Masjid-e-Bommasandra'), '| listed:', (await (async () => { await click('[data-act="vfilter"][data-v="listed"]'); return (await text('.vrow .vb b')).join(', '); })()));
  await go('account'); await click('[data-act="lang"]'); await act('vopen'); await shot('v8-urdu'); await go('account'); await click('[data-act="lang"]');
  console.log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
