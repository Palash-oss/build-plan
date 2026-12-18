{
const LH=window.LH,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const {esc,toast}=LH;
const R=(n,x0,y0,x1,y1)=>({n,x0,y0,x1,y1});
const TYPES={
 flat:{n:'Apartment or flat',d:'One floor in a tower',plot:[14,10],floors:[Object.entries(LH.ROOMS).filter(([k])=>k!=='balcony').map(([k,r])=>R(r[4],r[0],r[1],r[2],r[3]))]},
 house:{n:'Independent house',d:'Bungalow or villa, up to 3 floors',plot:[12,14],floors:[
  [R('Living',0,0,6,5),R('Dining',6,0,12,5),R('Kitchen',8,5,12,9),R('Guest bedroom',0,5,4.5,9.5),R('Bathroom',4.5,5,6.5,7.5),R('Stair',4.5,7.5,6.5,10),R('Puja room',6.5,5,8,7),R('Car porch',7,9,12,14)],
  [R('Main bedroom',0,0,6,5),R('Bedroom',6,0,12,5),R('Family lounge',0,5,4.5,9.5),R('Bathroom',4.5,5,6.5,7.5),R('Stair',4.5,7.5,6.5,10),R('Bathroom',6.5,5,8.5,7.5),R('Terrace',8.5,5,12,9)]]},
 shop:{n:'Shop or showroom',d:'Retail with glass front',plot:[10,16],floors:[[R('Showroom',0,0,10,10),R('Billing',0,10,4,12),R('Store room',4,10,10,14),R('Staff toilet',0,12,4,14),R('Loading bay',0,14,10,16)]]},
 office:{n:'Office',d:'Workspace, cabins, meeting rooms',plot:[16,10],floors:[[R('Open workspace',0,0,10,7),R('Meeting room',10,0,16,4),R('Cabin',10,4,13,7),R('Cabin',13,4,16,7),R('Reception',0,7,6,10),R('Pantry',6,7,10,10),R('Toilets',10,7,16,10)]]},
 clinic:{n:'Clinic or restaurant',d:'Public-facing, with services',plot:[12,10],floors:[[R('Waiting area',0,0,6,5),R('Reception',6,0,12,2.5),R('Consultation 1',6,2.5,9,5),R('Consultation 2',9,2.5,12,5),R('Procedure room',0,5,5,10),R('Pharmacy',5,5,8.5,10),R('Toilet',8.5,5,12,7.5),R('Store',8.5,7.5,12,10)]]}};
const ICON={flat:'<rect x="9" y="4" width="20" height="30" rx="1"/><path d="M14 10h3M21 10h3M14 16h3M21 16h3M14 22h3M21 22h3M17 34v-6h4v6"/>',house:'<path d="M5 18 19 7l14 11v16H5Z"/><path d="M15 34v-9h8v9"/>',shop:'<path d="M5 14h28v20H5Z"/><path d="M5 14l3-8h22l3 8M9 34V22h9v12M22 22h7v6h-7z"/>',office:'<rect x="6" y="6" width="26" height="28" rx="1"/><path d="M11 12h16M11 18h16M11 24h16M17 34v-5h4v5"/>',clinic:'<rect x="6" y="9" width="26" height="25" rx="1"/><path d="M19 15v10M14 20h10"/>'};
let S={t:'house',f:0,sel:null,floors:null,plot:null,cut:true,upload:null},p3=null;
function load(t){const T=TYPES[t];S.t=t;S.f=0;S.sel=null;S.floors=JSON.parse(JSON.stringify(T.floors));S.plot=[...T.plot];sync3d()}
load('house');
LH.TYPES=TYPES;LH.readPlan=()=>{const up=S.upload;load('flat');S.upload=up;S.read=1;LH.route(true)};LH.planOf=t=>{const T=TYPES[t];return{t,f:T.floors.length-1,sel:null,floors:JSON.parse(JSON.stringify(T.floors)),plot:[...T.plot],cut:true}};
LH.walkFlat=()=>{load('flat');S.walk=1};
document.addEventListener('click',e=>{if(e.target.closest('[data-walkflat]'))LH.walkFlat()},true);
const area=r=>((r.x1-r.x0)*(r.y1-r.y0));
function svg(){const [pw,pd]=S.plot,k=40,pad=20,w=pw*k+pad*2,h=pd*k+pad*2;const X=x=>pad+x*k,Y=y=>pad+(pd-y)*k;
 let g=`<svg id="ped" viewBox="0 0 ${w} ${h}" role="application" aria-label="Plan editor. Drag on empty space to draw a room; drag a room to move it.">`;
 for(let x=0;x<=pw;x++)g+=`<line x1="${X(x)}" y1="${Y(0)}" x2="${X(x)}" y2="${Y(pd)}" stroke="var(--line)" stroke-width="${x%5?0.6:1.2}"/>`;
 for(let y=0;y<=pd;y++)g+=`<line x1="${X(0)}" y1="${Y(y)}" x2="${X(pw)}" y2="${Y(y)}" stroke="var(--line)" stroke-width="${y%5?0.6:1.2}"/>`;
 g+=`<rect x="${X(0)}" y="${Y(pd)}" width="${pw*k}" height="${pd*k}" fill="none" stroke="var(--line2)" stroke-dasharray="6 5"/>`;
 S.floors[S.f].forEach((r,i)=>{const on=i===S.sel;g+=`<g data-ri="${i}" style="cursor:move"><rect x="${X(r.x0)}" y="${Y(r.y1)}" width="${(r.x1-r.x0)*k}" height="${(r.y1-r.y0)*k}" fill="${on?'var(--acc-soft)':'var(--panel)'}" stroke="${on?'var(--acc)':'var(--ink)'}" stroke-width="${on?3:2}"/><text x="${X((r.x0+r.x1)/2)}" y="${Y((r.y0+r.y1)/2)-2}" text-anchor="middle" font-size="13" fill="var(--ink)" font-family="Manrope,sans-serif" font-weight="600">${esc(r.n)}</text><text x="${X((r.x0+r.x1)/2)}" y="${Y((r.y0+r.y1)/2)+14}" text-anchor="middle" font-size="11" fill="var(--muted)" font-family="JetBrains Mono,monospace">${area(r).toFixed(1)} m²</text></g>`});
 const sr=S.floors[S.f][S.sel];if(sr){const x0=X(sr.x0),x1=X(sr.x1),y0=Y(sr.y1),y1=Y(sr.y0),dm=(v)=>(+v).toFixed(1).replace(/\.0$/,'');
  g+=`<g class="dims" pointer-events="none"><line x1="${x0}" y1="${y0-12}" x2="${x1}" y2="${y0-12}" stroke="var(--acc)" stroke-width="1.2"/><line x1="${x0}" y1="${y0-17}" x2="${x0}" y2="${y0-7}" stroke="var(--acc)"/><line x1="${x1}" y1="${y0-17}" x2="${x1}" y2="${y0-7}" stroke="var(--acc)"/><rect x="${(x0+x1)/2-24}" y="${y0-21}" width="48" height="17" rx="8.5" fill="var(--acc)"/><text x="${(x0+x1)/2}" y="${y0-9}" text-anchor="middle" font-size="11" fill="#fff" font-family="JetBrains Mono,monospace">${dm(sr.x1-sr.x0)} m</text>
   <line x1="${x1+12}" y1="${y0}" x2="${x1+12}" y2="${y1}" stroke="var(--acc)" stroke-width="1.2"/><rect x="${x1+4}" y="${(y0+y1)/2-8.5}" width="48" height="17" rx="8.5" fill="var(--acc)"/><text x="${x1+28}" y="${(y0+y1)/2+3.5}" text-anchor="middle" font-size="11" fill="#fff" font-family="JetBrains Mono,monospace">${dm(sr.y1-sr.y0)} m</text></g>`;
  [['nw',x0,y0],['ne',x1,y0],['sw',x0,y1],['se',x1,y1]].forEach(([c,x,y])=>{g+=`<rect class="hdl" data-h="${c}" x="${x-7}" y="${y-7}" width="14" height="14" rx="4" fill="#fff" stroke="var(--acc)" stroke-width="2.5" style="cursor:${c==='nw'||c==='se'?'nwse':'nesw'}-resize"/>`})}
 g+=`<text x="${X(pw/2)}" y="${h-4}" text-anchor="middle" font-size="11" fill="var(--muted)" font-family="JetBrains Mono,monospace">${pw} m</text>`;
 return g+'</svg>'}
function list(){return S.floors[S.f].map((r,i)=>`<div class="rr${i===S.sel?' on':''}" data-rsel="${i}"><input value="${esc(r.n)}" data-rn="${i}" aria-label="Room name"><span class="num sm muted">${area(r).toFixed(1)} m²</span><button class="btn ghost sm" type="button" data-rdel="${i}" aria-label="Delete ${esc(r.n)}">✕</button></div>`).join('')}
function total(){return S.floors.flat().reduce((s,r)=>s+area(r),0).toFixed(1)}
LH.V.newproj=()=>{const T=TYPES[S.t];return `<div class="ph"><div><h1>New project</h1><p>Any building works the same way: start from the plan, get a 3D model, then photoreal views and the tour.</p></div></div>
 <div class="types" role="group" aria-label="Building type">${Object.entries(TYPES).map(([k,t])=>`<button type="button" data-ptype="${k}" class="${k===S.t?'on':''}" aria-pressed="${k===S.t}"><svg viewBox="0 0 38 38" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${ICON[k]}</svg><b style="font-weight:500">${t.n}</b><span class="sm muted">${t.d}</span></button>`).join('')}</div>
 <div class="card"><div class="bd"><h4 style="margin-bottom:12px">How the 3D model is made</h4><div class="how"><div><b>Step 1</b><h4>The plan</h4><p class="sm muted">Upload the architect’s drawing (PDF, DWG or a photo), or draw the rooms below.</p></div><div><b>Step 2</b><h4>Traced into a model</h4><p class="sm muted">Walls, doors and windows are traced from the drawing and checked by a person, within 2 working days.</p></div><div><b>Step 3</b><h4>Instant 3D</h4><p class="sm muted">A furnished 3D model updates as you edit. Walk inside it at eye height.</p></div><div><b>Step 4</b><h4>Photoreal and tour</h4><p class="sm muted">Studio views and the 360° tour are rendered overnight, then finishes change instantly.</p></div></div></div></div>
 <div class="pl"><div class="ped"><div class="spread" style="padding:10px 14px;border-bottom:1px solid var(--line)"><div class="row">${S.floors.map((_,i)=>`<button class="btn sm${i===S.f?' pri':''}" type="button" data-pf="${i}">${['Ground floor','First floor','Second floor'][i]}</button>`).join('')}${S.t==='house'&&S.floors.length<3?`<button class="btn ghost sm" type="button" id="addFloor">Add floor</button>`:''}</div><span class="sm muted num">Plot ${S.plot[0]} × ${S.plot[1]} m, ${total()} m² of rooms</span></div>
  <div id="pedw">${svg()}</div><div class="spread" style="padding:10px 14px;gap:10px;flex-wrap:wrap"><p class="sm muted" style="margin:0">Drag empty space to draw a room, drag a room to move it, drag a corner to resize. Arrow keys nudge, Delete removes. Click a room in 3D to find it here.</p><div class="row" style="gap:6px"><button class="btn sm" type="button" id="pUndo" ${UNDO.length?'':'disabled'} aria-keyshortcuts="Control+Z">Undo</button><button class="btn sm" type="button" id="pRedo" ${REDO.length?'':'disabled'}>Redo</button></div></div></div>
  <div style="display:grid;gap:12px;grid-template-rows:minmax(420px,1fr) auto"><div class="p3d" id="p3d"><div class="ld" style="position:absolute;inset:0;display:grid;place-items:center;color:var(--muted)" id="p3l">Loading 3D…</div></div>
   <div class="row" style="justify-content:space-between"><div class="seg" role="group" aria-label="Walls"><button type="button" data-cut="1" class="${S.cut?'on':''}">Cut walls</button><button type="button" data-cut="0" class="${S.cut?'':'on'}">Full height</button></div><span class="sm muted">Furniture is placed from each room’s name</span></div></div></div>
 <div class="grid"><div class="card"><div class="hd"><h4>Rooms, ${['ground floor','first floor','second floor'][S.f]}</h4><span class="sm muted">${S.floors[S.f].length}</span></div><div class="rlist" id="rlist">${list()}</div></div>
  <div class="card"><div class="hd"><h4>Or upload the drawing</h4></div><div class="bd" style="display:grid;gap:12px"><label class="f">Architect’s plan<input class="in" type="file" id="pUp" accept=".pdf,.dwg,.dxf,image/*"></label>${S.upload?`<div class="warnl"><div><b style="font-weight:600">${esc(S.upload)}</b> ${S.read?`read automatically: ${S.floors.flat().length} rooms found and drawn above. Check each name and size; a person double-checks before the photoreal views.<span class="sample" style="display:block;margin-top:4px">Demo: the sample flat’s rooms are used for any file.</span>`:'received.'}</div></div>`:''}<button class="btn pri" type="button" id="pCreate">Create ${T.n.toLowerCase()} project</button><p class="sample">Demo: the project isn’t saved and no renders are queued.</p></div></div></div>`};
function sync3d(){p3?.update(S)}
LH.after.newproj=()=>{bindEd();const el=$('#p3d');const go=()=>{$('#p3l')?.remove();p3=window.Plan3D.mount(el,{onSelect:(f,i)=>{if(f!==S.f){S.f=f;S.sel=i;LH.route(true);return}selectRoom(i,false)}});window.__p3=p3;if(p3&&S.walk){S.walk=0;setTimeout(()=>p3.setMode('walk'),50)}if(!p3)el.insertAdjacentHTML('beforeend','<p class="tnote">3D needs WebGL, which is off in this browser.</p>');sync3d()};if(window.Plan3D)go();else window.addEventListener('plan3d-ready',go,{once:true})};
function redraw(){$('#pedw').innerHTML=svg();$('#rlist').innerHTML=list();bindEd();sync3d()}
const UNDO=[],REDO=[];const snap=()=>JSON.stringify({floors:S.floors,sel:S.sel});
function pushUndo(before){UNDO.push(before);if(UNDO.length>60)UNDO.shift();REDO.length=0;undoBtns()}
function undoBtns(){const u=$('#pUndo'),r=$('#pRedo');if(u)u.disabled=!UNDO.length;if(r)r.disabled=!REDO.length}
function restore(from,to){if(!from.length)return;to.push(snap());const st=JSON.parse(from.pop());S.floors=st.floors;S.sel=st.sel;if(S.f>=S.floors.length)S.f=0;redraw();undoBtns();toast(from===UNDO?'Undone':'Redone')}
function selectRoom(i,fly=true){S.sel=i;$('#pedw').innerHTML=svg();$('#rlist').innerHTML=list();bindEd();if(fly&&i!=null)p3?.select?.(S.f,i)}
function bindEd(){const sv=$('#ped');if(!sv)return;const [pw,pd]=S.plot,k=40,pad=20;
 const pt=e=>{const s2=$('#ped'),r=s2.getBoundingClientRect(),sx=(e.clientX-r.left)/r.width*(pw*k+pad*2),sy=(e.clientY-r.top)/r.height*(pd*k+pad*2);return[Math.round(((sx-pad)/k)*2)/2,Math.round((pd-(sy-pad)/k)*2)/2]};
 sv.onpointerdown=e=>{if(e.button)return;e.preventDefault();const hdl=e.target.closest('[data-h]'),gr=e.target.closest('[data-ri]');const [x,y]=pt(e);let drag;
  if(hdl){drag={mode:'resize',h:hdl.dataset.h,r0:{...S.floors[S.f][S.sel]}}}
  else if(gr){const i=+gr.dataset.ri,ch=S.sel!==i;S.sel=i;drag={mode:'move',x,y,r0:{...S.floors[S.f][i]},ch};$('#pedw').innerHTML=svg()}
  else drag={mode:'new',x,y};
  drag.before=snap();drag.moved=false;
  const mv=ev=>{const [x2,y2]=pt(ev);const r=S.floors[S.f][S.sel];
   if(drag.mode==='move'){const dx=x2-drag.x,dy=y2-drag.y,w=drag.r0.x1-drag.r0.x0,h=drag.r0.y1-drag.r0.y0;const nx=Math.max(0,Math.min(pw-w,drag.r0.x0+dx)),ny=Math.max(0,Math.min(pd-h,drag.r0.y0+dy));if(nx!==r.x0||ny!==r.y0){r.x0=nx;r.y0=ny;r.x1=nx+w;r.y1=ny+h;drag.moved=true;$('#pedw').innerHTML=svg()}}
   else if(drag.mode==='resize'){const q={...drag.r0},cx=Math.max(0,Math.min(pw,x2)),cy=Math.max(0,Math.min(pd,y2));if(drag.h.includes('w'))q.x0=Math.min(cx,q.x1-1);else q.x1=Math.max(cx,q.x0+1);if(drag.h.includes('n'))q.y1=Math.max(cy,q.y0+1);else q.y0=Math.min(cy,q.y1-1);
    if(q.x0!==r.x0||q.x1!==r.x1||q.y0!==r.y0||q.y1!==r.y1){Object.assign(r,{x0:q.x0,x1:q.x1,y0:q.y0,y1:q.y1});drag.moved=true;$('#pedw').innerHTML=svg()}}
   else{drag.x2=Math.max(0,Math.min(pw,x2));drag.y2=Math.max(0,Math.min(pd,y2));const s2=$('#ped');s2.querySelector('#ghost')?.remove();const X=v=>pad+v*k,Y=v=>pad+(pd-v)*k;const gw=Math.abs(drag.x2-drag.x),gh=Math.abs(drag.y2-drag.y);
    s2.insertAdjacentHTML('beforeend',`<g id="ghost" pointer-events="none"><rect x="${X(Math.min(drag.x,drag.x2))}" y="${Y(Math.max(drag.y,drag.y2))}" width="${gw*k}" height="${gh*k}" fill="var(--acc-soft)" stroke="var(--acc)" stroke-width="2" stroke-dasharray="6 4" rx="2"/><text x="${X((drag.x+drag.x2)/2)}" y="${Y((drag.y+drag.y2)/2)+4}" text-anchor="middle" font-size="12" fill="var(--acc-ink)" font-family="JetBrains Mono,monospace">${gw} × ${gh} m</text></g>`)}};
  const up=()=>{window.removeEventListener('pointermove',mv);
   if(drag.mode==='new'&&drag.x2!=null){const x0=Math.min(drag.x,drag.x2),x1=Math.max(drag.x,drag.x2),y0=Math.min(drag.y,drag.y2),y1=Math.max(drag.y,drag.y2);if((x1-x0)>=1&&(y1-y0)>=1){pushUndo(drag.before);S.floors[S.f].push(R('Room '+(S.floors[S.f].length+1),x0,y0,x1,y1));S.sel=S.floors[S.f].length-1;redraw();setTimeout(()=>{const inp=$(`[data-rn="${S.sel}"]`);inp?.focus();inp?.select()},60);return}}
   if(drag.moved){pushUndo(drag.before);redraw();return}
   if(drag.mode==='new'){if(S.sel!=null)selectRoom(null,false);else $('#pedw').innerHTML=svg(),bindEd();return}
   selectRoom(S.sel,true)};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up,{once:true})}}
