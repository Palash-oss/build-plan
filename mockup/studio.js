{
const LH=window.LH,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const {esc,inr,toast}=LH;
const W=1600,H=1000;
const VIEWS=[{k:'liv_sofa',n:'Living, seating'},{k:'liv_tv',n:'Living, TV wall'},{k:'kitchen',n:'Kitchen'}];
const VMETA={liv_sofa:{vars:['var_oak_walnut','var_oak_marble','var_oak_kota','var_oak_tile'],items:['floorlamp','pendants']},
 liv_tv:{vars:['var_oak_walnut','var_oak_marble','var_oak_kota','var_oak_tile'],items:['tv55','tv65','tv75','soundbar','ac','fan','floorlamp']},
 kitchen:{vars:['var_mrb_granite','var_mrb_quartz','var_ftile_white','var_ftile_terrazzo'],items:['fridge_single','fridge_double','fridge_sbs','microwave','dishwasher']}};
const GMAP={1:'wall',2:'slat',3:'floor',4:'sofa',5:'rug',7:'wood',9:'cab',10:'counter',11:'splash',12:'kfloor'};
const LIV=['liv_sofa','liv_tv'];
const CATS=[
 {k:'wall',n:'Walls',g:'Finishes',views:LIV,type:'color',opts:[['Chalk white',null,0,'#EFEDE9'],['Linen','#E2D6C2',0],['Sage','#A3B198',0],['Monsoon grey','#A5AAAD',0],['Terracotta','#B8653F',0],['Deep teal','#2F5D5B',0],['Ink blue','#33415A',0]]},
 {k:'slat',n:'Feature wall',g:'Finishes',views:['liv_tv'],type:'color',opts:[['Walnut slats',null,0,'#6E4E36'],['Oak slats','#B58C62',0],['Charcoal slats','#2E2E2F',0],['Ivory slats','#E6E0D4',0]]},
 {k:'floor',n:'Floor',g:'Finishes',views:LIV,type:'var',note:'Living and dining, 42.6 m²',opts:[['Engineered oak',null,0,'#B48A62'],['Walnut','var_oak_walnut',29800,'#6B4A33'],['Italian marble','var_oak_marble',76700,'#E6E2DB'],['Kota stone','var_oak_kota',-74500,'#74837A'],['Vitrified tile','var_oak_tile',-55400,'#CFCBC4']]},
 {k:'wood',n:'Woodwork',g:'Finishes',views:['liv_tv','liv_sofa'],type:'color',note:'TV unit, dining table, sideboard',opts:[['Walnut',null,0,'#5C4130'],['Natural oak','#B08A63',0],['White lacquer','#ECEAE5',12000],['Matte black','#2B2B2C',8000]]},
 {k:'sofa',n:'Sofa',g:'Furniture',views:['liv_sofa'],type:'color',note:'Your own furniture, to judge the look',opts:[['Linen grey',null,0,'#8F8A82'],['Oat','#CDBFA8',0],['Forest','#4E6650',0],['Rust','#A0522D',0],['Navy','#2E3A52',0],['Charcoal','#3B3B3D',0]]},
 {k:'rug',n:'Rug',g:'Furniture',views:LIV,type:'color',opts:[['Ivory',null,0,'#CFC6B6'],['Jute','#B79E78',0],['Slate','#6F7378',0],['Terracotta','#A8603F',0]]},
 {k:'cab',n:'Cabinets',g:'Kitchen',views:['kitchen'],type:'color',opts:[['White lacquer',null,0,'#F1EFEA'],['Sage','#9DAA94',9000],['Navy','#2F3D55',9000],['Graphite','#3E4043',9000],['Walnut veneer','#6B4A33',38000]]},
 {k:'counter',n:'Countertop',g:'Kitchen',views:['kitchen'],type:'var',opts:[['White marble',null,0,'#ECE9E3'],['Black granite','var_mrb_granite',-9000,'#232427'],['Beige quartz','var_mrb_quartz',22000,'#E3D9C8']]},
 {k:'splash',n:'Backsplash',g:'Kitchen',views:['kitchen'],type:'color',opts:[['Ivory tile',null,0,'#E9E4DA'],['Sage tile','#8FA08A',4500],['Terracotta tile','#B4683F',4500],['Charcoal tile','#3A3B3D',4500]]},
 {k:'kfloor',n:'Kitchen floor',g:'Kitchen',views:['kitchen'],type:'var',opts:[['Warm grey tile',null,0,'#D6D3CD'],['White tile','var_ftile_white',0,'#EEEDEA'],['Terrazzo','var_ftile_terrazzo',14500,'#CFC7BA']]},
 {k:'tv',n:'Television',g:'Appliances',views:['liv_tv'],type:'one',opts:[['None',null,0],['55-inch','tv55',62000],['65-inch','tv65',98000],['75-inch','tv75',165000]]},
 {k:'air',n:'Sound and air',g:'Appliances',views:['liv_tv'],type:'toggle',opts:[['Soundbar','soundbar',24000],['Split AC, 1.5 t','ac',46000],['Ceiling fan','fan',6800]]},
 {k:'light',n:'Lighting',g:'Appliances',views:['liv_sofa','liv_tv'],type:'toggle',opts:[['Floor lamp','floorlamp',14000],['Dining pendants','pendants',18000]]},
 {k:'fridge',n:'Fridge',g:'Appliances',views:['kitchen'],type:'one',opts:[['None',null,0],['Single door','fridge_single',24000],['Double door','fridge_double',48000],['Side-by-side','fridge_sbs',112000]]},
 {k:'kapp',n:'Kitchen appliances',g:'Appliances',views:['kitchen'],type:'toggle',opts:[['Microwave','microwave',14000],['Built-in dishwasher','dishwasher',46000]]}];
const CAT=Object.fromEntries(CATS.map(c=>[c.k,c]));
const BASE={wall:'Chalk white',slat:'Walnut slats',floor:'Engineered oak',wood:'Walnut',sofa:'Linen grey',rug:'Ivory',cab:'White lacquer',counter:'White marble',splash:'Ivory tile',kfloor:'Warm grey tile',tv:'None',fridge:'None',items:[]};
const clone=o=>JSON.parse(JSON.stringify(o));
const V2={...clone(BASE),wall:'Sage',floor:'Walnut',sofa:'Forest',rug:'Jute',tv:'55-inch',fridge:'Double door',items:['ac','fan','floorlamp','pendants']};
const V3={...clone(V2),counter:'Black granite',items:[...V2.items,'dishwasher']};
const VERS=[{n:1,by:'Ananya Rao, architect',role:'Architect',at:'2 Sep',note:'Standard specification from the developer.',cfg:clone(BASE),st:'agreed'},
 {n:2,by:'S. Kale',role:'Owner',at:'12 Dec',note:'Sage walls, walnut floor, forest-green sofa, appliances.',cfg:V2,st:'sent'},
 {n:3,by:'Vikram, site engineer',role:'Builder',at:'Today, 10:42',note:'Black granite instead of marble: marble stains with turmeric and oil. Added the dishwasher so its water point goes in before plaster.',cfg:V3,st:'sent'}];
let draft=clone(V3),from=3,view='liv_sofa',cat='wall',cmp=null,cmpPos=50,noteOpen=false;
const who=r=>r==='Owner'?'S. Kale':'Vikram';
const other=()=>LH.getRole()==='Owner'?'Builder':'Owner';
const opt=(k,cfg)=>CAT[k].opts.find(o=>o[0]===cfg[k]);
function price(cfg){let fin=0,app=0;for(const c of CATS){if(c.type==='toggle'){for(const o of c.opts)if(cfg.items.includes(o[1]))app+=o[2]}else{const o=opt(c.k,cfg);if(!o)continue;(c.g==='Appliances'?(app+=o[2]):(fin+=o[2]))}}return{fin,app}}
function checks(cfg){const r=[];
 if(cfg.fridge==='Side-by-side')r.push(['Side-by-side fridge needs a 0.9 m niche; the plan has 0.8 m. Widen it before plaster.',6500,22000]);
 if(cfg.items.includes('dishwasher'))r.push(['Dishwasher needs a water inlet and drain under the counter.',3800,15000]);
 if(cfg.items.includes('ac'))r.push(['Split AC needs a 16 A point and a drain pipe in the wall.',2900,11000]);
 if(cfg.items.includes('fan'))r.push(['Ceiling fan needs a hook box cast into the slab.',900,4500]);
 if(['65-inch','75-inch'].includes(cfg.tv))r.push(['A '+cfg.tv+' TV with soundbar needs 4 sockets on the TV wall; the plan has 2.',2400,9500]);
 if(cfg.items.includes('pendants'))r.push(['Dining pendants need two ceiling points over the table.',1600,6000]);
 return r}
function diff(a,b){const out=[];for(const c of CATS){if(c.type==='toggle'){for(const o of c.opts){const x=a.items.includes(o[1]),y=b.items.includes(o[1]);if(x!==y)out.push([c.n,(y?'Add ':'Remove ')+o[0].toLowerCase()])}}else if(a[c.k]!==b[c.k])out.push([c.n,`${a[c.k]} → ${b[c.k]}`])}return out}
const fmt=n=>(n<0?'−':n>0?'+':'')+inr(Math.abs(n));

/* ---------- compositor ---------- */
const cache={};
const loadImg=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error(src));i.src=src});
async function loadView(k){if(cache[k])return cache[k];const p=`img/cfg/${k}/`,m=VMETA[k];
 const [base,alb,mask,...rest]=await Promise.all([loadImg(p+'base.webp'),loadImg(p+'alb.webp'),loadImg(p+'mask.png'),...m.vars.map(v=>loadImg(p+v+'.webp')),...m.items.map(i=>loadImg(p+'item_'+i+'.webp'))]);
 const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});
 const get=img=>{x.clearRect(0,0,W,H);x.drawImage(img,0,0,W,H);return x.getImageData(0,0,W,H).data};
 const b=get(base),a=get(alb),md=get(mask),ids=new Uint8Array(W*H),sum=new Float64Array(16),cnt=new Float64Array(16);
 for(let i=0,p=0;p<ids.length;p++,i+=4){const g=Math.round(md[i]/16);ids[p]=g;sum[g]+=(.2126*a[i]+.7152*a[i+1]+.0722*a[i+2])/255;cnt[g]++}
 const ml=[...sum].map((s,g)=>cnt[g]?s/cnt[g]:1);const vars={};m.vars.forEach((v,j)=>vars[v]=get(rest[j]));const items={};m.items.forEach((it,j)=>items[it]=rest[m.vars.length+j]);
 return cache[k]={b,a,ids,ml,vars,items}}
