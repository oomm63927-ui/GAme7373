
// =====================================================================
//  WORLD
// =====================================================================
const ROADS=[48,96,144,192];          // road centre lines (x and z)
const MAPMIN=44.6, MAPMAX=195.4;      // playable bounds
const GROUND_Y=0.1;
const colliders=[];                   // {x0,x1,z0,z1,y1,kind}
const lampPos=[];                     // vec3 of lamp heads
const fireSpots=[];                   // {x,y,z}
const barrels=[];                     // explosive barrels {obj,pos,hp}
const blockKind={};                   // "i,j" -> kind
const staticBuckets=new Map();        // chunk|matUUID -> {mat, geos, shadow}
const floatGeoCache=new Map();
const PROTO={};                       // props by name -> root Object3D
let BUILD=[];                         // building prototypes

function toFloatGeo(g){
 if(floatGeoCache.has(g.uuid)) return floatGeoCache.get(g.uuid);
 const out=new THREE.BufferGeometry();
 for(const n of ['position','normal','uv']){
  const a=g.attributes[n];
  if(!a){ if(n==='uv'){out.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));} continue; }
  const s=a.itemSize,arr=new Float32Array(a.count*s);
  for(let i=0;i<a.count;i++){arr[i*s]=a.getX(i);if(s>1)arr[i*s+1]=a.getY(i);if(s>2)arr[i*s+2]=a.getZ(i);}
  out.setAttribute(n,new THREE.BufferAttribute(arr,s));
 }
 if(!out.attributes.normal) out.computeVertexNormals();
 if(g.index) out.setIndex(Array.from(g.index.array)); else { const idx=[];for(let i=0;i<g.attributes.position.count;i++)idx.push(i);out.setIndex(idx); }
 floatGeoCache.set(g.uuid,out); return out;
}
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_s=new V3(),_p=new V3();
function addStatic(root,x,y,z,ry,sc=1,shadow=true,lod=''){
 _m.compose(_p.set(x,y,z),_q.setFromAxisAngle(_s.set(0,1,0),ry),new V3(sc,sc,sc));
 root.updateMatrixWorld(true);
 const CS=lod?24:48; const ck=Math.floor(x/CS)+','+Math.floor(z/CS);
 root.traverse(o=>{
  if(!o.isMesh||o.isSkinnedMesh) return;
  const g=toFloatGeo(o.geometry).clone();
  g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(_m,o.matrixWorld));
  const mat=o.material; const key=ck+'|'+mat.uuid+'|'+(shadow?1:0)+'|'+lod;
  if(!staticBuckets.has(key)) staticBuckets.set(key,{mat,geos:[],shadow,lod,ck,cs:CS});
  staticBuckets.get(key).geos.push(g);
 });
}
function addBoxStatic(x0,x1,z0,z1,y0,y1,mat,repeat=4,shadow=true){
 const g=new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0);
 const uv=g.attributes.uv; for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*repeat*(x1-x0)/10,uv.getY(i)*repeat*(y1-y0)/10);
 g.translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);
 const ck=Math.floor((x0+x1)/96)+','+Math.floor((z0+z1)/96);
 const ng=new THREE.BufferGeometry();ng.setAttribute('position',g.attributes.position);ng.setAttribute('normal',g.attributes.normal);ng.setAttribute('uv',g.attributes.uv);ng.setIndex(g.index);
 const key=ck+'|'+mat.uuid+'|'+(shadow?1:0)+'|';
 if(!staticBuckets.has(key)) staticBuckets.set(key,{mat,geos:[],shadow,lod:'',ck,cs:48});
 staticBuckets.get(key).geos.push(ng);
}
const chunkMeshes=[];
function flushStatic(){
 for(const [k,b] of staticBuckets){
  const merged=mergeGeometries(b.geos,false); if(!merged) continue;
  merged.computeBoundingSphere();
  const m=new THREE.Mesh(merged,b.mat); const [ci,cj]=b.ck.split(',').map(Number); m.userData={lod:b.lod,ci,cj,cs:b.cs}; m.castShadow=b.shadow&&b.lod!=='lo'; m.receiveShadow=true; m.matrixAutoUpdate=false; m.updateMatrix();
  scene.add(m); chunkMeshes.push(m);
 }
 staticBuckets.clear();
}
function addCollider(x0,x1,z0,z1,y1=50,kind='w'){const c={x0:Math.min(x0,x1),x1:Math.max(x0,x1),z0:Math.min(z0,z1),z1:Math.max(z0,z1),y1,kind};colliders.push(c);return c;}
const _bb=new THREE.Box3();
function protoBox(name){ if(!PROTO[name].userData.box){PROTO[name].updateMatrixWorld(true);PROTO[name].userData.box=new THREE.Box3().setFromObject(PROTO[name]);} return PROTO[name].userData.box; }
function placeProp(name,x,z,ry=0,sc=1,col=true,y=GROUND_Y,shadow=true){
 const root=PROTO[name]; if(!root){console.warn('no prop',name);return;}
 addStatic(root,x,y,z,ry,sc,shadow,'prop');
 if(col){
  const b=protoBox(name); const c=Math.cos(ry),s=Math.sin(ry);
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(const px of [b.min.x,b.max.x])for(const pz of [b.min.z,b.max.z]){const wx=x+(px*c+pz*s)*sc,wz=z+(-px*s+pz*c)*sc;x0=Math.min(x0,wx);x1=Math.max(x1,wx);z0=Math.min(z0,wz);z1=Math.max(z1,wz);}
  // shrink a little so diagonal-ish objects aren't too fat
  const sh=Math.abs(Math.sin(2*ry))*0.18*Math.min(x1-x0,z1-z0);
  addCollider(x0+sh,x1-sh,z0+sh,z1-sh,y+b.max.y*sc,'p');
 }
}
// building facing normal n (0:+z,1:+x,2:-z,3:-x); facade centre at (fx,fz)
function placeBuilding(bi,fx,fz,face){
 const B=BUILD[bi]; const th=[0,Math.PI/2,Math.PI,-Math.PI/2][face];
 const c=Math.cos(th),s=Math.sin(th);
 const lx=(B.box.min.x+B.box.max.x)/2, lz=B.box.max.z;
 const x=fx-(lx*c+lz*s), z=fz-(-lx*s+lz*c);
 addStatic(B.root,x,0,z,th,1,true,'hi'); addImpostor(bi,x,z,th);
 let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
 for(const px of [B.box.min.x,B.box.max.x])for(const pz of [B.box.min.z,B.box.max.z]){const wx=x+(px*c+pz*s),wz=z+(-px*s+pz*c);x0=Math.min(x0,wx);x1=Math.max(x1,wx);z0=Math.min(z0,wz);z1=Math.max(z1,wz);}
 return {x0,x1,z0,z1};
}
function bWidth(bi){const b=BUILD[bi].box;return b.max.x-b.min.x;}

