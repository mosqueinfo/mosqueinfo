require('fs').mkdirSync(process.argv[3] || 'out', { recursive: true });
const puppeteer = require('puppeteer-core'); const fs=require('fs');
const MOCK=fs.readFileSync(''+__dirname+'/sbmock.js','utf8'); const CFG="window.MF_CONFIG={SUPABASE_URL:'https://x.supabase.co',SUPABASE_ANON_KEY:'k',CITY_CENTER:{lat:12.84,lng:77.66}};";
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:(process.env.CHROME||'/usr/bin/google-chrome'),args:['--no-sandbox']});
 for (const vp of [{w:1280,h:860,n:'d'},{w:390,h:844,n:'m'}]) {
 const p=await b.newPage(); p.on('pageerror',e=>console.log('ERR',e.message));
 await p.setRequestInterception(true); p.on('request',r=>{const u=r.url(); if(u.includes('supabase-js'))return r.respond({status:200,contentType:'application/javascript',body:MOCK}); if(u.endsWith('/config.js'))return r.respond({status:200,contentType:'application/javascript',body:CFG}); r.continue();});
 await p.setViewport({width:vp.w,height:vp.h,deviceScaleFactor:1,isMobile:vp.n==='m',hasTouch:vp.n==='m'});
 await p.goto((process.argv[2]||'http://localhost:8765')+'/admin/index.html',{waitUntil:'networkidle2'}); await wait(800); 
 for (const v of ['dash','approvals','mosques','committees','users','reviews']) { void (await p.evaluate(v=>{const e=document.querySelector('[data-nav="'+v+'"]'); if(!e) return document.body.innerText.slice(0,150); e.click(); return 'ok'},v)); await wait(500); await p.screenshot({path:(process.argv[3]||'out')+'/adm-'+vp.n+'-'+v+'.png',fullPage:vp.n==='d'}); }
 if (vp.n==='d') {
  await p.evaluate(()=>document.querySelector('[data-nav="users"]').click()); await wait(500); await p.evaluate(()=>document.querySelector('[data-u="u4"]').click()); await wait(400); await p.screenshot({path:(process.argv[3]||'out')+'/adm-d-user.png'});
  await p.evaluate(()=>document.getElementById('ublk').click()); await wait(500);
  console.log('after unblock:', await p.evaluate(()=>window.__calls.filter(c=>c.includes('block')).join(';')));
  await p.evaluate(()=>document.querySelector('[data-nav="mosques"]').click()); await wait(400);
  await p.evaluate(()=>document.querySelector('[data-me="m1"]').click()); await wait(500); await p.screenshot({path:(process.argv[3]||'out')+'/adm-d-edit.png'});
  await p.evaluate(()=>document.querySelector('#mform .btn:not(.o):not(.ro)').click()); await wait(500);
  console.log('save:', await p.evaluate(()=>window.__calls.filter(c=>c.startsWith('update mosques')).join(';').slice(0,200)));
  await p.evaluate(()=>document.querySelector('[data-nav="approvals"]').click()); await wait(400);
  await p.evaluate(()=>document.querySelector('[data-rqok]').click()); await wait(600);
  console.log('approve req:', await p.evaluate(()=>window.__calls.filter(c=>c.includes('committee_requests')||c.includes('mosque_admins')).join(' ; ').slice(0,400)));
 }
 await p.close(); }
 await b.close();})();