const soft=x=>x<190?x:190+65*(1-Math.exp(-(x-190)/65));
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
function paint(canvas,k,cfg){const d=cache[k];if(!d)return;const ctx=canvas.getContext('2d');const out=ctx.createImageData(W,H),o=out.data,{b,a,ids,ml}=d;
 const G=new Array(16).fill(null);
 for(const [g,key] of Object.entries(GMAP)){const c=CAT[key],op=opt(key,cfg);if(!op||!op[1])continue;
  if(c.type==='color'){const [r,gg,bb]=hex(op[1]);G[g]={t:1,c:[r,gg,bb],m:ml[g]}}else if(c.type==='var'&&d.vars[op[1]])G[g]={t:2,v:d.vars[op[1]]}}
 for(let p=0,i=0;p<ids.length;p++,i+=4){const s=G[ids[p]];
  if(!s){o[i]=b[i];o[i+1]=b[i+1];o[i+2]=b[i+2];o[i+3]=255;continue}
  if(s.t===1){const f=((.2126*a[i]+.7152*a[i+1]+.0722*a[i+2])/255)/s.m;
   for(let c=0;c<3;c++){const na=s.c[c]*f*255,r=Math.min(4,na/Math.max(a[i+c],10));o[i+c]=soft(b[i+c]*r)}}
  else{const v=s.v;for(let c=0;c<3;c++){const r=Math.min(4,v[i+c]/Math.max(a[i+c],10));o[i+c]=soft(b[i+c]*r)}}
  o[i+3]=255}
 ctx.putImageData(out,0,0);
 for(const [it,img] of Object.entries(d.items)){if(itemOn(cfg,it))ctx.drawImage(img,0,0,W,H)}}
