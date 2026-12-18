import * as THREE from 'three';
/* Realistic 3D from the plan: walls with doors and windows, textured floors, furniture placed by room type,
   sky lighting with soft sun shadows. Two modes: orbit around the model, or walk inside it at eye height. */
const FH=3.2,WH=3.0,T=0.15,EYE=1.6,RAD=0.22;
const OUT=/porch|terrace|balcony|loading|parking|garden|sit-?out|courtyard/i;
const HUB=/living|lounge|hall|corridor|passage|lobby|foyer|entrance|dining|workspace|showroom|waiting|reception/i;
const WET=/bath|toilet|wc|powder|dress/i;
const isOut=r=>OUT.test(r.n);

/* ---------- procedural textures ---------- */
function rnd(s){return()=>(s=(s*16807)%2147483647)/2147483647}
function ctex(px,draw,enc=true){const c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d');draw(g,px);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(enc)t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return t}
function speck(g,n,px,cols,r0,r1,R){for(let i=0;i<n;i++){g.fillStyle=cols[(R()*cols.length)|0];g.globalAlpha=.25+R()*.6;g.beginPath();g.arc(R()*px,R()*px,r0+R()*(r1-r0),0,7);g.fill()}g.globalAlpha=1}
const TEX={};
function textures(){if(TEX.wood)return TEX;
 TEX.wood=ctex(1024,(g,p)=>{const R=rnd(7),rows=8,h=p/rows;for(let i=0;i<rows;i++){let x=-R()*p;while(x<p){const w=p*(.45+R()*.5),t=R();const c=`hsl(${24+t*8},${38+t*14}%,${40+t*12}%)`;g.fillStyle=c;g.fillRect(x,i*h,w,h);
   for(let k=0;k<28;k++){g.strokeStyle=`rgba(${60+R()*30},${30+R()*20},10,${.08+R()*.12})`;g.lineWidth=.6+R()*1.8;g.beginPath();const yy=i*h+R()*h;g.moveTo(x,yy);g.bezierCurveTo(x+w*.3,yy+(R()-.5)*8,x+w*.6,yy+(R()-.5)*8,x+w,yy+(R()-.5)*6);g.stroke()}
   g.fillStyle='rgba(30,16,8,.55)';g.fillRect(x,i*h,2,h);x+=w}g.fillStyle='rgba(30,16,8,.5)';g.fillRect(0,i*h,p,2)}});
 TEX.tile=ctex(1024,(g,p)=>{const R=rnd(11),n=4,s=p/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const t=R();g.fillStyle=`hsl(36,${14+t*6}%,${86+t*4}%)`;g.fillRect(i*s,j*s,s,s);speck(g,40,s,['#cbbfae','#e9e2d6','#b9ab98'],.5,2.5,R);}
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){g.save();g.translate(i*s,j*s);g.globalAlpha=.25;speck(g,60,s,['#d8cdbd','#c8bba8'],1,4,R);g.restore()}g.fillStyle='#bdb3a5';for(let i=0;i<=n;i++){g.fillRect(i*s-2,0,4,p);g.fillRect(0,i*s-2,p,4)}});
 TEX.stone=ctex(1024,(g,p)=>{const R=rnd(5);g.fillStyle='#E9E2D7';g.fillRect(0,0,p,p);speck(g,5200,p,['#c9542e','#8d8578','#3b3a36','#d4c7b3','#b59a7a','#ffffff'],.8,3.2,R);g.fillStyle='rgba(150,140,125,.35)';for(let i=0;i<=2;i++){g.fillRect(i*p/2-1,0,2,p);g.fillRect(0,i*p/2-1,p,2)}});
 TEX.deck=ctex(512,(g,p)=>{const R=rnd(3),n=6,h=p/n;for(let i=0;i<n;i++){g.fillStyle=`hsl(${20+R()*6},${28+R()*8}%,${34+R()*10}%)`;g.fillRect(0,i*h,p,h-6);g.fillStyle='#2a1f18';g.fillRect(0,i*h+h-6,p,6)}});
 TEX.grass=ctex(512,(g,p)=>{const R=rnd(9);g.fillStyle='#5f7a43';g.fillRect(0,0,p,p);speck(g,9000,p,['#6e8a4c','#556e3b','#7d955a','#4b6334','#8aa064'],.6,2.4,R)});
 TEX.pave=ctex(512,(g,p)=>{const R=rnd(13),n=4,s=p/n;for(let i=0;i<n;i++)for(let j=0;j<n*2;j++){const o=(j%2)*s/2;g.fillStyle=`hsl(30,${8+R()*6}%,${62+R()*10}%)`;g.fillRect(i*s+o,j*s/2,s-4,s/2-4);g.fillRect(i*s+o-p,j*s/2,s-4,s/2-4)}});
 TEX.plaster=ctex(256,(g,p)=>{const R=rnd(17);g.fillStyle='#ffffff';g.fillRect(0,0,p,p);for(let i=0;i<2500;i++){const v=225+R()*30|0;g.fillStyle=`rgba(${v},${v-4},${v-10},.35)`;g.fillRect(R()*p,R()*p,1+R()*3,1+R()*3)}});
 TEX.fabric=ctex(128,(g,p)=>{g.fillStyle='#fff';g.fillRect(0,0,p,p);g.strokeStyle='rgba(0,0,0,.07)';for(let i=0;i<p;i+=3){g.beginPath();g.moveTo(i,0);g.lineTo(i,p);g.stroke();g.beginPath();g.moveTo(0,i);g.lineTo(p,i);g.stroke()}});
 return TEX}
function floorKind(r){const n=r.n;if(isOut(r))return /porch|parking|loading|garden|courtyard/i.test(n)?'pave':'deck';if(/bath|toilet|wc|powder|kitchen|pantry|store|utility/i.test(n))return 'tile';if(/showroom|shop|reception|waiting|clinic|pharmacy|procedure|consult|lobby|billing|entrance|foyer/i.test(n))return 'stone';return 'wood'}
const FSCALE={wood:2.4,tile:2.4,stone:3,deck:1.2,pave:2.4,grass:4};