let fillerMat,paveMat,asphMat,dirtMat,parkMat;
function buildWorld(){
 makeTextures();
 paveMat=new THREE.MeshStandardMaterial({map:TEX.pave,roughness:.85,color:0x9a9a9a});TEX.pave.repeat.set(1,1);
 asphMat=new THREE.MeshStandardMaterial({map:TEX.asph,roughness:.6,color:0xaaaaaa});
 dirtMat=new THREE.MeshStandardMaterial({map:TEX.dirt,roughness:.95});
 parkMat=new THREE.MeshStandardMaterial({map:TEX.park,roughness:.6,color:0xaaaaaa});
 fillerMat=new THREE.MeshStandardMaterial({map:TEX.brick,roughness:.9,color:0x6a5a55});
 // ---- roads ----
 const T=n=>PROTO[n];
 const seg=(a,b)=>{const out=[];for(let v=a+8;v<b-4;v+=8)out.push(v);return out;};
 for(const rz of ROADS){ for(let i=0;i<3;i++){ for(const x of seg(ROADS[i],ROADS[i+1])){ addStatic(T(Math.random()<.2?'Street_Straight_Crack1':'Street_Straight'),x,0,rz,Math.PI/2,1,false);} } }
 for(const rx of ROADS){ for(let i=0;i<3;i++){ for(const z of seg(ROADS[i],ROADS[i+1])){ addStatic(T(Math.random()<.2?'Street_Straight_Crack1':'Street_Straight'),rx,0,z,0,1,false);} } }
 for(const ix of ROADS)for(const iz of ROADS){
  const ex=ix===48?-1:ix===192?1:0, ez=iz===48?-1:iz===192?1:0;
  if(ex&&ez){ const th=(ex<0&&ez<0)?0:(ex>0&&ez<0)?-Math.PI/2:(ex<0&&ez>0)?Math.PI/2:Math.PI; addStatic(T('Street_Turn'),ix,0,iz,th,1,false); }
  else if(ex||ez){ const th=ex>0?0:ez<0?Math.PI/2:ex<0?Math.PI:-Math.PI/2; addStatic(T('Street_T'),ix,0,iz,th,1,false); }
  else addStatic(T('Street_4Way'),ix,0,iz,0,1,false);
 }
 // ---- blocks ----
 const SPECIAL={'2,2':'base','3,1':'park','1,3':'junk'};
 for(let bi=0;bi<5;bi++)for(let bj=0;bj<5;bj++){
  const x0=bi===0?4:ROADS[bi-1]+4, x1=bi===4?236:ROADS[bi]-4;
  const z0=bj===0?4:ROADS[bj-1]+4, z1=bj===4?236:ROADS[bj]-4;
  const key=bi+','+bj; const inner=bi>0&&bi<4&&bj>0&&bj<4;
  const kind=SPECIAL[key]||(inner?'build':'outer'); blockKind[key]=kind;
  if(kind==='base'||kind==='park'||kind==='junk'){ specialBlock(kind,x0,x1,z0,z1); continue; }
  // ground
  addBoxStatic(x0,x1,z0,z1,0,0.11,paveMat,8,false);
  if(kind==='build'){
   addBoxStatic(x0+3,x1-3,z0+3,z1-3,0,11+Math.random()*4,fillerMat,3,true);
   for(const face of [0,2]){
    const fz=face===0?z1-0.9:z0+0.9; let combo=pick([[0,1],[1,0],[0,2],[2,0],[1,1],[1,2],[2,1]]);
    const total=combo.reduce((a,b)=>a+bWidth(b),0); let cur=x0+(x1-x0-total)/2;
    const order=face===0?combo:combo.slice().reverse();
    for(const b of order){ placeBuilding(b,cur+bWidth(b)/2,fz,face); cur+=bWidth(b); }
   }
   addCollider(x0+0.5,x1-0.5,z0+0.5,z1-0.5,40,'b');
   // sidewalk clutter on x-sides
   for(const sx of [x0+1.2,x1-1.2]){ if(Math.random()<.6) placeProp(pick(['TrashBag_1','TrashBag_2','Container_Green','Pallet']),sx,rnd(z0+8,z1-8),sx<x0+2?Math.PI/2:-Math.PI/2,1,false); }
  } else {
   // outer: face inward toward the playable area
   const faces=[]; if(bi===0)faces.push(1); if(bi===4)faces.push(3); if(bj===0)faces.push(0); if(bj===4)faces.push(2);
   if(faces.length===1){
    const f=faces[0]; const along=(f===1||f===3)?[z0,z1]:[x0,x1];
    const line=f===1?x1-0.9:f===3?x0+0.9:f===0?z1-0.9:z0+0.9;
    const combo=pick([[0,1],[1,0],[0,2],[2,0],[1,1]]); const total=combo.reduce((a,b)=>a+bWidth(b),0);
    let cur=along[0]+(along[1]-along[0]-total)/2;
    const order=(f===0||f===3)?combo:combo.slice().reverse();
    for(const b of order){ const c=cur+bWidth(b)/2; if(f===1||f===3)placeBuilding(b,line,c,f); else placeBuilding(b,c,line,f); cur+=bWidth(b); }
    addBoxStatic(x0+1,x1-1,z0+1,z1-1,0,13+Math.random()*5,fillerMat,3,false);
   } else {
    // corner: one building on the diagonal-ish + filler
    addBoxStatic(x0+1,x1-1,z0+1,z1-1,0,16,fillerMat,3,false);
    const f=faces[0]; const cx=bi===0?x1-0.9:x0+0.9; const cz=bj===0?z1-12:z0+12;
    placeBuilding(2,cx,cz,f===0||f===2?(bi===0?1:3):f);
   }
  }
 }
 // walls just outside playable bounds (invisible)
 addCollider(-50,MAPMIN,-50,300,99,'b');addCollider(MAPMAX,300,-50,300,99,'b');addCollider(-50,300,-50,MAPMIN,99,'b');addCollider(-50,300,MAPMAX,300,99,'b');
 // ---- street lamps / traffic lights / clutter ----
 const lampAt=(x,z,ry)=>{ placeProp('StreetLights',x,z,ry,1,false); const c=Math.cos(ry),s=Math.sin(ry); lampPos.push(new V3(x+2.55*s,6.35,z+2.55*c)); addCollider(x-.2,x+.2,z-.2,z+.2,7,'p'); };
 for(const r of ROADS){ for(let i=0;i<3;i++){ for(let v=ROADS[i]+14;v<ROADS[i+1]-8;v+=17){
  // along road z=r (runs in x): lamps on both sides
  if(r>48) lampAt(v,r-3.55,0); if(r<192) lampAt(v+8,r+3.55,Math.PI);
  if(r>48) lampAt(r-3.55,v+8,Math.PI/2); if(r<192) lampAt(r+3.55,v,-Math.PI/2);
 }}}
 // traffic lights at inner intersections
 for(const ix of [96,144])for(const iz of [96,144]){ placeProp('TrafficLight_1',ix-4.6,iz-4.6,0,1,true); placeProp('TrafficLight_1',ix+4.6,iz+4.6,Math.PI,1,true); }
 // hydrants, cones, bags
 for(let i=0;i<40;i++){ const r=pick(ROADS), v=rnd(52,188), side=pick([-4.6,4.6]); const along=Math.random()<.5;
  const x=along?v:r+side, z=along?r+side:v; if(x<MAPMIN+1||x>MAPMAX-1||z<MAPMIN+1||z>MAPMAX-1) continue;
  const nm=pick(['FireHydrant','TrashBag_1','TrashBag_2','TrafficCone_1','TrafficCone_2','CinderBlock','TrafficBarrier_2']); placeProp(nm,x,z,rnd(0,6),1,nm!=='TrashBag_1'&&nm!=='CinderBlock'); }
 // abandoned cars on roads
 const carNames=['Pickup','Sports','Truck'];
 const roadCar=(x,z,alongX,burn)=>{ const ry=(alongX?Math.PI/2:0)+(Math.random()<.5?Math.PI:0)+rnd(-.35,.35); const nm=pick(carNames); placeProp(nm,x,z,ry,1,true); if(burn) fireSpots.push({x,y:1.2,z}); };
 const carSpots=[[70,96,1],[118,48,1],[160,144,1],[96,70,0],[144,118,0],[192,120,0],[48,128,0],[84,192,1],[130,192,1],[144,170,0],[176,96,1],[66,144,1],[96,160,0],[48,74,0],[110,144,1],[192,74,0]];
 carSpots.forEach(([a,b,ax],i)=>{ const o=rnd(-2.2,2.2); roadCar(ax?a:a+o,ax?b+o:b,ax,i%5===0); });
 // explosive barrels
 const barrelSpots=[[99,60],[147,104],[92.6,120],[147,152],[60,99],[190,130],[120,92.8],[99.2,180]];
 for(const [x,z] of barrelSpots){ addBarrel(x,z); }
 flushStatic();
 makeLampFX();
 buildGrid();
}
function addBarrel(x,z){
 const o=PROTO.Barrel.clone(true); o.position.set(x,GROUND_Y,z); o.rotation.y=rnd(0,6); o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;m.material=barrelMat;}}); scene.add(o);
 const c=addCollider(x-.38,x+.38,z-.38,z+.38,1.2,'p');
 barrels.push({obj:o,pos:new V3(x,0.6,z),hp:20,col:c,alive:true});
}
let barrelMat;