function itemOn(cfg,it){if(cfg.items.includes(it))return true;for(const c of CATS)if(c.type==='one'){const o=c.opts.find(o=>o[1]===it);if(o)return cfg[c.k]===o[0]}return false}
let front='cA',busy=false,queued=false;
async function draw(){const st=$('#stage');if(!st)return;if(busy){queued=true;return}busy=true;
 try{await loadView(view)}catch(e){$('#sld').textContent='The photoreal views could not load. Check your connection and reload.';busy=false;return}
 $('#sld')?.remove();const back=front==='cA'?'cB':'cA';const bc=$('#'+back);bc.width=W;bc.height=H;paint(bc,view,draft);bc.style.opacity=1;$('#'+front).style.opacity=0;front=back;
 if(cmp){const cc=$('#cC');cc.width=W;cc.height=H;paint(cc,view,VERS.find(v=>v.n===cmp).cfg)}
 busy=false;if(queued){queued=false;draw()}}

/* ---------- view ---------- */
function optCard(c,o){const t=c.type;let on,flag=false,sw;
 if(t==='toggle')on=draft.items.includes(o[1]);else on=draft[c.k]===o[0];
 const ck=checks({...draft,...(t==='toggle'?{items:on?draft.items:[...draft.items,o[1]]}:{[c.k]:o[0]})}).length>checks(draft).length&&!on;
 if(t==='color'||t==='var')sw=`<div class="sw" style="background:${o[3]||o[1]}"></div>`;
 else sw=o[1]?`<div class="sw" style="background:var(--sunk);display:grid;place-items:center;font:500 15px var(--m);color:var(--ink2)">${esc(o[0].replace('-inch','″').replace('Split AC, 1.5 t','AC'))}</div>`:`<div class="sw none">None</div>`;
 const p=o[2];return `<button type="button" class="opt${on?' on':''}" data-o="${c.k}|${esc(o[0])}" aria-pressed="${on}">${sw}<b>${esc(o[0])}</b><span>${p?fmt(p):t==='toggle'||c.g==='Appliances'?'':'Included'}</span>${ck?'<i class="flag" title="Needs site work"></i>':''}</button>`}
