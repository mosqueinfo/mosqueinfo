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
 await click('[data-act="addplace"]'); await p.screenshot({ path: (process.argv[3] || 'out') + '/ap2-form.png' });
 await p.evaluate(() => document.querySelector('[data-xform="addplace"] button.btn.g').click()); await wait(1200);
 console.log('after add:', await toast(), '| view:', await p.evaluate(() => window.MF_APP.state.view));
 await p.screenshot({ path: (process.argv[3] || 'out') + '/ap3-times.png' });
 await p.evaluate(() => { const f = document.querySelector('[data-xform="vtimes"]'); const v = { fajr: ['05:15', '05:35'], dhuhr: ['12:20', '13:05'], asr: ['16:20', '16:40'], maghrib: ['17:52', '17:57'], isha: ['19:10', '19:35'] }; for (const k in v) { f[k + '_azan'].value = v[k][0]; f[k + '_jamat'].value = v[k][1]; } f.querySelector('button.btn.g').click(); }); await wait(1200);
 console.log('after times:', await toast(), '| in list:', await p.evaluate(() => JSON.stringify(window.MF_APP.state.list.filter(m => /Taqwa/.test(m.name.en)).map(m => m.status || 'no-status'))), '| in S.my:', await p.evaluate(() => (window.MF_APP.state.my||[]).filter(m => /Taqwa/.test(m.name.en)).length));
 // same place again -> already added
 await tap('[data-place="demo-place-1"]');
 if (await p.$('[data-act="addplace"]')) { await click('[data-act="addplace"]'); await p.evaluate(() => document.querySelector('[data-xform="addplace"] button.btn.g').click()); await wait(900); console.log('second add:', await toast()); await p.evaluate(() => window.MF_APP.closeModal && window.MF_APP.closeModal()); }
 // signed-out tap
 await go('account'); await click('[data-act="logout"]'); await go('map');
 await tap('[data-place="demo-place-2"]'); await click('[data-act="addplace"]');
 console.log('signed out:', await toast(), '| view:', await p.evaluate(() => window.MF_APP.state.view));
 await b.close(); })();