function specialBlock(kind,x0,x1,z0,z1){
 const cx=(x0+x1)/2,cz=(z0+z1)/2;
 if(kind==='base'){
  addBoxStatic(x0,x1,z0,z1,0,0.11,asphMat,6,false);
  // perimeter containers with 4 gates (gap 7m centred)
  const cont=(x,z,ry,nm)=>placeProp(nm||pick(['Container_Green','Container_Red']),x,z,ry,1,true);
  for(const side of [0,1,2,3]){
   for(const off of [-14.6,-8.7,8.7,14.6]){
    if(side===0) cont(cx+off,z0+1.6,0); if(side===1) cont(cx+off,z1-1.6,0);
    if(side===2) cont(x0+1.6,cz+off,Math.PI/2); if(side===3) cont(x1-1.6,cz+off,Math.PI/2);
   }
  }
  // sandbag-ish barriers at gates
  for(const [gx,gz,ry] of [[cx,z0+6,0],[cx,z1-6,0],[x0+6,cz,Math.PI/2],[x1-6,cz,Math.PI/2]]){
   const c=Math.cos(ry),s=Math.sin(ry); for(const o of [-2.6,2.6]) placeProp('TrafficBarrier_1',gx+o*c,gz-o*s,ry,1,true);
  }
  placeProp('WaterTower',x1-7,z1-7,0.3,1,true);
  placeProp('Truck_Armored',x0+8,z0+11,0.2,1,true);
  placeProp('Pickup',x1-9,z0+9,-0.6,1,true);
  for(const [px,pz] of [[x0+6,z1-8],[x0+9,z1-6],[x1-12,z0+16]]){placeProp('Pallet',px,pz,rnd(0,3),1,false);placeProp('Chest',px,pz,rnd(0,3),1.1,true,GROUND_Y+0.14);}
  placeProp('Wheels_Stack',x0+5,cz+5,0,1,true); placeProp('Pipes',cx+10,cz-10,0.4,1,true); placeProp('Couch',cx-12,cz+12,0.9,1,true);
  // helipad
  const hp=new THREE.Mesh(new THREE.PlaneGeometry(14,14),new THREE.MeshStandardMaterial({map:TEX.heli,color:0x8a8a80,transparent:true,roughness:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  hp.rotation.x=-Math.PI/2; hp.position.set(cx,0.12,cz+2); hp.receiveShadow=true; scene.add(hp);
  for(const [lx,lz] of [[x0+4,z0+4],[x1-4,z0+4],[x0+4,z1-4]]) { placeProp('StreetLights',lx,lz,Math.atan2(cx-lx,cz-lz),1,false); const ry=Math.atan2(cx-lx,cz-lz); lampPos.push(new V3(lx+2.55*Math.sin(ry),6.35,lz+2.55*Math.cos(ry))); addCollider(lx-.2,lx+.2,lz-.2,lz+.2,7,'p'); }
 } else if(kind==='park'){
  addBoxStatic(x0,x1,z0,z1,0,0.11,parkMat,1,false);
  const names=['Pickup','Sports','Truck','Pickup','Sports'];
  for(let r=0;r<3;r++)for(let i=0;i<5;i++){ if(Math.random()<.3) continue; const x=x0+5+i*7.6+rnd(-.5,.5), z=z0+7+r*13; if(Math.abs(x-cx)<5&&Math.abs(z-cz)<5) continue; placeProp(pick(names),x,z,(Math.random()<.5?0:Math.PI)+rnd(-.25,.25),1,true); if(Math.random()<.12) fireSpots.push({x,y:1.2,z}); }
  for(let i=0;i<10;i++) placeProp(pick(['TrafficCone_1','TrafficCone_2','TrafficBarrier_2']),rnd(x0+2,x1-2),rnd(z0+2,z1-2),rnd(0,6),1,false);
  placeProp('TownSign',x0+3,z1-2,Math.PI,1,true);
 } else if(kind==='junk'){
  addBoxStatic(x0,x1,z0,z1,0,0.11,dirtMat,5,false);
  for(let i=0;i<9;i++){ const x=rnd(x0+5,x1-5), z=rnd(z0+5,z1-5); if(Math.hypot(x-cx,z-cz)<7) continue; const ry=pick([0,Math.PI/2])+rnd(-.2,.2); const nm=pick(['Container_Green','Container_Red']); placeProp(nm,x,z,ry,1,true); if(Math.random()<.35) addStatic(PROTO[pick(['Container_Green','Container_Red'])],x,2.64,z,ry+rnd(-.1,.1),1,true); }
  for(let i=0;i<22;i++){ const nm=pick(['Wheels_Stack','Pallet','Pallet_Broken','Couch','Pipes','TrashBag_2','CinderBlock','TrashBag_1']); placeProp(nm,rnd(x0+2,x1-2),rnd(z0+2,z1-2),rnd(0,6),1,['Wheels_Stack','Couch','Pipes'].includes(nm)); }
  fireSpots.push({x:cx+4,y:.5,z:cz-6});
 }
}

// ---------------- lamp glows & light pools ----------------
let lampGlow;
function makeLampFX(){
 const n=lampPos.length;
 const pos=new Float32Array(n*3); lampPos.forEach((p,i)=>{pos[i*3]=p.x;pos[i*3+1]=p.y-.12;pos[i*3+2]=p.z;});
 const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 lampGlow=new THREE.Points(g,new THREE.PointsMaterial({map:TEX.glow,color:0xffc488,size:3.2,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:true}));
 scene.add(lampGlow);
 const pg=new THREE.PlaneGeometry(9,9); pg.rotateX(-Math.PI/2);
 const pools=new THREE.InstancedMesh(pg,new THREE.MeshBasicMaterial({map:TEX.pool,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4}),n);
 const m=new THREE.Matrix4(); lampPos.forEach((p,i)=>{m.makeTranslation(p.x,0.14,p.z);pools.setMatrixAt(i,m);}); pools.frustumCulled=false; scene.add(pools);
 // light cones (volumetric fake)
 const cg=new THREE.ConeGeometry(2.6,6.2,16,1,true); cg.translate(0,-3.1,0);
 const cm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:`varying float vY;varying vec3 vN;varying vec3 vV;void main(){vY=position.y;vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vY;varying vec3 vN;varying vec3 vV;void main(){float f=pow(abs(dot(vN,vV)),1.6);float a=smoothstep(-6.2,0.,vY)*.075*f;gl_FragColor=vec4(1.,.75,.45,a);}`});
 const cones=new THREE.InstancedMesh(cg,cm,n); lampPos.forEach((p,i)=>{m.makeTranslation(p.x,p.y,p.z);cones.setMatrixAt(i,m);}); cones.frustumCulled=false;
 if(SET.gfx>0) scene.add(cones);
}

// ---------------- collision helpers ----------------
function resolveCircle(p,r,ignoreLow=false){
 for(const c of colliders){
  if(p.x+r<c.x0||p.x-r>c.x1||p.z+r<c.z0||p.z-r>c.z1) continue;
  if(ignoreLow&&c.y1<0.5) continue;
  const nx=clamp(p.x,c.x0,c.x1), nz=clamp(p.z,c.z0,c.z1);
  let dx=p.x-nx, dz=p.z-nz; const d2=dx*dx+dz*dz;
  if(d2>r*r) continue;
  if(d2<1e-6){ // inside: push out shortest axis
   const l=p.x-c.x0, rr=c.x1-p.x, t=p.z-c.z0, b=c.z1-p.z; const m=Math.min(l,rr,t,b);
   if(m===l)p.x=c.x0-r; else if(m===rr)p.x=c.x1+r; else if(m===t)p.z=c.z0-r; else p.z=c.z1+r;
  } else { const d=Math.sqrt(d2); p.x=nx+dx/d*r; p.z=nz+dz/d*r; }
 }
}
// ray vs world boxes; returns distance or Infinity
function rayWorld(o,d,maxD){
 let best=maxD;
 for(const c of colliders){
  if(c.kind==='x') continue;
  let tmin=0,tmax=best;
  // x
  if(Math.abs(d.x)<1e-8){ if(o.x<c.x0||o.x>c.x1) continue; } else { let t1=(c.x0-o.x)/d.x,t2=(c.x1-o.x)/d.x; if(t1>t2){const q=t1;t1=t2;t2=q;} tmin=Math.max(tmin,t1); tmax=Math.min(tmax,t2); if(tmin>tmax) continue; }
  if(Math.abs(d.y)<1e-8){ if(o.y<0||o.y>c.y1) continue; } else { let t1=(0-o.y)/d.y,t2=(c.y1-o.y)/d.y; if(t1>t2){const q=t1;t1=t2;t2=q;} tmin=Math.max(tmin,t1); tmax=Math.min(tmax,t2); if(tmin>tmax) continue; }
  if(Math.abs(d.z)<1e-8){ if(o.z<c.z0||o.z>c.z1) continue; } else { let t1=(c.z0-o.z)/d.z,t2=(c.z1-o.z)/d.z; if(t1>t2){const q=t1;t1=t2;t2=q;} tmin=Math.max(tmin,t1); tmax=Math.min(tmax,t2); if(tmin>tmax) continue; }
  if(tmin<best) best=tmin;
 }
 if(d.y<-1e-6){ const tg=(GROUND_Y-o.y)/d.y; if(tg>0&&tg<best) best=tg; }
 return best;
}
function losClear(a,b){ // 2D-ish line of sight at chest height
 const d=new V3(b.x-a.x,0,b.z-a.z); const L=d.length(); if(L<.01) return true; d.divideScalar(L);
 const o=new V3(a.x,1.3,a.z); for(const c of colliders){ if(c.y1<1.4||c.kind==='x') continue;
  let tmin=0,tmax=L;
  if(Math.abs(d.x)<1e-8){ if(o.x<c.x0||o.x>c.x1) continue; } else { let t1=(c.x0-o.x)/d.x,t2=(c.x1-o.x)/d.x; if(t1>t2){const q=t1;t1=t2;t2=q;} tmin=Math.max(tmin,t1); tmax=Math.min(tmax,t2); if(tmin>tmax) continue; }
  if(Math.abs(d.z)<1e-8){ if(o.z<c.z0||o.z>c.z1) continue; } else { let t1=(c.z0-o.z)/d.z,t2=(c.z1-o.z)/d.z; if(t1>t2){const q=t1;t1=t2;t2=q;} tmin=Math.max(tmin,t1); tmax=Math.min(tmax,t2); if(tmin>tmax) continue; }
  return false; }
 return true;
}

// ---------------- navigation flow field ----------------
const CELL=1.5, GX0=MAPMIN, GN=Math.ceil((MAPMAX-MAPMIN)/CELL);
const blocked=new Uint8Array(GN*GN);
const flow=new Uint16Array(GN*GN);
const bfsQ=new Int32Array(GN*GN);
function buildGrid(){
 for(let j=0;j<GN;j++)for(let i=0;i<GN;i++){
  const x=GX0+(i+.5)*CELL, z=GX0+(j+.5)*CELL; let b=0;
  for(const c of colliders){ if(c.y1<0.45) continue; if(x>c.x0-.45&&x<c.x1+.45&&z>c.z0-.45&&z<c.z1+.45){b=1;break;} }
  blocked[j*GN+i]=b;
 }
}
const cellOf=(x,z)=>{const i=clamp(Math.floor((x-GX0)/CELL),0,GN-1),j=clamp(Math.floor((z-GX0)/CELL),0,GN-1);return j*GN+i;};
function computeFlow(tx,tz){
 flow.fill(65535); let s=cellOf(tx,tz);
 if(blocked[s]){ // find nearest open
  const si=s%GN,sj=(s/GN)|0; outer:for(let r=1;r<6;r++)for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){const i=si+di,j=sj+dj;if(i<0||j<0||i>=GN||j>=GN)continue;if(!blocked[j*GN+i]){s=j*GN+i;break outer;}}
 }
 let h=0,t=0; bfsQ[t++]=s; flow[s]=0;
 while(h<t){ const c=bfsQ[h++]; const ci=c%GN,cj=(c/GN)|0, cd=flow[c];
  for(let k=0;k<8;k++){ const di=[1,-1,0,0,1,1,-1,-1][k], dj=[0,0,1,-1,1,-1,1,-1][k]; const i=ci+di,j=cj+dj; if(i<0||j<0||i>=GN||j>=GN) continue; const n=j*GN+i; if(blocked[n]||flow[n]!==65535) continue;
   if(k>=4&&(blocked[cj*GN+i]||blocked[j*GN+ci])) continue; flow[n]=cd+(k>=4?3:2); bfsQ[t++]=n; } }
}
const _fd=new V3();
function flowDir(x,z){
 const c=cellOf(x,z); const ci=c%GN,cj=(c/GN)|0; let best=flow[c],bi=-1,bj=-1;
 for(let k=0;k<8;k++){ const di=[1,-1,0,0,1,1,-1,-1][k], dj=[0,0,1,-1,1,-1,1,-1][k]; const i=ci+di,j=cj+dj; if(i<0||j<0||i>=GN||j>=GN) continue; const v=flow[j*GN+i]; if(v<best){best=v;bi=i;bj=j;} }
 if(bi<0) return null;
 _fd.set(GX0+(bi+.5)*CELL-x,0,GX0+(bj+.5)*CELL-z).normalize(); return _fd;
}
function randomOpenNear(x,z,minD,maxD,avoidView){
 for(let tries=0;tries<40;tries++){
  const a=Math.random()*Math.PI*2, d=rnd(minD,maxD); const px=x+Math.cos(a)*d, pz=z+Math.sin(a)*d;
  if(px<MAPMIN+1||px>MAPMAX-1||pz<MAPMIN+1||pz>MAPMAX-1) continue;
  if(blocked[cellOf(px,pz)]) continue;
  if(avoidView&&tries<30){ const fx=-Math.sin(camYaw), fz=-Math.cos(camYaw); const dx=px-x,dz=pz-z; const dot=(dx*fx+dz*fz)/d; if(dot>0.45&&losClear({x,z},{x:px,z:pz})) continue; }
  return new V3(px,GROUND_Y,pz);
 }
 return null;
}

