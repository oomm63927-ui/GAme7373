
// =====================================================================
//  INPUT
// =====================================================================
const IN={mx:0,mz:0,keys:{},fire:false,aimHold:false,aimToggle:false,lookDX:0,lookDY:0,joy:null,lookTouch:null,fireTouch:null,fire2Touch:null};
let gameState='load'; // load,title,brief,play,pause,result
let pointerLocked=false;
addEventListener('keydown',e=>{ IN.keys[e.code]=true; audioInit();
 if(gameState==='play'){
  if(e.code==='KeyR') startReload();
  if(e.code==='KeyG') throwGrenade();
  if(e.code==='KeyQ') cycleWeapon();
  if(/^Digit[1-4]$/.test(e.code)){ const w=W_ORDER[+e.code.slice(5)-1]; if(P.owned.includes(w)&&P.w!==w) equip(w); }
  if(e.code==='Escape'||e.code==='KeyP') pauseGame();
 } else if(gameState==='pause'&&(e.code==='KeyP')) resumeGame();
});
addEventListener('keyup',e=>{ IN.keys[e.code]=false; });
const cv=renderer.domElement;
cv.addEventListener('mousedown',e=>{ audioInit(); if(gameState!=='play'||IS_TOUCH) return; if(!pointerLocked){ cv.requestPointerLock&&cv.requestPointerLock(); return; } if(e.button===0) IN.fire=true; if(e.button===2) IN.aimHold=true; });
addEventListener('mouseup',e=>{ if(e.button===0) IN.fire=false; if(e.button===2) IN.aimHold=false; });
cv.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{ pointerLocked=document.pointerLockElement===cv; if(!pointerLocked&&gameState==='play'&&!IS_TOUCH) pauseGame(); });
addEventListener('mousemove',e=>{ if(pointerLocked&&gameState==='play'){ IN.lookDX+=e.movementX*.0022*SET.sens; IN.lookDY+=e.movementY*.0022*SET.sens; } });
addEventListener('wheel',e=>{ if(gameState==='play') cycleWeapon(e.deltaY>0?1:-1); });
// ---- touch ----
function setupTouch(){
 const L=$('tzL'),R=$('tzR'),joy=$('joy'),knob=joy.firstElementChild;
 const tid=t=>t.identifier;
 L.addEventListener('touchstart',e=>{ e.preventDefault(); audioInit(); for(const t of e.changedTouches){ if(IN.joy===null){ IN.joy={id:tid(t),x:t.clientX,y:t.clientY}; joy.style.display='block'; joy.style.left=t.clientX+'px'; joy.style.top=t.clientY+'px'; knob.style.transform=''; } } },{passive:false});
 const moveJoy=e=>{ for(const t of e.changedTouches){ if(IN.joy&&tid(t)===IN.joy.id){ let dx=t.clientX-IN.joy.x, dy=t.clientY-IN.joy.y; const d=Math.hypot(dx,dy), m=56; if(d>m){dx*=m/d;dy*=m/d;} knob.style.transform=`translate(${dx}px,${dy}px)`; IN.mx=dx/m; IN.mz=dy/m; } if(IN.lookTouch&&tid(t)===IN.lookTouch.id){ IN.lookDX+=(t.clientX-IN.lookTouch.x)*.0058*SET.sens; IN.lookDY+=(t.clientY-IN.lookTouch.y)*.0058*SET.sens; IN.lookTouch.x=t.clientX; IN.lookTouch.y=t.clientY; } if(IN.fireTouch&&tid(t)===IN.fireTouch.id){ IN.lookDX+=(t.clientX-IN.fireTouch.x)*.0052*SET.sens; IN.lookDY+=(t.clientY-IN.fireTouch.y)*.0052*SET.sens; IN.fireTouch.x=t.clientX; IN.fireTouch.y=t.clientY; } } };
 const endT=e=>{ for(const t of e.changedTouches){ if(IN.joy&&tid(t)===IN.joy.id){ IN.joy=null; IN.mx=IN.mz=0; joy.style.display='none'; } if(IN.lookTouch&&tid(t)===IN.lookTouch.id) IN.lookTouch=null; if(IN.fireTouch&&tid(t)===IN.fireTouch.id){ IN.fireTouch=null; IN.fire=false; $('bFire').classList.remove('act'); } if(IN.fire2Touch&&tid(t)===IN.fire2Touch){ IN.fire2Touch=null; IN.fire=false; $('bFire2').classList.remove('act'); } } };
 addEventListener('touchmove',e=>{ moveJoy(e); },{passive:false});
 addEventListener('touchend',endT); addEventListener('touchcancel',endT);
 R.addEventListener('touchstart',e=>{ e.preventDefault(); audioInit(); for(const t of e.changedTouches){ if(!IN.lookTouch) IN.lookTouch={id:tid(t),x:t.clientX,y:t.clientY}; } },{passive:false});
 $('bFire').addEventListener('touchstart',e=>{ e.preventDefault(); e.stopPropagation(); const t=e.changedTouches[0]; IN.fireTouch={id:tid(t),x:t.clientX,y:t.clientY}; IN.fire=true; $('bFire').classList.add('act'); },{passive:false});
 $('bFire2').addEventListener('touchstart',e=>{ e.preventDefault(); e.stopPropagation(); IN.fire2Touch=tid(e.changedTouches[0]); IN.fire=true; $('bFire2').classList.add('act'); },{passive:false});
 const tap=(id,fn)=>$(id).addEventListener('touchstart',e=>{ e.preventDefault(); e.stopPropagation(); fn(); },{passive:false});
 tap('bAim',()=>{ IN.aimToggle=!IN.aimToggle; $('bAim').classList.toggle('act',IN.aimToggle); });
 tap('bRel',()=>startReload()); tap('bGren',()=>throwGrenade()); tap('bSwap',()=>cycleWeapon());
}
function cycleWeapon(d=1){ if(P.owned.length<2) return; const i=P.owned.indexOf(P.w); equip(P.owned[(i+d+P.owned.length)%P.owned.length]); }

