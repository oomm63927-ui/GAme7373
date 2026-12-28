
// =====================================================================
//  MISSIONS
// =====================================================================
let MS={score:0,target:null};
const BASE=new V3(120,GROUND_Y,120);
const MISSIONS=[
 {id:1,title:'شب سقوط',desc:'از میان خیابان‌های آلوده خودت را به پایگاه برسان.',vo:'m1a',
  text:'کیان، صدامو داری؟ شهر سقوط کرده. خودتو برسون به پایگاه وسط شهر. مراقب باش، اونا به صدای شلیک حساسن.',
  goal:'هدف: رسیدن به دروازه‌ی جنوبی پایگاه',par:150,weapons:['pistol'],start:[58,48,Math.PI/2],
  spawn:{max:9,rate:.3,types:{walker:6,walker2:3,crawler:1},minD:24,maxD:42},ambient:10,
  setup(){ MS.target=new V3(120,GROUND_Y,104); MS.targetR=3.2; setObjective('خودت رو به پایگاه برسون'); },
  update(dt){ if(near(MS.target,MS.targetR)) win('m1b'); }},
 {id:2,title:'تدارکات',desc:'سه صندوق تدارکات را از شهر جمع کن.',vo:'m2a',
  text:'مهمات‌مون داره تموم میشه. سه تا صندوق تدارکات توی خیابون‌ها افتاده. پیداشون کن و برگرد پایگاه.',
  goal:'هدف: ۳ صندوق تدارکات + بازگشت به پایگاه',par:330,weapons:['pistol'],start:[120,118,Math.PI],
  spawn:{max:13,rate:.55,types:{walker:5,walker2:3,runner:2,crawler:1},minD:22,maxD:40},ambient:14,
  setup(){ MS.crates=[spawnPickup('crate',168,72),spawnPickup('crate',144,170),spawnPickup('crate',72,168)]; MS.got=0;
   MS.onCrate=pk=>{ MS.got++; MS.crates=MS.crates.filter(c=>c!==pk); if(MS.got===1){ giveWeapon('smg'); banner('ام‌فور پیدا شد!','تفنگ خودکار — شلیک سریع'); } else banner(`صندوق ${fa(MS.got)} از ۳`); }; },
  update(dt){ if(MS.got<3){ let best=null,bd=1e9; for(const c of MS.crates){ const d=c.pos.distanceTo(P.pos); if(d<bd){bd=d;best=c;} } MS.target=best?best.pos:null; MS.targetR=1.5; setObjective('صندوق‌های تدارکات رو پیدا کن',`صندوق‌ها: ${fa(MS.got)} / ۳`); }
   else { MS.target=BASE; MS.targetR=6; setObjective('برگرد به پایگاه','همه‌ی صندوق‌ها جمع شد'); if(near(BASE,6)) win('win'); } }},
 {id:3,title:'خط دفاع',desc:'دو دقیقه در برابر موج زامبی‌ها از پایگاه دفاع کن.',vo:'m3a',
  text:'یه موج بزرگ داره میاد سمت پایگاه! دو دقیقه دووم بیار تا هلیکوپتر سوخت‌گیری کنه. نذار از خط دفاع رد بشن!',
  goal:'هدف: ۱۲۰ ثانیه زنده بمان',weapons:['pistol','smg','shotgun'],start:[120,118,Math.PI],
  stars:()=>[true,P.hp>=50,P.hs>=10],starTxt:['انجام مأموریت','پایان با سلامتی بالای ۵۰','۱۰ هدشات'],
  spawn:{max:22,rate:1.1,types:{walker:4,walker2:2,runner:3,sprinter:2,crawler:1},minD:28,maxD:46,alerted:true,around:BASE},ambient:0,
  setup(){ MS.timer=120; MS.target=null; MS.supT=25; for(const [x,z] of [[112,112],[128,128]]) spawnPickup('ammo',x,z); setObjective('از پایگاه دفاع کن','هلیکوپتر در راهه'); MS.keepAll=true; banner('موج اول','آماده باش!'); },
  update(dt){ MS.timer-=dt; const el=120-MS.timer; MS.supT-=dt; if(MS.supT<=0){ MS.supT=28; spawnPickup(pick(['ammo','ammo','health','grenade']),rnd(110,130),rnd(110,130)); feed('تدارکات هوایی رسید','#5ad1ff'); } MS.spawn.rate=1.1+el*.012; if(el>40) MS.spawn.types.tank=1; if(el>80) MS.spawn.types.tank=2;
   setObjective('از پایگاه دفاع کن',`زمان باقی‌مونده: ${fa(Math.ceil(MS.timer))} ثانیه`);
   if(Math.floor(MS.timer)===60&&!MS.w2){ MS.w2=1; banner('موج دوم','زامبی‌های سنگین در راهن'); }
   if(MS.timer<=0) win('win','هلیکوپتر رسید!'); }},
 {id:4,title:'دکتر',desc:'دکتر نیما را پیدا کن و سالم به پایگاه برسان.',vo:'m4a',
  text:'از پارکینگ شرقی سیگنال گرفتیم. دکتر نیما زنده‌ست، اون تنها کسیه که فرمول واکسن رو داره. پیداش کن و سالم بیارش پایگاه.',
  goal:'هدف: نجات دکتر و اسکورت تا پایگاه',par:300,weapons:['pistol','smg','shotgun'],start:[120,118,Math.PI/2],
  spawn:{max:14,rate:.7,types:{walker:4,walker2:2,runner:2,sprinter:2,crawler:1},minD:22,maxD:40},ambient:14,
  setup(){ MS.doctor=makeDoctor(168,72); MS.target=MS.doctor.pos; MS.targetR=2.5; setObjective('دکتر نیما رو پیدا کن','پارکینگ شرقی'); },
  update(dt){ const D=MS.doctor;
   if(!D.following){ if(near(D.pos,2.6)){ D.following=true; giveWeapon('rifle'); banner('دکتر نجات پیدا کرد','کلاشینکف دریافت شد'); const d=playVO('m4b'); subtitle('دکتر نیما','خدا رو شکر! فکر کردم دیگه تمومه... برو جلو، من پشت سرتم.',Math.max(3,d)); MS.spawn.rate=.95; MS.spawn.types.tank=1; } }
   else { MS.target=BASE; MS.targetR=6; setObjective('دکتر رو به پایگاه برسون',`سلامتی دکتر: ${fa(Math.ceil(D.hp/D.maxHp*100))}٪`); if(near(BASE,7)&&D.pos.distanceTo(BASE)<9) win('win'); } }},
 {id:5,title:'سیگنال',desc:'سه فرستنده‌ی رادیویی را روشن کن.',vo:'m5a',
  text:'فرستنده‌های رادیویی از کار افتادن. سه تاشون رو روشن کن تا بتونیم با بیرون تماس بگیریم. روشن کردن هر کدوم چند ثانیه طول می‌کشه، پوشش بگیر.',
  goal:'هدف: روشن کردن ۳ فرستنده',par:360,weapons:['pistol','smg','shotgun','rifle'],start:[120,118,0],
  spawn:{max:16,rate:.8,types:{walker:4,walker2:2,runner:3,sprinter:2,crawler:1,tank:1},minD:22,maxD:40},ambient:14,
  setup(){ MS.tx=[[96,172],[176,144],[70,96]].map(([x,z])=>makeTransmitter(x,z)); MS.on=0; },
  update(dt){ let cur=null,bd=1e9; for(const t of MS.tx){ if(t.done) continue; const d=t.pos.distanceTo(P.pos); if(d<bd){bd=d;cur=t;} }
   MS.target=cur?cur.pos:null; MS.targetR=3; let showing=false;
   for(const t of MS.tx){ if(t.done) continue; const inR=near(t.pos,3.2);
    if(inR){ if(!t.started){ t.started=true; MS.spawn.rate=1.4; for(let i=0;i<4;i++){ const p=randomOpenNear(t.pos.x,t.pos.z,18,30,false); if(p) spawnZombie(pick(['runner','sprinter','walker']),p.x,p.z,true); } }
     t.p=Math.min(1,t.p+dt/6); showing=true; $('progb').style.width=t.p*100+'%'; if(Math.random()<dt*2) SND.beep(false);
     if(t.p>=1){ t.done=true; MS.on++; t.light.material.color.set(0x44ff66); SND.beep(true); banner(`فرستنده ${fa(MS.on)} روشن شد`,MS.on<3?'برو سراغ بعدی':''); MS.spawn.rate=.8; } }
    else t.p=Math.max(0,t.p-dt*.05); }
   $('prog').style.display=showing?'block':'none';
   setObjective('فرستنده‌ها رو روشن کن',`روشن شده: ${fa(MS.on)} / ۳ — داخل دایره بمون`);
   if(MS.on>=3) win('win','ارتباط برقرار شد!'); }},
 {id:6,title:'سلاخ',desc:'غول سلاخ را بکش و با کامیون زرهی فرار کن.',vo:'m6a',
  text:'یه چیز بزرگ داره میاد... بزرگ‌تر از همه‌شون. کیان، اون سلاخ رو بکش و خودتو برسون به کامیون زرهی. این آخرین شانس ماست!',
  goal:'هدف: کشتن سلاخ + فرار با کامیون',par:360,weapons:['pistol','smg','shotgun','rifle'],start:[120,118,0],
  spawn:{max:12,rate:.6,types:{walker:4,runner:2,sprinter:1,crawler:1,tank:1},minD:22,maxD:40},ambient:10,
  setup(){ MS.boss=spawnZombie('boss',120,144,false); MS.target=MS.boss.pos; MS.targetR=0; MS.phase=0; P.grenades=5; setObjective('سلاخ رو پیدا کن و بکش'); },
  update(dt){ const B=MS.boss;
   if(MS.phase===0){ if(B.state==='chase'&&!MS.seen){ MS.seen=1; $('boss').style.display='block'; $('bossb').style.width='100%'; const d=playVO('boss'); subtitle('سرهنگ رستمی','مراقب باش! سلاخ اومد!',2.5); banner('سلاخ','نقطه‌ضعف: سر'); }
    if(B.state==='dead'){ MS.phase=1; MS.target=new V3(120.5,GROUND_Y,48); MS.targetR=3.5; banner('سلاخ مُرد!','حالا برو سمت کامیون زرهی'); MS.spawn.rate=1.2; MS.spawn.types.runner=4; } else setObjective('سلاخ رو بکش',`سلامتی سلاخ: ${fa(Math.ceil(Math.max(0,B.hp)/B.maxHp*100))}٪`); }
   else { setObjective('برو سمت کامیون زرهی','جاده‌ی جنوبی'); if(near(MS.target,3.8)) win('m6b','پایان'); } }},
];
const SURVIVAL={id:0,title:'حالت بقا',desc:'موج پشت موج. تا کی دووم میاری؟',vo:'sv',text:'حالت بقا. تا جایی که می‌تونی زنده بمون.',goal:'هر موج سخت‌تر از قبلیه',weapons:['pistol','smg','shotgun','rifle'],start:[120,118,Math.PI],
 spawn:{max:22,rate:0,types:{walker:1},minD:26,maxD:44,alerted:true,around:BASE},ambient:0,
 setup(){ MS.wave=0; MS.waveLeft=0; MS.breakT=3; MS.survival=true; MS.keepAll=true; setObjective('زنده بمون'); },
 update(dt){
  const alive=zombies.filter(z=>z.state!=='dead').length;
  if(MS.waveLeft<=0&&alive===0){ MS.breakT-=dt; setObjective('استراحت',`موج بعدی تا ${fa(Math.ceil(MS.breakT))} ثانیه`); if(MS.breakT<=0){ MS.wave++; const w=MS.wave; MS.waveLeft=8+w*4; MS.diff=Math.min(1.5,w*.06); MS.zspeed=1+Math.min(.35,w*.03);
    MS.spawn.types={walker:4,walker2:2,crawler:1,runner:w>1?2+w*.4:0,sprinter:w>2?1+w*.3:0,tank:w>3?(w-3)*.5:0}; MS.spawn.rate=.9+w*.12; banner(`موج ${fa(w)}`,w%5===0?'غول سلاخ در راهه!':''); if(w%5===0){ const p=randomOpenNear(BASE.x,BASE.z,32,44,false); if(p) spawnZombie('boss',p.x,p.z,true); $('boss').style.display='block'; $('bossb').style.width='100%'; } MS.breakT=8; } }
  else setObjective(`موج ${fa(MS.wave)}`,`زامبی‌های باقی‌مونده: ${fa(MS.waveLeft+alive)}`);
 }};
