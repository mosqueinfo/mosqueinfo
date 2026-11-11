require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Eid, Jumu'ah 3rd jamat, privacy/terms, account deletion, super admin quick add + CSV (demo). Usage: node extras.js <baseUrl> <outDir>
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
  const click = async s => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }, s); await wait(450); };
  const toast = () => p.$eval('#toast', e => e.textContent);
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await wait(600); };
  const text = s => p.$$eval(s, e => e.map(x => x.textContent.trim().replace(/\s+/g, ' ')));

  await p.goto(base + '/index.html', { waitUntil: 'networkidle2' });
  await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle2' }); await wait(800);
  console.log('map chips:', (await text('.mchip')).join(' | '));
  await click('.mchip[data-v="eid"]'); await wait(400);
  console.log('eid chip results:', (await text('#sheet h2'))[0]);
  await shot('e1-map-eid');
  await go('list');
  console.log('home banner:', (await text('.eidban'))[0]);
  await shot('e2-home-banner');
  await click('.eidban'); await wait(400);
  console.log('eid page:', (await text('.hhead h1'))[0], '| rows:', (await text('.eidrb b')).join(' > '));
  console.log('first row times:', (await text('.eidrow:first-child .ej')).join(', '));
  await shot('e3-eid-list');
  await go('m-masjid-e-noor');
  console.log('mosque eid card:', (await text('.eidcard'))[0]);
  console.log('jumuah row:', (await text('.pt tr')).filter(x => /Jumu/.test(x))[0]);
  await shot('e4-mosque-eid');

  // committee: edit Eid, add a 3rd Jumu'ah jamat
  await go('admin'); await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'noor@demo.in'); await wait(800);
  console.log('eid entries in admin:', (await text('.eidadm b')).join(' / '));
  await click('[data-act="eidedit"]');
  await p.evaluate(() => { const f = document.querySelector('[data-xform="eid"]'); f.querySelector('[name=j0]').value = '07:15'; f.querySelector('[name=j1]').value = '07:05'; });
  await click('[data-xform="eid"] button.btn.g'); console.log('out of order toast:', await toast());
  await p.evaluate(() => { const f = document.querySelector('[data-xform="eid"]'); f.querySelector('[name=j1]').value = '08:45'; });
  await click('[data-xform="eid"] button.btn.g'); await wait(600); console.log('eid save toast:', await toast());
  console.log('eid entries after edit:', (await text('.eidadm .sub')).join(' / '));
  await p.evaluate(() => { document.querySelector('[name=jumuah_jamat3]').value = '14:45'; });
  await click('form[data-form="times"] button.btn'); await wait(800); console.log('times toast:', await toast());
  await shot('e5-admin-eid');
  await go('m-masjid-e-noor');
  console.log('jumuah row after:', (await text('.pt tr')).filter(x => /Jumu/.test(x))[0], '| card:', (await text('.eidcard .ej')).join(', '));
  await go('account');
  console.log('notification for followers:', (await text('.nrow b')).slice(0, 1).join(''));
  await click('[data-act="logout"]'); await wait(400);

  // legal pages, sign-in note, delete account
  await go('account-legal');
  console.log('sign-in note:', (await text('.legal-note'))[0], '| footer:', (await text('.lfoot'))[0]);
  await click('.lfoot a[href="#privacy"]'); await wait(400);
  console.log('privacy headings:', (await text('.legal .h3')).join(' | '));
  await shot('e6-privacy');
  await go('terms'); console.log('terms headings:', (await text('.legal .h3')).join(' | '));
  await go('account'); await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'aisha@demo.in'); await wait(600);
  await go('account-legal'); console.log('footer signed in:', (await text('.lfoot'))[0]);
  await click('[data-act="xdelete"]'); await shot('e7-delete');
  await click('[data-act="xdeleteyes"]'); await wait(700);
  console.log('after delete:', await toast(), '| signed out:', !!(await p.$('.acard.signin')));

  // super admin: quick add + CSV
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'admin@demo.in'); await wait(600);
  await go('super'); await click('[data-act="stab"][data-v="mosques"]');
  await click('[data-act="saddmosque"]');
  await p.evaluate(() => { const f = document.querySelector('[data-aform="addmosque"]'); f.name_en.value = 'Masjid-e-Survey'; f.area_en.value = 'Bommasandra'; f.lat.value = '12.8170'; f.lng.value = '77.6950'; });
  await click('[data-aform="addmosque"] button.btn.g'); await wait(1000);
  console.log('after add -> view:', await p.evaluate(() => window.MF_APP.state.view), '| header:', (await text('.ahead .an'))[0], '| banner:', (await text('.survey b'))[0]);
  await shot('e8-survey');
  await p.evaluate(() => { const f = document.querySelector('form[data-form="times"]'); const v = { fajr: ['05:15', '05:35'], dhuhr: ['12:20', '13:00'], asr: ['16:20', '16:40'], maghrib: ['17:52', '17:57'], isha: ['19:10', '19:35'] }; for (const k in v) { f[k + '_azan'].value = v[k][0]; f[k + '_jamat'].value = v[k][1]; } });
  await click('form[data-form="times"] button.btn'); await wait(900);
  console.log('survey save:', await toast(), '| still on it:', (await text('.ahead .an'))[0]);
  await click('[data-act="xnext"]'); await wait(900);
  console.log('next opens add form:', !!(await p.$('[data-aform="addmosque"]')));
  await p.evaluate(() => window.MF_APP.closeModal());
  await click('[data-act="xcsv"]');
  const fi = await p.$('input[data-xfile="csv"]'); await fi.uploadFile(__dirname + '/fixtures/mosques.csv'); await wait(600);
  console.log('csv preview:', (await text('#csvout p'))[0], '| problems:', (await text('.csvbad div')).join(' ; '));
  await shot('e9-csv');
  await click('[data-act="xcsvgo"]'); await wait(1500);
  console.log('csv toast:', await toast());
  const tai = await p.evaluate(() => { const m = window.MF_APP.state.list.filter(x => /Taiba/.test(x.name.en))[0]; return m && JSON.stringify(m.times); });
  console.log('imported Taiba times:', tai);
  await go('list'); await click('[data-act="lang"]'); await go('eid'); await shot('e10-eid-urdu'); await click('.hhead .link.back');
  console.log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