// =====================================================================
//  PLAYER UPDATE / SHOOTING / CAMERA
// =====================================================================
let shakeAmt=0; function shake(a){ shakeAmt=Math.min(1.5,shakeAmt+a); }
function hurtPlayer(d,from){
 if(!P.alive||MS.done) return; P.hp-=d; P.dmgTaken+=d; P.lastHurt=gameTime; SND.hurt(); shake(.25);
 $('dmg').style.opacity=Math.min(1,.35+d/30); setTimeout(()=>$('dmg').style.opacity=P.hp<30?.35:0,180);
 if(from){ const ang=Math.atan2(from.x-P.pos.x,from.z-P.pos.z); const rel=angDiff(ang,camYaw+Math.PI); const el=$('dirs').children[(dirIdx++)%4]; el.style.transform=`rotate(${-rel}rad)`; el.style.opacity=1; clearTimeout(el._t); el._t=setTimeout(()=>el.style.opacity=0,600); }
 if(P.hp<=0){ P.hp=0; P.alive=false; playAnim(P.actor,'Death',.1,1,true); MS.fail('کشته شدی'); }
 updateHP();
}
let dirIdx=0;
function startReload(){ const W=WEAPONS[P.w]; if(P.reloadT>0||P.ammo[P.w]>=W.mag||P.res[P.w]<=0) return; P.reloadT=W.reload; SND.reload(W.reload); }
const _ray=new V3(),_o=new V3(),_tmp=new V3(),_tmp2=new V3();
function rayCapsule(o,d,a,b,r){ // returns t or Infinity (capsule segment a-b)
 // approximate with sphere sweep along segment samples
 let best=Infinity; const n=4; for(let k=0;k<=n;k++){ _tmp.lerpVectors(a,b,k/n); const t=raySphere(o,d,_tmp,r); if(t<best) best=t; } return best;
}
function raySphere(o,d,c,r){ const ox=o.x-c.x,oy=o.y-c.y,oz=o.z-c.z; const b=ox*d.x+oy*d.y+oz*d.z; const cc=ox*ox+oy*oy+oz*oz-r*r; const h=b*b-cc; if(h<0) return Infinity; const t=-b-Math.sqrt(h); return t>0?t:Infinity; }
const _za=new V3(),_zb=new V3(),_hd=new V3();
function shootRay(o,d,W,pierceLeft){
 const wallT=rayWorld(o,d,W.range);
 const hits=[];
 for(const Z of zombies){ if(Z.state==='dead') continue; const T=Z.T; if(Z.pos.distanceToSquared(o)>(W.range+3)**2) continue;
  headPos(Z,_hd); const th=raySphere(o,d,_hd,.2*T.sc*(T.boss?.9:1));
  if(T.low){ _za.set(Z.pos.x,GROUND_Y+.25*T.sc,Z.pos.z); _zb.copy(_hd); } else { _za.set(Z.pos.x,GROUND_Y+.3*T.sc,Z.pos.z); _zb.set(Z.pos.x*.5+_hd.x*.5,_hd.y-.28*T.sc,Z.pos.z*.5+_hd.z*.5); }
  const tb=rayCapsule(o,d,_za,_zb,T.r*.95);
  const t=Math.min(th,tb); if(t<wallT) hits.push({Z,t,hs:th<=tb+.05&&th<Infinity});
 }
 // barrels
 let bt=Infinity,bb=null; for(const b of barrels){ if(!b.alive) continue; const t=raySphere(o,d,b.pos,.5); if(t<bt&&t<wallT){bt=t;bb=b;} }
 hits.sort((a,b)=>a.t-b.t);
 return {wallT,hits,bt,bb};
}
function fire(now){
 const W=WEAPONS[P.w];
 if(P.reloadT>0||P.fireCd>0) return;
 if(P.ammo[P.w]<=0){ if(P.res[P.w]>0) startReload(); else { SND.empty(); P.fireCd=.3; const nx=P.owned.slice().reverse().find(w=>P.ammo[w]>0||P.res[w]>0); if(nx&&nx!==P.w){ equip(nx); feed('مهمات تموم شد — '+WEAPONS[nx].name,'#ffd34a'); } } return; }
 P.ammo[P.w]--; P.fireCd=W.rate; P.lastFire=now; P.shots++;
 SND.shot(P.w);
 const aiming=P.aimT>.5; const spread=(aiming?W.aimSpread:W.spread)*(P.sprint?1.6:1)+P.recoil*.6;
 camera.updateMatrixWorld(); const o=camera.position.clone(); const fwd=new V3(); camera.getWorldDirection(fwd);
 const right=new V3().crossVectors(fwd,camera.up).normalize(), up=new V3().crossVectors(right,fwd);
 // aim assist (touch)
 let assist=null;
 if(IS_TOUCH){ let bestA=.045; for(const Z of zombies){ if(Z.state==='dead') continue; headPos(Z,_hd); const c=_tmp2.set(Z.pos.x,(Z.pos.y+_hd.y)*.5,Z.pos.z); const dv=c.clone().sub(o); const dl=dv.length(); if(dl>W.range) continue; dv.divideScalar(dl); const a=Math.acos(clamp(dv.dot(fwd),-1,1)); if(a<bestA&&rayWorld(o,dv,dl)>=dl-.3){ bestA=a; assist=dv.clone(); } } }
 let anyHit=false, anyHS=false;
 const muzzle=P.muzzle;
 for(let k=0;k<W.pellets;k++){
  const d=(assist&&k===0?assist.clone():fwd.clone()); d.addScaledVector(right,(Math.random()-.5)*2*spread).addScaledVector(up,(Math.random()-.5)*2*spread).normalize();
  const r=shootRay(o,d,W,W.pierce||1);
  let end=Math.min(r.wallT,W.range);
  let pierce=W.pierce||1;
  if(r.bb&&(!r.hits.length||r.bt<r.hits[0].t)){ end=r.bt; r.bb.hp-=W.dmg; if(r.bb.hp<=0) blowBarrel(r.bb); sparks(o.clone().addScaledVector(d,end),d); }
  else for(const h of r.hits){
   if(pierce<=0) break; pierce--;
   const fall=W.pellets>1?clamp(1.25-h.t/W.range,.3,1):1;
   const dmg=W.dmg*fall*(h.hs?(h.Z.T.boss?1.6:2.6):1);
   const hp=o.clone().addScaledVector(d,h.t);
   bloodSpray(hp,d,h.hs); SND.flesh(hp,h.hs);
   damageZombie(h.Z,dmg,h.hs,d,W.knock||0.6);
   anyHit=true; if(h.hs) anyHS=true; end=h.t;
  }
  const hitP=o.clone().addScaledVector(d,end);
  if(!r.hits.length||end===r.wallT){ if(end<W.range-.1) sparks(hitP,d); }
  if(k<3) addTracer(muzzle,hitP);
 }
 if(anyHit){ P.hits++; hitMarker(anyHS); }
 // alert nearby zombies
 for(const Z of zombies) if(Z.state==='idle'&&Z.pos.distanceTo(P.pos)<42){ Z.state='chase'; Z.alerted=true; }
 // fx
 muzzleSprite.position.copy(muzzle); muzzleSprite.material.rotation=rnd(0,6.28); const ms=W.pellets>1?1.1:P.w==='pistol'?.55:.75; muzzleSprite.scale.set(ms,ms,ms); muzzleSprite.visible=true; muzzleSprite.userData.t=.05;
 muzzleLight.position.copy(muzzle); muzzleLight.intensity=W.pellets>1?90:55;
 pNorm.emit(muzzle.x,muzzle.y,muzzle.z,rnd(-.3,.3)+fwd.x,rnd(.3,.8),rnd(-.3,.3)+fwd.z,.6,.15,.9,.5,.5,.5,.25,-.2,1);
 if(W.pellets===1||Math.random()<.7) pNorm.emit(muzzle.x-fwd.x*.35,muzzle.y+.02,muzzle.z-fwd.z*.35,right.x*rnd(1.5,2.6),rnd(1.6,2.6),right.z*rnd(1.5,2.6),.9,.05,.05,.95,.7,.25,1,12,.3);
 P.recoil=Math.min(.12,P.recoil+W.recoil); camPitch+=W.recoil*(aiming?.5:.8); camYaw+=rnd(-1,1)*W.recoil*.25; shake(W.pellets>1?.18:.05);
 if(P.ammo[P.w]===0&&P.res[P.w]>0) setTimeout(startReload,200);
 updateAmmoHUD();
}
function sparks(p,d){ for(let i=0;i<7;i++) pAdd.emit(p.x,p.y,p.z,-d.x*rnd(1,4)+rnd(-2,2),rnd(.5,3.5),-d.z*rnd(1,4)+rnd(-2,2),rnd(.15,.35),.08,.02,1,.8,.4,1,12,.5); pNorm.emit(p.x,p.y,p.z,-d.x*.5,.4,-d.z*.5,.9,.2,1.1,.55,.52,.48,.45,-.1,1); }
function bloodSpray(p,d,hs){ const n=hs?16:9; for(let i=0;i<n;i++) pNorm.emit(p.x,p.y,p.z,d.x*rnd(1,4)+rnd(-1.5,1.5),rnd(-.5,2.5),d.z*rnd(1,4)+rnd(-1.5,1.5),rnd(.35,.7),rnd(.1,.22),rnd(.05,.12),.45,.02,.02,.95,9,.5); pNorm.emit(p.x,p.y,p.z,d.x,.2,d.z,.4,.25,.7,.35,.02,.02,.6,0,2); if(Math.random()<.5) addBlood(p.x+d.x*rnd(.5,1.5),p.z+d.z*rnd(.5,1.5),rnd(.5,1)); }
function hitMarker(hs){ const h=$('hit'); h.className=hs?'hs':''; h.style.opacity=1; clearTimeout(h._t); h._t=setTimeout(()=>h.style.opacity=0,110); SND.hitmark(hs); }
function feed(t,col){ const d=document.createElement('div'); d.textContent=t; d.style.color=col||'#fff'; $('feed').appendChild(d); setTimeout(()=>d.remove(),1100); }