function near(p,r){ return P.alive&&Math.hypot(P.pos.x-p.x,P.pos.z-p.z)<r; }
let txMat;
function makeTransmitter(x,z){
 const g=new THREE.Group(); const dark=new THREE.MeshStandardMaterial({color:0x2a2e33,roughness:.5,metalness:.7});
 const base=new THREE.Mesh(new THREE.BoxGeometry(1.1,.9,.8),dark); base.position.y=.45; g.add(base);
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,3.4,6),dark); pole.position.y=2.4; g.add(pole);
 const dish=new THREE.Mesh(new THREE.SphereGeometry(.45,12,6,0,6.3,0,1.2),dark); dish.position.set(0,2.2,.15); dish.rotation.x=1.2; g.add(dish);
 const light=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),new THREE.MeshBasicMaterial({color:0xff2a1a})); light.position.y=4.15; g.add(light);
 g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); g.position.set(x,GROUND_Y,z); scene.add(g); MS.objs.push(g);
 const c=addCollider(x-.55,x+.55,z-.4,z+.4,1,'x'); MS.cols.push(c);
 return {g,pos:new V3(x,GROUND_Y,z),p:0,done:false,light};
}
function win(vo,sub){
 if(MS.done) return; MS.done=true; MS.won=true; const d=playVO(vo); SND.stinger(true);
 banner('مأموریت انجام شد',sub||''); if(vo==='m6b') subtitle('سرهنگ رستمی','کارت عالی بود سروان. امشب زنده موندیم... و یه روز این شهر رو پس می‌گیریم.',6);
 setTimeout(()=>showResult(true),Math.max(2600,(vo==='m6b'?d:0)*1000+800));
}
function failMission(reason){
 if(MS.done) return; MS.done=true; MS.won=false; SND.stinger(false); playVO('fail');
 banner('مأموریت شکست خورد',reason);
 setTimeout(()=>showResult(false,reason),2800);
}
function spawner(dt){
 const S=MS.spawn; if(!S||MS.done) return;
 const alive=zombies.filter(z=>z.state!=='dead').length;
 const cap=Math.min(S.max,GFX().maxZ);
 if(MS.survival&&MS.waveLeft<=0) return;
 MS.spawnAcc=(MS.spawnAcc||0)+dt*S.rate;
 while(MS.spawnAcc>=1){ MS.spawnAcc-=1; if(alive>=cap) { MS.spawnAcc=0; break; }
  const types=S.types; let tot=0; for(const k in types) tot+=types[k]; let r=Math.random()*tot, type='walker'; for(const k in types){ r-=types[k]; if(r<=0){type=k;break;} }
  const c=S.around||P.pos; const p=randomOpenNear(c.x,c.z,S.minD,S.maxD,!S.around); if(!p) continue;
  if(p.distanceTo(P.pos)<16) continue;
  spawnZombie(type,p.x,p.z,!!S.alerted||Math.random()<.35);
  if(MS.survival) MS.waveLeft--;
 }
}
function clearMission(){
 for(const Z of zombies.slice()) removeZombie(Z);
 for(const pk of pickups) scene.remove(pk.g); pickups.length=0;
 for(const g of grenades) scene.remove(g.m); grenades.length=0;
 if(MS.doctor) scene.remove(MS.doctor.a.root);
 if(MS.objs) for(const o of MS.objs) scene.remove(o);
 if(MS.cols) for(const c of MS.cols){ const i=colliders.indexOf(c); if(i>=0) colliders.splice(i,1); }
 $('boss').style.display='none'; $('prog').style.display='none';
 // restore barrels
 for(const b of barrels){ if(!b.alive){ b.alive=true; b.hp=20; scene.add(b.obj); const x=b.pos.x,z=b.pos.z; Object.assign(b.col,{x0:x-.38,x1:x+.38,z0:z-.38,z1:z+.38,y1:1.2}); } }
 for(let i=fires.length-1;i>=0;i--) if(fires[i].ttl!==undefined) fires.splice(i,1);
}
let curDef=null;
function startMission(def){
 clearMission(); curDef=def;
 MS={def,score:0,timer:null,target:null,targetR:3,done:false,objs:[],cols:[],spawn:JSON.parse(JSON.stringify(def.spawn)),spawnAcc:0,startT:gameTime,fail:failMission};
 if(def.spawn.around) MS.spawn.around=BASE;
 P.actor.root.visible=true; resetPlayer(def.start[0],def.start[1],def.start[2],def.weapons);
 def.setup();
 // ambient population
 for(let i=0;i<(def.ambient||0);i++){ const p=randomOpenNear(P.pos.x,P.pos.z,26,70,false); if(p) spawnZombie(pick(['walker','walker','walker2','crawler']),p.x,p.z,false); }
 computeFlow(P.pos.x,P.pos.z);
 showScreen(null); $('hud').classList.remove('hidden'); if(IS_TOUCH) $('touch').style.display='block';
 updateHP(); updateAmmoHUD(); $('hp').style.display='block'; $('ammo').style.display='block'; $('objT').textContent=def.id?`مأموریت ${fa(def.id)} — ${def.title}`:def.title;
 gameState='play'; clock.getDelta();
 if(!IS_TOUCH&&cv.requestPointerLock) try{cv.requestPointerLock();}catch(e){}
 banner(def.title,def.id?`مأموریت ${fa(def.id)}`:'',2.4);
 setMusic(.3);
}
function showResult(won,reason){
 gameState='result'; if(document.exitPointerLock) document.exitPointerLock();
 $('touch').style.display='none'; IN.fire=false;
 const def=curDef; const t=gameTime-MS.startT; const acc=P.shots?Math.round(P.hits/P.shots*100):0;
 let stars=[false,false,false], st=def.starTxt||['انجام مأموریت',`زیر ${fa(def.par||0)} ثانیه`,'پایان با سلامتی بالای ۵۰'];
 if(won&&def.id){ stars=def.stars?def.stars():[true,t<(def.par||1e9),P.hp>=50]; const prev=SAVE.stars[def.id]||0; const n=stars.filter(Boolean).length; SAVE.stars[def.id]=Math.max(prev,n); SAVE.unlocked=Math.max(SAVE.unlocked,def.id+1); saveGame(); }
 if(def.id===0){ SAVE.best=Math.max(SAVE.best,MS.score); SAVE.bestWave=Math.max(SAVE.bestWave,MS.wave||0); saveGame(); }
 $('rT').textContent=def.id===0?`موج ${fa(MS.wave||0)}`:won?'مأموریت انجام شد':'شکست';
 $('rT').style.color=won||def.id===0?'#ffd34a':'#ff5040';
 $('rS').textContent=def.id?stars.map(s=>s?'★':'☆').join(''):'';
 const rows=[['زمان',fa(Math.floor(t/60))+':'+fa(String(Math.floor(t%60)).padStart(2,'0'))],['کشته‌ها',fa(P.kills)],['هدشات',fa(P.hs)],['دقت',fa(acc)+'٪'],['امتیاز',fa(MS.score)]];
 if(def.id===0) rows.push(['بهترین امتیاز',fa(SAVE.best)]);
 if(!won&&reason) rows.unshift(['علت',reason]);
 if(won&&def.id) st.forEach((s,i)=>rows.push([(stars[i]?'★ ':'☆ ')+s,'']));
 $('rTab').innerHTML=rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
 const B=$('rB'); B.innerHTML='';
 const btn=(t,cls,fn)=>{const b=document.createElement('button');b.className='btn'+(cls?' '+cls:'');b.textContent=t;b.onclick=()=>{audioInit();fn();};B.appendChild(b);};
 if(won&&def.id&&def.id<6) btn('مأموریت بعدی','',()=>openBrief(MISSIONS[def.id]));
 btn('دوباره','g',()=>startMission(def)); btn('منو','g',()=>toTitle());
 if(won&&def.id===6) $('rT').textContent='پایان کمپین — تبریک!';
 showScreen('res'); setMusic(.08);
}
function pauseGame(){ if(gameState!=='play') return; gameState='pause'; showScreen('pz'); IN.fire=false; setMusic(.05); }
function resumeGame(){ showScreen(null); gameState='play'; clock.getDelta(); if(!IS_TOUCH&&cv.requestPointerLock) try{cv.requestPointerLock();}catch(e){} setMusic(.3); }

