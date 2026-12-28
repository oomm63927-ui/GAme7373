// =====================================================================
//  DEAD ZONE (منطقه مرده) — 3D zombie shooter · Three.js
// =====================================================================
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import CHARS from '../assets/chars.glb';
import PROPS from '../assets/props.glb';
import DOWNTOWN from '../assets/downtown.glb';
import VO_m1a from '../assets/vo/m1a.mp3'; import VO_m1b from '../assets/vo/m1b.mp3';
import VO_m2a from '../assets/vo/m2a.mp3'; import VO_m3a from '../assets/vo/m3a.mp3';
import VO_m4a from '../assets/vo/m4a.mp3'; import VO_m4b from '../assets/vo/m4b.mp3';
import VO_m5a from '../assets/vo/m5a.mp3'; import VO_m6a from '../assets/vo/m6a.mp3';
import VO_m6b from '../assets/vo/m6b.mp3'; import VO_win from '../assets/vo/win.mp3';
import VO_fail from '../assets/vo/fail.mp3'; import VO_sv from '../assets/vo/sv.mp3';
import VO_boss from '../assets/vo/boss.mp3';
const VO={m1a:VO_m1a,m1b:VO_m1b,m2a:VO_m2a,m3a:VO_m3a,m4a:VO_m4a,m4b:VO_m4b,m5a:VO_m5a,m6a:VO_m6a,m6b:VO_m6b,win:VO_win,fail:VO_fail,sv:VO_sv,boss:VO_boss};

const $=id=>document.getElementById(id);
const V3=THREE.Vector3;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[(Math.random()*a.length)|0];
const angDiff=(a,b)=>{let d=a-b;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;return d;};
const fa=n=>String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const IS_TOUCH=('ontouchstart' in window)||navigator.maxTouchPoints>0;

// ---------------- settings / save ----------------
const SET=Object.assign({gfx:IS_TOUCH?1:2,sens:1,auto:IS_TOUCH?1:0,snd:1,fps:0},JSON.parse(localStorage.getItem('dz_set')||'{}'));
const SAVE=Object.assign({unlocked:1,stars:{},best:0,bestWave:0},JSON.parse(localStorage.getItem('dz_save')||'{}'));
const saveSet=()=>localStorage.setItem('dz_set',JSON.stringify(SET));
const saveGame=()=>localStorage.setItem('dz_save',JSON.stringify(SAVE));
const GFX=()=>[
 {pr:.72,maxPR:.9,shadow:0,bloom:0,rain:0,lamps:2,maxZ:11,mist:0,fires:1},
 {pr:1,maxPR:1.25,shadow:1024,bloom:1,rain:900,lamps:3,maxZ:16,mist:1,fires:2},
 {pr:1.35,maxPR:1.75,shadow:2048,bloom:1,rain:2200,lamps:5,maxZ:22,mist:1,fires:2}][SET.gfx];

// ---------------- renderer ----------------
const renderer=new THREE.WebGLRenderer({antialias:SET.gfx===2,powerPreference:'high-performance',stencil:false});
renderer.domElement.className='gl';
document.body.prepend(renderer.domElement);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
let pixelRatio=Math.min(window.devicePixelRatio||1,GFX().pr);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth,innerHeight);

const scene=new THREE.Scene();
const FOG_COL=new THREE.Color(0x0b1117);
scene.fog=new THREE.FogExp2(FOG_COL,0.017);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,0.08,420);
camera.rotation.order='YXZ';

const pmrem=new THREE.PMREMGenerator(renderer);
const envTex=pmrem.fromScene(new RoomEnvironment(),0.04).texture;
scene.environment=envTex;