const camPos=new V3(),camTarget=new V3();
function updatePlayer(dt,now){
 const a=P.actor;
 // look
 const lookMul=P.aimT>.5?.55:1;
 camYaw-=IN.lookDX*lookMul; camPitch-=IN.lookDY*lookMul; IN.lookDX=IN.lookDY=0;
 camPitch=clamp(camPitch,-1.05,.75);
 P.recoil=Math.max(0,P.recoil-dt*.25);
 if(!P.alive){ a.mixer.update(dt); return; }
 // move input
 let ix=IN.mx, iz=IN.mz;
 if(IN.keys.KeyW||IN.keys.ArrowUp) iz-=1; if(IN.keys.KeyS||IN.keys.ArrowDown) iz+=1; if(IN.keys.KeyA||IN.keys.ArrowLeft) ix-=1; if(IN.keys.KeyD||IN.keys.ArrowRight) ix+=1;
 let il=Math.hypot(ix,iz); if(il>1){ix/=il;iz/=il;il=1;}
 P.aim=IN.aimHold||IN.aimToggle; P.aimT=clamp(P.aimT+(P.aim?dt*6:-dt*6),0,1);
 const firing=IN.fire||autoFireTarget;
 P.sprint=(IN.keys.ShiftLeft||il>.93)&&!P.aim&&!firing&&iz<0.3&&P.reloadT<=0;
 const speed=P.aim?2.6:P.sprint?6.4:3.9;
 const sy=Math.sin(camYaw), cy=Math.cos(camYaw);
 // camera forward on ground = (-sinYaw, -cosYaw)
 const wx=(-sy*(-iz))+(cy*ix), wz=(-cy*(-iz))+(-sy*ix);
 const tvx=wx*speed, tvz=wz*speed;
 const acc=il>0?14:18; P.vel.x+=(tvx-P.vel.x)*Math.min(1,dt*acc); P.vel.z+=(tvz-P.vel.z)*Math.min(1,dt*acc);
 P.pos.x+=P.vel.x*dt; P.pos.z+=P.vel.z*dt; resolveCircle(P.pos,.38);
 const hs=Math.hypot(P.vel.x,P.vel.z);
 // facing
 const combat=P.aim||firing||now-P.lastFire<.7||P.reloadT>0;
 let face=P.yaw; if(combat) face=camYaw+Math.PI; else if(hs>.4) face=Math.atan2(P.vel.x,P.vel.z);
 P.yaw+=angDiff(face,P.yaw)*Math.min(1,dt*(combat?18:10));
 a.root.position.set(P.pos.x,GROUND_Y,P.pos.z); a.root.rotation.y=P.yaw;
 // anim
 const fwdDot=(P.vel.x*Math.sin(P.yaw)+P.vel.z*Math.cos(P.yaw));
 if(hs<.35) playAnim(a,'Idle_Gun',.2);
 else if(P.sprint&&hs>4.5) playAnim(a,'Run_Gun',.2,1.05);
 else { const act=playAnim(a,'Walk_Gun',.2,1); if(act) act.timeScale=(fwdDot<-.5?-1:1)*clamp(hs/3.2,.6,1.4); }
 a.mixer.update(dt);
 // footsteps
 if(hs>.5){ P.stepT-=dt*hs; if(P.stepT<=0){ P.stepT=P.sprint?2.6:2.2; SND.step(P.sprint); } }
 // weapon
 P.fireCd-=dt;
 if(P.reloadT>0){ P.reloadT-=dt; if(P.reloadT<=0){ const W=WEAPONS[P.w]; const need=W.mag-P.ammo[P.w]; const take=Math.min(need,P.res[P.w]); P.ammo[P.w]+=take; if(P.res[P.w]!==Infinity) P.res[P.w]-=take; updateAmmoHUD(); } }
 // muzzle world position
 const wm=P.weaponMeshes[WEAPONS[P.w].node];
 if(wm){ if(!wm.userData.tip){ wm.geometry.computeBoundingBox(); const b=wm.geometry.boundingBox; wm.userData.tip=new V3((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2+ (b.max.y-b.min.y)*.15,b.max.z); } wm.updateWorldMatrix(true,false); P.muzzle.copy(wm.userData.tip).applyMatrix4(wm.matrixWorld); }
 if(firing&&P.reloadT<=0){ const W=WEAPONS[P.w]; if(W.auto||IS_TOUCH||!P.semiLock){ fire(now); P.semiLock=true; } }
 if(!IN.fire) P.semiLock=false;
 // regen
 if(now-P.lastHurt>5&&P.hp<100&&P.hp>0){ P.hp=Math.min(100,P.hp+dt*4); updateHP(); }
 if(P.hp<32){ P.heartT=(P.heartT||0)-dt; if(P.heartT<=0){ P.heartT=.95; SND.heart(); } }
}
let autoFireTarget=false;
function checkAutoFire(){
 autoFireTarget=false; $('ch').classList.remove('on');
 const fwd=new V3(); camera.getWorldDirection(fwd); const o=camera.position; const W=WEAPONS[P.w];
 for(const Z of zombies){ if(Z.state==='dead') continue; headPos(Z,_hd); const c=_tmp2.set(Z.pos.x,(GROUND_Y+_hd.y)*.5,Z.pos.z); const dv=c.clone().sub(o); const dl=dv.length(); if(dl>Math.min(W.range,40)) continue; dv.divideScalar(dl); const ang=Math.acos(clamp(dv.dot(fwd),-1,1)); const lim=Math.atan2(Z.T.r*1.2,dl)+.02;
  if(ang<lim&&rayWorld(o,dv,dl)>=dl-.3){ $('ch').classList.add('on'); if(SET.auto&&IS_TOUCH) autoFireTarget=true; return; } }
}
function updateCamera(dt){
 const aim=P.aimT; const sc=1;
 const hsp=Math.hypot(P.vel.x,P.vel.z); P.bob=(P.bob||0)+dt*hsp*2.3;
 const pivot=_tmp.set(P.pos.x,GROUND_Y+1.62+Math.sin(P.bob*2)*.03*Math.min(1,hsp/4)*(1-aim*.7),P.pos.z);
 const back=lerp(3.2,2.05,aim), side=lerp(.66,.86,aim), up=lerp(.2,.12,aim);
 const sy=Math.sin(camYaw), cy=Math.cos(camYaw), sp=Math.sin(camPitch), cp=Math.cos(camPitch);
 const fwd=new V3(-sy*cp,sp,-cy*cp); const right=new V3(cy,0,-sy);
 const desired=pivot.clone().addScaledVector(right,side).addScaledVector(fwd,-back).add(new V3(0,up,0));
 // collision
 const dir=desired.clone().sub(pivot); const L=dir.length(); dir.divideScalar(L);
 const hit=rayWorld(pivot,dir,L+.3); const useL=Math.max(.3,Math.min(L,hit-.3));
 camPos.copy(pivot).addScaledVector(dir,useL);
 if(camPos.y<GROUND_Y+.3) camPos.y=GROUND_Y+.3;
 camera.position.copy(camPos);
 if(shakeAmt>0){ camera.position.x+=rnd(-1,1)*shakeAmt*.08; camera.position.y+=rnd(-1,1)*shakeAmt*.08; shakeAmt=Math.max(0,shakeAmt-dt*2.5); }
 camera.rotation.set(camPitch,camYaw,0);
 const fov=lerp(64,48,aim); if(Math.abs(camera.fov-fov)>.05){ camera.fov=fov; camera.updateProjectionMatrix(); }
 // flashlight from chest along camera dir
 flash.position.set(P.pos.x+right.x*.25,GROUND_Y+1.45,P.pos.z+right.z*.25); flash.target.position.copy(camPos).addScaledVector(fwd,30); flash.intensity=P.alive?26:0;
 // shadow follows
 moon.position.set(P.pos.x-30,70,P.pos.z-18); moon.target.position.set(P.pos.x,0,P.pos.z);
}

// =====================================================================
//  HUD
// =====================================================================
function updateHP(){ $('hpb').style.width=P.hp+'%'; $('hpn').textContent=fa(Math.ceil(P.hp)); $('grn').textContent=fa(P.grenades); if(gradePass) gradePass.uniforms.hurt.value=P.hp<35?(1-P.hp/35)*.8:0; if(P.hp>=30&&$('dmg').style.opacity<.5) $('dmg').style.opacity=0; }
function updateAmmoHUD(){ const W=WEAPONS[P.w]; $('wn').textContent=W.name; $('an').innerHTML=fa(P.ammo[P.w])+`<span> / ${P.res[P.w]===Infinity?'∞':fa(P.res[P.w])}</span>`; $('grn').textContent=fa(P.grenades); $('bSwap').textContent='⇄ '+W.name; }
const mmc=$('mm').getContext('2d');
function drawMinimap(){
 const c=mmc, S=236, R=118, scale=2.1; // px per metre
 c.clearRect(0,0,S,S); c.save(); c.beginPath(); c.arc(R,R,R-2,0,7); c.clip();
 c.fillStyle='rgba(20,24,28,.85)'; c.fillRect(0,0,S,S);
 c.translate(R,R); c.rotate(camYaw+Math.PI); // forward up
 c.scale(scale,scale); c.translate(-P.pos.x,-P.pos.z);
 c.fillStyle='rgba(70,74,82,.9)';
 for(const col of colliders){ if(col.kind==='b'&&col.x1-col.x0<200) c.fillRect(col.x0,col.z0,col.x1-col.x0,col.z1-col.z0); }
 c.fillStyle='rgba(110,110,110,.7)'; for(const col of colliders){ if(col.kind==='p'&&col.y1>.9) c.fillRect(col.x0,col.z0,col.x1-col.x0,col.z1-col.z0); }
 for(const Z of zombies){ if(Z.state==='dead') continue; c.fillStyle=Z.T.boss?'#ff2a10':Z.state==='chase'?'#ff4a3a':'#a33'; c.beginPath(); c.arc(Z.pos.x,Z.pos.z,Z.T.boss?2.4:1.1,0,7); c.fill(); }
 for(const pk of pickups){ c.fillStyle='#'+(PK_COL[pk.kind]||0xffffff).toString(16).padStart(6,'0'); c.fillRect(pk.pos.x-.8,pk.pos.z-.8,1.6,1.6); }
 if(MS.doctor&&MS.doctor.alive){ c.fillStyle='#5aff7a'; c.beginPath(); c.arc(MS.doctor.pos.x,MS.doctor.pos.z,1.4,0,7); c.fill(); }
 c.restore();
 // objective on edge
 if(MS.target){ const dx=MS.target.x-P.pos.x, dz=MS.target.z-P.pos.z; const a=Math.atan2(dx,dz)-(camYaw+Math.PI); let d=Math.hypot(dx,dz)*scale; d=Math.min(d,R-10);
  const x=R-Math.sin(a)*d, y=R-Math.cos(a)*d; c.fillStyle='#ffd34a'; c.beginPath(); c.arc(x,y,6,0,7); c.fill(); c.strokeStyle='#000'; c.lineWidth=2; c.stroke(); }
 c.fillStyle='#fff'; c.beginPath(); c.moveTo(R,R-9); c.lineTo(R+6,R+6); c.lineTo(R,R+2); c.lineTo(R-6,R+6); c.closePath(); c.fill();
}
const _proj=new V3();
function updateMarker(){
 const mk=$('marker');
 if(!MS.target||!P.alive){ mk.style.display='none'; beam.visible=false; ring.visible=false; return; }
 mk.style.display='block';
 beam.visible=true; beam.position.set(MS.target.x,0,MS.target.z); ring.visible=true; ring.position.set(MS.target.x,GROUND_Y+.06,MS.target.z); ring.scale.setScalar(MS.targetR?MS.targetR*2:4); ring.rotation.y+=.01;
 _proj.set(MS.target.x,GROUND_Y+2.2,MS.target.z).project(camera);
 const W=innerWidth,H=innerHeight; let x=(_proj.x*.5+.5)*W, y=(-_proj.y*.5+.5)*H; const behind=_proj.z>1;
 const m=46; let off=false;
 if(behind){ x=W-x; y=H-y; off=true; }
 if(x<m||x>W-m||y<m||y>H-m) off=true;
 if(off){ const cx=W/2,cy=H/2; let dx=x-cx,dy=y-cy; if(behind&&Math.abs(dy)<1) dy=1; const k=Math.min((W/2-m)/Math.abs(dx||1e-3),(H/2-m)/Math.abs(dy||1e-3)); x=cx+dx*k; y=cy+dy*k; mk.querySelector('.ar').style.display='block'; mk.querySelector('.ar').style.transform=`rotate(${Math.atan2(dx,-dy)}rad)`; } else mk.querySelector('.ar').style.display='none';
 mk.style.left=x+'px'; mk.style.top=y+'px';
 mk.querySelector('.ds').textContent=fa(Math.round(Math.hypot(MS.target.x-P.pos.x,MS.target.z-P.pos.z)))+' متر';
}
function drawReloadRing(){ const c=$('rl'); if(P.reloadT<=0){ c.style.display='none'; return; } c.style.display='block'; const x=c.getContext('2d'); x.clearRect(0,0,108,108); const f=1-P.reloadT/WEAPONS[P.w].reload; x.lineWidth=6; x.strokeStyle='rgba(255,255,255,.2)'; x.beginPath(); x.arc(54,54,44,0,7); x.stroke(); x.strokeStyle='#ffd34a'; x.beginPath(); x.arc(54,54,44,-Math.PI/2,-Math.PI/2+f*Math.PI*2); x.stroke(); }
function updateCrosshair(){ const W=WEAPONS[P.w]; const s=(P.aimT>.5?W.aimSpread:W.spread)+P.recoil*.6; const px=4+s*420; const ch=$('ch'); ch.children[0].style.transform=`translateY(${-px+6}px)`; ch.children[1].style.transform=`translateY(${px-6}px)`; ch.children[2].style.transform=`translateX(${-px+6}px)`; ch.children[3].style.transform=`translateX(${px-6}px)`; ch.style.opacity=P.sprint?.3:1; }
let bannerT=null;
function banner(t,sub,dur=2.6){ const b=$('banner'); b.innerHTML=t+(sub?`<small>${sub}</small>`:''); b.style.opacity=1; clearTimeout(bannerT); bannerT=setTimeout(()=>b.style.opacity=0,dur*1000); }
let subT=null;
function subtitle(who,t,dur){ const s=$('sub'); s.innerHTML=(who?`<b>${who}: </b>`:'')+t; s.style.opacity=1; clearTimeout(subT); subT=setTimeout(()=>s.style.opacity=0,(dur||4)*1000); }
function setObjective(d,p){ $('objD').textContent=d; $('objP').textContent=p||''; }
function updateStats(){ $('stats').innerHTML=`کشته: <b>${fa(P.kills)}</b><br>امتیاز: <b>${fa(MS.score)}</b>`+(MS.timer!=null?`<br>زمان: <b>${fa(Math.max(0,Math.ceil(MS.timer)))}</b>`:'' ); }
