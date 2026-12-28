
// =====================================================================
//  FX: particles, tracers, decals, fire, rain, mist
// =====================================================================
class Particles{
 constructor(max,additive,tex){
  this.max=max;this.n=0;
  this.pos=new Float32Array(max*3);this.col=new Float32Array(max*4);this.size=new Float32Array(max);
  this.vel=new Float32Array(max*3);this.life=new Float32Array(max);this.ttl=new Float32Array(max);this.grav=new Float32Array(max);this.s0=new Float32Array(max);this.s1=new Float32Array(max);this.a0=new Float32Array(max);this.drag=new Float32Array(max);
  const g=new THREE.BufferGeometry();
  this.pa=new THREE.BufferAttribute(this.pos,3).setUsage(THREE.DynamicDrawUsage);this.ca=new THREE.BufferAttribute(this.col,4).setUsage(THREE.DynamicDrawUsage);this.sa=new THREE.BufferAttribute(this.size,1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',this.pa);g.setAttribute('color',this.ca);g.setAttribute('size',this.sa);
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:{map:{value:tex},scale:{value:innerHeight},fogColor:{value:FOG_COL},fogDensity:{value:.017}},
   vertexShader:`attribute float size;attribute vec4 color;varying vec4 vC;varying float vF;uniform float scale;uniform float fogDensity;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/-mv.z;gl_Position=projectionMatrix*mv;float d=-mv.z*fogDensity;vF=1.-exp(-d*d);}`,
   fragmentShader:`uniform sampler2D map;uniform vec3 fogColor;varying vec4 vC;varying float vF;void main(){vec4 t=texture2D(map,gl_PointCoord);vec4 c=vec4(vC.rgb,vC.a*t.a)*vec4(t.rgb,1.);`+(additive?`c.a*=1.-vF;`:`c.rgb=mix(c.rgb,fogColor,vF);`)+`gl_FragColor=c;}`});
  this.mat=m; this.pts=new THREE.Points(g,m); this.pts.frustumCulled=false; scene.add(this.pts);
 }
 emit(x,y,z,vx,vy,vz,ttl,s0,s1,r,g,b,a,grav=0,drag=0){
  let i=this.n<this.max?this.n++:(Math.random()*this.max)|0;
  this.pos[i*3]=x;this.pos[i*3+1]=y;this.pos[i*3+2]=z;this.vel[i*3]=vx;this.vel[i*3+1]=vy;this.vel[i*3+2]=vz;
  this.life[i]=0;this.ttl[i]=ttl;this.s0[i]=s0;this.s1[i]=s1;this.col[i*4]=r;this.col[i*4+1]=g;this.col[i*4+2]=b;this.a0[i]=a;this.grav[i]=grav;this.drag[i]=drag;
 }
 update(dt){
  let i=0;
  while(i<this.n){
   this.life[i]+=dt; const t=this.life[i]/this.ttl[i];
   if(t>=1){ // swap with last
    const L=--this.n; if(i!==L){ for(const [arr,s] of [[this.pos,3],[this.vel,3],[this.col,4]]) for(let k=0;k<s;k++) arr[i*s+k]=arr[L*s+k];
     for(const arr of [this.life,this.ttl,this.s0,this.s1,this.a0,this.grav,this.drag]) arr[i]=arr[L]; } continue; }
   const dr=Math.max(0,1-this.drag[i]*dt);
   this.vel[i*3]*=dr;this.vel[i*3+2]*=dr;this.vel[i*3+1]=this.vel[i*3+1]*dr-this.grav[i]*dt;
   this.pos[i*3]+=this.vel[i*3]*dt;this.pos[i*3+1]+=this.vel[i*3+1]*dt;this.pos[i*3+2]+=this.vel[i*3+2]*dt;
   if(this.pos[i*3+1]<GROUND_Y+.02&&this.grav[i]>0){this.pos[i*3+1]=GROUND_Y+.02;this.vel[i*3]*=.3;this.vel[i*3+2]*=.3;this.vel[i*3+1]=0;}
   this.size[i]=lerp(this.s0[i],this.s1[i],t); this.col[i*4+3]=this.a0[i]*(1-t)*(t<.1?t*10:1);
   i++;
  }
  this.pts.geometry.setDrawRange(0,this.n);
  this.pa.needsUpdate=this.ca.needsUpdate=this.sa.needsUpdate=true;
  this.mat.uniforms.scale.value=innerHeight*pixelRatio*.5/Math.tan(camera.fov*Math.PI/360);
 }
}
let pAdd,pNorm;
// tracers
const tracers=[];let tracerMesh;
function makeTracers(){
 const max=40; const g=new THREE.BufferGeometry(); const pos=new Float32Array(max*6), col=new Float32Array(max*6);
 g.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color',new THREE.BufferAttribute(col,3).setUsage(THREE.DynamicDrawUsage));
 tracerMesh=new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
 tracerMesh.frustumCulled=false; scene.add(tracerMesh); tracerMesh.userData.max=max;
}
function addTracer(a,b){ tracers.push({a:a.clone(),b:b.clone(),t:0}); if(tracers.length>tracerMesh.userData.max) tracers.shift(); }
function updateTracers(dt){
 const P=tracerMesh.geometry.attributes.position, C=tracerMesh.geometry.attributes.color; let k=0;
 for(let i=tracers.length-1;i>=0;i--){ const tr=tracers[i]; tr.t+=dt; if(tr.t>.07){tracers.splice(i,1);continue;} }
 for(const tr of tracers){ const f=1-tr.t/.07; const s=Math.min(1,tr.t/.035); const hx=lerp(tr.a.x,tr.b.x,s*.6),hy=lerp(tr.a.y,tr.b.y,s*.6),hz=lerp(tr.a.z,tr.b.z,s*.6);
  P.setXYZ(k*2,hx,hy,hz);P.setXYZ(k*2+1,tr.b.x,tr.b.y,tr.b.z); C.setXYZ(k*2,1*f,.75*f,.35*f);C.setXYZ(k*2+1,1*f,.9*f,.6*f); k++; }
 tracerMesh.geometry.setDrawRange(0,k*2); P.needsUpdate=C.needsUpdate=true;
}
// decals (blood / scorch) via instanced quads
let bloodDecals,scorchDecals,bloodIdx=0,scorchIdx=0;
function makeDecals(){
 const g=new THREE.PlaneGeometry(1,1); g.rotateX(-Math.PI/2);
 bloodDecals=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({map:TEX.blood,transparent:true,depthWrite:false,roughness:.25,polygonOffset:true,polygonOffsetFactor:-6}),60);
 scorchDecals=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({map:TEX.scorch,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-5}),16);
 const z=new THREE.Matrix4().makeScale(0,0,0); for(let i=0;i<60;i++)bloodDecals.setMatrixAt(i,z); for(let i=0;i<16;i++)scorchDecals.setMatrixAt(i,z);
 bloodDecals.frustumCulled=scorchDecals.frustumCulled=false; bloodDecals.receiveShadow=true; scene.add(bloodDecals); scene.add(scorchDecals);
}
function addBlood(x,z,s){ _m.compose(_p.set(x,GROUND_Y+.035+Math.random()*.01,z),_q.setFromAxisAngle(_s.set(0,1,0),Math.random()*6.3),new V3(s,1,s)); bloodDecals.setMatrixAt(bloodIdx,_m); bloodDecals.instanceMatrix.needsUpdate=true; bloodIdx=(bloodIdx+1)%60; }
function addScorch(x,z,s){ _m.compose(_p.set(x,GROUND_Y+.03,z),_q.setFromAxisAngle(_s.set(0,1,0),Math.random()*6.3),new V3(s,1,s)); scorchDecals.setMatrixAt(scorchIdx,_m); scorchDecals.instanceMatrix.needsUpdate=true; scorchIdx=(scorchIdx+1)%16; }
// muzzle flash sprite
let muzzleSprite;
function makeMuzzle(){ muzzleSprite=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.flash,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,color:0xffd9a0}));muzzleSprite.scale.set(.7,.7,.7);muzzleSprite.visible=false;scene.add(muzzleSprite); }
// fires
const fires=[];
function makeFires(){
 for(const f of fireSpots){ fires.push({...f,t:Math.random()*10}); }
}
function updateFires(dt,t){
 const cam=camera.position;
 for(const f of fires){
  const d=Math.hypot(f.x-cam.x,f.z-cam.z); if(d>75) continue;
  f.t+=dt; const rate=d<40?1:.4;
  if(Math.random()<dt*38*rate) pAdd.emit(f.x+rnd(-.7,.7),f.y+rnd(0,.4),f.z+rnd(-.7,.7),rnd(-.2,.2),rnd(1.4,2.6),rnd(-.2,.2),rnd(.5,.95),rnd(.9,1.4),.2,1,rnd(.35,.55),.12,.85,-.4,.6);
  if(Math.random()<dt*7*rate) pNorm.emit(f.x+rnd(-.5,.5),f.y+1.5,f.z+rnd(-.5,.5),rnd(-.3,.3)+.4,rnd(1.2,2),rnd(-.3,.3),rnd(2.5,4),1.2,4.5,.05,.05,.06,.45,-.15,.3);
  if(Math.random()<dt*3*rate) pAdd.emit(f.x,f.y+.6,f.z,rnd(-1,1),rnd(2,4),rnd(-1,1),rnd(.8,1.5),.12,.05,1,.7,.3,1,1.5,.2);
 }
 // assign fire lights to nearest fires
 const sorted=fires.map(f=>({f,d:(f.x-cam.x)**2+(f.z-cam.z)**2})).sort((a,b)=>a.d-b.d);
 fireLights.forEach((l,i)=>{ const s=sorted[i]; if(!s||s.d>60*60){l.intensity=0;return;} l.position.set(s.f.x,s.f.y+1.2,s.f.z); l.intensity=(38+Math.sin(t*13+i)*8+Math.sin(t*27.3+i*3)*6)*(1-Math.sqrt(s.d)/60); });
}
// rain
let rainSys,mistMesh;
function makeRain(){
 const n=2200; const pos=new Float32Array(n*6); const seed=new Float32Array(n*2*3);
 for(let i=0;i<n;i++){ const x=rnd(-25,25),y=rnd(0,22),z=rnd(-25,25); for(let k=0;k<2;k++){pos[(i*2+k)*3]=x;pos[(i*2+k)*3+1]=y-k*.55;pos[(i*2+k)*3+2]=z;} }
 const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0},c:{value:new V3()}},
  vertexShader:`uniform float t;uniform vec3 c;varying float vA;void main(){vec3 p=position;p.y=mod(p.y-t*17.,22.);p.x=mod(p.x-c.x+25.,50.)-25.+c.x+p.y*.05;p.z=mod(p.z-c.z+25.,50.)-25.+c.z;p.y+=c.y-6.;vec4 mv=modelViewMatrix*vec4(p,1.);vA=clamp(1.-(-mv.z)/30.,0.,1.);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vA;void main(){gl_FragColor=vec4(.62,.68,.78,.32*vA);}`});
 rainSys=new THREE.LineSegments(g,m); rainSys.frustumCulled=false; scene.add(rainSys);
 rainSys.geometry.setDrawRange(0,GFX().rain*2); rainSys.visible=!!GFX().rain;
 const mm=new THREE.MeshBasicMaterial({map:TEX.mist,transparent:true,depthWrite:false,opacity:.55,color:0x8c9aab,fog:true});
 TEX.mist.repeat.set(6,6);
 mistMesh=new THREE.Mesh(new THREE.PlaneGeometry(160,160),mm); mistMesh.rotation.x=-Math.PI/2; mistMesh.position.y=.55; mistMesh.renderOrder=2; scene.add(mistMesh); mistMesh.visible=!!GFX().mist;
}
// objective beam
let beam,ring;
function makeBeam(){
 beam=new THREE.Mesh(new THREE.CylinderGeometry(.9,.9,60,16,1,true),new THREE.MeshBasicMaterial({map:TEX.beam,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:0xffc94a,side:THREE.DoubleSide,fog:false}));
 beam.geometry.translate(0,30,0); beam.visible=false; scene.add(beam);
 ring=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:TEX.ring,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:0xffc94a}));
 ring.visible=false; scene.add(ring);
}