// ---------------- lights ----------------
const hemi=new THREE.HemisphereLight(0x5d6e8c,0x18120c,0.62); scene.add(hemi);
const moon=new THREE.DirectionalLight(0xa8bce0,1.25);
moon.position.set(-40,70,-25); scene.add(moon); scene.add(moon.target);
const flash=new THREE.SpotLight(0xfff0d8,0,42,0.45,0.55,1.4); scene.add(flash); scene.add(flash.target);
const muzzleLight=new THREE.PointLight(0xffa850,0,14,1.6); scene.add(muzzleLight);
const boomLight=new THREE.PointLight(0xff7a2a,0,40,1.5); scene.add(boomLight);
let lampLights=[],fireLights=[];
function applyGfx(){
 const g=GFX();
 moon.castShadow=!!g.shadow;
 if(g.shadow){moon.shadow.mapSize.set(g.shadow,g.shadow);const c=moon.shadow.camera;c.left=-34;c.right=34;c.top=34;c.bottom=-34;c.near=1;c.far=160;c.updateProjectionMatrix();moon.shadow.bias=-0.0006;moon.shadow.normalBias=0.05;if(moon.shadow.map){moon.shadow.map.dispose();moon.shadow.map=null;}}
 lampLights.forEach(l=>scene.remove(l)); fireLights.forEach(l=>scene.remove(l));
 lampLights=[];fireLights=[];
 for(let i=0;i<g.lamps;i++){const l=new THREE.PointLight(0xffb066,0,22,1.7);l.position.set(0,-50,0);scene.add(l);lampLights.push(l);}
 for(let i=0;i<g.fires;i++){const l=new THREE.PointLight(0xff6a1e,0,20,1.6);l.position.set(0,-50,0);scene.add(l);fireLights.push(l);}
 pixelRatio=Math.min(window.devicePixelRatio||1,g.pr); renderer.setPixelRatio(pixelRatio); resize();
 if(typeof rainSys!=='undefined'&&rainSys) rainSys.visible=!!g.rain;
 if(typeof mistMesh!=='undefined'&&mistMesh) mistMesh.visible=!!g.mist;
 scene.traverse(o=>{if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.needsUpdate=true);}});
}

