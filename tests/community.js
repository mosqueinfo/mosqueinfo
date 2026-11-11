require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// Reviews, photos, photo-to-times and committee inbox (demo mode). Usage: node community.js <baseUrl> <outDir>
const puppeteer = require('puppeteer-core');
const base = process.argv[2], out = process.argv[3];
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: (process.env.CHROME || '/usr/bin/google-chrome'), args: ['--no-sandbox', '--disable-gpu'] });
  const p = await b.newPage(); const errs = [];
  // photo reading is off in the app for now; switch it on here so it stays tested
  await p.evaluateOnNewDocument(() => { let c; Object.defineProperty(window, 'MF_CONFIG', { configurable: true, get() { return c; }, set(v) { c = Object.assign({}, v, { OCR: true }); } }); });
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load/.test(m.text())) errs.push(m.text()); });
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.emulateTimezone('Asia/Kolkata');
  const shot = async n => { await wait(450); await p.screenshot({ path: `${out}/${n}.png` }); };
  const click = async s => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }, s); await wait(350); };
  const toast = () => p.$eval('#toast', e => e.textContent);
  const upload = async (sel, files) => { const h = await p.$(sel); await h.uploadFile(...files); await wait(900); };

  await p.goto(base + '/index.html#list', { waitUntil: 'networkidle2' }); await wait(700);
  console.log('stale rows on list:', await p.$$eval('.frs', e => e.map(x => x.textContent).join(' | ')));
  await p.evaluate(() => { location.hash = 'm-masjid-e-noor'; }); await wait(700);
  console.log('rating line:', await p.$eval('.rtl', e => e.textContent), '| fresh:', await p.$eval('.frl', e => e.textContent), '| photos in strip:', await p.$$eval('.pstrip .pth:not(.add)', e => e.length));
  await shot('c1-mosque');
  await click('[data-act="tab"][data-v="reviews"]');
  console.log('facilities:', await p.$$eval('.fac.yes .fn', e => e.map(x => x.textContent).join(', ')));
  await shot('c2-reviews');
  // write a review with stars, answers, text and a photo
  await click('[data-act="review"]');
  await click('[data-act="rstar"][data-v="4"]');
  await click('[data-act="rans"][data-k="parking"][data-v="yes"]');
  await click('[data-act="rans"][data-k="air_conditioned"][data-v="yes"]');
  await upload('input[data-cfile="review"]:not([capture])', [__dirname + '/fixtures/photo1.jpg']);
  await p.type('[data-cform="review"] textarea', 'Easy to find, parking behind the building.');
  await p.type('[data-cform="review"] input[name=name]', 'Test Traveller');
  await shot('c3-review-form');
  await click('[data-cform="review"] button:not([type=button])'); await wait(600);
  console.log('review toast:', await toast());
  console.log('rating after:', await p.$eval('.rtl', e => e.textContent));
  // second review from same phone is blocked
  await click('[data-act="review"]'); await click('[data-act="rstar"][data-v="5"]');
  await p.type('[data-cform="review"] input[name=name]', 'Again');
  await click('[data-cform="review"] button:not([type=button])'); await wait(400);
  console.log('duplicate review:', await toast());
  await click('[data-act="closemodal"]');
  // photos
  await click('[data-act="tab"][data-v="photos"]');
  await click('.sec [data-act="addphotos"]');
  await upload('input[data-cfile="photos"]:not([capture])', [__dirname + '/fixtures/photo1.jpg', __dirname + '/fixtures/photo2.jpg']);
  console.log('upload button:', await p.$eval('[data-cform="photos"] button:not([type=button])', e => e.textContent));
  await click('[data-cform="photos"] button:not([type=button])'); await wait(500);
  console.log('photos toast:', await toast());
  // visitor: update times from a photo
  await click('[data-act="tab"][data-v="times"]');
  await click('.ocrcta [data-act="ocr"]');
  await upload('input[data-cfile="ocr"]:not([capture])', [__dirname + '/fixtures/board.jpg']);
  await shot('c4-ocr-reading');
  await wait(2000);
  console.log('ocr result: changed boxes =', await p.$$eval('#ocrbox input.chg', e => e.map(x => x.name + '=' + x.value).join(', ')));
  await shot('c5-ocr-result');
  await click('[data-cform="ocr"] button:not([type=button])'); await wait(500);
  console.log('ocr toast:', await toast());

  // committee
  await p.evaluate(() => { location.hash = 'admin'; }); await wait(500);
  await p.evaluate(e => MF_API.signInDemo(e).then(() => MF_ACC.afterSignIn()), 'noor@demo.in'); await wait(900);
  console.log('inbox tab:', await p.$eval('[data-act="atab"][data-v="inbox"]', e => e.textContent));
  await click('[data-act="atab"][data-v="inbox"]'); await wait(400);
  console.log('inbox sections:', await p.$$eval('.sec .h3, .ibsec .h3', e => e.map(x => x.textContent.trim()).join(' | ')));
  await shot('c6-inbox');
  await click('[data-act="sgaccept"]'); await wait(900);
  console.log('accept toast:', await toast());
  const isha = await p.evaluate(() => { const m = window.MF_APP.byId(window.MF_APP.state.amid); return m.times.isha.jamat; });
  console.log('isha jamat after accepting:', isha);
  await click('[data-act="phok"]'); await wait(700); console.log('photo approve:', await toast());
  await click('[data-act="rvok"]'); await wait(700); console.log('review approve:', await toast());
  // committee reads a photo to fill the form in one go
  await click('[data-act="atab"][data-v="times"]');
  await click('[data-act="ocr"][data-who="committee"]');
  await upload('input[data-cfile="ocr"]:not([capture])', [__dirname + '/fixtures/board.jpg']); await wait(2000);
  await click('[data-cform="ocr"] button:not([type=button])'); await wait(500);
  console.log('committee fill:', await toast(), '| highlighted inputs:', await p.$$eval('form[data-form="times"] input.chg', e => e.length));
  await shot('c7-admin-filled');
  // public page shows the approved review text and refreshed times
  await p.evaluate(() => { location.hash = 'm-masjid-e-noor'; }); await wait(700);
  await click('[data-act="tab"][data-v="reviews"]');
  console.log('reviews shown:', await p.$$eval('.rv', e => e.length));
  // map filter uses visitor-confirmed facilities
  await p.evaluate(() => { location.hash = 'map'; }); await wait(600);
  await click('.mchip[data-v="parking"]'); await wait(300);
  console.log('parking chip:', await p.$eval('#sheet h2', e => e.textContent));
  await click('#mback');
  // Urdu reviews tab
  await p.evaluate(() => { location.hash = 'm-masjid-e-noor'; }); await wait(500);
  await click('.mtop [data-act="lang"]'); await click('[data-act="tab"][data-v="reviews"]');
  await shot('c8-urdu-reviews');
  console.log('ERRORS:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