// =====================================================================
//  SCREENS
// =====================================================================
function showScreen(id){ for(const s of ['title','camp','brief','res','pz','sett']) $(s).classList.toggle('hidden',s!==id); }
let settBack='title';
function toTitle(){
 clearMission(); stopVO(); gameState='title'; showScreen('title'); $('hud').classList.add('hidden'); $('touch').style.display='none';
 P.alive=false; P.actor.root.visible=false; MS={score:0,target:null,done:true};
 for(let i=0;i<9;i++){ const p=randomOpenNear(BASE.x,BASE.z,8,30,false); if(p) spawnZombie(pick(['walker','walker2','crawler','tank']),p.x,p.z,false); }
 $('ttip').textContent=IS_TOUCH?'چپ: حرکت · راست: نگاه · دکمه‌ها برای شلیک و نشونه':'WASD حرکت · موس نگاه · کلیک چپ شلیک · کلیک راست نشونه · R خشاب · G نارنجک · Shift دویدن · Q/1-4 اسلحه';
 setMusic(.12);
}
function renderMissionList(){
 const L=$('mlist'); L.innerHTML='';
 for(const m of MISSIONS){ const lock=m.id>SAVE.unlocked; const s=SAVE.stars[m.id]||0; const d=document.createElement('div'); d.className='mi'+(lock?' lock':'');
  d.innerHTML=`<div class="n">مأموریت ${fa(m.id)}</div><div class="t">${m.title}</div><div class="s">${m.desc}</div><div class="st">${'★'.repeat(s)}${'☆'.repeat(3-s)}</div>`;
  if(!lock) d.onclick=()=>{audioInit();openBrief(m);}; L.appendChild(d); }
}
let typeT=null,briefFromGame=false;
function openBrief(m){
 briefFromGame=gameState==='result';
 showScreen('brief'); gameState='brief';
 $('bN').textContent=m.id?`مأموریت ${fa(m.id)} از ۶`:'حالت بقا'; $('bT').textContent=m.title; $('bG').textContent=m.goal+(m.id===0&&SAVE.best?` — بهترین: ${fa(SAVE.best)} امتیاز، موج ${fa(SAVE.bestWave)}`:'');
 const el=$('bX'); el.textContent=''; let i=0; clearInterval(typeT); typeT=setInterval(()=>{ i+=2; el.textContent=m.text.slice(0,i); if(i>=m.text.length) clearInterval(typeT); },38);
 playVO(m.vo);
 $('bGo').onclick=()=>{ audioInit(); clearInterval(typeT); stopVO(); startMission(m); };
}
function drawWave(){
 const c=$('wave'); if(!c) return; const x=c.getContext('2d'); x.clearRect(0,0,74,30);
 if(AU.voAn&&AU.voSrc){ const d=new Uint8Array(64); AU.voAn.getByteFrequencyData(d); x.fillStyle='#7dff8a'; for(let i=0;i<12;i++){ const v=d[i*3+2]/255; const h=Math.max(2,v*26); x.fillRect(4+i*5.6,15-h/2,3.4,h);} }
 else { x.fillStyle='rgba(125,255,138,.4)'; for(let i=0;i<12;i++) x.fillRect(4+i*5.6,14,3.4,2); }
}
function setupUI(){
 $('bCamp').onclick=()=>{ audioInit(); renderMissionList(); showScreen('camp'); };
 $('bSurv').onclick=()=>{ audioInit(); openBrief(SURVIVAL); };
 $('bSet').onclick=()=>{ audioInit(); settBack='title'; openSettings(); };
 document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{ stopVO(); clearInterval(typeT); if(briefFromGame){ briefFromGame=false; toTitle(); } else { gameState='title'; showScreen('title'); } });
 $('pause').onclick=()=>pauseGame(); $('pause').addEventListener('touchstart',e=>{e.preventDefault();pauseGame();},{passive:false});
 $('pRes').onclick=()=>resumeGame(); $('pRet').onclick=()=>startMission(curDef); $('pQuit').onclick=()=>toTitle(); $('pSet').onclick=()=>{ settBack='pz'; openSettings(); };
 $('sBack').onclick=()=>{ showScreen(settBack); };
 const seg=(id,key,after)=>{ const el=$(id); const upd=()=>el.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.v===+SET[key])); el.querySelectorAll('button').forEach(b=>b.onclick=()=>{ SET[key]=+b.dataset.v; saveSet(); upd(); after&&after(); }); upd(); };
 seg('sGfx','gfx',()=>{ applyGfx(); setupPost(); if(rainSys){ rainSys.geometry.setDrawRange(0,GFX().rain*2); } });
 seg('sAuto','auto'); seg('sSnd','snd',()=>{ if(AU.master) AU.master.gain.value=SET.snd?.9:0; }); seg('sFps','fps',()=>$('fps').style.display=SET.fps?'block':'none');
 const sl=$('sSens'); sl.value=SET.sens; sl.oninput=()=>{ SET.sens=+sl.value; saveSet(); };
 $('fps').style.display=SET.fps?'block':'none';
 $('bFire2').style.display='flex';
}
function openSettings(){ showScreen('sett'); }