function sideHTML(){const role=LH.getRole(),base=VERS.find(v=>v.n===from),d=diff(base.cfg,draft),pr=price(draft),ch=checks(draft),last=VERS[VERS.length-1],now=ch.reduce((s,c)=>s+c[1],0),later=ch.reduce((s,c)=>s+c[2],0);
 const incoming=last.role!==role&&last.role!=='Architect'&&last.st==='sent';
 return `${incoming?`<div class="card"><div class="bd" style="display:grid;gap:10px"><span class="tag warn" style="justify-self:start"><span class="dot"></span>Waiting for you</span><h4>${esc(last.by.split(',')[0])} sent version ${last.n}</h4><p class="sm ink2">${esc(last.note)}</p><div class="row"><button class="btn pri sm" type="button" id="vAccept">Accept version ${last.n}</button><button class="btn sm" type="button" data-cmpv="${last.n-1}">Compare with v${last.n-1}</button></div></div></div>`:''}
 <div class="card"><div class="hd"><h4>${d.length?'Unsaved changes':'Version '+from}</h4>${d.length?`<span class="tag warn">Draft</span>`:`<span class="tag ${base.st==='agreed'?'ok':''}">${base.st==='agreed'?'Agreed':base.st==='sent'?'Sent':'Saved'}</span>`}</div>
  <div class="bd" style="display:grid;gap:12px">${d.length?`<div class="chg">${d.map(x=>`<div><span>${esc(x[0])}</span>${esc(x[1])}</div>`).join('')}</div>
  ${noteOpen?`<label class="f">Note for ${role==='Owner'?'Vikram':'S. Kale'}<textarea class="in" id="vNote">${esc(d.map(x=>x[0]+': '+x[1].split('→').pop().trim()).join('. '))}.</textarea></label><div class="row"><button class="btn pri sm" type="button" id="vSend">Save and send as version ${VERS.length+1}</button><button class="btn ghost sm" type="button" id="vCancel">Cancel</button></div>`:`<div class="row"><button class="btn pri sm" type="button" id="vSave">Save as version ${VERS.length+1}</button><button class="btn sm" type="button" id="vReset">Discard</button></div>`}`:`<p class="sm muted">Change anything on the left to start version ${VERS.length+1}. ${role==='Owner'?'Vikram':'S. Kale'} is notified when you send it.</p>`}</div></div>
 <div class="card"><div class="hd"><h4>Cost of these choices</h4></div><div class="bd" style="display:grid;gap:8px;font-size:14px"><div class="spread"><span class="muted">Finishes and woodwork</span><span class="num">${fmt(pr.fin)}</span></div><div class="spread"><span class="muted">Appliances, partner prices</span><span class="num">${inr(pr.app)}</span></div><div class="spread"><span class="muted">Site work before plaster</span><span class="num">${inr(now)}</span></div><div class="spread" style="border-top:1px solid var(--line);padding-top:8px"><b style="font-weight:500">Total over standard</b><b class="num" style="font-weight:500">${fmt(pr.fin+pr.app+now)}</b></div>${ch.length?`<div class="warnl" style="margin-top:6px">${ch.map(c=>`<div>${esc(c[0])} <span class="num">${inr(c[1])}</span> now, <span class="num" style="color:var(--neg)">${inr(c[2])}</span> later.</div>`).join('')}</div>`:''}</div></div>
 <div class="card"><div class="hd"><h4>Versions</h4><span class="sm muted">${VERS.length}</span></div><div class="vh">${[...VERS].reverse().map(v=>`<button type="button" data-cmpv="${v.n}" class="${cmp===v.n?'on':''}"><span class="vn">v${v.n}</span><span><span class="sm">${esc(v.by)}, ${esc(v.at)}</span><br><span class="sm muted">${esc(v.note)}</span><br><span class="tag ${v.st==='agreed'?'ok':v.st==='sent'?'warn':''}" style="margin-top:6px">${v.st==='agreed'?'Agreed':v.st==='sent'?'Sent':'Saved'}</span></span></button>`).join('')}</div><div class="bd sm muted" style="border-top:1px solid var(--line)">Select a version to compare it with your draft.</div></div>`}