// ---------------- post ----------------
let composer=null,bloomPass=null;
const GradeShader={uniforms:{tDiffuse:{value:null},time:{value:0},hurt:{value:0}},
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform float time;uniform float hurt;varying vec2 vUv;
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec2 uv=vUv;vec2 d=uv-.5;float ca=.0016+hurt*.006;
  vec3 c=vec3(texture2D(tDiffuse,uv+d*ca).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-d*ca).b);
  float l=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(l),c,1.0-hurt*.55);
  c*=mix(vec3(.93,1.0,1.06),vec3(1.06,.98,.92),smoothstep(.2,.9,l));
  c.r+=hurt*.06*(1.-l);
  c+= (h(uv*vec2(913.,577.)+time)-.5)*.035;
  float v=smoothstep(.95,.32,length(d*vec2(1.15,1.)));c*=mix(.42,1.,v);
  gl_FragColor=vec4(c,1.);}`};
let gradePass=null;
function setupPost(){
 const g=GFX();
 if(!g.bloom){composer=null;return;}
 const rt=new THREE.WebGLRenderTarget(innerWidth*pixelRatio,innerHeight*pixelRatio,{type:THREE.HalfFloatType,samples:SET.gfx===2?4:0}); composer=new EffectComposer(renderer,rt);
 composer.addPass(new RenderPass(scene,camera));
 bloomPass=new UnrealBloomPass(new THREE.Vector2(innerWidth/2,innerHeight/2),0.62,0.45,0.78);
 composer.addPass(bloomPass);
 composer.addPass(new OutputPass());
 gradePass=new ShaderPass(GradeShader); composer.addPass(gradePass);
 composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth,innerHeight);
}
function resize(){
 renderer.setSize(innerWidth,innerHeight);
 camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
 if(composer){composer.setPixelRatio(pixelRatio);composer.setSize(innerWidth,innerHeight);}
}
addEventListener('resize',resize);

// ---------------- procedural textures ----------------
function canvasTex(w,h,draw,repeat){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');draw(x,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;}t.anisotropy=4;return t;}
function noiseFill(x,w,h,base,amt,n){x.fillStyle=base;x.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=Math.random();x.fillStyle=`rgba(${v>.5?255:0},${v>.5?255:0},${v>.5?255:0},${Math.random()*amt})`;const s=Math.random()*3+1;x.fillRect(Math.random()*w,Math.random()*h,s,s);}}
const TEX={};
function makeTextures(){
 TEX.pave=canvasTex(256,256,(x,w,h)=>{noiseFill(x,w,h,'#4a4a4c',.08,5000);x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=2;for(let i=0;i<=4;i++){x.beginPath();x.moveTo(i*64,0);x.lineTo(i*64,h);x.stroke();x.beginPath();x.moveTo(0,i*64);x.lineTo(w,i*64);x.stroke();}
  for(let i=0;i<14;i++){x.fillStyle=`rgba(0,0,0,${Math.random()*.25})`;x.beginPath();x.ellipse(Math.random()*w,Math.random()*h,Math.random()*30+5,Math.random()*20+4,Math.random()*3,0,7);x.fill();}},true);
 TEX.asph=canvasTex(256,256,(x,w,h)=>{noiseFill(x,w,h,'#2e2f31',.1,9000);for(let i=0;i<10;i++){x.fillStyle=`rgba(0,0,0,${Math.random()*.3})`;x.beginPath();x.ellipse(Math.random()*w,Math.random()*h,Math.random()*40+8,Math.random()*25+5,Math.random()*3,0,7);x.fill();}},true);
 TEX.dirt=canvasTex(256,256,(x,w,h)=>{noiseFill(x,w,h,'#3b3226',.12,9000);for(let i=0;i<30;i++){x.fillStyle=`rgba(${20+Math.random()*30},${15+Math.random()*20},10,${Math.random()*.4})`;x.beginPath();x.ellipse(Math.random()*w,Math.random()*h,Math.random()*30+4,Math.random()*20+4,Math.random()*3,0,7);x.fill();}},true);
 TEX.park=canvasTex(512,512,(x,w,h)=>{noiseFill(x,w,h,'#2c2d30',.1,14000);x.strokeStyle='rgba(230,230,220,.75)';x.lineWidth=5;for(let r=0;r<3;r++){const y0=60+r*160;for(let i=0;i<9;i++){x.beginPath();x.moveTo(30+i*56,y0);x.lineTo(30+i*56,y0+90);x.stroke();}x.beginPath();x.moveTo(30,y0+90);x.lineTo(30+8*56,y0+90);x.stroke();}});
 TEX.heli=canvasTex(256,256,(x,w,h)=>{x.clearRect(0,0,w,h);x.strokeStyle='rgba(240,220,80,.85)';x.lineWidth=12;x.beginPath();x.arc(128,128,108,0,7);x.stroke();x.fillStyle='rgba(240,240,230,.85)';x.fillRect(78,60,24,136);x.fillRect(154,60,24,136);x.fillRect(78,116,100,24);});
 TEX.glow=canvasTex(128,128,(x,w,h)=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h);});
 TEX.pool=canvasTex(128,128,(x,w,h)=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,190,120,.55)');g.addColorStop(.5,'rgba(255,160,90,.18)');g.addColorStop(1,'rgba(255,150,80,0)');x.fillStyle=g;x.fillRect(0,0,w,h);});
 TEX.smoke=canvasTex(128,128,(x,w,h)=>{for(let i=0;i<26;i++){const px=64+rnd(-26,26),py=64+rnd(-26,26),r=rnd(14,34);const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h);}});
 TEX.flash=canvasTex(128,128,(x,w,h)=>{x.translate(64,64);for(let i=0;i<7;i++){x.rotate(Math.PI*2/7+rnd(-.2,.2));const g=x.createLinearGradient(0,0,0,-60);g.addColorStop(0,'rgba(255,240,200,1)');g.addColorStop(1,'rgba(255,140,40,0)');x.fillStyle=g;x.beginPath();x.moveTo(-6,0);x.lineTo(0,-rnd(36,62));x.lineTo(6,0);x.fill();}const g=x.createRadialGradient(0,0,0,0,0,26);g.addColorStop(0,'rgba(255,255,230,1)');g.addColorStop(1,'rgba(255,170,60,0)');x.fillStyle=g;x.fillRect(-64,-64,128,128);});
 TEX.blood=canvasTex(128,128,(x,w,h)=>{x.fillStyle='rgba(90,4,4,.95)';for(let i=0;i<22;i++){x.beginPath();x.ellipse(64+rnd(-30,30),64+rnd(-30,30),rnd(4,22),rnd(3,16),rnd(0,3),0,7);x.fill();}x.fillStyle='rgba(60,0,0,.9)';for(let i=0;i<30;i++){x.beginPath();x.arc(64+rnd(-56,56),64+rnd(-56,56),rnd(1,4),0,7);x.fill();}});
 TEX.scorch=canvasTex(128,128,(x,w,h)=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(0,0,0,.9)');g.addColorStop(.6,'rgba(10,8,6,.6)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,w,h);});
 TEX.mist=canvasTex(256,256,(x,w,h)=>{x.clearRect(0,0,w,h);for(let i=0;i<60;i++){const px=rnd(0,w),py=rnd(0,h),r=rnd(20,70);const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,'rgba(170,190,210,.13)');g.addColorStop(1,'rgba(170,190,210,0)');x.fillStyle=g;for(const ox of [-w,0,w])for(const oy of [-h,0,h])x.fillRect(ox,oy,w*3,h*3);}},true);
 TEX.beam=canvasTex(64,256,(x,w,h)=>{const g=x.createLinearGradient(0,h,0,0);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h);const g2=x.createLinearGradient(0,0,w,0);g2.addColorStop(0,'rgba(0,0,0,1)');g2.addColorStop(.5,'rgba(0,0,0,0)');g2.addColorStop(1,'rgba(0,0,0,1)');x.globalCompositeOperation='destination-out';x.fillStyle=g2;x.fillRect(0,0,w,h);});
 TEX.ring=canvasTex(128,128,(x,w,h)=>{x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=6;x.beginPath();x.arc(64,64,54,0,7);x.stroke();const g=x.createRadialGradient(64,64,30,64,64,64);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(255,255,255,.35)');x.fillStyle=g;x.fillRect(0,0,w,h);});
 TEX.cross=canvasTex(64,64,(x,w,h)=>{x.fillStyle='#eee';x.fillRect(0,0,w,h);x.fillStyle='#d01818';x.fillRect(24,10,16,44);x.fillRect(10,24,44,16);});
 TEX.brick=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#3a2620';x.fillRect(0,0,w,h);for(let r=0;r<16;r++)for(let c=0;c<9;c++){const o=(r%2)*14;x.fillStyle=`rgb(${70+Math.random()*30},${36+Math.random()*16},${28+Math.random()*12})`;x.fillRect(c*30-o+1,r*16+1,28,14);}},true);
}

// ---------------- sky ----------------
let skyMesh;
function makeSky(){
 const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:0},fl:{value:0}},
  vertexShader:`varying vec3 vP;void main(){vP=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_Position.z=gl_Position.w*.9999;}`,
  fragmentShader:`varying vec3 vP;uniform float t;uniform float fl;
  float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
  float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
  void main(){vec3 d=normalize(vP);float y=d.y;
   vec3 col=mix(vec3(.055,.075,.095),vec3(.012,.018,.03),smoothstep(-.05,.6,y));
   col+=vec3(.18,.08,.04)*pow(1.-abs(y),10.)*.55;
   vec3 md=normalize(vec3(.45,.42,.78));float mo=dot(d,md);
   col+=vec3(.55,.62,.75)*pow(max(mo,0.),220.)*1.2+vec3(.12,.15,.2)*pow(max(mo,0.),12.)*.5;
   col+=smoothstep(.9994,.9997,mo)*vec3(1.6,1.7,1.8);
   float st=step(.9965,h(floor(d*420.)))*smoothstep(.05,.4,y);col+=st*vec3(.8)*(.5+.5*sin(t*2.+h(floor(d*420.))*40.));
   float c=n(d*vec3(3.,8.,3.)+vec3(t*.01,0,0))*.6+n(d*vec3(7.,16.,7.)+vec3(t*.02,0,0))*.4;
   col=mix(col,vec3(.07,.08,.1)+vec3(.09,.1,.12)*pow(max(mo,0.),4.),smoothstep(.45,.85,c)*smoothstep(-.02,.25,y)*.85);
   col+=fl*vec3(.55,.6,.75)*(.4+.6*smoothstep(.3,.8,c))*smoothstep(-.1,.4,y);
   gl_FragColor=vec4(col,1.);}`});
 skyMesh=new THREE.Mesh(new THREE.SphereGeometry(400,32,16),m); skyMesh.frustumCulled=false; skyMesh.renderOrder=-10; scene.add(skyMesh);
}

// ---------------- loading ----------------
const loader=new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const loadGLB=url=>new Promise((res,rej)=>loader.load(url,res,undefined,rej));
const A={};
function progress(p,t){$('lbar').style.width=(p*100)+'%';if(t)$('ltxt').textContent=t;}