// =====================================================================
//  MAIN LOOP
// =====================================================================
const clock=new THREE.Clock();
let lightT=8,lightSeq=[],lightBase=-9,farT=12,lampT=0,flowT=0,cullT=0,perfAcc=0,perfN=0,perfT=0,fpsAcc=0,fpsN=0,mmT=0,afT=0;
function updateLamps(now){
 const cp=camera.position; const fwdx=-Math.sin(camYaw), fwdz=-Math.cos(camYaw);
 const sc=lampPos.map((p,i)=>{ const dx=p.x-cp.x, dz=p.z-cp.z; const d=Math.hypot(dx,dz); const front=(dx*fwdx+dz*fwdz)/(d+.01); return {p,i,s:d-front*8}; }).sort((a,b)=>a.s-b.s);
 lampLights.forEach((l,k)=>{ const e=sc[k]; if(!e){l.intensity=0;return;} l.position.copy(e.p).y-=.4; l.userData.flick=e.i%9===0; l.userData.base=26; });
}
function tick(dt,now){
  updatePlayer(dt,now);
  flowT-=dt; if(flowT<=0){ flowT=.35; computeFlow(P.pos.x,P.pos.z); }
  const chasing=updateZombies(dt,now);
  if(MS.def&&!MS.done) MS.def.update(dt);
  spawner(dt);
  updateDoctor(MS.doctor,dt);
  updatePickups(dt); updateGrenades(dt);
  updateCamera(dt);
  afT-=dt; if(afT<=0){ afT=.08; checkAutoFire(); }
  updateMarker(); drawReloadRing(); updateCrosshair();
  mmT-=dt; if(mmT<=0){ mmT=.1; drawMinimap(); updateStats(); }
  setMusic(clamp(.2+chasing*.06,0,1));
}
let gameTime=0;
function sim(sec,pilot){ const dt=1/30; let n=Math.round(sec/dt); while(n-->0&&gameState==='play'){ if(pilot) pilot(); gameTime+=dt; tick(dt,gameTime); pAdd.update(dt); pNorm.update(dt); updateTracers(dt); } return gameState; }
function loop(){
 requestAnimationFrame(loop);
 let dt=Math.min(clock.getDelta(),.05); const now=clock.elapsedTime;
 // perf
 perfAcc+=dt; perfN++; perfT+=dt; fpsAcc+=dt; fpsN++;
 if(perfT>1.5){ const avg=perfAcc/perfN; const g=GFX(); let pr=pixelRatio;
  if(avg>1/27&&pr>.5) pr=Math.max(.5,pr-.1); else if(avg<1/52&&pr<Math.min(devicePixelRatio||1,g.maxPR)) pr=Math.min(g.maxPR,pr+.05);
  if(pr!==pixelRatio){ pixelRatio=pr; renderer.setPixelRatio(pr); if(composer) composer.setPixelRatio(pr); resize(); }
  perfAcc=perfN=perfT=0; }
 if(SET.fps&&fpsAcc>.5){ $('fps').textContent=Math.round(fpsN/fpsAcc)+' fps · '+pixelRatio.toFixed(2)+'x · '+renderer.info.render.calls+' dc'; fpsAcc=fpsN=0; }
 if(gameState==='play'){ gameTime+=dt; tick(dt,gameTime);
 } else if(gameState==='title'||gameState==='brief'){
  updateZombies(dt,now);
  const a=now*.06; camera.position.set(BASE.x+Math.sin(a)*30,9+Math.sin(now*.2)*1.5,BASE.z+Math.cos(a)*30); camera.lookAt(BASE.x,2.5,BASE.z); camYaw=Math.atan2(camera.position.x-BASE.x,camera.position.z-BASE.z);
  moon.position.set(BASE.x-30,70,BASE.z-18); moon.target.position.set(BASE.x,0,BASE.z); flash.intensity=0;
  if(camera.fov!==62){camera.fov=62;camera.updateProjectionMatrix();}
 }
 if(gameState==='brief') drawWave();
 if(gameState!=='pause'){
  pAdd.update(dt); pNorm.update(dt); updateTracers(dt); updateFires(dt,now);
  if(muzzleSprite.visible){ muzzleSprite.userData.t-=dt; if(muzzleSprite.userData.t<=0) muzzleSprite.visible=false; }
  muzzleLight.intensity*=Math.max(0,1-dt*30); boomLight.intensity*=Math.max(0,1-dt*6);
  for(let i=fires.length-1;i>=0;i--){ const f=fires[i]; if(f.ttl!==undefined){ f.ttl-=dt; if(f.ttl<0) fires.splice(i,1); } }
 }
 lampT-=dt; if(lampT<=0){ lampT=.35; updateLamps(now); }
 for(const l of lampLights){ l.intensity=l.userData.flick?(Math.sin(now*23)>.2||Math.random()<.3?l.userData.base:2):(l.userData.base||0); }
 cullT-=dt; if(cullT<=0){ cullT=.25; const cp=camera.position; const far=[85,105,125][SET.gfx], lod=[18,28,42][SET.gfx], pf=[38,52,72][SET.gfx];
  for(const m of chunkMeshes){ const u=m.userData; const mg=u.lod==='hi'||u.lod==='lo'?10:u.lod==='prop'?4:0; const x0=u.ci*u.cs-mg,x1=(u.ci+1)*u.cs+mg,z0=u.cj*u.cs-mg,z1=(u.cj+1)*u.cs+mg; const dx=Math.max(x0-cp.x,0,cp.x-x1), dz=Math.max(z0-cp.z,0,cp.z-z1); const d=Math.hypot(dx,dz);
   m.visible=u.lod==='hi'?d<lod:u.lod==='lo'?(d>=lod&&d<far):u.lod==='prop'?d<pf:d<far; } }
 // lightning
 lightT-=dt; if(lightT<=0){ lightT=rnd(14,32); lightSeq=[0,.13,.34]; lightBase=now; setTimeout(()=>SND.thunder(),rnd(350,1600)); }
 let lv=0; for(const o of lightSeq){ const k=now-lightBase-o; if(k>=0&&k<.16) lv=Math.max(lv,1-k/.16); }
 hemi.intensity=.62+lv*3.2; moon.intensity=1.25+lv*2.5; skyMesh.material.uniforms.fl.value=lv;
 farT-=dt; if(farT<=0){ farT=rnd(18,40); SND.far(); }
 if(gameState!=='pause') updateDetails(dt,now);
 if(rainSys&&rainSys.visible){ rainSys.material.uniforms.t.value=now; rainSys.material.uniforms.c.value.copy(camera.position); }
 if(mistMesh){ mistMesh.position.x=Math.round(camera.position.x/8)*8; mistMesh.position.z=Math.round(camera.position.z/8)*8; TEX.mist.offset.set(now*.004+mistMesh.position.x/160*6,now*.002+mistMesh.position.z/160*6); }
 skyMesh.position.copy(camera.position); skyMesh.material.uniforms.t.value=now;
 if(gradePass) gradePass.uniforms.time.value=now%10;
 if(composer) composer.render(); else renderer.render(scene,camera);
}