document.addEventListener('keydown',e=>{if(location.hash!=='#newproj')return;const tag=e.target.tagName;if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT')return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?restore(REDO,UNDO):restore(UNDO,REDO);return}
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='y'){e.preventDefault();restore(REDO,UNDO);return}
 if(e.target.closest?.('.p3d'))return;
 const r=S.floors[S.f][S.sel];if(!r)return;const [pw,pd]=S.plot;
 if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();pushUndo(snap());S.floors[S.f].splice(S.sel,1);S.sel=null;redraw();return}
 if(e.key==='Escape'){selectRoom(null,false);return}
 const st=e.shiftKey?1:.5,mv={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,st],ArrowDown:[0,-st]}[e.key];if(!mv)return;e.preventDefault();
 const w=r.x1-r.x0,h=r.y1-r.y0,nx=Math.max(0,Math.min(pw-w,r.x0+mv[0])),ny=Math.max(0,Math.min(pd-h,r.y0+mv[1]));if(nx===r.x0&&ny===r.y0)return;pushUndo(snap());r.x0=nx;r.y0=ny;r.x1=nx+w;r.y1=ny+h;clearTimeout(window.__kt);$('#pedw').innerHTML=svg();bindEd();window.__kt=setTimeout(sync3d,180)});
document.addEventListener('click',e=>{if(location.hash!=='#newproj')return;const rs=e.target.closest('[data-rsel]');if(rs&&!e.target.closest('button,input')){selectRoom(+rs.dataset.rsel,true);return}const t=e.target.closest('button');if(!t)return;const d=t.dataset;
 if(d.ptype){load(d.ptype);LH.route(true);return}
 if(d.pf){S.f=+d.pf;S.sel=null;LH.route(true);return}
 if(t.id==='addFloor'){S.floors.push(JSON.parse(JSON.stringify(S.floors[S.floors.length-1])));S.f=S.floors.length-1;LH.route(true);return}
 if(d.rdel){pushUndo(snap());S.floors[S.f].splice(+d.rdel,1);S.sel=null;redraw();return}
 if(t.id==='pUndo'){restore(UNDO,REDO);return}if(t.id==='pRedo'){restore(REDO,UNDO);return}
 if(d.cut){S.cut=d.cut==='1';$$('[data-cut]').forEach(b=>b.classList.toggle('on',b===t));sync3d();return}
 if(t.id==='pCreate'){const role=LH.getRole();LH.notify(role==='Owner'?'Builder':'Owner',`${role==='Owner'?'S. Kale':'Vikram'} started a new ${TYPES[S.t].n.toLowerCase()} project with ${S.floors.flat().length} rooms.`,'newproj');toast('Project created. Photoreal views would be ready by tomorrow morning.');return}
});
document.addEventListener('focusin',e=>{const n=e.target.dataset?.rn;if(n!==undefined&&location.hash==='#newproj'&&S.sel!==+n){S.sel=+n;$('#pedw').innerHTML=svg();bindEd();$$('.rr').forEach((x,i)=>x.classList.toggle('on',i===+n));p3?.select?.(S.f,+n)}});
document.addEventListener('input',e=>{if(e.target.dataset.rn!==undefined){S.floors[S.f][+e.target.dataset.rn].n=e.target.value;$('#pedw').innerHTML=svg();bindEd();sync3d()}});
document.addEventListener('change',e=>{if(e.target.id==='pUp'&&e.target.files[0]){S.upload=e.target.files[0].name;LH.notify(LH.getRole(),`Plan received: ${S.upload}. We’ll notify you when it’s traced.`,'newproj');LH.route(true)}});
}