// ---------------- building impostors (far LOD) ----------------
let impMat=null; const impGeo=[];
function bakeImpostors(){
 const S=512, rt=new THREE.WebGLRenderTarget(2048,2048,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});
 rt.texture.colorSpace=THREE.SRGBColorSpace; rt.texture.anisotropy=4;
 const bs=new THREE.Scene(); bs.environment=envTex;
 bs.add(new THREE.HemisphereLight(0x5d6e8c,0x18120c,0.75)); const dl=new THREE.DirectionalLight(0xa8bce0,1.1); dl.position.set(-30,60,40); bs.add(dl);
 const fl=new THREE.DirectionalLight(0xffc890,.35); fl.position.set(10,2,30); bs.add(fl);
 const cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,200);
 const prevRT=renderer.getRenderTarget(); const prevCol=new THREE.Color(); renderer.getClearColor(prevCol); const prevA=renderer.getClearAlpha();
 renderer.setRenderTarget(rt); renderer.setClearColor(0x0b0e12,1); renderer.clear();
 const FACES=[[new V3(0,0,1),new V3(1,0,0),new V3(0,1,0)],[new V3(0,0,-1),new V3(-1,0,0),new V3(0,1,0)],[new V3(1,0,0),new V3(0,0,-1),new V3(0,1,0)],[new V3(-1,0,0),new V3(0,0,1),new V3(0,1,0)],[new V3(0,1,0),new V3(1,0,0),new V3(0,0,-1)]];
 let tile=0;
 BUILD.forEach((B,bi)=>{
  bs.add(B.root); B.root.updateMatrixWorld(true);
  const b=B.box, c=b.getCenter(new V3()), e=b.getSize(new V3()).multiplyScalar(.5);
  const pos=[],uv=[],nor=[],idx=[];
  for(const [N,R,U] of FACES){
   const a=Math.abs(R.x)*e.x+Math.abs(R.y)*e.y+Math.abs(R.z)*e.z, bb=Math.abs(U.x)*e.x+Math.abs(U.y)*e.y+Math.abs(U.z)*e.z, hn=Math.abs(N.x)*e.x+Math.abs(N.y)*e.y+Math.abs(N.z)*e.z;
   const C=c.clone().addScaledVector(N,hn);
   const tx=tile%4, ty=(tile/4)|0; tile++;
   cam.left=-a;cam.right=a;cam.top=bb;cam.bottom=-bb;cam.near=.1;cam.far=hn*2+80; cam.position.copy(C).addScaledVector(N,40); cam.up.copy(U); cam.lookAt(C); cam.updateProjectionMatrix();
   rt.viewport.set(tx*S,ty*S,S,S); rt.scissor.set(tx*S,ty*S,S,S); rt.scissorTest=true; renderer.setRenderTarget(rt); renderer.render(bs,cam);
   const base=pos.length/3; const uv0=(tx+.004)/4,uv1=(tx+.996)/4,v0=(ty+.004)/4,v1=(ty+.996)/4;
   for(const [sa,sb,u,v] of [[-1,-1,uv0,v0],[1,-1,uv1,v0],[1,1,uv1,v1],[-1,1,uv0,v1]]){ const p=C.clone().addScaledVector(R,sa*a).addScaledVector(U,sb*bb); pos.push(p.x,p.y,p.z); uv.push(u,v); nor.push(N.x,N.y,N.z); }
   idx.push(base,base+1,base+2,base,base+2,base+3);
  }
  bs.remove(B.root);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); impGeo[bi]=g;
 });
 rt.scissorTest=false; renderer.setRenderTarget(prevRT); renderer.setClearColor(prevCol,prevA);
 impMat=new THREE.MeshBasicMaterial({map:rt.texture,fog:true});
}
function addImpostor(bi,x,z,th){
 const g=impGeo[bi].clone(); g.applyMatrix4(new THREE.Matrix4().compose(new V3(x,0,z),new THREE.Quaternion().setFromAxisAngle(new V3(0,1,0),th),new V3(1,1,1)));
 const ck=Math.floor(x/24)+','+Math.floor(z/24); const key=ck+'|imp|0|lo';
 if(!staticBuckets.has(key)) staticBuckets.set(key,{mat:impMat,geos:[],shadow:false,lod:'lo',ck,cs:24});
 staticBuckets.get(key).geos.push(g);
}
// ---------------- extra detail: puddles, police cars, skyline smoke ----------------
const police=[]; const skyFires=[];
function addDetails(){
 // puddles
 const pg=new THREE.CircleGeometry(1,20); pg.rotateX(-Math.PI/2);
 const pm=new THREE.MeshStandardMaterial({color:0x0c0f13,roughness:.04,metalness:.1,transparent:true,opacity:.72,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,envMapIntensity:.15});
 const N=60, pud=new THREE.InstancedMesh(pg,pm,N); let k=0;
 for(let t=0;t<200&&k<N;t++){ const r=pick(ROADS), v=rnd(50,190), o=rnd(-2.8,2.8); const x=Math.random()<.5?v:r+o, z=x===v?r+o:v; if(x<MAPMIN+2||x>MAPMAX-2||z<MAPMIN+2||z>MAPMAX-2) continue;
  _m.compose(_p.set(x,GROUND_Y+.025,z),_q.setFromAxisAngle(_s.set(0,1,0),rnd(0,6)),new V3(rnd(.8,2.6),1,rnd(.6,1.6))); pud.setMatrixAt(k++,_m); }
 pud.count=k; pud.receiveShadow=true; scene.add(pud);
 // police cars with light bars
 const spr=c=>{ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color:c,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true})); s.scale.set(1.6,1.6,1.6); scene.add(s); return s; };
 for(const [x,z,ax] of [[152,94.6,1],[97.6,130,0],[70,145.4,1],[142.4,64,0]]){
  const ry=(ax?Math.PI/2:0)+rnd(-.3,.3); placeProp('Sports',x,z,ry,1,true);
  const c=Math.cos(ry),sn=Math.sin(ry); const rx=c,rz=-sn; // car right vector
  const r=spr(0xff2020), b=spr(0x2050ff); r.position.set(x+rx*.4,GROUND_Y+1.95,z+rz*.4); b.position.set(x-rx*.4,GROUND_Y+1.95,z-rz*.4);
  const gl=new THREE.Mesh(new THREE.PlaneGeometry(9,9).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:TEX.glow,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:0xff2020,opacity:.35})); gl.position.set(x,GROUND_Y+.06,z); scene.add(gl);
  police.push({r,b,gl,ph:rnd(0,6)});
 }
 // distant burning buildings on the skyline
 for(const [x,z] of [[22,118],[222,82],[128,222],[30,30],[214,206]]){ skyFires.push({x,z}); const s=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color:0xff6a20,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,fog:false,opacity:.55})); s.position.set(x,18,z); s.scale.set(40,26,1); scene.add(s); }
}
function updateDetails(dt,t){
 for(const p of police){ const f=Math.floor((t+p.ph)*6)%4; const red=f<2; p.r.material.opacity=red&&f%2===0?1:.08; p.b.material.opacity=!red&&f%2===0?1:.08; p.gl.material.color.set(red?0xff2020:0x2050ff); p.gl.material.opacity=f%2===0?.4:.05; }
 for(const f of skyFires){ if(Math.random()<dt*2.2) pNorm.emit(f.x+rnd(-6,6),rnd(16,24),f.z+rnd(-6,6),rnd(.5,1.5),rnd(2,3.5),rnd(-.5,.5),rnd(12,18),10,34,.06,.055,.05,.55,-.05,.05);
  if(Math.random()<dt*3) pAdd.emit(f.x+rnd(-6,6),rnd(14,20),f.z+rnd(-6,6),0,rnd(1,2),0,rnd(1,2),rnd(5,9),2,1,.45,.15,.5,0,0); }
}
// low-end: swap PBR for Lambert
function lambertize(root){
 const cache=lambertize.c||(lambertize.c=new Map());
 root.traverse(o=>{ if(!o.isMesh||!o.material) return; const conv=m=>{ if(!m.isMeshStandardMaterial) return m; if(cache.has(m.uuid)) return cache.get(m.uuid);
   const l=new THREE.MeshLambertMaterial({map:m.map,color:m.color,emissive:m.emissive,emissiveMap:m.emissiveMap,emissiveIntensity:m.emissiveIntensity,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,side:m.side,polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,alphaTest:m.alphaTest});
   l.name=m.name; cache.set(m.uuid,l); return l; };
  o.material=Array.isArray(o.material)?o.material.map(conv):conv(o.material); });
}