LH.V.studio=()=>{const c=CAT[cat];const grp=[...new Set(CATS.map(x=>x.g))];
 return `<div class="ph"><div><h1>Design studio</h1><p>Choose finishes, furniture and appliances on photoreal views of your flat. Every version is shared with ${LH.getRole()==='Owner'?'Vikram, your site engineer':'S. Kale, the owner'}.</p></div>${cmp?`<button class="btn sm" type="button" id="cmpOff">Stop comparing</button>`:''}</div>
 <div class="studio"><div style="display:grid;gap:12px;min-width:0">
  <div class="stage" id="stage"><canvas id="cA" width="${W}" height="${H}" role="img" aria-label="Photoreal view of the ${VIEWS.find(v=>v.k===view).n.toLowerCase()} with your choices"></canvas><canvas id="cB" width="${W}" height="${H}" style="opacity:0" aria-hidden="true"></canvas>
   ${cmp?`<canvas id="cC" class="cmp" width="${W}" height="${H}" aria-hidden="true" style="clip-path:inset(0 ${100-cmpPos}% 0 0)"></canvas><div class="cbar" style="left:${cmpPos}%"></div><span class="clab" style="left:12px">Version ${cmp}</span><span class="clab" style="right:12px">Your draft</span><input class="cr" type="range" min="0" max="100" value="${cmpPos}" id="cmpR" aria-label="Drag to compare version ${cmp} with your draft">`:''}
   <div class="ld" id="sld">Loading the photoreal views…</div></div>
  <div class="views" role="group" aria-label="Views">${VIEWS.map(v=>`<button type="button" data-view="${v.k}" class="${v.k===view?'on':''}" aria-pressed="${v.k===view}"><img src="img/cfg/${v.k}/base.webp" alt="" loading="lazy">${v.n}</button>`).join('')}</div>
  <div class="dock"><div class="cats" role="tablist">${grp.map((g,gi)=>(gi?'<span class="grp"></span>':'')+CATS.filter(x=>x.g===g).map(x=>`<button type="button" role="tab" data-cat="${x.k}" class="${x.k===cat?'on':''}" aria-selected="${x.k===cat}">${x.n}</button>`).join('')).join('')}</div>
   ${c.note?`<p class="sm muted" style="padding:10px 14px 0">${esc(c.note)}</p>`:''}<div class="opts" id="opts">${c.opts.map(o=>optCard(c,o)).join('')}</div></div>
  <p class="sample">Photoreal views of the sample flat, rendered once per layout; finishes change instantly on top. Appliance prices are sample partner prices.</p>
 </div><aside class="side2" id="sside">${sideHTML()}</aside></div>`};
