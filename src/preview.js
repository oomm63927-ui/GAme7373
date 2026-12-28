import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SU from 'three/examples/jsm/utils/SkeletonUtils.js'; window.SU=SU;
import chars from '../assets/chars.glb'; import props from '../assets/props.glb'; import dt from '../assets/downtown.glb';
const r=new THREE.WebGLRenderer({antialias:true}); r.setSize(1280,720); document.body.appendChild(r.domElement);
const s=new THREE.Scene(); s.background=new THREE.Color(0x8899aa);
s.add(new THREE.HemisphereLight(0xffffff,0x444444,2)); const d=new THREE.DirectionalLight(0xffffff,2); d.position.set(5,10,7); s.add(d);
const cam=new THREE.PerspectiveCamera(50,1280/720,0.1,500);
const L=new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
const load=u=>new Promise(res=>L.load(u,res));
const ax=new THREE.AxesHelper(3); s.add(ax);
(async()=>{
 const [c,p,b]=await Promise.all([load(chars),load(props),load(dt)]);
 window.info={chars:c.scenes.map(x=>x.children.map(n=>n.name).join('/')), anims:c.animations.map(a=>a.name), props:p.scenes.map(x=>x.children.map(n=>n.name).join('/')), dt:b.scenes.map(x=>x.children.map(n=>n.name))};
 const mode=location.hash.slice(1)||'a';
 if(mode==='a'){ // buildings + street + lamp + matt
  const B=b.scenes[0]; s.add(B); B.position.set(0,0,0);
  const st=p.scenes.find(x=>x.children[0].name==='Street_Straight'); st.position.set(0,0,8); s.add(st);
  const lamp=p.scenes.find(x=>x.children[0].name==='StreetLights'); lamp.position.set(-6,0,4); s.add(lamp);
  const m=c.scenes[0]; m.position.set(3,0,4); s.add(m);
  const z=c.scenes[2]; z.position.set(5,0,4); s.add(z);
  cam.position.set(14,10,30); cam.lookAt(0,5,0);
 } else if(mode==='b'){
  const m=c.scenes[0]; s.add(m); const names=[]; m.traverse(o=>{if(o.isMesh)names.push(o.name+':'+o.parent.name)}); window.info.matt=names;
  const z=c.scenes[3]; z.position.set(2,0,0); s.add(z); const z2=c.scenes[4]; z2.position.set(-2,0,0); s.add(z2); const z3=c.scenes[5]; z3.position.set(-4,0,0); s.add(z3); const sh=c.scenes[1]; sh.position.set(4,0,0); s.add(sh);
  const t4=p.scenes.find(x=>x.children[0].name==='Street_4Way'); t4.position.set(0,-0.1,0); s.add(t4);
  cam.position.set(2,2.5,7); cam.lookAt(0,1,0);
 }
 if(mode==='d'){ const names=['Pistol','SMG','Shotgun','Rifle']; names.forEach((n,i)=>{ const m=window.SU.clone(c.scenes[0]); m.traverse(o=>{if(o.isMesh&&o.name!=='Matt')o.visible=(o.name===n);}); const R=m.getObjectByName('Rifle'),S=m.getObjectByName('SMG'),Sh=m.getObjectByName('Shotgun'); if(i===3){ window.inf=window.inf||[]; window.inf.push([R.position.toArray(),R.quaternion.toArray(),R.scale.toArray(),S.position.toArray(),S.quaternion.toArray(),S.scale.toArray(),Sh.position.toArray(),Sh.quaternion.toArray()]); R.position.copy(Sh.position); R.quaternion.copy(Sh.quaternion);} m.position.set(i*1.6-2.4,0,0); m.rotation.y=-0.9; s.add(m); const mx=new THREE.AnimationMixer(m); mx.clipAction(c.animations.find(a=>a.name==='Idle_Gun')).play(); mx.update(0.3);}); cam.position.set(0,1.4,4.5); cam.lookAt(0,1,0);}
 if(mode==='c'){ const nm=['Street_Straight','Street_T','Street_Turn','Street_4Way','StreetLights','TrafficBarrier_1','Container_Red','Pickup'];
  nm.forEach((n,i)=>{const o=p.scenes.find(x=>x.children.some(c=>c.name===n)); o.position.set(i*10,0,0); s.add(o);});
  cam.position.set(35,60,25); cam.lookAt(35,0,0);}
 r.render(s,cam); window.info.inf=window.inf; window.done=1;
})();
