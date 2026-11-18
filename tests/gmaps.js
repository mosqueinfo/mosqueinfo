require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
// A masjid shared or pasted from Google Maps. Usage: node gmaps.js <baseUrl> <outDir>
const puppeteer = require('puppeteer-core');
const base = process.argv[2], out = process.argv[3];
const W = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: (process.env.CHROME || '/usr/bin/google-chrome'), args: ['--no-sandbox', '--disable-gpu'] });
  const errs = [], p = await b.newPage();
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const ours = 'https://www.google.com/maps/place/Masjid-e-Quba/@12.835,77.67,17z/data=!3d12.8351!4d77.6701';
  const newp = 'https://www.google.com/maps/place/Masjid-e-Huda/@12.83,77.65,17z/data=!3d12.8315!4d77.6590';
  // 1. ?maps= on a masjid already listed -> its page
  await p.goto(base + '/?maps=' + encodeURIComponent(ours), { waitUntil: 'networkidle2' }); await W(1500);
  console.log('1 existing ->', await p.evaluate(() => location.hash + ' | ' + location.search));
  await p.screenshot({ path: out + '/gm1.png' });
  // 2. Android share sheet with a new place -> Add this mosque sheet
  await p.goto(base + '/?title=Masjid-e-Huda&text=' + encodeURIComponent('Masjid-e-Huda\n' + newp), { waitUntil: 'networkidle2' }); await W(1800);
  console.log('2 new ->', await p.evaluate(() => location.hash + ' | ' + (document.querySelector('#sheet h2') || {}).textContent + ' | add btn: ' + !!document.querySelector('#sheet [data-act=addplace]')));
  await p.screenshot({ path: out + '/gm2.png' });
  // 3. the search box: paste button shown, pasting a link opens it
  await p.goto(base + '/#map', { waitUntil: 'networkidle2' }); await W(800);
  await p.focus('#mq'); await W(300);
  console.log('3 paste button:', await p.evaluate(() => !!document.querySelector('#msug [data-act=gmpaste]')));
  await p.screenshot({ path: out + '/gm3.png' });
  await p.evaluate(u => { const q = document.getElementById('mq'); q.value = u; q.dispatchEvent(new Event('paste', { bubbles: true })); }, ours); await W(1500);
  console.log('3 pasted ->', await p.evaluate(() => location.hash));
  console.log('errors:', errs.length ? errs : 'none');
  await b.close();
})();