// =====================================================================
//  AUDIO (procedural + voice)
// =====================================================================
const AU={ctx:null,master:null,sfx:null,mus:null,noise:null,vo:{},voSrc:null,amb:null};
function audioInit(){
 if(AU.ctx) { if(AU.ctx.state==='suspended') AU.ctx.resume(); return; }
 const C=window.AudioContext||window.webkitAudioContext; if(!C) return;
 const ctx=AU.ctx=new C();
 AU.master=ctx.createGain(); AU.master.gain.value=SET.snd?0.9:0; AU.master.connect(ctx.destination);
 const comp=ctx.createDynamicsCompressor(); comp.threshold.value=-14; comp.ratio.value=5; comp.connect(AU.master);
 AU.sfx=ctx.createGain(); AU.sfx.gain.value=.9; AU.sfx.connect(comp);
 AU.mus=ctx.createGain(); AU.mus.gain.value=.0; AU.mus.connect(comp);
 AU.voG=ctx.createGain(); AU.voG.gain.value=1.4; AU.voG.connect(AU.master);
 const len=ctx.sampleRate*2, b=ctx.createBuffer(1,len,ctx.sampleRate), d=b.getChannelData(0); for(let i=0;i<len;i++) d[i]=Math.random()*2-1; AU.noise=b;
 // reverb impulse
 const il=ctx.sampleRate*1.6, ib=ctx.createBuffer(2,il,ctx.sampleRate); for(let c=0;c<2;c++){const dd=ib.getChannelData(c);for(let i=0;i<il;i++)dd[i]=(Math.random()*2-1)*Math.pow(1-i/il,3.2);}
 AU.verb=ctx.createConvolver(); AU.verb.buffer=ib; AU.verbG=ctx.createGain(); AU.verbG.gain.value=.32; AU.verb.connect(AU.verbG); AU.verbG.connect(comp);
 // ambience: wind
 const wn=ctx.createBufferSource(); wn.buffer=AU.noise; wn.loop=true; const wf=ctx.createBiquadFilter(); wf.type='lowpass'; wf.frequency.value=380; const wg=ctx.createGain(); wg.gain.value=.05;
 const lfo=ctx.createOscillator(); lfo.frequency.value=.09; const lg=ctx.createGain(); lg.gain.value=.03; lfo.connect(lg); lg.connect(wg.gain); lfo.start();
 wn.connect(wf); wf.connect(wg); wg.connect(AU.sfx); wn.start();
 // rain hiss
 const rn=ctx.createBufferSource(); rn.buffer=AU.noise; rn.loop=true; const rf=ctx.createBiquadFilter(); rf.type='highpass'; rf.frequency.value=2500; const rg=ctx.createGain(); rg.gain.value=GFX().rain?.035:.012; rn.connect(rf); rf.connect(rg); rg.connect(AU.sfx); rn.start(.3);
 // tension drone
 const o1=ctx.createOscillator(),o2=ctx.createOscillator(),o3=ctx.createOscillator(); o1.type=o2.type='sawtooth'; o3.type='sine'; o1.frequency.value=55; o2.frequency.value=55.4*1.5; o3.frequency.value=27.5;
 const df=ctx.createBiquadFilter(); df.type='lowpass'; df.frequency.value=180; df.Q.value=4; const dl=ctx.createOscillator(); dl.frequency.value=.07; const dlg=ctx.createGain(); dlg.gain.value=90; dl.connect(dlg); dlg.connect(df.frequency); dl.start();
 o1.connect(df);o2.connect(df);o3.connect(df); df.connect(AU.mus); o1.start();o2.start();o3.start();
 AU.droneF=df;
 // decode voices
 for(const k in VO){ fetch(VO[k]).then(r=>r.arrayBuffer()).then(ab=>ctx.decodeAudioData(ab)).then(buf=>AU.vo[k]=buf).catch(()=>{}); }
}
function sndOn(){return AU.ctx&&SET.snd;}
function env(g,t0,a,peak,dec){g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(peak,t0+a);g.gain.exponentialRampToValueAtTime(0.0001,t0+a+dec);}
function spatial(pos){ // returns [gain, pan]
 if(!pos) return [1,0]; const dx=pos.x-camera.position.x, dz=pos.z-camera.position.z; const d=Math.hypot(dx,dz);
 const a=Math.atan2(dx,dz)-Math.atan2(-Math.sin(camYaw),-Math.cos(camYaw)); return [1/(1+d*d*.012), clamp(-Math.sin(a),-1,1)*.8];
}
function outNode(pos,vol,wet=.3){ const ctx=AU.ctx; const [g,p]=spatial(pos); const gn=ctx.createGain(); gn.gain.value=vol*g; const pn=ctx.createStereoPanner?ctx.createStereoPanner():null; if(pn){pn.pan.value=p;gn.connect(pn);pn.connect(AU.sfx);} else gn.connect(AU.sfx); if(wet>0){const w=ctx.createGain();w.gain.value=wet;gn.connect(w);w.connect(AU.verb);} return gn; }
function noiseHit(out,t0,dur,type,f0,f1,q,peak,attack=.002){ const ctx=AU.ctx; const s=ctx.createBufferSource(); s.buffer=AU.noise; s.playbackRate.value=rnd(.9,1.1); const f=ctx.createBiquadFilter(); f.type=type; f.frequency.setValueAtTime(f0,t0); f.frequency.exponentialRampToValueAtTime(f1,t0+dur); f.Q.value=q; const g=ctx.createGain(); env(g,t0,attack,peak,dur); s.connect(f); f.connect(g); g.connect(out); s.start(t0,Math.random()); s.stop(t0+dur+.1); }
function tone(out,t0,type,f0,f1,dur,peak,attack=.003){ const ctx=AU.ctx; const o=ctx.createOscillator(); o.type=type; o.frequency.setValueAtTime(f0,t0); o.frequency.exponentialRampToValueAtTime(Math.max(f1,1),t0+dur); const g=ctx.createGain(); env(g,t0,attack,peak,dur); o.connect(g); g.connect(out); o.start(t0); o.stop(t0+dur+.1); }
const SND={
 shot(kind){ if(!sndOn())return; const t=AU.ctx.currentTime; const o=outNode(null,1,.45);
  if(kind==='pistol'){ noiseHit(o,t,.16,'lowpass',5200,500,.7,.9); tone(o,t,'sine',160,45,.14,.9); noiseHit(o,t,.05,'highpass',3000,2000,.5,.35); }
  else if(kind==='smg'){ noiseHit(o,t,.1,'lowpass',4500,600,.8,.7); tone(o,t,'sine',140,50,.09,.6); noiseHit(o,t,.04,'highpass',3500,2500,.5,.3); }
  else if(kind==='shotgun'){ noiseHit(o,t,.42,'lowpass',3800,180,.6,1.0,.003); tone(o,t,'sine',110,30,.32,1.0); noiseHit(o,t,.1,'bandpass',1800,900,.8,.5); }
  else { noiseHit(o,t,.2,'lowpass',6000,400,.8,.95); tone(o,t,'sine',130,40,.18,.9); noiseHit(o,t,.05,'highpass',4000,3000,.5,.42); }
 },
 empty(){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.5,0); noiseHit(o,t,.03,'highpass',3000,3000,2,.4); },
 reload(dur){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.6,.1); noiseHit(o,t+.1,.05,'bandpass',1500,1200,3,.5); noiseHit(o,t+dur*.45,.06,'bandpass',900,700,3,.6); noiseHit(o,t+dur*.85,.05,'bandpass',2400,2000,4,.6); tone(o,t+dur*.85,'square',1200,900,.03,.08); },
 swap(){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.5,.05); noiseHit(o,t,.05,'bandpass',1800,1300,3,.5); noiseHit(o,t+.12,.05,'bandpass',1100,900,3,.5); },
 flesh(pos,hs){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(pos,.8,.1); noiseHit(o,t,.09,'bandpass',900,300,1.5,.7); if(hs){ noiseHit(o,t,.05,'highpass',2500,1500,1,.5); tone(o,t,'square',90,40,.06,.3);} },
 hitmark(hs){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.25,0); tone(o,t,'square',hs?1800:1300,hs?1600:1200,.04,.18); },
 groan(pos,big){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(pos,big?1.1:.6,.35); const ctx=AU.ctx;
  const os=ctx.createOscillator(); os.type='sawtooth'; const f=big?rnd(45,60):rnd(75,120); os.frequency.setValueAtTime(f,t); os.frequency.linearRampToValueAtTime(f*rnd(.7,1.2),t+.8);
  const vib=ctx.createOscillator(); vib.frequency.value=rnd(5,9); const vg=ctx.createGain(); vg.gain.value=f*.08; vib.connect(vg); vg.connect(os.frequency);
  const f1=ctx.createBiquadFilter(); f1.type='bandpass'; f1.frequency.value=rnd(400,700); f1.Q.value=4; const f2=ctx.createBiquadFilter(); f2.type='bandpass'; f2.frequency.value=rnd(900,1400); f2.Q.value=5;
  const g=ctx.createGain(); const d=rnd(.7,1.4); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.5,t+.12); g.gain.setValueAtTime(.5,t+d*.6); g.gain.exponentialRampToValueAtTime(.0001,t+d);
  os.connect(f1); os.connect(f2); f1.connect(g); f2.connect(g); g.connect(o); noiseHit(o,t,d,'bandpass',600,300,2,.12,.1);
  os.start(t); vib.start(t); os.stop(t+d+.1); vib.stop(t+d+.1); },
 scream(pos){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(pos,1,.4); tone(o,t,'sawtooth',420,180,.7,.3,.05); noiseHit(o,t,.7,'bandpass',1600,700,3,.3,.05); },
 attack(pos){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(pos,.9,.1); noiseHit(o,t,.12,'lowpass',1200,200,1,.8); tone(o,t,'sine',90,40,.1,.6); },
 hurt(){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.7,.05); tone(o,t,'sawtooth',180,110,.25,.25,.02); noiseHit(o,t,.15,'lowpass',900,300,1,.5); },
 boom(pos){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(pos,2.2,.7); noiseHit(o,t,1.6,'lowpass',2400,60,.7,1,.004); tone(o,t,'sine',70,22,1.0,1.0); noiseHit(o,t,.3,'bandpass',900,300,1,.6); },
 step(run){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,run?.3:.2,.05); noiseHit(o,t,.07,'lowpass',run?700:500,150,1,.5); },
 pickup(){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.4,.1); tone(o,t,'triangle',660,660,.08,.3); tone(o,t+.08,'triangle',990,990,.12,.3); },
 beep(hi){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.3,.1); tone(o,t,'square',hi?1400:900,hi?1400:900,.08,.12); },
 heart(){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.8,0); tone(o,t,'sine',60,40,.12,.8); tone(o,t+.22,'sine',55,38,.12,.6); },
 throwG(){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.4,.05); noiseHit(o,t,.2,'bandpass',800,2400,1,.3,.05); },
 heli(on){},
 thunder(){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,1.6,.8); noiseHit(o,t,3.2,'lowpass',420,45,.6,1,.06); noiseHit(o,t,.25,'lowpass',2400,500,.6,.5,.004); noiseHit(o,t+.4,1.8,'lowpass',260,50,.7,.7,.2); },
 far(){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.12,1.2); if(Math.random()<.5){ tone(o,t,'sawtooth',rnd(380,520),rnd(160,240),1.4,.4,.1); } else { for(let i=0;i<3;i++){ tone(o,t+i*1.1,'sine',600,900,.55,.25,.05); tone(o,t+i*1.1+.55,'sine',900,600,.55,.25,.05);} } },
 stinger(win){ if(!sndOn())return; const t=AU.ctx.currentTime,o=outNode(null,.5,.6); const ns=win?[220,277,330,440]:[220,207,196,147]; ns.forEach((f,i)=>{tone(o,t+i*.16,'triangle',f,f,.9,.25,.02);tone(o,t+i*.16,'sawtooth',f/2,f/2,.9,.06,.02);}); },
};
function playVO(k){ if(!AU.ctx||!AU.vo[k]) return 0; stopVO(); const s=AU.ctx.createBufferSource(); s.buffer=AU.vo[k]; const an=AU.ctx.createAnalyser(); an.fftSize=256; s.connect(an); an.connect(AU.voG); s.start(); AU.voSrc=s; AU.voAn=an; return AU.vo[k].duration; }
function stopVO(){ try{AU.voSrc&&AU.voSrc.stop();}catch(e){} AU.voSrc=null; }
function setMusic(level){ if(!AU.ctx) return; const t=AU.ctx.currentTime; AU.mus.gain.setTargetAtTime(SET.snd?level*.22:0,t,.8); AU.droneF.frequency.setTargetAtTime(150+level*500,t,1); }
