
// =====================================================================
//  CHARACTERS
// =====================================================================
const CH={}; // idx -> {scene, clips:{name:clip}}
const CH_RANGES=[[0,20],[20,40],[40,56],[56,72],[72,86],[86,95]];
function setupChars(g){
 CH_RANGES.forEach(([a,b],i)=>{ const clips={}; for(let k=a;k<b;k++) clips[g.animations[k].name]=g.animations[k]; CH[i]={scene:g.scenes[i],clips}; });
 for(let i=0;i<6;i++) CH[i].scene.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; o.frustumCulled=false; if(o.material){o.material.envMapIntensity=.35;o.material.roughness=.75;} } });
}
function makeActor(idx,scale,tint){
 const root=SkeletonUtils.clone(CH[idx].scene);
 root.scale.setScalar(scale);
 if(tint){ root.traverse(o=>{ if(o.isMesh){ o.material=tint; } }); }
 const mixer=new THREE.AnimationMixer(root); const acts={};
 for(const n in CH[idx].clips) acts[n]=mixer.clipAction(CH[idx].clips[n]);
 root.traverse(o=>{ if(o.isSkinnedMesh){ if(!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.boundingSphere=o.geometry.boundingSphere.clone(); o.boundingSphere.radius*=2.2; o.frustumCulled=true; } });
 let head=null; root.traverse(o=>{ if(o.isBone&&!head&&/^head$/i.test(o.name)) head=o; }); if(!head) root.traverse(o=>{ if(o.isBone&&!head&&/head/i.test(o.name)) head=o; });
 return {root,mixer,acts,cur:null,head};
}
function playAnim(a,name,fade=.18,ts=1,once=false){
 const act=a.acts[name]; if(!act) return; act.timeScale=ts;
 if(a.cur===name){ return act; }
 act.reset(); act.enabled=true; act.setEffectiveWeight(1);
 if(once){act.setLoop(THREE.LoopOnce,1);act.clampWhenFinished=true;} else act.setLoop(THREE.LoopRepeat,Infinity);
 if(a.cur&&a.acts[a.cur]) act.crossFadeFrom(a.acts[a.cur],fade,false); 
 act.play(); a.cur=name; return act;
}

// ---------------- weapons ----------------
const WEAPONS={
 pistol:{name:'کلت',node:'Pistol',dmg:36,rate:.24,mag:12,res:Infinity,spread:.014,aimSpread:.004,pellets:1,reload:1.25,recoil:.016,auto:false,range:60},
 smg:{name:'ام‌فور',node:'SMG',dmg:22,rate:.075,mag:32,res:160,spread:.032,aimSpread:.015,pellets:1,reload:1.7,recoil:.009,auto:true,range:50},
 shotgun:{name:'شاتگان',node:'Shotgun',dmg:17,rate:.82,mag:6,res:36,spread:.085,aimSpread:.06,pellets:9,reload:2.1,recoil:.055,auto:false,range:26,knock:5},
 rifle:{name:'کلاشینکف',node:'AK',dmg:44,rate:.11,mag:30,res:150,spread:.024,aimSpread:.006,pellets:1,reload:1.95,recoil:.015,auto:true,range:90,pierce:2},
};
const W_ORDER=['pistol','smg','shotgun','rifle'];

// ---------------- player ----------------
let camYaw=0,camPitch=-.12;
const P={actor:null,pos:new V3(),yaw:0,vel:new V3(),hp:100,alive:true,owned:[],w:'pistol',ammo:{},res:{},reloadT:0,fireCd:0,aim:false,aimT:0,firing:false,lastFire:-9,grenades:3,lastHurt:-9,stepT:0,kills:0,hs:0,shots:0,hits:0,dmgTaken:0,recoil:0,weaponMeshes:{},sprint:false,muzzle:new V3()};
function makePlayer(){
 const a=makeActor(0,1.12);
 a.root.traverse(o=>{ if(o.isMesh&&o.name!=='Matt'){ P.weaponMeshes[o.name]=o; o.visible=false; } });
 const smg=P.weaponMeshes.SMG; if(smg){ const ak=smg.clone(); ak.name='AK'; ak.material=smg.material.clone(); ak.material.color.set(0xc08a60); ak.scale.multiplyScalar(1.12); smg.parent.add(ak); P.weaponMeshes.AK=ak; ak.visible=false; }
 P.actor=a; scene.add(a.root);
 playAnim(a,'Idle_Gun');
}
function equip(w){
 P.w=w; for(const n in P.weaponMeshes) P.weaponMeshes[n].visible=(n===WEAPONS[w].node);
 P.reloadT=0; P.fireCd=.25; SND.swap(); updateAmmoHUD();
}
function resetPlayer(x,z,yaw,owned){
 P.pos.set(x,GROUND_Y,z); P.yaw=yaw; camYaw=yaw+Math.PI; camPitch=-.1; P.hp=100; P.alive=true; P.owned=owned.slice(); P.grenades=3;
 P.kills=0;P.hs=0;P.shots=0;P.hits=0;P.dmgTaken=0;P.lastHurt=-9;
 for(const w of W_ORDER){ P.ammo[w]=WEAPONS[w].mag; P.res[w]=WEAPONS[w].res===Infinity?Infinity:WEAPONS[w].res; }
 equip(owned[owned.length-1]);
 P.actor.root.visible=true; P.actor.mixer.stopAllAction(); P.actor.cur=null; playAnim(P.actor,'Idle_Gun');
}
function giveWeapon(w){ if(!P.owned.includes(w)){ P.owned.push(w); P.owned.sort((a,b)=>W_ORDER.indexOf(a)-W_ORDER.indexOf(b)); } P.ammo[w]=WEAPONS[w].mag; if(P.res[w]!==Infinity) P.res[w]=Math.max(P.res[w],WEAPONS[w].res*.6|0); equip(w); }

// ---------------- zombies ----------------
const ZT={
 walker:{idx:2,sc:1.28,hp:100,speed:1.25,chase:1.55,anim:'Walk',ts:1,attack:'Punch',dmg:11,reach:1.05,score:100,r:.42},
 walker2:{idx:4,sc:1.22,hp:90,speed:1.3,chase:1.7,anim:'Walk',ts:1.1,attack:'Punch',dmg:10,reach:1.05,score:100,r:.42},
 runner:{idx:4,sc:1.2,hp:70,speed:1.6,chase:5.0,anim:'Run_Arms',ts:1,walkAnim:'Walk',attack:'Run_Attack',dmg:9,reach:1.1,score:150,r:.4},
 sprinter:{idx:2,sc:1.24,hp:80,speed:1.6,chase:4.4,anim:'Run_Arms',ts:1,walkAnim:'Walk',attack:'Run_Attack',dmg:10,reach:1.1,score:150,r:.42},
 crawler:{idx:5,sc:1.35,hp:60,speed:1.2,chase:1.5,anim:'Crawl',ts:1,attack:'Crawl',dmg:8,reach:.95,score:120,r:.38,low:true},
 tank:{idx:3,sc:1.65,hp:560,speed:1.2,chase:1.75,anim:'Walk',ts:.9,attack:'Punch',dmg:26,reach:1.6,score:400,r:.75,heavy:true},
 boss:{idx:3,sc:2.75,hp:5200,speed:1.4,chase:2.1,anim:'Walk',ts:.75,attack:'Punch',dmg:38,reach:2.5,score:3000,r:1.25,heavy:true,boss:true},
};
const zombies=[]; const zPool={};
let bossMat=null;
function spawnZombie(type,x,z,alerted=false){
 const T=ZT[type]; let Z=(zPool[type]||[]).pop();
 if(!Z){
  let tint=null; if(T.boss){ if(!bossMat){ const src=CH[3].scene.getObjectByProperty('isMesh',true).material; bossMat=src.clone(); bossMat.color.set(0xff9a8a); bossMat.emissive=new THREE.Color(0x3a0500); } tint=bossMat; }
  const a=makeActor(T.idx,T.sc,tint); Z={a,type,T,mats:[]};
  a.root.traverse(o=>{ if(o.isMesh){ if(!T.boss){ o.material=o.material.clone(); const k=rnd(.72,1); o.material.color.setRGB(k*rnd(.85,1.05),k*rnd(.85,1.08),k*rnd(.8,1)); } if(!o.material.emissive) o.material.emissive=new THREE.Color(0); Z.mats.push(o.material); Z.baseEm=o.material.emissive.clone(); } });
 }
 Z.pos=new V3(x,GROUND_Y,z); Z.yaw=rnd(0,6.28); Z.hp=T.hp*(1+(MS.diff||0)); Z.maxHp=Z.hp; Z.state=alerted?'chase':'idle'; Z.alerted=alerted; Z.atkCd=rnd(.2,1); Z.atkT=-1; Z.hitT=0; Z.deadT=0; Z.groanT=rnd(1,6); Z.wander=null; Z.vx=0; Z.vz=0; Z.knock=new V3(); Z.animAcc=0; Z.target=null; Z.charge=0; Z.chargeCd=6;
 Z.speedMul=rnd(.88,1.15); Z.flashT=0; if(Z.a.head) Z.a.head.scale.setScalar(1); Z.bestD=undefined; Z.stuckT=0;
 Z.a.root.position.copy(Z.pos); Z.a.root.rotation.y=Z.yaw; Z.a.root.visible=true; Z.a.mixer.stopAllAction(); Z.a.cur=null;
 playAnim(Z.a,alerted?T.anim:(T.walkAnim||T.anim),0,T.ts*Z.speedMul);
 Z.a.mixer.setTime(Math.random()*2);
 scene.add(Z.a.root); zombies.push(Z);
 return Z;
}
function removeZombie(Z){ scene.remove(Z.a.root); const i=zombies.indexOf(Z); if(i>=0) zombies.splice(i,1); (zPool[Z.type]=zPool[Z.type]||[]).push(Z); }
const _hp=new V3();
function headPos(Z,out){ if(Z.a.head){ Z.a.head.getWorldPosition(out); out.y+=.08*Z.T.sc; return out; } return out.set(Z.pos.x,Z.pos.y+1.25*Z.T.sc,Z.pos.z); }
function damageZombie(Z,dmg,hs,dir,knock=0,src='gun'){
 if(Z.state==='dead') return false;
 Z.hp-=dmg; Z.alerted=true; Z.flashT=.09; for(const m of Z.mats) m.emissive.setRGB(.55,.06,.02); if(Z.state==='idle') Z.state='chase';
 if(knock&&!Z.T.heavy){ Z.knock.x+=dir.x*knock; Z.knock.z+=dir.z*knock; }
 if(Z.hp<=0){ killZombie(Z,hs,src); return true; }
 if(!Z.T.heavy&&Z.T.idx!==5&&Math.random()<.5&&Z.a.acts.HitReact){ Z.hitT=.32; playAnim(Z.a,'HitReact',.06,1.6,true); }
 if(Z.T.boss){ $('bossb').style.width=Math.max(0,Z.hp/Z.maxHp*100)+'%'; }
 return false;
}
function killZombie(Z,hs,src){
 Z.state='dead'; Z.deadT=0; Z.hp=0;
 playAnim(Z.a,'Death',.08,1,true);
 addBlood(Z.pos.x+rnd(-.4,.4),Z.pos.z+rnd(-.4,.4),rnd(1.2,2.2)*Z.T.sc*.7);
 if(hs&&Z.a.head&&!Z.T.boss){ const hp=headPos(Z,new V3()); Z.a.head.scale.setScalar(.001); for(let i=0;i<26;i++) pNorm.emit(hp.x,hp.y,hp.z,rnd(-2.5,2.5),rnd(.5,4),rnd(-2.5,2.5),rnd(.4,.9),rnd(.1,.25),rnd(.05,.1),.5,.03,.02,1,10,.4); for(let i=0;i<6;i++) pNorm.emit(hp.x,hp.y,hp.z,rnd(-1,1),rnd(0,1),rnd(-1,1),.6,.3,1.1,.4,.02,.02,.7,0,3); }
 P.kills++; if(hs) P.hs++;
 const pts=Z.T.score+(hs?50:0); MS.score+=pts;
 feed(hs?`هدشات! +${fa(pts)}`:`+${fa(pts)}`,hs?'#ff5040':'#ffd34a');
 if(MS.onKill) MS.onKill(Z);
 // drops
 const r=Math.random(); const d=Z.T.boss?null:r<.09?'ammo':r<.145?'health':r<.17?'grenade':null;
 if(d) spawnPickup(d,Z.pos.x,Z.pos.z);
 if(Z.T.boss){ $('boss').style.display='none'; for(let i=0;i<4;i++) spawnPickup(pick(['ammo','health']),Z.pos.x+rnd(-2,2),Z.pos.z+rnd(-2,2)); }
}
function updateZombies(dt,now){
 const g=GFX(); let chasing=0;
 for(let i=zombies.length-1;i>=0;i--){
  const Z=zombies[i], T=Z.T, a=Z.a;
  if(Z.flashT>0){ Z.flashT-=dt; if(Z.flashT<=0) for(const m of Z.mats) m.emissive.copy(Z.baseEm); }
  const dp=Math.hypot(Z.pos.x-camera.position.x,Z.pos.z-camera.position.z);
  if(Z.state==='dead'){
   Z.deadT+=dt; if(Z.deadT>3.5){ Z.a.root.position.y-=dt*.5; } if(Z.deadT>6||(dp>60&&Z.deadT>1)) { removeZombie(Z); continue; }
   a.mixer.update(dt); continue;
  }
  // target selection
  let tgt=P.alive?P.pos:null, tgtIsDoc=false;
  if(MS.doctor&&MS.doctor.alive&&MS.doctor.following){ const dd=Z.pos.distanceTo(MS.doctor.pos), dpp=P.alive?Z.pos.distanceTo(P.pos):1e9; if(dd<dpp*.55||!P.alive){tgt=MS.doctor.pos;tgtIsDoc=true;} }
  const dx=tgt?tgt.x-Z.pos.x:0, dz=tgt?tgt.z-Z.pos.z:0; const dist=Math.hypot(dx,dz);
  if(Z.state==='idle'){
   if(tgt&&(dist<(MS.aggro||24)||(dist<38&&now-P.lastFire<1.5))&&(dist<9||losClear(Z.pos,tgt)||now-P.lastFire<1.5)) { Z.state='chase'; Z.alerted=true; if(Math.random()<.5) SND.groan(Z.pos,T.heavy); }
  }
  let mvx=0,mvz=0,spd=0;
  if(Z.hitT>0){ Z.hitT-=dt; if(Z.hitT<=0&&Z.state!=='dead'){ a.cur=null; playAnim(a,Z.state==='chase'?T.anim:(T.walkAnim||T.anim),.15,T.ts*Z.speedMul);} }
  if(Z.state==='idle'){
   if(!Z.wander||Math.random()<dt*.15){ Z.wander=Math.random()<.4?null:rnd(0,6.28); }
   if(Z.wander!==null){ mvx=Math.sin(Z.wander); mvz=Math.cos(Z.wander); spd=T.speed*.7; }
   if(a.cur!==(T.walkAnim||T.anim)&&Z.wander!==null) playAnim(a,T.walkAnim||T.anim,.3,T.ts*Z.speedMul*.85);
   if(Z.wander===null&&a.acts.Idle&&a.cur!=='Idle') playAnim(a,'Idle',.4,1);
  } else if(Z.state==='chase'&&tgt){
   chasing++;
   const reach=T.reach+(tgtIsDoc?.4:.4);
   if(dist<reach){
    // attack
    if(Z.atkT<0&&Z.atkCd<=0){ Z.atkT=0; Z.didHit=false; playAnim(a,T.attack,.1,1.25,T.attack!=='Crawl'); SND.attack(Z.pos); }
   } else if(Z.atkT<0){
    let dir=null;
    if(dist>3.5&&!tgtIsDoc){ dir=flowDir(Z.pos.x,Z.pos.z); if(dir&&dist<14&&losClear(Z.pos,tgt)) dir=null; }
    if(dir){ mvx=dir.x; mvz=dir.z; } else { mvx=dx/dist; mvz=dz/dist; }
    spd=T.chase*Z.speedMul*(MS.zspeed||1);
    if(T.boss){ Z.chargeCd-=dt; if(Z.chargeCd<=0&&dist<22&&dist>5){ Z.charge=1.6; Z.chargeCd=rnd(6,9); SND.scream(Z.pos); shake(.4); } if(Z.charge>0){ Z.charge-=dt; spd=6.5; if(a.cur!=='Run'){a.cur=null;playAnim(a,'Run',.15,1);} } else if(a.cur!=='Walk'&&Z.hitT<=0){ playAnim(a,'Walk',.2,T.ts); } }
    else if(Z.hitT<=0&&a.cur!==T.anim) playAnim(a,T.anim,.2,T.ts*Z.speedMul);
    if(Z.hitT>0) spd*=.25;
   }
   if(Z.atkT>=0){
    Z.atkT+=dt; const hitAt=T.attack==='Crawl'?.35:.42;
    if(!Z.didHit&&Z.atkT>hitAt){ Z.didHit=true; if(dist<reach+.5){ if(tgtIsDoc) MS.doctor.hurt(T.dmg); else hurtPlayer(T.dmg*(MS.zdmg||1),Z.pos); if(T.boss){ P.vel.x+=dx/dist*9; P.vel.z+=dz/dist*9; shake(.6);} } }
    if(Z.atkT>(T.boss?1.25:.95)){ Z.atkT=-1; Z.atkCd=T.boss?.6:rnd(.25,.6); a.cur=null; playAnim(a,T.anim,.15,T.ts*Z.speedMul); }
   }
   Z.atkCd-=dt;
   Z.groanT-=dt; if(Z.groanT<=0){ Z.groanT=rnd(3,8); if(dist<30) SND.groan(Z.pos,T.heavy); }
  } else if(!tgt){ Z.state='idle'; }
  // stuck recovery: chasing but not getting closer
  if(Z.state==='chase'&&tgt&&!T.boss){ Z.stuckT=(Z.stuckT||0)+dt; if(Z.bestD===undefined||dist<Z.bestD-1.5){ Z.bestD=dist; Z.stuckT=0; }
   if(Z.stuckT>10&&dist>12){ const np=randomOpenNear(tgt.x,tgt.z,16,26,true); if(np){ Z.pos.copy(np); Z.bestD=undefined; Z.stuckT=0; } } }
  // separation
  for(const O of zombies){ if(O===Z||O.state==='dead') continue; const sx=Z.pos.x-O.pos.x, sz=Z.pos.z-O.pos.z; const d2=sx*sx+sz*sz; const rr=T.r+O.T.r; if(d2<rr*rr&&d2>1e-5){ const d=Math.sqrt(d2), push=(rr-d)*.5; Z.pos.x+=sx/d*push; Z.pos.z+=sz/d*push; } }
  // move
  Z.pos.x+=(mvx*spd+Z.knock.x)*dt; Z.pos.z+=(mvz*spd+Z.knock.z)*dt; Z.knock.multiplyScalar(Math.max(0,1-dt*7));
  resolveCircle(Z.pos,T.r,false);
  // keep off the player
  if(P.alive){ const px=Z.pos.x-P.pos.x,pz=Z.pos.z-P.pos.z; const d=Math.hypot(px,pz), rr=T.r+.38; if(d<rr&&d>1e-4){ Z.pos.x=P.pos.x+px/d*rr; Z.pos.z=P.pos.z+pz/d*rr; } }
  // face
  let fyaw=Z.yaw; if(Z.state==='chase'&&tgt&&(dist<4||Z.atkT>=0)) fyaw=Math.atan2(dx,dz); else if(spd>0) fyaw=Math.atan2(mvx,mvz);
  Z.yaw+=angDiff(fyaw,Z.yaw)*Math.min(1,dt*(T.boss?3:6));
  a.root.position.set(Z.pos.x,GROUND_Y,Z.pos.z); a.root.rotation.y=Z.yaw;
  // animation LOD
  Z.animAcc+=dt; const step=dp<22?0:dp<45?1/30:1/15;
  if(Z.animAcc>=step){ a.mixer.update(Z.animAcc); Z.animAcc=0; }
  a.root.visible=dp<95;
  // despawn far
  if(dp>85&&!T.boss&&!MS.keepAll){ removeZombie(Z); }
 }
 return chasing;
}

// ---------------- doctor (escort) ----------------
function makeDoctor(x,z){
 const a=makeActor(1,1.12); a.root.traverse(o=>{ if(o.isMesh&&o.name!=='Shaun'&&!/shaun/i.test(o.name)&&!o.isSkinnedMesh) o.visible=false; });
 scene.add(a.root); playAnim(a,'Idle',0);
 const D={a,pos:new V3(x,GROUND_Y,z),yaw:0,hp:520,maxHp:520,alive:true,following:false,
  hurt(d){ if(!this.alive) return; this.hp-=d*.6; this.lastHurt=gameTime; if(Math.random()<.3) feed('دکتر زخمی شد!','#ff7060'); if(this.hp<=0){ this.alive=false; playAnim(a,'Death',.1,1,true); MS.fail('دکتر نیما کشته شد'); } }};
 a.root.position.copy(D.pos); return D;
}
function updateDoctor(D,dt){
 if(!D) return; const a=D.a;
 if(D.alive&&D.following&&gameTime-(D.lastHurt||0)>4) D.hp=Math.min(D.maxHp,D.hp+dt*6);
 if(D.alive&&D.following){
  const dx=P.pos.x-D.pos.x, dz=P.pos.z-D.pos.z, d=Math.hypot(dx,dz); let mv=0;
  if(d>2.2){ let dir=d>4&&!losClear(D.pos,P.pos)?flowDir(D.pos.x,D.pos.z):null; const mx=dir?dir.x:dx/d, mz=dir?dir.z:dz/d; const s=d>7?5.2:3.2; D.pos.x+=mx*s*dt; D.pos.z+=mz*s*dt; mv=s; D.yaw+=angDiff(Math.atan2(mx,mz),D.yaw)*Math.min(1,dt*8); }
  resolveCircle(D.pos,.4);
  playAnim(a,mv>4?'Run':mv>0?'Walk':'Idle',.2,1);
 }
 a.root.position.set(D.pos.x,GROUND_Y,D.pos.z); a.root.rotation.y=D.yaw; a.mixer.update(dt);
}

// ---------------- pickups ----------------
const pickups=[];
let medMesh,ammoProto,grenProto;
function makePickupProtos(){
 medMesh=new THREE.Mesh(new THREE.BoxGeometry(.55,.32,.4),new THREE.MeshStandardMaterial({map:TEX.cross,roughness:.5,emissive:0x330000}));
 ammoProto=PROTO.Chest;
 grenProto=new THREE.Group(); const gm=new THREE.MeshStandardMaterial({color:0x3a4a2a,roughness:.5,metalness:.4});
 for(let i=0;i<3;i++){ const s=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),gm); s.position.set(i*.2-.2,.12,0); s.scale.y=1.25; grenProto.add(s); }
}
const PK_COL={ammo:0xffd34a,health:0x6dff7a,grenade:0xff8a3a,weapon:0x5ad1ff,crate:0xffd34a};
function spawnPickup(kind,x,z,extra){
 let o; if(kind==='health') o=medMesh.clone(); else if(kind==='grenade') o=grenProto.clone(); else { o=ammoProto.clone(true); o.scale.setScalar(kind==='crate'?1.3:.8); }
 o.traverse(m=>{if(m.isMesh){m.castShadow=true;}});
 const r=new THREE.Mesh(ring.geometry,new THREE.MeshBasicMaterial({map:TEX.ring,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:PK_COL[kind]||0xffffff})); r.scale.setScalar(1.6); r.position.y=.04;
 const g=new THREE.Group(); g.add(o); g.add(r); g.position.set(x,GROUND_Y+.05,z); scene.add(g);
 const pk={kind,g,o,r,pos:g.position,t:Math.random()*6,extra,ttl:kind==='crate'?1e9:40}; pickups.push(pk); return pk;
}
function updatePickups(dt){
 for(let i=pickups.length-1;i>=0;i--){ const pk=pickups[i]; pk.t+=dt; pk.ttl-=dt;
  pk.o.position.y=.25+Math.sin(pk.t*3)*.08; pk.o.rotation.y+=dt*1.4; pk.r.material.opacity=.6+Math.sin(pk.t*5)*.3;
  if(pk.ttl<0){ scene.remove(pk.g); pickups.splice(i,1); continue; }
  if(P.alive&&Math.hypot(P.pos.x-pk.pos.x,P.pos.z-pk.pos.z)<(pk.kind==='crate'?2.2:1.4)){
   let ok=true;
   if(pk.kind==='ammo'){ for(const w of P.owned) if(P.res[w]!==Infinity) P.res[w]+=WEAPONS[w].mag; feed('مهمات +','#ffd34a'); }
   else if(pk.kind==='health'){ if(P.hp>=100) ok=false; else { P.hp=Math.min(100,P.hp+40); feed('سلامتی +۴۰','#6dff7a'); } }
   else if(pk.kind==='grenade'){ P.grenades=Math.min(6,P.grenades+2); feed('نارنجک +۲','#ff8a3a'); }
   else if(pk.kind==='crate'){ if(MS.onCrate) MS.onCrate(pk); for(const w of P.owned) if(P.res[w]!==Infinity) P.res[w]+=WEAPONS[w].mag*2; P.grenades=Math.min(6,P.grenades+1); }
   if(ok){ SND.pickup(); scene.remove(pk.g); pickups.splice(i,1); updateAmmoHUD(); }
  }
 }
}