LH.after.studio=()=>{draw()};
function refresh(){const c=CAT[cat];$('#opts').innerHTML=c.opts.map(o=>optCard(c,o)).join('');$('#sside').innerHTML=sideHTML();draw()}
document.addEventListener('click',e=>{if(location.hash!=='#studio')return;const t=e.target.closest('button');if(!t)return;const d=t.dataset;
 if(d.view){view=d.view;$$('.views button').forEach(b=>{b.classList.toggle('on',b===t);b.setAttribute('aria-pressed',b===t)});draw();return}
 if(d.cat){cat=d.cat;const c=CAT[cat];if(!c.views.includes(view)){view=c.views[0];$$('.views button').forEach(b=>b.classList.toggle('on',b.dataset.view===view))}$$('.cats button').forEach(b=>{b.classList.toggle('on',b===t);b.setAttribute('aria-selected',b===t)});LH.route(true);return}
 if(d.o){const [k,n]=d.o.split('|');const c=CAT[k];if(c.type==='toggle'){const it=c.opts.find(o=>o[0]===n)[1];draft.items=draft.items.includes(it)?draft.items.filter(x=>x!==it):[...draft.items,it]}else draft[k]=n;if(!c.views.includes(view)){view=c.views[0]}refresh();return}
 if(d.cmpv){cmp=+d.cmpv===cmp?null:+d.cmpv;LH.route(true);return}
 if(t.id==='cmpOff'){cmp=null;LH.route(true);return}
 if(t.id==='vReset'){draft=clone(VERS.find(v=>v.n===from).cfg);noteOpen=false;refresh();return}
 if(t.id==='vSave'){noteOpen=true;$('#sside').innerHTML=sideHTML();$('#vNote')?.focus();return}
 if(t.id==='vCancel'){noteOpen=false;$('#sside').innerHTML=sideHTML();return}
 if(t.id==='vSend'){const role=LH.getRole(),n=VERS.length+1,note=$('#vNote').value.trim()||'Updated choices.';VERS.push({n,by:role==='Owner'?'S. Kale':'Vikram, site engineer',role,at:'Just now',note,cfg:clone(draft),st:'sent'});from=n;noteOpen=false;
  LH.notify(other(),`${role==='Owner'?'S. Kale':'Vikram'} sent version ${n} of the design: ${note}`,'studio');toast(`Version ${n} saved and sent to ${role==='Owner'?'Vikram':'S. Kale'}.`);refresh();return}
 if(t.id==='vAccept'){const last=VERS[VERS.length-1],role=LH.getRole();last.st='agreed';VERS.forEach(v=>{if(v.n<last.n&&v.st==='sent')v.st='saved'});draft=clone(last.cfg);from=last.n;
  const ch=checks(last.cfg);let added=0;for(const c of ch){if(LH.DEC.some(x=>x.title===c[0]))continue;LH.DEC.push({id:'s'+Date.now()+added,from:'Design studio, version '+last.n,room:c[0].includes('fridge')||c[0].includes('Dishwasher')?'kitchen':'living',title:c[0].replace(/\.$/,''),why:'Comes from the agreed design. The site team needs this before plaster.',now:c[1],later:c[2],by:'Before plaster, '+LH.wk(18),st:'open'});added++}
  LH.notify(last.role,`${role==='Owner'?'S. Kale':'Vikram'} accepted version ${last.n}.`,'studio');toast(`Version ${last.n} agreed.${added?` ${added} site-work item${added>1?'s':''} added to Decisions.`:''}`);refresh();LH.route(true);return}
});
document.addEventListener('input',e=>{if(e.target.id==='cmpR'){cmpPos=+e.target.value;$('#cC').style.clipPath=`inset(0 ${100-cmpPos}% 0 0)`;$('.cbar').style.left=cmpPos+'%'}});
LH.studio={CATS,get draft(){return draft},get VERS(){return VERS}};
}
