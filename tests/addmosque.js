require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Any signed-in user adds a Google mosque from the map; the super admin approves it; the adder is told.
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => { const b = await puppeteer.launch({ executablePath: (process.env.CHROME || '/usr/bin/google-chrome'), args: ['--no-sandbox'] });
 const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
 await p.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
 await p.goto((process.argv[2] || 'http://localhost:8765') + '/index.html#account', { waitUntil: 'networkidle2' }); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle2' }); await wait(1200);
 const click = async s => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }, s); await wait(600); };
 const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await wait(900); };
 const tap = async s => { await p.evaluate(s => { const g = document.querySelector(s); const r = g.getBoundingClientRect(); const o = { bubbles: true, pointerId: 1, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }; g.dispatchEvent(new PointerEvent('pointerdown', o)); g.dispatchEvent(new PointerEvent('pointerup', o)); }, s); await wait(800); };
 const toast = () => p.evaluate(() => document.getElementById('toast').textContent);
 await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'aisha@demo.in'); await wait(800);
 await go('map'); await wait(800);
 await tap('[data-place="demo-place-1"]');
 await p.screenshot({ path: (process.argv[3] || 'out') + '/ap1-sheet.png' });
 await click('[data-act="addplace"]'); await p.screenshot({ path: (process.argv[3] || 'out') + '/ap2-step1.png' });
 const next = async () => { await p.evaluate(() => document.querySelector('form[data-xform="wiz"] button:not([type=button])').click()); await wait(350); };
 console.log('step 1:', await p.evaluate(() => document.querySelector('.wz-q').textContent));
 await next(); await next(); // name, area
 await click('[data-act="wiztm"][data-v="type"]'); await p.screenshot({ path: (process.argv[3] || 'out') + '/ap2b-times.png' });
 await p.evaluate(() => { const f = document.querySelector('form[data-xform="wiz"]'); const v = { fajr: ['05:15', '05:35'], dhuhr: ['12:20', '13:05'], asr: ['16:20', '16:40'], maghrib: ['17:52', '17:57'], isha: ['19:10', '19:35'] }; for (const k in v) { f[k + '_azan'].value = v[k][0]; f[k + '_jamat'].value = v[k][1]; } });
 await next();
 for (let i = 0; i < 5; i++) await click('[data-act="wizfac"][data-v="yes"]');
 await click('[data-act="wizskip"]'); await next(); await next(); await next(); // photos, phone, note, name
 console.log('review:', await p.evaluate(() => document.querySelector('.wz-q').textContent));
 await next(); await wait(900); // send
 console.log('thank you:', await p.evaluate(() => (document.querySelector('.wz-dua') || {}).textContent + ' | ' + (document.querySelector('.wz-done .wz-card p') || {}).textContent));
 await p.screenshot({ path: (process.argv[3] || 'out') + '/ap3-thanks.png' });
 console.log('saved:', await p.evaluate(async () => { const m = (await MF_API.volMyEntries()).find(x => /Taqwa/.test(x.name.en)); return m ? m.status + ' · times ' + Object.keys(m.times).length + ' · women ' + m.facilities.women_section : 'missing'; }), '| in public list:', await p.evaluate(() => window.MF_APP.state.list.some(m => /Taqwa/.test(m.name.en))));
 await click('[data-act="wizexit"]');
 // same place again -> already added
 await tap('[data-place="demo-place-1"]');
 if (await p.$('[data-act="addplace"]')) { await click('[data-act="addplace"]'); for (let i = 0; i < 2; i++) await next(); await click('[data-act="wiztm"][data-v="skip"]'); for (let i = 0; i < 5; i++) await click('[data-act="wizfac"][data-v="unk"]'); await click('[data-act="wizskip"]'); await click('[data-act="wizskip"]'); await click('[data-act="wizskip"]'); await next(); await next(); await wait(800); console.log('second add:', await toast()); await click('[data-act="wizexit"]'); }
 // signed-out tap
 await go('account'); await click('[data-act="logout"]'); await go('map');
 await tap('[data-place="demo-place-2"]'); await click('[data-act="addplace"]');
 console.log('signed out:', await toast(), '| view:', await p.evaluate(() => window.MF_APP.state.view));
 await b.close(); })();
