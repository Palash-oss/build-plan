import * as THREE from 'three';
const TAU=Math.PI*2,EYE=1.45;
// Equirect from Blender: image u=0.5 looks along +X; u grows clockwise seen from above (east, south, west).
const uvOf=(dx,dy,dz)=>{const lam=Math.atan2(-dy,dx);let u=0.5+lam/TAU;u=((u%1)+1)%1;const e=Math.atan2(dz,Math.hypot(dx,dy));return[u,0.5-e/Math.PI]};
const P=(u,v,r=10)=>{const th=Math.PI*v,ph=TAU*u;return new THREE.Vector3(Math.cos(ph)*Math.sin(th)*r,Math.cos(th)*r,Math.sin(ph)*Math.sin(th)*r)};
function mount(el,o){
 let R;try{R=new THREE.WebGLRenderer({antialias:true});if(!R.getContext())throw 0}catch(e){return null}
 const {ROOMS,PANOS}=window.LH;R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.outputEncoding=THREE.sRGBEncoding;
 el.prepend(R.domElement);R.domElement.setAttribute('role','img');R.domElement.setAttribute('aria-label','360 degree view of the room. Drag to look around.');
 const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(72,1,.1,100);
 const geo=new THREE.SphereGeometry(50,96,64);geo.scale(-1,1,1);
 const mat=new THREE.MeshBasicMaterial({color:0xffffff});const sph=new THREE.Mesh(geo,mat);sc.add(sph);
 const loader=new THREE.TextureLoader();const cache={};
 let room=o.room,state=o.state,lu=.5,lv=.52,dirty=true,alive=true,fov=72,fade=null;
 const hsBox=document.createElement('div');hsBox.style.cssText='position:absolute;inset:0;pointer-events:none';el.appendChild(hsBox);
 function tex(k,s,cb){const key=k+'_'+s;if(cache[key])return cb(cache[key]);loader.load(`img/pano_${key}.webp`,t=>{t.encoding=THREE.sRGBEncoding;t.anisotropy=8;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;cache[key]=t;cb(t)},undefined,()=>cb(null))}
 function lookAt(k){const p=PANOS[k],l=p.look;const [u,v]=uvOf(l[0]-p.pos[0],l[1]-p.pos[1],0.9-EYE);lu=u;lv=Math.min(.6,Math.max(.45,v))}
 let hs=[];
 function buildHs(){hsBox.innerHTML='';hs=PANOS[room].links.map(([k,bx,by])=>{const a=PANOS[room].pos;const [u,v]=uvOf(bx-a[0],by-a[1],0.05-EYE);const btn=document.createElement('button');btn.type='button';btn.className='hs';btn.style.pointerEvents='auto';btn.innerHTML=`<i></i><span>${ROOMS[k][4]}</span>`;btn.setAttribute('aria-label','Go to '+ROOMS[k][4]);btn.onclick=()=>go(k);hsBox.appendChild(btn);return{btn,p:P(u,v,40)}})}
 function show(k,s,first){tex(k,s,t=>{if(!alive)return;if(!t){t=null}mat.map=t;mat.needsUpdate=true;dirty=true;if(first)el.querySelector('#tload')?.remove()})}
 function go(k){if(!PANOS[k])return;room=k;if(!PANOS[k].today)state='finished';lookAt(k);buildHs();R.domElement.style.opacity=.15;show(k,state);setTimeout(()=>{R.domElement.style.transition='opacity .35s';R.domElement.style.opacity=1;setTimeout(()=>R.domElement.style.transition='',400)},120);o.onRoom&&o.onRoom(k);dirty=true}
 lookAt(room);buildHs();show(room,state,true);
 // preload neighbours
 PANOS[room].links.forEach(([k])=>tex(k,'finished',()=>{}));
 let drag=null;const cv=R.domElement;
 cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId)});
 cv.addEventListener('pointermove',e=>{if(!drag)return;const k=fov/72;lu-=(e.clientX-drag.x)/cv.clientWidth*0.32*k;lv-=(e.clientY-drag.y)/cv.clientHeight*0.28*k;lv=Math.min(.85,Math.max(.15,lv));lu=((lu%1)+1)%1;drag={x:e.clientX,y:e.clientY};dirty=true});
 cv.addEventListener('pointerup',()=>drag=null);
 cv.addEventListener('wheel',e=>{e.preventDefault();fov=Math.min(90,Math.max(40,fov+e.deltaY*.04));cam.fov=fov;cam.updateProjectionMatrix();dirty=true},{passive:false});
 el.tabIndex=0;el.addEventListener('keydown',e=>{const s={ArrowLeft:[-.02,0],ArrowRight:[.02,0],ArrowUp:[0,-.02],ArrowDown:[0,.02]}[e.key];if(!s)return;e.preventDefault();lu=((lu+s[0])%1+1)%1;lv=Math.min(.85,Math.max(.15,lv+s[1]));dirty=true});
 const size=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=fov=w<600?84:fov;cam.updateProjectionMatrix();dirty=true};const ro=new ResizeObserver(size);ro.observe(el);size();
 const v=new THREE.Vector3();
 (function loop(){if(!alive)return;if(dirty){cam.lookAt(P(lu,lv));R.render(sc,cam);const w=el.clientWidth,h=el.clientHeight;
   hs.forEach(({btn,p})=>{v.copy(p).project(cam);const vis=v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05;btn.style.display=vis?'':'none';btn.style.transform=`translate(${(v.x*.5+.5)*w}px,${(-v.y*.5+.5)*h}px) translate(-50%,-50%)`});
   o.onYaw&&o.onYaw((lu-0.5)*TAU);dirty=false}
  requestAnimationFrame(loop)})();
 return{go,state(s){state=s;show(room,s)},dispose(){alive=false;ro.disconnect();R.dispose();Object.values(cache).forEach(t=>t.dispose())}};
}
window.Tour={mount};window.dispatchEvent(new Event('tour-ready'));