// ---------------- grenades & explosions ----------------
const grenades=[];
let grenMesh;
function throwGrenade(){
 if(P.grenades<=0||!P.alive) return; P.grenades--; SND.throwG();
 const fwd=new V3(-Math.sin(camYaw)*Math.cos(camPitch),Math.sin(camPitch),-Math.cos(camYaw)*Math.cos(camPitch));
 const m=grenProto.children[0].clone(); m.castShadow=true; scene.add(m);
 const p=P.pos.clone().add(new V3(0,1.6,0)).addScaledVector(fwd,.6);
 grenades.push({m,p,v:fwd.multiplyScalar(17).add(new V3(0,5.5,0)),t:0});
 updateAmmoHUD();
}
function updateGrenades(dt){
 for(let i=grenades.length-1;i>=0;i--){ const g=grenades[i]; g.t+=dt; g.v.y-=20*dt;
  const np=g.p.clone().addScaledVector(g.v,dt);
  const tmp=np.clone(); resolveCircle(tmp,.12); if(tmp.x!==np.x){g.v.x*=-.45;} if(tmp.z!==np.z){g.v.z*=-.45;} np.x=tmp.x; np.z=tmp.z;
  if(np.y<GROUND_Y+.1){ np.y=GROUND_Y+.1; g.v.y*=-.35; g.v.x*=.6; g.v.z*=.6; }
  g.p.copy(np); g.m.position.copy(np); g.m.rotation.x+=dt*8;
  if(g.t>1.7){ explode(g.p,7.5,340); scene.remove(g.m); grenades.splice(i,1); }
 }
}
function explode(p,R,dmg){
 SND.boom(p); shake(Math.max(0,1-p.distanceTo(P.pos)/30)*1.2);
 boomLight.position.set(p.x,p.y+1.5,p.z); boomLight.intensity=900;
 for(let i=0;i<70;i++){ const a=rnd(0,6.28),e=rnd(-.2,1.2),s=rnd(4,15); pAdd.emit(p.x,p.y+.3,p.z,Math.cos(a)*Math.cos(e)*s,Math.sin(e)*s,Math.sin(a)*Math.cos(e)*s,rnd(.3,.7),rnd(1.2,2.6),.3,1,rnd(.45,.7),.2,1,4,2.5); }
 for(let i=0;i<24;i++){ pNorm.emit(p.x+rnd(-1,1),p.y+rnd(.2,1.5),p.z+rnd(-1,1),rnd(-2,2),rnd(1,4),rnd(-2,2),rnd(2,4),2,6,.07,.06,.05,.7,-.3,1.2); }
 for(let i=0;i<30;i++){ pNorm.emit(p.x,p.y+.3,p.z,rnd(-8,8),rnd(4,11),rnd(-8,8),rnd(.8,1.5),.12,.1,.12,.1,.08,1,22,.5); }
 addScorch(p.x,p.z,R*.9);
 for(const Z of zombies.slice()){ const d=Z.pos.distanceTo(p); if(d<R){ const f=1-d/R; const dir=new V3(Z.pos.x-p.x,0,Z.pos.z-p.z).normalize(); damageZombie(Z,dmg*f*(Z.T.boss?.6:1),false,dir,14*f,'boom'); } }
 for(const b of barrels){ if(b.alive&&b.pos.distanceTo(p)<R*.8&&b.pos.distanceTo(p)>.1){ b.hp=0; setTimeout(()=>blowBarrel(b),120); } }
 const dP=P.pos.distanceTo(p); if(dP<R*.8&&P.alive){ hurtPlayer(55*(1-dP/(R*.8)),p); }
 if(MS.doctor&&MS.doctor.alive&&MS.doctor.pos.distanceTo(p)<R*.7) MS.doctor.hurt(60);
}
function blowBarrel(b){ if(!b.alive) return; b.alive=false; scene.remove(b.obj); b.col.y1=-1; b.col.x0=b.col.x1=-999; explode(b.pos.clone(),8.5,420); fires.push({x:b.pos.x,y:.2,z:b.pos.z,t:0,ttl:8}); }
