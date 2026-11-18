(function(){
 var now=Date.now(), D=function(d){return new Date(now-d*864e5).toISOString()};
 var DB={
  mosques:[{id:'m1',slug:'masjid-e-noor',status:'verified',name_en:'Masjid-e-Noor',area_en:'Electronic City Phase 1',lat:12.84,lng:77.66,times_updated_at:D(2)},{id:'m2',slug:'jamia',status:'verified',name_en:'Jamia Masjid',area_en:'Basavanagudi',lat:12.94,lng:77.57,times_updated_at:D(45)},{id:'m3',slug:'madeena',status:'pending',name_en:'Madeena Masjid',area_en:'Shikaripalya',lat:12.83,lng:77.65},{id:'m4',slug:'quba',status:'suspended',name_en:'Masjid-e-Quba',area_en:'Hosur Road',lat:12.85,lng:77.66}],
  committee_requests:[{id:'r1',user_id:'u3',full_name:'Yusuf Ahmed',email:'yusuf@example.com',phone:'+91 98450 00001',role:'Secretary',mosque_id:'m2',new_mosque:null,status:'pending',created_at:D(1)}],
  volunteers:[{user_id:'u4',full_name:'Zaid Khan',phone:'+91 98860 00004',area:'Electronic City',status:'pending',created_at:D(3)}],
  photos:[{id:'p1',mosque_id:'m1',path:'m1/a.jpg',caption:'Main hall',uploader_name:'Bilal',status:'pending',created_at:D(1)}],
  time_suggestions:[{id:'t1',mosque_id:'m2',submitter_name:'Imran',photo_path:null,status:'pending',created_at:D(0.2)}],
  donation_settings:[{mosque_id:'m2',status:'requested',trust_name:'Jamia Masjid Trust',upi_id:'jamia.trust@okaxis',bank_name:'Canara Bank',account_last4:'1188',reg_no:'BNG/123',contact_name:'Yusuf',contact_phone:'+91 98450 00001',note:'Starting the wudu khana',details_rev:2,requested_at:D(1),mosques:{name_en:'Jamia Masjid',area_en:'Hosur Road'}},{mosque_id:'m1',status:'on',paused:false,details_rev:0,trust_name:'Masjid-e-Noor Trust',upi_id:'noor@sbi',decided_at:D(20),pending:{trust_name:'Masjid-e-Noor Trust',upi_id:'noor.new@okicici',at:D(0.5)},mosques:{name_en:'Masjid-e-Noor',area_en:'Electronic City'}}],
  donation_appeals:[{id:'da1',mosque_id:'m1',kind:'boq',title:'Wudu khana',details:'New wudu area',status:'pending',created_at:D(0.3),mosques:{name_en:'Masjid-e-Noor',area_en:'Electronic City'}}],
  donation_items:[{id:'di1',appeal_id:'da1',category:'Civil',subcat:'Concrete',name:'Cement',spec:'50 kg bag',unit:'bag',units:'bags',rate:375,qty_needed:300}],
  reviews:[{id:'v1',mosque_id:'m1',rating:5,body:'Clean and well kept.',author_name:'Aisha',created_at:D(1),body_status:'pending'}]
 };
 var users=[{id:'u1',email:'admin@zeoez.io',name:'Fahim',created_at:D(40),last_sign_in_at:D(0),blocked:false,is_super:true,committee:0,follows:2,volunteer:null,has_password:true,provider:'email'},{id:'u2',email:'noor.sec@gmail.com',name:'Noor committee',created_at:D(20),last_sign_in_at:D(1),blocked:false,is_super:false,committee:1,follows:1,volunteer:null,has_password:false,provider:'google'},{id:'u3',email:'yusuf@example.com',name:'Yusuf',created_at:D(2),last_sign_in_at:D(2),blocked:false,is_super:false,committee:0,follows:0,volunteer:null,has_password:false,provider:'email'},{id:'u4',email:'zaid@example.com',name:'Zaid',created_at:D(3),last_sign_in_at:D(3),blocked:true,is_super:false,committee:0,follows:3,volunteer:'pending',has_password:false,provider:'email'}];
 window.__calls=[];
 function Q(t){this.t=t;this.f=[];this.op='select';}
 Q.prototype.select=function(){return this};Q.prototype.order=function(){return this};Q.prototype.limit=function(){return this};Q.prototype.range=function(){return this};
 Q.prototype.eq=function(k,v){this.f.push([k,v]);return this};Q.prototype.in=function(k,v){this.f.push([k,v,'in']);return this};
 Q.prototype.single=function(){this.one=true;return this};Q.prototype.maybeSingle=function(){this.one=true;return this};
 Q.prototype.update=function(o){this.op='update';this.o=o;return this};Q.prototype.delete=function(){this.op='delete';return this};Q.prototype.insert=function(o){this.op='insert';this.o=o;return this};
 Q.prototype.then=function(res){var self=this,rows=(DB[this.t]||[]).filter(function(r){return self.f.every(function(f){return f[2]?f[1].indexOf(r[f[0]])>=0:r[f[0]]===f[1]})});
   window.__calls.push(this.op+' '+this.t+' '+JSON.stringify(this.f)+(this.o?' '+JSON.stringify(this.o):''));
   if(this.op==='update')rows.forEach(function(r){Object.assign(r,self.o)});
   if(this.op==='delete')DB[this.t]=DB[this.t].filter(function(r){return rows.indexOf(r)<0});
   if(this.op==='insert'){var n=Object.assign({id:'new'+Date.now()},this.o);(DB[this.t]=DB[this.t]||[]).push(n);rows=[n]}
   res({data:this.one?rows[0]:rows,error:null})};
 var rpc={is_super:function(){return true},admin_stats:function(){return {users:4,users_7d:2,active_7d:3,blocked:1,mosques_verified:2,mosques_pending:1,mosques_suspended:1,committee_members:1,mosques_no_committee:1,requests_pending:1,volunteers_pending:1,follows:6,stale_times:1}},
  admin_list:function(){return [{mosque_id:'m1',user_id:'u2',email:'noor.sec@gmail.com',display_name:'Noor committee'}]},
  admin_mosque_adders:function(){return [{mosque_id:'m1',user_id:'u4',email:'imran@gmail.com',name:'Imran Shaikh',contrib_name:null},{mosque_id:'m3',user_id:null,email:null,name:null,contrib_name:'Sameer'}]},
  admin_users:function(a){var q=(a.p_q||'').toLowerCase();var l=users.filter(function(u){return !q||u.email.indexOf(q)>=0});return l.map(function(u){return Object.assign({total:l.length},u)})},
  admin_user_detail:function(){return {committee:[{id:'m1',name:'Masjid-e-Noor',area:'E-City'}],follows:[{id:'m1',name:'Masjid-e-Noor'}],added:[{id:'m3',name:'Madeena Masjid',status:'pending'}],requests:[]}},
  admin_committees:function(){return [{mosque_id:'m1',mosque:'Masjid-e-Noor',area:'Electronic City Phase 1',status:'verified',user_id:'u2',email:'noor.sec@gmail.com',name:'Noor committee',since:D(20),last_sign_in_at:D(1)}]},
  admin_pending_mosques:function(){return [{id:'m3',name:'Madeena Masjid',area:'Shikaripalya',address:'12089, Shikaripalya, Electronic City',lat:12.83,lng:77.65,google_place_id:'x',created_at:D(0.1),added_by:'u3',added_email:'yusuf@example.com',has_times:true}]},
  admin_block_user:function(a){users.filter(function(u){return u.id===a.p_user})[0].blocked=a.p_on},admin_set_super:function(a){users.filter(function(u){return u.id===a.p_user})[0].is_super=a.p_on},admin_delete_user:function(a){users=users.filter(function(u){return u.id!==a.p_user})},find_user_by_email:function(){return 'u3'}};
 window.supabase={createClient:function(){return {
   storage:{from:function(){return {createSignedUrls:async function(ps){return {data:ps.map(function(p){return {path:p,signedUrl:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="%23cfe3d4"/></svg>')}})}}}}},
   auth:{getSession:async function(){return {data:{session:{user:{id:'u1',email:'admin@zeoez.io'}}}}},signOut:async function(){}},
   from:function(t){return new Q(t)},
   rpc:async function(n,a){window.__calls.push('rpc '+n+' '+JSON.stringify(a||{}));return {data:rpc[n](a||{}),error:null}}
 }}};
})();