// =====================================================================
//  BOOT
// =====================================================================
async function boot(){
 try{
 progress(.05,'در حال بارگذاری کاراکترها...');
 const [gc,gp,gd]=await Promise.all([loadGLB(CHARS),loadGLB(PROPS),loadGLB(DOWNTOWN)]);
 progress(.45,'در حال ساخت شهر...');
 for(const s of gp.scenes){ const main=s.children.find(c=>!/wheel/i.test(c.name))||s.children[0]; PROTO[main.name]=s; s.traverse(o=>{ if(o.isMesh&&o.material){ o.material.envMapIntensity=.3; } }); }
 if(!PROTO.Truck_Armored){ const s=gp.scenes.find(s=>s.children.some(c=>/armored/i.test(c.name))); if(s) PROTO.Truck_Armored=s; }
 barrelMat=PROTO.Barrel.getObjectByProperty('isMesh',true).material.clone(); barrelMat.color.set(0xff7a66);
 for(const s of gd.scenes){ s.updateMatrixWorld(true); const box=new THREE.Box3().setFromObject(s); BUILD.push({root:s,box}); s.traverse(o=>{ if(o.isMesh){ const m=o.material; m.envMapIntensity=.35;
   if(/FakeInterior/.test(m.name)){ m.emissive=new THREE.Color(0xffd9a8); m.emissiveMap=m.map; m.emissiveIntensity=Math.random()<.5?.55:.25; }
   if(/Glass/.test(m.name)){ m.transparent=true; m.opacity=.35; m.roughness=.05; m.metalness=.9; m.color.set(0x8aa0b8); m.depthWrite=false; }
 } }); }
 BUILD.sort((a,b)=>(b.box.max.x-b.box.min.x)-(a.box.max.x-a.box.min.x)); // 0 large,1 medium,2 small
 setupChars(gc);
 makeSky();
 bakeImpostors();
 buildWorld();
 placeProp('Truck_Armored',126.5,49.8,Math.PI/2,1,true); fireSpots.push({x:128,y:.3,z:110});
 addDetails();
 flushStatic(); buildGrid();
 if(SET.gfx===0){ lambertize(scene); for(let i=0;i<6;i++) lambertize(CH[i].scene); lambertize(PROTO.Chest); }
 progress(.75,'آماده‌سازی جلوه‌ها...');
 pAdd=new Particles(1400,true,TEX.glow); pNorm=new Particles(1400,false,TEX.smoke);
 makeTracers(); makeDecals(); makeMuzzle(); makeFires(); makeRain(); makeBeam(); makePickupProtos(); makePlayer();
 applyGfx(); setupPost(); setupTouch(); setupUI();
 camera.position.set(150,10,150); camera.lookAt(120,2,120);
 renderer.compile(scene,camera);
 progress(1,'آماده!');
 window.__G={P,MS:()=>MS,zombies,startMission,MISSIONS,SURVIVAL,IN,colliders,camera,renderer,setYaw:(y,p)=>{camYaw=y;camPitch=p;},get camYaw(){return camYaw;},toTitle,clock,spawnZombie,sim,get gameState(){return gameState;},get MSo(){return MS;},flowDir,WEAPONS,equip,P};
 toTitle();
 setTimeout(()=>$('load').style.display='none',300);
 loop();
 }catch(e){ console.error(e); $('ltxt').textContent='خطا: '+e.message; }
}
boot();