function mount(el,o={}){
 let R;try{R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});if(!R.getContext())throw 0}catch(e){return null}
 const X=textures();
 R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.66;
 R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
 el.appendChild(R.domElement);const cv=R.domElement;cv.tabIndex=0;cv.setAttribute('role','application');cv.setAttribute('aria-label','3D model of the plan. In walk mode use W A S D or the arrow keys to walk and drag to look around.');
 /* sky */
 const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color('#7FA6CF')},mid:{value:new THREE.Color('#CFDCE6')},bot:{value:new THREE.Color('#F2E6D8')},sun:{value:new THREE.Vector3(-.5,.62,.6).normalize()}},
  vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top,mid,bot,sun;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>0.?mix(mid,top,pow(clamp(h,0.,1.),.55)):bot;c=mix(bot,c,smoothstep(-.02,.12,h));float s=max(dot(vP,sun),0.);c+=vec3(1.,.86,.66)*(pow(s,600.)*3.+pow(s,8.)*.18);gl_FragColor=vec4(c,1.);}'});
 const sky=new THREE.Mesh(new THREE.SphereGeometry(400,32,16),skyMat);
 const eq=ctex(256,(g,p)=>{const gr=g.createLinearGradient(0,0,0,p);gr.addColorStop(0,'#6F98C4');gr.addColorStop(.45,'#D5E0E8');gr.addColorStop(.5,'#F2E6D8');gr.addColorStop(.52,'#8F8A6E');gr.addColorStop(1,'#6E7B52');g.fillStyle=gr;g.fillRect(0,0,p,p);const sg=g.createRadialGradient(p*.62,p*.2,0,p*.62,p*.2,p*.12);sg.addColorStop(0,'rgba(255,245,225,1)');sg.addColorStop(1,'rgba(255,245,225,0)');g.fillStyle=sg;g.fillRect(0,0,p,p)});eq.mapping=THREE.EquirectangularReflectionMapping;
 const pm=new THREE.PMREMGenerator(R);let env=null;try{env=pm.fromEquirectangular(eq).texture}catch(e){}pm.dispose();
 const sc=new THREE.Scene();sc.environment=env;sc.add(sky);sc.fog=new THREE.Fog('#E9E2D8',60,260);
 const hemi=new THREE.HemisphereLight('#dfe9f3','#8a7a62',.25);sc.add(hemi);
 const sun=new THREE.DirectionalLight('#ffe8cc',2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;sun.shadow.radius=3;sc.add(sun,sun.target);
 const plights=[];for(let i=0;i<6;i++){const l=new THREE.PointLight('#ffd9ad',0,8,2);sc.add(l);plights.push(l)}
 const cam=new THREE.PerspectiveCamera(35,1,.05,900);
 const hlM=new THREE.MeshBasicMaterial({color:'#1F3BE8',transparent:true,opacity:.3,depthWrite:false}),hvM=new THREE.MeshBasicMaterial({color:'#7C8598',transparent:true,opacity:.18,depthWrite:false});
 const hl=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),hlM),hv=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),hvM);hl.visible=hv.visible=false;hl.renderOrder=hv.renderOrder=2;sc.add(hl,hv);
 const olM=new THREE.MeshBasicMaterial({color:'#1F3BE8',transparent:true,opacity:.95,depthWrite:false}),ring=new THREE.Group();for(let i=0;i<4;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),olM);b.renderOrder=3;ring.add(b)}ring.visible=false;sc.add(ring);
 let hour=o.hour??15,night=0,envOK=true,ctr=new THREE.Vector3(),goalT=null,sel=null,lastAct=performance.now(),seen=true,plotKey='';
 const CS=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),t),sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
 function setTime(hh){hour=hh;const k=(hh-6)/12,elv=Math.sin(Math.PI*Math.max(0,k)),az=Math.PI*Math.min(1.15,Math.max(-.15,k));
  night=sm(.08,-.12,elv)*(hh<6.5||hh>17.5?1:0);const gold=(1-sm(.05,.45,elv))*(1-night);
  const dir=new THREE.Vector3(-Math.cos(az),Math.max(.06,elv)*1.1,.45).normalize();
  sun.position.copy(ctr).addScaledVector(dir,48);sun.target.position.copy(ctr);sun.intensity=2.7*sm(0,.25,elv)*(1-night)+.12*night;sun.color.copy(CS('#ffe8cc','#ff7432',gold)).lerp(new THREE.Color('#9fb2ff'),night);
  const U=skyMat.uniforms;U.top.value.copy(CS(CS('#7FA6CF','#5B6CB2',gold),'#070B26',night));U.mid.value.copy(CS(CS('#CFDCE6','#F5A97E',gold),'#141B47',night));U.bot.value.copy(CS(CS('#F2E6D8','#F8CDA8',gold),'#1D2246',night));U.sun.value.copy(dir);
  sc.fog.color.copy(U.bot.value);hemi.intensity=.25*(1-night)+.18*night;hemi.color.copy(CS(CS('#dfe9f3','#ffc29a',gold),'#4a5a9a',night));
  sc.environment=envOK&&night<.5?env:null;R.toneMappingExposure=.66+night*.1+gold*.06;
  MAT.glass.emissive=new THREE.Color('#ffb56b');MAT.glass.emissiveIntensity=night*1.4;MAT.glass.opacity=.28+night*.45;
  const tl=ui&&ui.querySelector('.p3time span');if(tl)tl.textContent=String(Math.floor(hh)).padStart(2,'0')+':'+String(Math.round((hh%1)*60)).padStart(2,'0');
  lightsUpdate();dirty=true}
 /* materials */
 const M=(c,r=.8,m=0,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,envMapIntensity:m>.5?1.1:.4,...o});
 const tex=(t,c='#fff',r=.7)=>M(c,r,0,{map:t});
 const MAT={wall:M('#E6DACA',.95,0,{map:X.plaster}),skirt:M('#5B4A3C',.6),frame:M('#3B3630',.5,.2),door:M('#7A5236',.55),glass:M('#BFD6E0',.05,.2,{transparent:true,opacity:.28,depthWrite:false,envMapIntensity:1.6}),
  ceil:M('#F7F4EF',.95,0,{emissive:'#6b625a',emissiveIntensity:.35}),slab:M('#D9D2C6',.9),plinth:M('#C9BFB1',.9),
  wood:tex(X.wood,'#fff',.55),tile:tex(X.tile,'#fff',.35),stone:tex(X.stone,'#fff',.3),deck:tex(X.deck,'#fff',.8),pave:tex(X.pave,'#fff',.9),grass:tex(X.grass,'#8f9c78',1),
  oak:M('#9C6B45',.6),walnut:M('#5E3D29',.55),white:M('#F3F1EC',.4),ceramic:M('#FAFAF8',.15),black:M('#1F1E1D',.4),steel:M('#C9CCCF',.28,.85),brass:M('#B88A4A',.3,.9),
  sofa:M('#3D4656',.9,0,{map:X.fabric}),beige:M('#D8CBB8',.95,0,{map:X.fabric}),linen:M('#F2EEE7',.9,0,{map:X.fabric}),grey:M('#6F6A64',.9,0,{map:X.fabric}),rug:M('#D7C6AE',1,0,{map:X.fabric}),
  marble:M('#EDE8E1',.18),counter:M('#E7E1D7',.25),cab:M('#E9E1D3',.5),leaf:M('#355A29',.9),pot:M('#8A8F99',.8),trunk:M('#5B4434',.9),car:M('#1F3BE8',.25,.6),tyre:M('#1b1b1b',.9),screen:M('#0d0f12',.15,.3),box:M('#C8A27A',.9),boundary:M('#E3D9CB',.9)};
 let grp=new THREE.Group();sc.add(grp);
 let S0=null,mode='orbit',cols=[],floors=[],rooms=[],tgt=new THREE.Vector3(),sph={r:30,th:-.7,ph:.95},goal={r:30,th:-.7,ph:.95},dirty=true,alive=true;
 const walk={x:0,z:0,y:EYE,yaw:0,pitch:0,f:0,go:null};const keys=new Set();
 /* geometry helpers, plan coords (x, y) -> world (x, -y) */
 function pbox(x0,y0,x1,y1,b,t,m,o={}){if(x1-x0<.005||y1-y0<.005||t-b<.002)return null;const g=new THREE.BoxGeometry(x1-x0,t-b,y1-y0),me=new THREE.Mesh(g,m);me.position.set((x0+x1)/2,(b+t)/2,-(y0+y1)/2);me.castShadow=o.cast!==false;me.receiveShadow=true;grp.add(me);
  if(o.col&&t-o.fy>.35&&b-o.fy<1.2)cols.push({f:o.f,x0,y0,x1,y1});return me}
 function cyl(x,y,b,t,r,m,o={}){const me=new THREE.Mesh(new THREE.CylinderGeometry(o.r1??r,r,t-b,24),m);me.position.set(x,(b+t)/2,-y);me.castShadow=true;me.receiveShadow=true;grp.add(me);if(o.col)cols.push({f:o.f,x0:x-r,y0:y-r,x1:x+r,y1:y+r});return me}
 function plane(x0,y0,x1,y1,h,m,kind,down){const w=x1-x0,d=y1-y0,g=new THREE.PlaneGeometry(w,d);const s=FSCALE[kind]||1,uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)*w+x0)/s,(uv.getY(i)*d+y0)/s);
  const me=new THREE.Mesh(g,m);me.rotation.x=down?Math.PI/2:-Math.PI/2;me.position.set((x0+x1)/2,h,-(y0+y1)/2);me.receiveShadow=true;grp.add(me);return me}
 /* ---------- walls: split every room edge into runs owned by one or two rooms ---------- */
 function runsFor(rs){const lines=new Map();
  rs.forEach((r,i)=>{[['h',r.y0,r.x0,r.x1,'S'],['h',r.y1,r.x0,r.x1,'N'],['v',r.x0,r.y0,r.y1,'W'],['v',r.x1,r.y0,r.y1,'E']].forEach(([ax,c,a,b,side])=>{const k=ax+(+c).toFixed(2);if(!lines.has(k))lines.set(k,{ax,c,iv:[]});lines.get(k).iv.push({a,b,i,side})})});
  const runs=[];for(const L of lines.values()){const pts=[...new Set(L.iv.flatMap(v=>[v.a,v.b]))].sort((p,q)=>p-q);let cur=null;
   for(let j=0;j<pts.length-1;j++){const a=pts[j],b=pts[j+1],m=(a+b)/2,own=L.iv.filter(v=>v.a<=m&&v.b>=m).map(v=>v.i).sort((p,q)=>p-q),key=own.join(',');
    if(!own.length){cur=null;continue}if(cur&&cur.key===key&&Math.abs(cur.b-a)<1e-6){cur.b=b}else{cur={ax:L.ax,c:L.c,a,b,own,key,ops:[]};runs.push(cur)}}}
  return runs}
 function planDoors(rs,runs){const shared=runs.filter(r=>r.own.length===2),adj={};shared.forEach(r=>{const[p,q]=r.own;(adj[p]??={});(adj[q]??={});const L=r.b-r.a;if(!adj[p][q]||adj[p][q].b-adj[p][q].a<L){adj[p][q]=r;adj[q][p]=r}});
  const link=new Set(),add=(p,q,type)=>{const k=Math.min(p,q)+'-'+Math.max(p,q);if(link.has(k))return;const r=adj[p]?.[q];if(!r||r.b-r.a<1)return;link.add(k);const w=type==='arch'?Math.min(1.6,r.b-r.a-.3):Math.min(.9,r.b-r.a-.25),m=(r.a+r.b)/2;
   const into=rs[q];r.ops.push({s0:m-w/2,s1:m+w/2,lo:0,hi:2.1,type,into:r.ax==='h'?(into.y0>=r.c-1e-6?1:-1):(into.x0>=r.c-1e-6?1:-1)})};
  const hub=i=>HUB.test(rs[i].n)||isOut(rs[i]);
  rs.forEach((r,i)=>{const nb=Object.keys(adj[i]||{}).map(Number);if(!nb.length)return;const len=j=>adj[i][j].b-adj[i][j].a,best=a=>a.sort((p,q)=>len(q)-len(p))[0];
   if(hub(i)){nb.filter(j=>hub(j)&&!isOut(rs[j])&&!isOut(r)).forEach(j=>add(i,j,'arch'));return}
   let j;if(WET.test(r.n))j=best(nb.filter(j=>/bed|master|guest|dress/i.test(rs[j].n)&&!WET.test(rs[j].n)));
   if(j==null)j=best(nb.filter(hub));if(j==null)j=best(nb);if(j==null)return;add(j,i,/kitchen|dining|pantry/i.test(r.n)?'arch':'door')});
  rs.forEach((r,i)=>{if(!isOut(r))return;const nb=Object.keys(adj[i]||{}).map(Number).filter(j=>!isOut(rs[j]));if(nb.length)add(nb.sort((p,q)=>(adj[i][q].b-adj[i][q].a)-(adj[i][p].b-adj[i][p].a))[0],i,'glassdoor')});
  /* connect leftover groups */
  const par=rs.map((_,i)=>i),fd=i=>par[i]===i?i:(par[i]=fd(par[i]));link.forEach(k=>{const[p,q]=k.split('-').map(Number);par[fd(p)]=fd(q)});
  shared.sort((p,q)=>(q.b-q.a)-(p.b-p.a)).forEach(r=>{const[p,q]=r.own;if(fd(p)!==fd(q)){add(p,q,'door');par[fd(p)]=fd(q)}})}
 function exteriorOps(rs,runs,fi,type){const ext=runs.filter(r=>r.own.length===1);let entry=null;
  if(fi===0){const cand=ext.filter(r=>!isOut(rs[r.own[0]])&&r.b-r.a>=1.2).map(r=>({r,s:(/entrance|foyer|reception|waiting|showroom|living|lobby/i.test(rs[r.own[0]].n)?10:0)+(r.ax==='h'&&r.c===Math.min(...rs.map(q=>q.y0))?3:0)+(r.b-r.a)*.1}));cand.sort((p,q)=>q.s-p.s);entry=cand[0]?.r}
  ext.forEach(r=>{const room=rs[r.own[0]],L=r.b-r.a,m=(r.a+r.b)/2;if(isOut(room))return;
   const front=type==='shop'&&fi===0&&r.ax==='h'&&Math.abs(r.c-Math.min(...rs.map(q=>q.y0)))<1e-6;
   if(front){r.ops.push({s0:r.a+.15,s1:r.b-.15,lo:.1,hi:2.85,type:'shopfront'});return}
   if(r===entry){r.ops.push({s0:m-.5,s1:m+.5,lo:0,hi:2.2,type:'door',into:r.ax==='h'?(room.y0>=r.c-1e-6?1:-1):(room.x0>=r.c-1e-6?1:-1),main:1});if(L>3.6)r.ops.push({s0:m+.9,s1:Math.min(r.b-.5,m+2.4),lo:.9,hi:2.2,type:'win'});return}
   if(L<1.4||/stair|store|toilet|wc/i.test(room.n)&&L<2)return;const free=r.ops.length?[]:[1];
   const wet=/bath|toilet|wc|powder/i.test(room.n),n=Math.max(1,Math.floor(L/3.2));for(let k=0;k<n;k++){const c=r.a+L*(k+.5)/n,w=Math.min(wet?.7:1.8,L/n-.8);if(w<.5)continue;const s0=c-w/2,s1=c+w/2;if(r.ops.some(o=>o.s1>s0-.2&&o.s0<s1+.2))continue;r.ops.push(wet?{s0,s1,lo:1.5,hi:2.1,type:'win'}:{s0,s1,lo:/bed|living|lounge|dining/i.test(room.n)&&w>1.5?.45:.9,hi:2.2,type:'win'})}});
  return entry}
 function wallRun(r,y0,H,f,m=MAT.wall){const ops=[...r.ops].sort((p,q)=>p.s0-q.s0),seg=(s0,s1,b,t,mm=m,ext=0)=>{const e0=s0<=r.a+1e-6?T/2:0,e1=s1>=r.b-1e-6?T/2:0;
   if(r.ax==='h')pbox(s0-e0,r.c-T/2-ext,s1+e1,r.c+T/2+ext,y0+b,y0+t,mm,{col:1,f,fy:y0});else pbox(r.c-T/2-ext,s0-e0,r.c+T/2+ext,s1+e1,y0+b,y0+t,mm,{col:1,f,fy:y0})};
  let s=r.a;ops.forEach(o=>{if(o.s0>s)seg(s,o.s0,0,H);const lo=Math.min(o.lo,H),hi=Math.min(o.hi,H);if(lo>0)seg(o.s0,o.s1,0,lo);if(hi<H)seg(o.s0,o.s1,hi,H);
   const fr=(a,b,c,d,mm=MAT.frame,th=.06)=>{if(r.ax==='h')pbox(a,r.c-th,b,r.c+th,y0+c,y0+d,mm);else pbox(r.c-th,a,r.c+th,b,y0+c,y0+d,mm)};
   if(o.type==='win'||o.type==='shopfront'||o.type==='glassdoor'){const t1=Math.min(o.hi,H);if(t1>lo){if(o.type!=='glassdoor')fr(o.s0,o.s1,lo,t1,MAT.glass,.012);fr(o.s0,o.s0+.05,lo,t1);fr(o.s1-.05,o.s1,lo,t1);if(o.hi<=H)fr(o.s0,o.s1,o.hi-.05,o.hi);fr(o.s0-.05,o.s1+.05,lo-.04,lo,MAT.white,.1);
     const n=Math.round((o.s1-o.s0)/1.2);for(let k=1;k<n;k++){const c=o.s0+(o.s1-o.s0)*k/n;fr(c-.025,c+.025,lo,t1)}}}
   if(o.type==='door'){const top=Math.min(o.hi,H);fr(o.s0-.06,o.s0,0,top,MAT.frame,.09);fr(o.s1,o.s1+.06,0,top,MAT.frame,.09);if(o.hi<H)fr(o.s0-.06,o.s1+.06,o.hi,o.hi+.06,MAT.frame,.09);
    if(top>=2){const w=o.s1-o.s0,leaf=new THREE.Mesh(new THREE.BoxGeometry(w-.02,o.hi-.02,.04),o.main?MAT.walnut:MAT.door);leaf.castShadow=true;leaf.receiveShadow=true;const piv=new THREE.Group();
     if(r.ax==='h'){piv.position.set(o.s0,y0+o.hi/2,-r.c);leaf.position.x=w/2;piv.rotation.y=o.into*1.25}else{piv.position.set(r.c,y0+o.hi/2,-o.s0);leaf.rotation.y=Math.PI/2;leaf.position.z=-w/2;piv.rotation.y=-o.into*1.25}
     piv.add(leaf);const kn=new THREE.Mesh(new THREE.SphereGeometry(.03,10,8),MAT.brass);kn.position.set(r.ax==='h'?w-.08:0,-.05,r.ax==='h'?.04:-(w-.08));if(r.ax!=='h')kn.position.x=.04;piv.add(kn);grp.add(piv)}}
   s=o.s1});if(s<r.b)seg(s,r.b,0,H);
  if(H>1.5){/* skirting both faces */const k=.012;if(r.ax==='h'){pbox(r.a,r.c-T/2-k,r.b,r.c+T/2+k,y0,y0+.08,MAT.skirt,{cast:false})}else pbox(r.c-T/2-k,r.a,r.c+T/2+k,r.b,y0,y0+.08,MAT.skirt,{cast:false})}}
 /* ---------- furniture by room name ---------- */
 function frame(r,side){const W=side==='S'||side==='N'?r.x1-r.x0:r.y1-r.y0,D=side==='S'||side==='N'?r.y1-r.y0:r.x1-r.x0;
  const rect=(u0,u1,v0,v1)=>side==='S'?[r.x0+u0,r.y0+v0,r.x0+u1,r.y0+v1]:side==='N'?[r.x1-u1,r.y1-v1,r.x1-u0,r.y1-v0]:side==='W'?[r.x0+v0,r.y0+u0,r.x0+v1,r.y0+u1]:[r.x1-v1,r.y0+u0,r.x1-v0,r.y0+u1];return{W,D,rect}}
 function furnish(r,y0,f,blocked){const n=r.n,sides=['N','S','W','E'].filter(s=>!blocked.has(s));const long=s=>(s==='N'||s==='S')?r.x1-r.x0:r.y1-r.y0;sides.sort((p,q)=>long(q)-long(p));const side=sides[0]||'N';
  const F=frame(r,side),{W,D}=F,c=W/2,B=(u0,u1,v0,v1,b,t,m,col=1)=>{const q=F.rect(u0,u1,v0,v1);return pbox(q[0],q[1],q[2],q[3],y0+b,y0+t,m,{col,f,fy:y0})},C=(u,v,b,t,rr,m,o={})=>{const q=F.rect(u,u,v,v);return cyl(q[0],q[1],y0+b,y0+t,rr,m,{...o,f})};
  const plant=(u,v,s=1)=>{C(u,v,0,.38*s,.16*s,MAT.pot,{r1:.2*s,col:1});for(let k=0;k<4;k++){const q=F.rect(u,u,v,v),me=new THREE.Mesh(new THREE.IcosahedronGeometry(.22*s,1),MAT.leaf);me.position.set(q[0]+(k%2-.5)*.14*s,y0+(.62+k*.17)*s,-q[1]+((k>>1)-.5)*.14*s);me.castShadow=true;grp.add(me)}};
  const chair=(u,v,rot)=>{B(u-.22,u+.22,v-.22,v+.22,.43,.48,MAT.oak,0);[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>B(u+a*.19-.02,u+a*.19+.02,v+b*.19-.02,v+b*.19+.02,0,.43,MAT.oak,0));const bv=rot>0?v+.2:v-.24;B(u-.22,u+.22,bv,bv+.04,.48,.9,MAT.oak,0)};
  const bed=(u0)=>{const bw=W-u0>=2.6?1.6:1.2,cc=u0+(W-u0)/2;B(cc-bw/2,cc+bw/2,.12,2.15,.1,.42,MAT.walnut);B(cc-bw/2+.03,cc+bw/2-.03,.15,2.12,.42,.62,MAT.linen);B(cc-bw/2+.01,cc+bw/2-.01,.95,2.14,.6,.67,MAT.beige,0);B(cc-bw/2+.01,cc+bw/2-.01,1.45,1.75,.66,.7,MAT.sofa,0);
   B(cc-bw/2+.1,cc-.05,.22,.55,.62,.78,MAT.linen,0);B(cc+.05,cc+bw/2-.1,.22,.55,.62,.78,MAT.linen,0);B(cc-bw/2-.06,cc+bw/2+.06,.08,.16,0,1.15,MAT.grey);
   [-1,1].forEach(sg=>{const u=cc+sg*(bw/2+.33);if(u-.25<u0||u+.25>W)return;B(u-.24,u+.24,.12,.55,0,.5,MAT.oak);C(u,.33,.5,.56,.07,MAT.brass,{r1:.07});C(u,.33,.56,.82,.012,MAT.brass);C(u,.33,.8,.98,.13,MAT.linen,{r1:.09})});
   if(D>3.4)B(cc-bw/2-.4,cc+bw/2+.4,1.2,Math.min(D-.4,2.9),.004,.014,MAT.rug,0)};
  const sofaSet=(u0,u1)=>{const w=u1-u0,cc=(u0+u1)/2,sw=Math.min(2.5,w-.9);if(sw<1.4)return;B(cc-sw/2,cc+sw/2,.18,1.02,.1,.44,MAT.sofa);B(cc-sw/2,cc+sw/2,.12,.36,.44,.86,MAT.sofa);B(cc-sw/2-.12,cc-sw/2+.02,.18,1.02,.1,.66,MAT.sofa);B(cc+sw/2-.02,cc+sw/2+.12,.18,1.02,.1,.66,MAT.sofa);
   for(let k=0;k<3;k++){const a=cc-sw/2+.04+k*(sw-.08)/3;B(a+.02,a+(sw-.08)/3-.02,.38,.98,.44,.54,MAT.sofa,0)}B(cc-sw/2+.25,cc-sw/2+.7,.36,.5,.5,.92,MAT.beige,0);B(cc+sw/2-.7,cc+sw/2-.25,.36,.5,.5,.92,MAT.linen,0);
   if(D>3.2){B(cc-1.5,cc+1.5,1.15,Math.min(D-.7,3.3),.004,.014,MAT.rug,0);C(cc,1.75,0,.36,.3,MAT.walnut,{r1:.3,col:1});C(cc,1.75,.36,.4,.5,MAT.marble,{r1:.5})}
   if(D>3.8){B(cc-1,cc+1,D-.55,D-.12,0,.46,MAT.walnut);B(cc-.72,cc+.72,D-.16,D-.13,.95,1.76,MAT.screen,0);B(cc-.3,cc+.3,D-.4,D-.2,.46,.52,MAT.black,0)}
   if(u0+.5<cc-sw/2-.5)plant(u0+.4,.4,1.2)};
  const dining=(u0,u1,v)=>{const cc=(u0+u1)/2,tw=Math.min(1.8,u1-u0-1.4);if(tw<.9)return;B(cc-tw/2,cc+tw/2,v-.45,v+.45,.72,.76,MAT.oak);[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>B(cc+a*(tw/2-.08)-.03,cc+a*(tw/2-.08)+.03,v+b*.37-.03,v+b*.37+.03,0,.72,MAT.oak,0));
   const nC=tw>1.5?3:2;for(let k=0;k<nC;k++){const u=cc-tw/2+tw*(k+.5)/nC;chair(u,v-.72,1);chair(u,v+.72,-1)}const q=F.rect(cc,cc,v,v);const lamp=cyl(q[0],q[1],y0+1.7,y0+1.92,.22,MAT.brass,{r1:.04});cyl(q[0],q[1],y0+1.92,y0+WH,.006,MAT.black)};
  const counter=(u0,u1,fridge=1)=>{const e=fridge&&u1-u0>2.4?u1-.78:u1;B(u0,e,.1,.7,.1,.86,MAT.cab);B(u0,e,.08,.72,.86,.9,MAT.counter,0);B(u0,e,.1,.66,0,.1,MAT.black,0);B(u0,e,.1,.45,1.45,2.15,MAT.cab,0);const hc=u0+(e-u0)*.62;B(hc-.3,hc+.3,.2,.58,.9,.905,MAT.black,0);B(hc-.32,hc+.32,.1,.45,1.6,1.75,MAT.steel,0);const sk=u0+(e-u0)*.22;B(sk-.3,sk+.3,.18,.6,.86,.905,MAT.steel,0);
   for(let x=u0+.3;x<e;x+=.6)B(x-.25,x+.25,.7,.71,.78,.8,MAT.steel,0);if(e<u1)B(e+.04,u1,.1,.75,0,1.9,MAT.steel)};
  if(/stair/i.test(n)){const dir=D>W?'v':'u',L=dir==='v'?D-.2:W-.2,nS=16,st=L/nS;for(let k=0;k<nS;k++){if(dir==='v')B(.1,W-.1,.1+k*st,.1+(k+1)*st,0,(k+1)*(FH/nS),MAT.stone);else B(.1+k*st,.1+(k+1)*st,.1,D-.1,0,(k+1)*(FH/nS),MAT.stone)}return}
  if(/bed|master|guest/i.test(n)&&!WET.test(n)){bed(0);if(D>3.6&&W>2.6){const s2=frame(r,{N:'S',S:'N',W:'E',E:'W'}[side]);if(!blocked.has({N:'S',S:'N',W:'E',E:'W'}[side])){const q=s2.rect(.2,Math.min(2.2,s2.W-.9),.1,.7);pbox(q[0],q[1],q[2],q[3],y0,y0+2.2,MAT.walnut,{col:1,f,fy:y0})}}return}
  if(/living|lounge|family/i.test(n)){if(/dining/i.test(n)&&W>=6){sofaSet(0,W*.56);dining(W*.6,W,D*.45)}else sofaSet(0,W);return}
  if(/dining/i.test(n)){dining(0,W,D/2);return}
  if(/kitchen|pantry/i.test(n)){counter(.1,W-.1,/kitchen/i.test(n));if(D>3.8&&W>3){B(c-.9,c+.9,D/2-.1,D/2+.7,0,.9,MAT.cab);B(c-.95,c+.95,D/2-.15,D/2+.75,.9,.94,MAT.counter,0)}return}
  if(/dress/i.test(n)){B(.1,W-.1,.1,.7,0,2.3,MAT.walnut);return}
  if(/bath|toilet|wc|powder/i.test(n)){B(.15,Math.min(1.05,W-.9),.1,.58,.45,.85,MAT.walnut);B(.25,Math.min(.95,W-1),.15,.5,.85,.9,MAT.ceramic,0);B(.2,Math.min(1,W-.95),.08,.1,1.1,1.85,MAT.glass,0);
   const u=W-.45;B(u-.19,u+.19,.12,.32,.38,.82,MAT.ceramic);C(u,.52,0,.42,.2,MAT.ceramic,{r1:.18,col:1});if(D>2.2&&W>1.8){B(W-1.05,W-.1,D-1,D-.1,0,.04,MAT.ceramic,0);B(W-1.06,W-1.04,D-1,D-.1,.04,2,MAT.glass,0)}return}
  if(/workspace|office/i.test(n)){for(let v=1.1;v<D-.8;v+=1.9)for(let u=.6;u+1.4<W-.3;u+=1.6){B(u,u+1.4,v,v+.7,.72,.75,MAT.white);B(u+.05,u+.09,v+.05,v+.65,0,.72,MAT.black,0);B(u+1.31,u+1.35,v+.05,v+.65,0,.72,MAT.black,0);B(u+.45,u+.95,v+.08,v+.11,.8,1.12,MAT.screen,0);C(u+.7,v+1.02,0,.48,.25,MAT.grey,{col:1});B(u+.5,u+.9,v+1.2,v+1.25,.48,.95,MAT.grey,0)}plant(.4,.4,1.2);return}
  if(/meeting|conference/i.test(n)){const tw=Math.min(W-1.6,3.6);B(c-tw/2,c+tw/2,D/2-.55,D/2+.55,.72,.76,MAT.walnut);B(c-tw/2+.3,c+tw/2-.3,D/2-.3,D/2+.3,0,.72,MAT.black);for(let k=0;k<Math.floor(tw/.8);k++){const u=c-tw/2+.4+k*.8;chair(u,D/2-.95,1);chair(u,D/2+.95,-1)}B(c-.9,c+.9,.1,.14,1,2,MAT.screen,0);return}
  if(/cabin|consult|doctor/i.test(n)){B(c-.75,c+.75,D*.45,D*.45+.7,.72,.76,MAT.walnut);B(c-.7,c+.7,D*.45+.05,D*.45+.65,0,.72,MAT.walnut);C(c,D*.45+1.05,0,.5,.27,MAT.grey,{col:1});chair(c-.35,D*.45-.45,-1);chair(c+.35,D*.45-.45,-1);B(.1,Math.min(1.6,W-.4),.1,.45,0,2,MAT.oak);if(/consult/i.test(n)&&W>2.6)B(W-.8,W-.15,.6,2.4,.1,.72,MAT.linen);return}
  if(/reception|billing/i.test(n)){B(c-1,c+1,Math.min(1.2,D-.9),Math.min(1.8,D-.3),0,1.05,MAT.walnut);B(c-1.05,c+1.05,Math.min(1.15,D-.95),Math.min(1.85,D-.25),1.05,1.1,MAT.marble,0);C(c,Math.min(.65,D-1.3),0,.5,.25,MAT.grey,{col:1});plant(W-.4,D-.4);return}
  if(/waiting/i.test(n)){for(let v=1;v<D-.6;v+=1.6){B(.6,W-.6,v,v+.5,.42,.48,MAT.sofa);B(.6,W-.6,v+.42,v+.5,.48,.88,MAT.sofa);for(let u=.7;u<W-.7;u+=1.2)B(u,u+.05,v+.1,v+.4,0,.42,MAT.black,0)}plant(.4,D-.4,1.3);return}
  if(/showroom|shop/i.test(n)){B(.2,W-.2,.1,.55,0,2.4,MAT.walnut);for(let h of[.5,1.1,1.7])for(let u=.4;u<W-.5;u+=.5)B(u,u+.3,.18,.45,h,h+.32,[MAT.sofa,MAT.beige,MAT.box,MAT.white][((u*7+h*3)|0)%4],0);
   for(let k=0;k<2;k++){const u=W*(k+1)/3;B(u-.8,u+.8,D*.45,D*.45+.9,0,.9,MAT.white);for(let j=0;j<3;j++)B(u-.6+j*.45,u-.3+j*.45,D*.45+.3,D*.45+.6,.9,1.15,MAT.box,0)}return}
  if(/store|storage|pharmacy|stock/i.test(n)){for(let v=.1;v<D-.8;v+=1.4){B(.2,W-.2,v,v+.5,0,2.1,MAT.steel);for(let h of[.3,.9,1.5])for(let u=.3;u<W-.5;u+=.55)B(u,u+.4,v+.05,v+.45,h,h+.35,MAT.box,0)}return}
  if(/procedure|treatment/i.test(n)){B(c-.4,c+.4,D/2-1,D/2+1,0,.8,MAT.steel);B(c-.38,c+.38,D/2-.95,D/2+.95,.8,.9,MAT.linen,0);B(.1,1.2,.1,.6,0,.9,MAT.white);return}
  if(/puja|prayer/i.test(n)){B(c-.6,c+.6,.1,.6,0,.9,MAT.white);B(c-.5,c+.5,.1,.15,.9,1.9,MAT.oak);C(c,.4,.9,1.02,.08,MAT.brass,{r1:.04});return}
  if(/porch|parking/i.test(n)){const cu=c,cvv=D/2,q=F.rect(cu-.9,cu+.9,cvv-2.1,cvv+2.1);const lu=W>D;pbox(q[0],q[1],q[2],q[3],y0+.3,y0+.95,MAT.car,{col:1,f,fy:y0});const q2=F.rect(cu-.78,cu+.78,cvv-.9,cvv+1);pbox(q2[0],q2[1],q2[2],q2[3],y0+.95,y0+1.42,MAT.screen,{});
   [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>{const qq=F.rect(cu+a*.88,cu+a*.88,cvv+b*1.35,cvv+b*1.35);const t=new THREE.Mesh(new THREE.CylinderGeometry(.33,.33,.24,20),MAT.tyre);t.rotation.z=(side==='S'||side==='N')?Math.PI/2:0;if(!(side==='S'||side==='N'))t.rotation.x=Math.PI/2;t.position.set(qq[0],y0+.33,-qq[1]);t.castShadow=true;grp.add(t)});return}
  if(/terrace|balcony|garden|sit/i.test(n)){chair(c-.5,D/2,1);chair(c+.5,D/2,1);C(c,D/2+.6,0,.5,.3,MAT.oak,{r1:.3,col:1});plant(.4,.4,1.3);plant(W-.4,.4,1);return}
  if(/loading/i.test(n)){for(let k=0;k<3;k++)B(.5+k*1.4,1.6+k*1.4,.5,1.6,0,.9+(k%2)*.4,MAT.box);return}
  if(/entrance|foyer|lobby/i.test(n)){B(c-.6,c+.6,.1,.45,0,.85,MAT.walnut);plant(.35,.35)}}
 /* ---------- build ---------- */
 function build(S){S0=S;sc.remove(grp);grp.traverse(o=>o.geometry&&o.geometry.dispose());grp=new THREE.Group();sc.add(grp);cols=[];floors=[];rooms=[];
  const[pw,pd]=S.plot,top=S.f,walkMode=mode==='walk';
  /* site */
  const gr=plane(-60,-60,pw+60,pd+60,-.02,MAT.grass,'grass');gr.material=MAT.grass;
  plane(-1.5,-3.5,pw+1.5,pd+1.5,.0,MAT.pave,'pave');
  if(S.t!=='flat'){const bw=(a,b,c,d)=>pbox(a,b,c,d,0,.9,MAT.boundary,{col:1,f:0,fy:0});bw(-1.6,pd+1.4,pw+1.6,pd+1.55);bw(-1.6,-3.6,-1.45,pd+1.55);bw(pw+1.45,-3.6,pw+1.6,pd+1.55);bw(-1.6,-3.6,pw/2-1.6,-3.45);bw(pw/2+1.6,-3.6,pw+1.6,-3.45);
   [[-4,pd*.3,1.2],[pw+4,pd*.7,1],[-5,pd+4,1.4],[pw+5,-4,1.1],[pw*.6,pd+5,1.3]].forEach(([x,y,s])=>{cyl(x,y,0,2.2*s,.12*s,MAT.trunk);for(let k=0;k<5;k++){const me=new THREE.Mesh(new THREE.IcosahedronGeometry(1.1*s,1),MAT.leaf);me.position.set(x+Math.cos(k*1.3)*.7*s,(2.6+(k%3)*.5)*s,-y+Math.sin(k*1.3)*.7*s);me.castShadow=true;grp.add(me)}})}
  for(let f=0;f<=top;f++){const rs=S.floors[f],y0=f*FH+.15,H=f===top&&S.cut&&!walkMode?1.3:WH;
   if(!rs.length)continue;
   const xs=[Math.min(...rs.map(r=>r.x0)),Math.min(...rs.map(r=>r.y0)),Math.max(...rs.map(r=>r.x1)),Math.max(...rs.map(r=>r.y1))];
   if(f===0)pbox(xs[0]-.25,xs[1]-.25,xs[2]+.25,xs[3]+.25,0,.15,MAT.plinth,{cast:false});
   rs.forEach(r=>{if(f>0)pbox(r.x0-T/2,r.y0-T/2,r.x1+T/2,r.y1+T/2,y0-.2,y0,MAT.slab);const k=floorKind(r);const ri=rs.indexOf(r);plane(r.x0,r.y0,r.x1,r.y1,y0+.005,MAT[k],k).userData={floor:1,f,y:y0,i:ri};rooms.push({...r,f,ey:y0,i:ri})});
   const runs=runsFor(rs);planDoors(rs,runs);exteriorOps(rs,runs,f,S.t);
   const blocked=rs.map(()=>new Set());runs.forEach(r=>r.ops.forEach(o=>{if(o.type!=='door'&&o.type!=='arch'&&o.type!=='glassdoor')return;r.own.forEach(i=>{const q=rs[i];blocked[i].add(r.ax==='h'?(Math.abs(r.c-q.y0)<1e-6?'S':'N'):(Math.abs(r.c-q.x0)<1e-6?'W':'E'))})}));
   runs.forEach(r=>{const own=r.own.map(i=>rs[i]);if(own.every(isOut)){if(own.length===1&&f>0)wallRun(r,y0,1.05,f,MAT.wall);return}
    if(own.length===1&&isOut(own[0]))return;wallRun(r,y0,H,f)});
   rs.forEach((r,i)=>furnish(r,y0,f,blocked[i]));
   if(walkMode&&f===top)rs.forEach(r=>{if(!isOut(r))plane(r.x0,r.y0,r.x1,r.y1,y0+WH,MAT.ceil,'',true)});
   floors[f]={rs,y0}}
  cols=cols.filter(Boolean);
  const big=Math.max(pw,pd)/2+8;Object.assign(sun.shadow.camera,{left:-big,right:big,top:big,bottom:-big,near:1,far:200});sun.shadow.camera.updateProjectionMatrix();
  ctr.set(pw/2,0,-pd/2);const key=S.t+pw+'x'+pd+'f'+top;
  if(key!==plotKey){plotKey=key;tgt.set(pw/2,top*FH*.6+.6,-pd/2);goalT=null;goal.r=Math.hypot(pw,pd)*1.35+top*3;if(!sph.init){sph.r=goal.r;sph.init=1}}
  if(S.sel!=null&&S.floors[S.f]?.[S.sel])showSel(S.f,S.sel,false);else{sel=null;hl.visible=ring.visible=false}
  setTime(hour)}
 function roomRec(f,i){return rooms.find(r=>r.f===f&&r.i===i)}
 function place(m,r,lift){m.position.set((r.x0+r.x1)/2,r.ey+lift,-(r.y0+r.y1)/2);m.scale.set(r.x1-r.x0,1,r.y1-r.y0);m.visible=true}
 function showSel(f,i,fly){const r=roomRec(f,i);if(!r){hl.visible=ring.visible=false;return}sel={f,i};place(hl,r,.03);
  const w=r.x1-r.x0,d=r.y1-r.y0,th=.1;ring.position.set((r.x0+r.x1)/2,r.ey+.06,-(r.y0+r.y1)/2);[[0,-d/2,w+th,th],[0,d/2,w+th,th],[-w/2,0,th,d+th],[w/2,0,th,d+th]].forEach(([x,z,sx,sz],k)=>{const b=ring.children[k];b.position.set(x,0,z);b.scale.set(sx,.08,sz)});ring.visible=true;ring.userData.t0=performance.now();
  if(fly&&mode==='orbit'){goalT=new THREE.Vector3((r.x0+r.x1)/2,r.ey+.8,-(r.y0+r.y1)/2);goal.r=Math.max(9,Math.hypot(r.x1-r.x0,r.y1-r.y0)*2.6)}dirty=true}
 function roomAt(x,y,f){return rooms.find(r=>r.f===f&&x>=r.x0&&x<=r.x1&&y>=r.y0&&y<=r.y1)}
 function lightsUpdate(){const on=mode==='walk'||night>.25;const ff=mode==='walk'?walk.f:(S0?.f??0);const cand=rooms.filter(r=>r.f===ff&&!isOut(r)).map(r=>({r,d:mode==='walk'?Math.hypot((r.x0+r.x1)/2-walk.x,(r.y0+r.y1)/2+walk.z):-(r.x1-r.x0)*(r.y1-r.y0)})).sort((p,q)=>p.d-q.d);
  plights.forEach((l,i)=>{const c=cand[i];l.intensity=on&&c?(mode==='walk'?1.1:.85*night):0;if(c){l.position.set((c.r.x0+c.r.x1)/2,c.r.ey+WH-.35,-(c.r.y0+c.r.y1)/2);l.distance=Math.max(6,Math.hypot(c.r.x1-c.r.x0,c.r.y1-c.r.y0)*1.4)}})}
 /* ---------- walking ---------- */
 const hit=(x,y)=>cols.some(c=>c.f===walk.f&&x+RAD>c.x0&&x-RAD<c.x1&&y+RAD>c.y0&&y-RAD<c.y1);
 function tryMove(dx,dy){const x=walk.x,y=-walk.z;let moved=false;if(!hit(x+dx,y)){walk.x+=dx;moved=true}if(!hit(walk.x,y+dy)){walk.z-=dy;moved=true}return moved}
 function spawn(px,py){const fl=floors[S0.f];if(!fl)return;walk.f=S0.f;walk.y=fl.y0+EYE;
  if(px==null){const rs=fl.rs.filter(r=>!isOut(r));const r=rs.find(r=>/entrance|foyer|reception|waiting|showroom|living|lounge|workspace/i.test(r.n))||rs.sort((p,q)=>(q.x1-q.x0)*(q.y1-q.y0)-(p.x1-p.x0)*(p.y1-p.y0))[0];if(!r)return;const cx=(r.x0+r.x1)/2,cy=(r.y0+r.y1)/2;walk.f=S0.f;px=cx;py=cy;for(const[a,b]of[[r.x0+.7,r.y0+.7],[r.x1-.7,r.y0+.7],[r.x0+.7,r.y1-.7],[r.x1-.7,r.y1-.7]]){if(!hit(a,b)){px=a;py=b;break}}walk.yaw=Math.atan2(cx-px,cy-py)}
  walk.x=px;walk.z=-py;if(hit(px,py)){for(let k=1;k<30;k++){const a=k*2.4,d=k*.1;if(!hit(px+Math.cos(a)*d,py+Math.sin(a)*d)){walk.x=px+Math.cos(a)*d;walk.z=-(py+Math.sin(a)*d);break}}}walk.pitch=-.05;walk.go=null}
 /* ---------- UI overlay ---------- */
 let hintT=0;const ui=document.createElement('div');ui.className='p3ui';ui.innerHTML=`<div class="p3top"><div class="seg" role="group" aria-label="3D mode"><button type="button" data-m="orbit" class="on">Look around</button><button type="button" data-m="walk">Walk inside</button></div>
  <div class="row" style="gap:6px"><span class="p3room hide" aria-live="polite"></span><button type="button" class="p3btn" data-fs aria-label="Full screen"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg></button></div></div>
  <div class="p3bot"><span class="p3hint">Drag to turn, scroll or pinch to zoom. Double-click a room to walk into it.</span><label class="p3time" title="Time of day"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6 13 13M3 13l1.4-1.4M11.6 4.4 13 3"/></svg><input type="range" min="6" max="21.5" step=".25" aria-label="Time of day"><span>15:00</span></label><div class="p3pad hide" aria-hidden="true"><button type="button" data-k="ArrowUp">▲</button><button type="button" data-k="ArrowLeft">◀</button><button type="button" data-k="ArrowDown">▼</button><button type="button" data-k="ArrowRight">▶</button></div></div>`;
 el.appendChild(ui);const $=s=>ui.querySelector(s);const tip=document.createElement('div');tip.className='p3tip';tip.hidden=true;el.appendChild(tip);
 $('.p3time input').value=hour;$('.p3time input').addEventListener('input',e=>{setTime(+e.target.value);lastAct=performance.now()});
 if(o.mini){$('.p3hint').hidden=true}
 function setMode(m,at){mode=m;ui.querySelectorAll('[data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===m));$('.p3pad').classList.toggle('hide',m!=='walk');$('.p3time').classList.toggle('hide',m==='walk'&&matchMedia('(max-width:600px)').matches);tip.hidden=true;hv.visible=false;$('.p3room').classList.toggle('hide',m!=='walk');
  $('.p3hint').textContent=m==='walk'?(matchMedia('(pointer:coarse)').matches?'Use the arrows to walk, drag to look, tap the floor to go there.':'Walk with W A S D or the arrow keys, drag to look, tap the floor to go there.'):'Drag to turn, scroll or pinch to zoom. Double-click a room to walk into it.';
  clearTimeout(hintT);$('.p3hint').style.opacity=1;hintT=setTimeout(()=>{$('.p3hint').style.opacity=0},7000);cam.fov=m==='walk'?72:35;cam.near=m==='walk'?.05:.3;cam.updateProjectionMatrix();build(S0);if(m==='walk'){spawn(at?.[0],at?.[1]);lightsUpdate();cv.focus({preventScroll:true})}dirty=true}
 ui.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.m&&b.dataset.m!==mode)setMode(b.dataset.m);if(b.dataset.fs!==undefined){if(document.fullscreenElement)document.exitFullscreen();else el.requestFullscreen?.()}});
 $('.p3pad').addEventListener('pointerdown',e=>{const k=e.target.dataset.k;if(k){keys.add(k);e.preventDefault()}});['pointerup','pointerleave','pointercancel'].forEach(ev=>$('.p3pad').addEventListener(ev,()=>keys.clear()));
 cv.addEventListener('keydown',e=>{if(mode!=='walk')return;const k=e.key.length===1?e.key.toLowerCase():e.key;if(['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Shift'].includes(k)){keys.add(k);e.preventDefault();walk.go=null}});
 cv.addEventListener('keyup',e=>{keys.delete(e.key.length===1?e.key.toLowerCase():e.key)});cv.addEventListener('blur',()=>keys.clear());
 /* pointer: orbit drag, pinch, walk look, tap to go */
 const ptr=new Map();let down=null,pinch=0;const ray=new THREE.Raycaster();
 function pick(e){const r=cv.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},cam);const fl=[];grp.children.forEach(o=>{if(o.userData.floor&&(mode!=='walk'||o.userData.f===walk.f))fl.push(o)});const h=ray.intersectObjects(fl,false)[0];return h||null}
 cv.addEventListener('pointerdown',e=>{lastAct=performance.now();goalT=goalT&&null;ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});cv.setPointerCapture(e.pointerId);down={x:e.clientX,y:e.clientY,t:performance.now()};if(ptr.size===2){const[a,b]=[...ptr.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
 let hvT=0;cv.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);
  if(!p){if(mode!=='orbit'||e.pointerType==='touch'||performance.now()-hvT<45)return;hvT=performance.now();const h=pick(e);if(h){const r=roomRec(h.object.userData.f,h.object.userData.i);if(r){place(hv,r,.025);const b=el.getBoundingClientRect();tip.hidden=false;tip.innerHTML=`<b>${r.n.replace(/</g,'&lt;')}</b><span>${((r.x1-r.x0)*(r.y1-r.y0)).toFixed(1)} m²</span>`;tip.style.transform=`translate(${e.clientX-b.left+14}px,${e.clientY-b.top+14}px)`;cv.style.cursor='pointer';dirty=true;return}}if(hv.visible){hv.visible=false;dirty=true}tip.hidden=true;cv.style.cursor='';return}
  lastAct=performance.now();tip.hidden=true;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(ptr.size===2&&mode==='orbit'){const[a,b]=[...ptr.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)goal.r=Math.min(140,Math.max(6,goal.r*pinch/d));pinch=d;dirty=true;return}
  if(mode==='orbit'){goal.th-=dx*.007;goal.ph=Math.min(1.42,Math.max(.18,goal.ph-dy*.005))}else{walk.yaw+=dx*.0045;walk.pitch=Math.min(1.1,Math.max(-1.1,walk.pitch+dy*.0035))}dirty=true});
 cv.addEventListener('pointerleave',()=>{tip.hidden=true;if(hv.visible){hv.visible=false;dirty=true}});
 cv.addEventListener('pointerup',e=>{ptr.delete(e.pointerId);pinch=0;if(down&&mode==='orbit'&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<6&&performance.now()-down.t<400){const h=pick(e);if(h){showSel(h.object.userData.f,h.object.userData.i,true);o.onSelect?.(h.object.userData.f,h.object.userData.i)}}if(down&&mode==='walk'&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<6&&performance.now()-down.t<400){const h=pick(e);if(h&&h.object.userData.f===walk.f)walk.go={x:h.point.x,y:-h.point.z}}down=null});
 cv.addEventListener('pointercancel',e=>{ptr.delete(e.pointerId);pinch=0});
 cv.addEventListener('dblclick',e=>{if(mode!=='orbit')return;const h=pick(e);if(!h)return;S0.f=h.object.userData.f;setMode('walk',[h.point.x,-h.point.z])});
 cv.addEventListener('wheel',e=>{if(mode!=='orbit')return;lastAct=performance.now();e.preventDefault();goal.r=Math.min(140,Math.max(6,goal.r*(1+e.deltaY*.001)));dirty=true},{passive:false});
 const io=new IntersectionObserver(es=>{seen=es[0].isIntersecting});io.observe(el);
 const size=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();dirty=true};const ro=new ResizeObserver(size);ro.observe(el);size();
 let last=performance.now(),lastRoom='',checked=0;
 function frameTick(now){const dt=Math.min(.05,(now-last)/1000);last=now;
  if(mode==='orbit'&&o.auto&&seen&&now-lastAct>2500&&!ptr.size){goal.th+=dt*.16;dirty=true}
  if(goalT){tgt.lerp(goalT,Math.min(1,dt*5));if(tgt.distanceTo(goalT)<.01)goalT=null;dirty=true}
  if(ring.visible){const a=(now-ring.userData.t0)/1000;olM.opacity=.55+.4*(.5+.5*Math.cos(a*3));hlM.opacity=.22+.1*(.5+.5*Math.cos(a*3));if(seen)dirty=true}
  if(mode==='orbit'){for(const k of['r','th','ph']){const d=goal[k]-sph[k];if(Math.abs(d)>1e-4){sph[k]+=d*Math.min(1,dt*9);dirty=true}}
   cam.position.set(tgt.x+sph.r*Math.sin(sph.ph)*Math.sin(sph.th),tgt.y+sph.r*Math.cos(sph.ph),tgt.z+sph.r*Math.sin(sph.ph)*Math.cos(sph.th));cam.lookAt(tgt)}
  else{let f=0,s=0;if(keys.has('w')||keys.has('ArrowUp'))f++;if(keys.has('s')||keys.has('ArrowDown'))f--;if(keys.has('a'))s--;if(keys.has('d'))s++;
   if(keys.has('ArrowLeft')){walk.yaw-=dt*1.6;dirty=true}if(keys.has('ArrowRight')){walk.yaw+=dt*1.6;dirty=true}
   const sp=(keys.has('Shift')?3:1.5)*dt;
   if(walk.go){const gx=walk.go.x-walk.x,gy=walk.go.y+walk.z,d=Math.hypot(gx,gy);if(d<.12){walk.go=null}else{const want=Math.atan2(gx,gy);let dyaw=want-walk.yaw;dyaw=Math.atan2(Math.sin(dyaw),Math.cos(dyaw));walk.yaw+=dyaw*Math.min(1,dt*6);if(!tryMove(gx/d*Math.min(sp,d),gy/d*Math.min(sp,d)))walk.go=null;dirty=true}}
   if(f||s){const fx=Math.sin(walk.yaw),fy=Math.cos(walk.yaw);tryMove((fx*f+fy*s)*sp,(fy*f-fx*s)*sp);dirty=true}
   const bob=(f||walk.go)?Math.sin(now*.011)*.012:0;cam.position.set(walk.x,walk.y+bob,walk.z);const dir=new THREE.Vector3(Math.sin(walk.yaw)*Math.cos(walk.pitch),-Math.sin(walk.pitch),-Math.cos(walk.yaw)*Math.cos(walk.pitch));cam.lookAt(cam.position.clone().add(dir));
   const rm=roomAt(walk.x,-walk.z,walk.f);const nm=rm?rm.n:'Outside';if(nm!==lastRoom){lastRoom=nm;$('.p3room').textContent=nm;lightsUpdate()}}
  if(dirty){R.render(sc,cam);dirty=false;if(!checked){checked=1;const g=R.getContext(),px=new Uint8Array(4);g.readPixels(cv.width>>1,cv.height-4,1,1,g.RGBA,g.UNSIGNED_BYTE,px);if(sc.environment&&px[0]+px[1]+px[2]===0){envOK=false;sc.environment=null;hemi.intensity=1;R.render(sc,cam)}}}}
 (function loop(now){if(!alive)return;if(!el.isConnected){alive=false;ro.disconnect();io.disconnect();R.dispose();env?.dispose();return}frameTick(now||performance.now());requestAnimationFrame(loop)})();
 function update(S){S0=S;build(S);if(mode==='walk'){const fl=floors[S.f];if(walk.f!==S.f||!roomAt(walk.x,-walk.z,S.f))spawn();else walk.y=fl.y0+EYE}}
 return{update,setMode,setTime,select(f,i){showSel(f,i,true)},stop(){alive=false},_dbg:{cam,sc,R,get walk(){return walk},get mode(){return mode},render:()=>{dirty=true}}}}
window.Plan3D={mount};window.dispatchEvent(new Event('plan3d-ready'));
