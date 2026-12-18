/* Live home: launch features for the demo.
   Sign-in with OTP, signed approvals with a tamper-evident record, WhatsApp alerts, site updates from a phone,
   snag list, documents, home-loan demand letters, possession tracker, material list, interiors quotes,
   a developer view of every flat, Hindi menu. All data is sample data; nothing is really sent. */
{
const LH=window.LH,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const {esc,inr,L,toast}=LH;
const OWNER='S. Kale',PHONE='+91 98200 •••45',CODE='482913';
const now=()=>new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:false});
const owner=()=>LH.getRole()==='Owner';
const ICON={doc:'<path d="M5 2h7l4 4v12H5Z"/><path d="M12 2v4h4M8 10h6M8 13h6M8 16h4"/>',pin:'<path d="M10 18s6-5.2 6-10A6 6 0 0 0 4 8c0 4.8 6 10 6 10Z"/><circle cx="10" cy="8" r="2"/>',lock:'<rect x="4" y="9" width="12" height="9" rx="1.5"/><path d="M7 9V6a3 3 0 0 1 6 0v3"/>',cam:'<path d="M3 6h3l1.5-2h5L14 6h3v11H3Z"/><circle cx="10" cy="11" r="3"/>',check:'<path d="m4 10 4 4 8-8"/>'};
const ic=(k,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------- modal ---------- */
let lastFocus=null;
function modal(html,o={}){closeM();lastFocus=document.activeElement;const m=document.createElement('div');m.className='mdl';m.innerHTML=`<div class="mbox${o.wide?' wide':''}" role="dialog" aria-modal="true" aria-label="${esc(o.label||'Dialog')}"><button class="mx" type="button" data-mclose aria-label="Close">✕</button>${html}</div>`;document.body.appendChild(m);
 m.addEventListener('click',e=>{if(e.target===m||e.target.closest('[data-mclose]'))closeM()});setTimeout(()=>(m.querySelector('input:not([type=file]),textarea,select,.btn.pri')||m.querySelector('.mx')).focus(),30);return m}
function closeM(){const m=$('.mdl');if(m){m.remove();lastFocus?.focus?.()}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('.mdl'))closeM()});

/* ---------- tamper-evident record of signed actions ---------- */
const REC=[];
async function sha(t){if(!crypto?.subtle)return [...t].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7).toString(16).padStart(8,'0').repeat(8);const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const body=r=>[r.what,r.amount||0,r.by,r.method,r.at,r.prev].join('|');
async function addRec(r){r.prev=REC.length?REC[REC.length-1].hash:'0'.repeat(64);r.hash=await sha(body(r));REC.push(r);return r}
(async()=>{for(const r of[
 {what:'Agreement for sale signed',amount:14800000,by:OWNER,method:'Aadhaar e-sign',at:'3 Oct 2026, 11:04'},
 {what:'Approved: teak main door instead of the flush door',amount:38000,by:OWNER,method:`OTP to ${PHONE}`,at:'9 Nov 2026, 18:21'},
 {what:'Declined: false ceiling with cove lighting',amount:86000,by:OWNER,method:`OTP to ${PHONE}`,at:'26 Oct 2026, 09:47'},
 {what:'Released: slab of floor 12 instalment, 15%',amount:2220000,by:OWNER,method:`OTP to ${PHONE}`,at:'24 Nov 2026, 12:30'},
 {what:'Released: blockwork instalment, 5%',amount:740000,by:OWNER,method:`OTP to ${PHONE}`,at:'12 Dec 2026, 16:05'}])await addRec(r)})();

/* sign before an approval, decline or payment release takes effect */
LH.sign=(x,ok,done)=>{const pay=x.kind==='pay',amt=pay?x.amt:x.now,verb=ok?(pay?'Release':'Approve'):'Decline';
 const m=modal(`<h3>${verb} and sign</h3><p class="sm muted" style="margin-top:6px">This becomes a dated record that neither side can edit later.</p>
  <div class="sbox"><b>${esc(x.title)}</b><div class="spread sm"><span class="muted">${pay?'Instalment':'Cost now'}</span><span class="num">${amt?(pay?L(amt):inr(amt)):'No cost'}</span></div>${!pay&&ok&&x.later?`<div class="spread sm"><span class="muted">Cost if decided later</span><span class="num">${inr(x.later)}</span></div>`:''}<div class="spread sm"><span class="muted">Signed by</span><span>${OWNER}</span></div></div>
  <label class="f">Code sent to ${PHONE} by SMS and WhatsApp<input class="in otp" id="otpIn" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" aria-describedby="otpHelp"></label>
  <p class="sm muted" id="otpHelp">Demo code: <b class="num">${CODE}</b>. <button type="button" class="lnk" id="otpFill">Fill it in</button></p><p class="sm err hide" id="otpErr" role="alert">That code doesn’t match. Check the latest message and try again.</p>
  <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn" type="button" data-mclose>Cancel</button><button class="btn pri" type="button" id="otpGo">${verb} and sign</button></div>`,{label:verb+' and sign'});
 m.querySelector('#otpFill').onclick=()=>{m.querySelector('#otpIn').value=CODE;m.querySelector('#otpGo').focus()};
 const go=async()=>{if(m.querySelector('#otpIn').value.replace(/\D/g,'')!==CODE){m.querySelector('#otpErr').classList.remove('hide');return}
  await addRec({what:`${ok?(pay?'Released':'Approved'):'Declined'}: ${x.title}`,amount:amt,by:OWNER,method:`OTP to ${PHONE}`,at:`${LH.today()} 2026, ${now()}`});closeM();done()};
 m.querySelector('#otpGo').onclick=go;m.querySelector('#otpIn').onkeydown=e=>{if(e.key==='Enter')go()}};
LH.onDecide=(x,ok)=>{LH.notify('Builder',`${OWNER} ${ok?(x.kind==='pay'?'released':'approved'):'declined'} “${x.title}”. Signed with OTP.`,'records')};

/* ---------- WhatsApp alerts (simulated) ---------- */
const WA=[{to:'Owner',t:'Vikram proposed version 3 of your design: black granite counter and a dishwasher point.',at:'10:42',link:'studio'},{to:'Owner',t:'Decision needed by Monday: add two power points on the TV wall. Cost now ₹2,400, after plaster ₹9,500.',at:'Yesterday',link:'decisions'},{to:'Builder',t:'S. Kale asked a question on “Move the hob 30 cm to the left”.',at:'Yesterday',link:'site-week'}];
LH.onNotify=(to,t,link)=>{if(LH.CH[to]?.wa)WA.unshift({to,t,at:now(),link})};

/* ---------- menu ---------- */
const NAVO=[['overview','Overview'],['studio','Design studio'],['tour','Virtual tour'],['decisions','Decisions'],['schedule','Schedule'],['~m','Money'],['payments','Payments'],['loan','Home loan'],['~h','Handover'],['snags','Snag list'],['docs','Documents'],['records','Signed records'],['~x','More'],['messages','WhatsApp'],['boq','Material list'],['interiors','Interiors'],['specs','Specifications'],['newproj','New project']];
const NAVB=[['portfolio','All flats'],['site-week','This week'],['post','Post from phone'],['studio','Design studio'],['site-req','Raise a decision'],['site-pay','Demands'],['~h','Handover'],['snags','Snag list'],['docs','Documents'],['records','Signed records'],['~x','More'],['messages','WhatsApp'],['boq','Material list'],['newproj','New project']];
LH.NAV.Owner.splice(0,LH.NAV.Owner.length,...NAVO);LH.NAV.Builder.splice(0,LH.NAV.Builder.length,...NAVB);
LH.navCount=h=>h==='snags'?SN.filter(s=>owner()?s.st==='fixed':(s.st==='open'||s.st==='fixing')).length:h==='messages'?WA.filter(w=>w.to===LH.getRole()&&w.at===now()).length:0;

/* Hindi menu (preview) */
const HI={'Overview':'अवलोकन','Design studio':'डिज़ाइन स्टूडियो','Virtual tour':'वर्चुअल टूर','Decisions':'निर्णय','Schedule':'समय-सारणी','Money':'पैसा','Payments':'भुगतान','Home loan':'होम लोन','Handover':'हैंडओवर','Snag list':'कमियों की सूची','Documents':'दस्तावेज़','Signed records':'हस्ताक्षरित रिकॉर्ड','More':'और','WhatsApp':'व्हाट्सऐप','Material list':'सामग्री सूची','Interiors':'इंटीरियर','Specifications':'विनिर्देश','New project':'नया प्रोजेक्ट','All flats':'सभी फ़्लैट','This week':'इस सप्ताह','Post from phone':'फ़ोन से अपडेट','Raise a decision':'निर्णय भेजें','Demands':'मांग पत्र'};
let lang='en';try{lang=localStorage.getItem('lh2-lang')||'en'}catch(e){}
LH.tr=t=>lang==='hi'?(HI[t]||t):t;
function langUI(){const f=$('.side .foot');if(!f||$('#langSel'))return;f.insertAdjacentHTML('afterbegin',`<label class="f">Language<select id="langSel"><option value="en">English</option><option value="hi">हिंदी (menu preview)</option></select></label>`);$('#langSel').value=lang;
 $('#langSel').onchange=e=>{lang=e.target.value;try{localStorage.setItem('lh2-lang',lang)}catch(x){}const hb=$('.homebtn');if(hb)hb.lastChild.textContent=lang==='hi'?'होम पेज पर वापस':'Back to home page';LH.route(true);toast(lang==='hi'?'मेनू हिंदी में। पूरा अनुवाद अगले चरण में।':'Menu in English.')}}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',langUI):langUI();

/* ---------- sign in ---------- */
let authStep=1,authRole='Owner',authPhone='98200 12345';
LH.renderAuth=()=>{const a=$('#auth');a.innerHTML=`<div class="auth"><div class="aform"><a class="word" href="#site">${'<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M2 10.5 11 3l9 7.5V20H2Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 20v-6h6v6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'}<span>Live home</span></a>
 <div class="acard">${authStep===1?`<h1>Sign in</h1><p class="muted">Use the mobile number your builder has on file. We’ll send a code.</p>
  <div class="seg arole" role="group" aria-label="I am"><button type="button" data-arole="Owner" class="${authRole==='Owner'?'on':''}">I’m buying a home</button><button type="button" data-arole="Builder" class="${authRole==='Builder'?'on':''}">I’m building</button></div>
  <label class="f">Mobile number<div class="ph1"><span>+91</span><input class="in" id="aPh" inputmode="tel" autocomplete="tel-national" value="${esc(authPhone)}"></div></label>
  <button class="btn pri" type="button" id="aSend" style="width:100%">Send code</button><p class="sm muted">By continuing you agree to the terms. Codes come by SMS and WhatsApp.</p>`
 :`<h1>Enter the code</h1><p class="muted">Sent to +91 ${esc(authPhone)}. <button type="button" class="lnk" id="aBack">Change number</button></p>
  <label class="f">6-digit code<input class="in otp" id="aOtp" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label><p class="sm muted">Demo code: <b class="num">${CODE}</b>. <button type="button" class="lnk" id="aFill">Fill it in</button></p><p class="sm err hide" id="aErr" role="alert">That code doesn’t match. Check the latest message.</p>
  <button class="btn pri" type="button" id="aGo" style="width:100%">Sign in</button>`}</div><p class="sample">Demo: no message is sent and any number works with the code above.</p></div>
 <div class="aimg"><img src="img/living_finished.webp" alt="Photoreal render of a finished living room"><div class="aq"><b>${authRole==='Owner'?'Your flat, every week.':'Every buyer, one update.'}</b><span>${authRole==='Owner'?'Decisions, payments and photos from the site in one place.':'Post once from site; every buyer on the floor sees it.'}</span></div></div></div>`;
 const g=id=>a.querySelector(id);
 a.querySelectorAll('[data-arole]').forEach(b=>b.onclick=()=>{authRole=b.dataset.arole;LH.renderAuth()});
 if(g('#aSend'))g('#aSend').onclick=()=>{const v=g('#aPh').value.replace(/\D/g,'');if(v.length!==10){toast('Enter a 10-digit mobile number.');g('#aPh').focus();return}authPhone=v.slice(0,5)+' '+v.slice(5);authStep=2;LH.renderAuth();a.querySelector('#aOtp').focus()};
 if(g('#aBack'))g('#aBack').onclick=()=>{authStep=1;LH.renderAuth()};
 if(g('#aFill'))g('#aFill').onclick=()=>{g('#aOtp').value=CODE;g('#aGo').focus()};
 const go=()=>{if(g('#aOtp').value!==CODE){g('#aErr').classList.remove('hide');return}authStep=1;LH.setRole(authRole);toast(authRole==='Owner'?'Signed in. Welcome back, S. Kale.':'Signed in as Vikram, site engineer.');location.hash=authRole==='Owner'?'overview':'portfolio'};
 if(g('#aGo')){g('#aGo').onclick=go;g('#aOtp').onkeydown=e=>{if(e.key==='Enter')go()}}};

/* ---------- possession tracker on the overview ---------- */
const PROMISED=new Date(2027,5,30),FORECAST=new Date(2027,6,14);
const dt=d=>d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
LH.after.overview=()=>{const col=$('#view .grid>div:last-child');if(!col)return;const late=Math.round((FORECAST-PROMISED)/864e5);
 col.insertAdjacentHTML('afterbegin',`<div class="card"><div class="hd"><h4>Possession</h4><span class="tag warn">${Math.round(late/7)} weeks late</span></div><div class="bd" style="display:grid;gap:10px">
  <div class="pbar"><i style="width:${Math.round(LH.WEEK/38*100)}%"></i><span class="pmk" style="left:88%" title="Promised"></span><span class="pmk f" style="left:94%" title="Forecast"></span></div>
  <div class="spread sm"><span class="row" style="gap:6px"><i class="lg"></i>Promised</span><b class="num">${dt(PROMISED)}</b></div><div class="spread sm"><span class="row" style="gap:6px"><i class="lg f"></i>Forecast</span><b class="num" style="color:var(--warn)">${dt(FORECAST)}</b></div>
  <p class="sm ink2">Forecast from real progress: blockwork finished two days behind and plaster crews start a week later than planned. The promised date is the one registered with RERA.</p><a class="sm" href="#docs">See the registration and agreement</a></div></div>`)};

/* ---------- post from phone (builder) ---------- */
let pPhotos=[],pOffline=false,pQueue=0;
LH.V.post=()=>`<div class="ph"><div><h1>Post from phone</h1><p>What the site engineer sees on site. Photos are stamped with time and place, so buyers know they’re real and current.</p></div></div>
 <div class="phonewrap"><div class="phone"><div class="pbar2"><span>${now()}</span><span>${pOffline?'No signal':'4G'}</span></div><div class="pscr">
  <h3>Week ${LH.WEEK} update</h3>
  <label class="f">Flat<select class="in" id="poFlat"><option>Tower B, floor 12, flat 1204</option><option>Tower B, floor 12, all 4 flats</option><option>Tower B, all floors (common areas)</option></select></label>
  <label class="f">Stage<select class="in" id="poSt">${LH.STAGES.map(s=>`<option ${s[3]==='c'?'selected':''}>${s[0]}</option>`).join('')}</select></label>
  <label class="f"><span>Progress <span class="num" id="poPv">35</span>%</span><input type="range" id="poPct" min="0" max="100" value="35"></label>
  <label class="camb">${ic('cam',22)}<span>Take or add photos</span><input type="file" id="poPh" accept="image/*" capture="environment" multiple></label>
  <div class="thumbs2" id="poThumbs">${pPhotos.map(u=>`<img src="${u}" alt="Site photo">`).join('')}</div>
  <div class="stamp">${ic('check',16)}<div><b>${pPhotos.length?'Stamped on site':'Will be stamped on site'}</b><span>${LH.today()}, ${now()} · location matches Skyline Residences, Baner</span></div></div>
  <label class="f">Note for the owner<textarea class="in" id="poTx" placeholder="What was done this week, anything they need to decide">Conduits for the second TV-wall socket are in. Waiting for your decision before we close the chase.</textarea></label>
  <label class="row sm"><input type="checkbox" id="poOff" ${pOffline?'checked':''} style="width:18px;height:18px"> Simulate no signal on site</label>
  <button class="btn pri" type="button" id="poGo" style="width:100%">${pOffline?'Save on phone':'Post update'}</button>
  ${pQueue?`<p class="sm muted">${pQueue} update${pQueue>1?'s':''} saved on the phone. ${pOffline?'Sends when signal returns.':''}</p>`:''}</div></div>
  <div class="card"><div class="hd"><h4>What the owner gets</h4></div><div class="bd" style="display:grid;gap:10px"><p class="sm ink2">An app notification and a WhatsApp message with the photos, the stage and your note. Photos without a matching location are marked “not verified”.</p><p class="sm ink2">Choosing “all 4 flats” posts the same update to every buyer on the floor, so you post once.</p></div></div></div>`;
LH.after.post=()=>{$('#poPct').oninput=e=>$('#poPv').textContent=e.target.value;
 $('#poPh').onchange=e=>{pPhotos=[...pPhotos,...[...e.target.files].slice(0,8).map(f=>URL.createObjectURL(f))].slice(-8);LH.route(true)};
 $('#poOff').onchange=e=>{pOffline=e.target.checked;if(!pOffline&&pQueue){toast(`Signal back. ${pQueue} saved update${pQueue>1?'s':''} sent.`);pQueue=0}LH.route(true)};
 $('#poGo').onclick=()=>{if(pOffline){pQueue++;toast('Saved on the phone. It sends when there’s signal.');LH.route(true);return}
  const n=pPhotos.length||3,flat=$('#poFlat').value;LH.UPD.unshift({w:LH.WEEK,t:$('#poTx').value.trim()||'Work continued on site.',st:$('#poSt').value,pct:+$('#poPct').value,ph:n,ver:`${LH.today()}, ${now()}, location matched the site`});
  LH.notify('Owner',`Week ${LH.WEEK} site update: ${$('#poSt').value}, ${$('#poPct').value}% with ${n} photos.`,'overview');pPhotos=[];toast(flat.includes('all')?'Posted to every buyer selected.':'Posted. S. Kale can see it now.');LH.route(true)}};

/* ---------- snag list ---------- */
const SN=[{id:1,room:'mbath',t:'Grout cracked near the shower drain',sev:'Major',st:'open',x:.335,y:.47,at:'15 Dec',ph:2},
 {id:2,room:'master',t:'Wardrobe shutter doesn’t close flush',sev:'Minor',st:'fixing',x:.24,y:.6,at:'14 Dec',ph:1,who:'Ravi, carpenter',due:'20 Dec'},
 {id:3,room:'living',t:'Paint patch showing on the TV wall',sev:'Cosmetic',st:'fixed',x:.47,y:.69,at:'10 Dec',ph:1,fix:'Sanded and repainted, two coats.'},
 {id:4,room:'kitchen',t:'Sink tap leaking at the base',sev:'Major',st:'closed',x:.64,y:.6,at:'2 Dec',ph:1,fix:'Washer replaced, tested for 24 hours.'}];
let snF='all',snSel=null,snAdd=false,snTmp=null;
const SST={open:['Open','neg'],fixing:['Being fixed','warn'],fixed:['Fixed, check it',''],closed:['Closed','ok']};
const nearRoom=(x,y)=>Object.entries(LH.DOLL).reduce((b,[k,[u,v]])=>{const d=(u-x)**2+(v-y)**2;return d<b[1]?[k,d]:b},['living',9])[0];
LH.V.snags=()=>{const c=k=>SN.filter(s=>s.st===k).length,done=SN.length?Math.round(c('closed')/SN.length*100):0,list=SN.filter(s=>snF==='all'||s.st===snF);
 return `<div class="ph"><div><h1>Snag list</h1><p>${owner()?'Tap the spot in your flat, add a photo, and follow it until it’s fixed.':'Defects reported by owners. Fix them, add a photo, and the owner confirms.'}</p></div>${owner()?`<button class="btn pri" type="button" id="snNew">${snAdd?'Tap the spot in the flat':'Report a snag'}</button>`:''}</div>
 <div class="kv"><div><small>Open</small><b class="num">${c('open')}</b></div><div><small>Being fixed</small><b class="num">${c('fixing')}</b></div><div><small>Waiting for ${owner()?'your':'owner’s'} check</small><b class="num">${c('fixed')}</b></div><div><small>Handover ready</small><b class="num">${done}%</b><div class="mbar"><i style="width:${done}%"></i></div></div></div>
 <div class="grid"><div class="card"><div class="hd"><h4>Where</h4><span class="sm muted">${snAdd?'Tap where the problem is':'Tap a pin to see it'}</span></div><div class="snmap${snAdd?' adding':''}" id="snMap"><img src="img/doll_finished.webp" alt="Cutaway of flat 1204 with the snags marked">${SN.map(s=>`<button type="button" class="snpin ${s.st}${snSel===s.id?' on':''}" style="left:${s.x*100}%;top:${s.y*100}%" data-snp="${s.id}" aria-label="Snag ${s.id}: ${esc(s.t)}, ${SST[s.st][0]}">${s.id}</button>`).join('')}${snTmp?`<span class="snpin tmp" style="left:${snTmp[0]*100}%;top:${snTmp[1]*100}%">+</span>`:''}</div></div>
 <div class="card"><div class="hd"><h4>Snags</h4><div class="seg" role="group" aria-label="Show">${[['all','All'],['open','Open'],['fixed','To check'],['closed','Closed']].map(([k,t])=>`<button type="button" data-snf="${k}" class="${snF===k?'on':''}">${t}</button>`).join('')}</div></div>
  ${list.map(s=>`<div class="dec snrow${snSel===s.id?' sel':''}" id="sn-${s.id}"><div class="spread"><span class="row" style="gap:8px"><span class="snn ${s.st}">${s.id}</span><span class="sm muted">${esc(LH.roomName(s.room))}, reported ${s.at}</span></span><span class="tag ${SST[s.st][1]}">${SST[s.st][0]}</span></div><h4>${esc(s.t)}</h4>
   <div class="row sm"><span class="tag">${s.sev}</span><span class="muted">${s.ph} photo${s.ph>1?'s':''}</span>${s.who?`<span class="muted">· ${esc(s.who)}, due ${esc(s.due)}</span>`:''}</div>${s.fix?`<p class="sm"><span class="muted">Fix:</span> ${esc(s.fix)}</p>`:''}
   <div class="row">${!owner()&&s.st==='open'?`<button class="btn pri sm" type="button" data-sna="assign" data-sid="${s.id}">Assign and start</button>`:''}${!owner()&&s.st==='fixing'?`<button class="btn pri sm" type="button" data-sna="fixed" data-sid="${s.id}">Mark fixed</button>`:''}${owner()&&s.st==='fixed'?`<button class="btn pri sm" type="button" data-sna="close" data-sid="${s.id}">Confirm it’s fixed</button><button class="btn sm" type="button" data-sna="reopen" data-sid="${s.id}">Still not right</button>`:''}</div></div>`).join('')||'<p class="empty">Nothing here.</p>'}</div></div>
 <p class="sample">Sample snags. At possession the owner walks the flat with this list; the builder can’t close a snag, only the owner can.</p>`};
document.addEventListener('click',e=>{if(location.hash!=='#snags')return;const t=e.target;
 if(t.closest('#snNew')){snAdd=!snAdd;snTmp=null;LH.route(true);return}
 const f=t.closest('[data-snf]');if(f){snF=f.dataset.snf;LH.route(true);return}
 const p=t.closest('[data-snp]');if(p&&!snAdd){snSel=+p.dataset.snp;if(snF!=='all'&&SN.find(s=>s.id===snSel).st!==snF)snF='all';LH.route(true);$('#sn-'+snSel)?.scrollIntoView({block:'nearest',behavior:'smooth'});return}
 const map=t.closest('#snMap');if(map&&snAdd){const r=map.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;snTmp=[x,y];LH.route(true);snagForm(x,y);return}
 const a=t.closest('[data-sna]');if(!a)return;const s=SN.find(z=>z.id===+a.dataset.sid),k=a.dataset.sna;
 if(k==='assign'){const m=modal(`<h3>Assign snag ${s.id}</h3><p class="sm muted">${esc(s.t)}</p><label class="f">Who fixes it<input class="in" id="saW" value="Ravi, carpenter"></label><label class="f">Fix by<input class="in" id="saD" value="22 Dec"></label><div class="row" style="justify-content:flex-end"><button class="btn" type="button" data-mclose>Cancel</button><button class="btn pri" type="button" id="saGo">Start fixing</button></div>`,{label:'Assign snag'});
  m.querySelector('#saGo').onclick=()=>{s.st='fixing';s.who=m.querySelector('#saW').value.trim()||'Site team';s.due=m.querySelector('#saD').value.trim()||'Soon';closeM();LH.notify('Owner',`Snag ${s.id} (${s.t}) is being fixed by ${s.who}, due ${s.due}.`,'snags');toast('Assigned. The owner has been told who and when.');LH.route(true)};return}
 if(k==='fixed'){const m=modal(`<h3>Mark snag ${s.id} fixed</h3><p class="sm muted">${esc(s.t)}</p><label class="f">What was done<textarea class="in" id="sfT">Regrouted with epoxy grout and sealed. Water test done.</textarea></label><label class="f">Photo of the fix<input class="in" type="file" accept="image/*" capture="environment"></label><div class="row" style="justify-content:flex-end"><button class="btn" type="button" data-mclose>Cancel</button><button class="btn pri" type="button" id="sfGo">Send to owner to check</button></div>`,{label:'Mark fixed'});
  m.querySelector('#sfGo').onclick=()=>{s.st='fixed';s.fix=m.querySelector('#sfT').value.trim()||'Fixed.';closeM();LH.notify('Owner',`Snag ${s.id} marked fixed: ${s.t}. Please check it.`,'snags');toast('Sent to the owner to check.');LH.route(true)};return}
 if(k==='close'){s.st='closed';LH.notify('Builder',`${OWNER} confirmed snag ${s.id} is fixed.`,'snags');toast('Closed. Thanks for checking.');LH.route(true);return}
 if(k==='reopen'){const m=modal(`<h3>Still not right</h3><p class="sm muted">${esc(s.t)}</p><label class="f">What’s still wrong<textarea class="in" id="srT">Still a hairline gap at the corner.</textarea></label><div class="row" style="justify-content:flex-end"><button class="btn" type="button" data-mclose>Cancel</button><button class="btn pri" type="button" id="srGo">Send back</button></div>`,{label:'Reopen snag'});
  m.querySelector('#srGo').onclick=()=>{s.st='open';s.fix=null;s.t=s.t;closeM();LH.notify('Builder',`${OWNER} reopened snag ${s.id}: ${m.querySelector('#srT').value.trim()}`,'snags');toast('Sent back to the site team.');LH.route(true)}}});
function snagForm(x,y){const room=nearRoom(x,y);const m=modal(`<h3>Report a snag</h3><label class="f">Room<select class="in" id="snR">${Object.keys(LH.ROOMS).map(k=>`<option value="${k}" ${k===room?'selected':''}>${esc(LH.roomName(k))}</option>`).join('')}</select></label>
  <label class="f">What’s wrong<input class="in" id="snT" placeholder="For example: tile cracked near the door" value=""></label><label class="f">How serious<select class="in" id="snS"><option>Major</option><option selected>Minor</option><option>Cosmetic</option></select></label>
  <label class="f">Photo<input class="in" type="file" id="snP" accept="image/*" capture="environment" multiple></label><div class="row" style="justify-content:flex-end"><button class="btn" type="button" data-mclose>Cancel</button><button class="btn pri" type="button" id="snGo">Report</button></div>`,{label:'Report a snag'});
 m.querySelector('#snGo').onclick=()=>{const t=m.querySelector('#snT').value.trim();if(!t){toast('Say what’s wrong.');m.querySelector('#snT').focus();return}const id=Math.max(0,...SN.map(s=>s.id))+1;
  SN.unshift({id,room:m.querySelector('#snR').value,t,sev:m.querySelector('#snS').value,st:'open',x,y,at:LH.today(),ph:Math.max(1,m.querySelector('#snP').files.length)});snAdd=false;snTmp=null;snSel=id;closeM();LH.notify('Builder',`${OWNER} reported snag ${id}: ${t}.`,'snags');toast('Reported. The site team has been notified.');LH.route(true)};
 m.addEventListener('click',e=>{if(e.target===m||e.target.closest('[data-mclose]')){snTmp=null;snAdd=false;setTimeout(()=>LH.route(true),0)}})}

/* ---------- documents ---------- */
const DOCS=[['Agreement for sale','Legal','Signed 3 Oct 2026','signed'],['Allotment letter','Legal','12 Sep 2026','ok'],['RERA registration, Skyline Residences Tower B','Approvals','P52100000000 (sample)','ok'],['Approved building plan','Approvals','Municipal approval, Jun 2026','ok'],['Commencement certificate','Approvals','Jul 2026','ok'],['Home loan sanction letter','Loan','Sample Bank, 28 Sep 2026','ok'],['Occupancy certificate','Approvals','Expected at possession','wait'],['Possession letter','Handover','At possession','wait']];
let dQ='',dUp=[];
const docList=()=>[...DOCS.map(d=>({n:d[0],cat:d[1],meta:d[2],st:d[3]})),...dUp,...LH.PAY.filter(p=>p.s==='paid').map(p=>({n:`Receipt: ${p.n}`,cat:'Receipts',meta:`${L(p.amt)}, paid ${p.d}`,st:'ok'})),...(LH.studio?LH.studio.VERS.map(v=>({n:`Design version ${v.n}`,cat:'Design',meta:`${v.by}, ${v.at}`,st:v.st==='agreed'?'signed':'ok'})):[]),...REC.map(r=>({n:r.what,cat:'Signed records',meta:r.at,st:'signed'}))];
LH.V.docs=()=>{const all=docList(),q=dQ.toLowerCase(),ls=all.filter(d=>!q||(d.n+d.cat+d.meta).toLowerCase().includes(q)),cats=[...new Set(ls.map(d=>d.cat))];
 return `<div class="ph"><div><h1>Documents</h1><p>Everything about flat 1204 in one place: agreement, approvals, receipts, loan papers and every signed change.</p></div><label class="btn" style="cursor:pointer">Upload a document<input type="file" id="dUpI" class="hide" multiple></label></div>
 <div class="card"><div class="bd"><input class="in" id="dQ" type="search" placeholder="Search documents" value="${esc(dQ)}" aria-label="Search documents"></div>
 ${cats.map(c=>`<div class="dgrp"><h4>${esc(c)}</h4>${ls.filter(d=>d.cat===c).map(d=>`<div class="drow">${ic('doc')}<div><b>${esc(d.n)}</b><span class="sm muted">${esc(d.meta)}</span></div>${d.st==='signed'?`<span class="tag ok">${ic('lock',12)} Signed</span>`:d.st==='wait'?'<span class="tag warn">Not yet issued</span>':''}${d.st!=='wait'?`<button class="btn sm" type="button" data-dv="${esc(d.n)}">View</button>`:''}</div>`).join('')}</div>`).join('')||'<p class="empty">No document matches.</p>'}</div>${LH.SAMPLE}`};
LH.after.docs=()=>{$('#dQ').oninput=e=>{dQ=e.target.value;const p=e.target.selectionStart;LH.route(true);const i=$('#dQ');i.focus();i.setSelectionRange(p,p)};
 $('#dUpI').onchange=e=>{[...e.target.files].forEach(f=>dUp.push({n:f.name,cat:'Uploaded by you',meta:`${LH.today()}, ${(f.size/1024).toFixed(0)} KB`,st:'ok'}));LH.notify(owner()?'Builder':'Owner',`${owner()?OWNER:'Vikram'} added ${e.target.files.length} document${e.target.files.length>1?'s':''} to flat 1204.`,'docs');toast('Uploaded. Both sides can see it.');LH.route(true)}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-dv]');if(!b)return;const n=b.dataset.dv,d=docList().find(x=>x.n===n);
 modal(`<div class="docpg"><div class="spread"><b>Orbit Developers</b><span class="sm muted">Skyline Residences, Baner, Pune</span></div><h3 style="margin-top:18px">${esc(n)}</h3><p class="sm muted">${esc(d?.meta||'')}</p><div class="dlines"><p>Flat 1204, Tower B, 3 BHK, 104.6 m² carpet area. Allottee: ${OWNER}.</p>${'<i></i>'.repeat(9)}</div>${d?.st==='signed'?`<div class="sig">${ic('lock',14)} Signed electronically. Record kept in Signed records.</div>`:''}</div><p class="sample" style="margin-top:10px">Sample preview. Real documents open as PDF.</p><div class="row" style="justify-content:flex-end"><button class="btn" type="button" onclick="window.print()">Print</button><button class="btn pri" type="button" data-mclose>Done</button></div>`,{wide:1,label:n})});

/* ---------- signed records ---------- */
let verified=null;
LH.V.records=()=>`<div class="ph"><div><h1>Signed records</h1><p>Every approval, decline and payment release, with who signed, how and when. Each record is linked to the one before it, so a changed or deleted record is caught.</p></div><button class="btn pri" type="button" id="recV">Check the records</button></div>
 ${verified?`<div class="okbar ${verified.ok?'':'bad'}">${ic('check')}<span>${verified.ok?`All ${REC.length} records are intact. Checked ${verified.at}.`:'A record has been changed. Contact support.'}</span></div>`:''}
 <div class="card">${[...REC].reverse().map((r,i)=>`<div class="rrec"><div class="rn num">${REC.length-i}</div><div><b>${esc(r.what)}</b><div class="sm muted">${esc(r.by)} · ${esc(r.method)} · ${esc(r.at)}</div></div><div class="r"><span class="num">${r.amount?(r.amount>=100000?L(r.amount):inr(r.amount)):''}</span><code title="Record fingerprint">${r.hash.slice(0,10)}…</code></div></div>`).join('')}</div>${LH.SAMPLE}`;
document.addEventListener('click',async e=>{if(!e.target.closest('#recV'))return;let ok=true,prev='0'.repeat(64);for(const r of REC){if(r.prev!==prev||await sha(body(r))!==r.hash){ok=false;break}prev=r.hash}verified={ok,at:now()};toast(ok?'All records intact.':'A record was changed.');LH.route(true)});

/* ---------- WhatsApp ---------- */
LH.V.messages=()=>{const r=LH.getRole(),on=LH.CH[r].wa,ms=WA.filter(w=>w.to===r);
 return `<div class="ph"><div><h1>WhatsApp alerts</h1><p>${r==='Owner'?'Most buyers never open email. Every decision, update and demand also arrives on WhatsApp, with a link back here.':'Owners’ questions, approvals and snags arrive on WhatsApp too.'}</p></div><label class="row sm" style="font-weight:600"><input type="checkbox" data-ch="wa" ${on?'checked':''} style="width:18px;height:18px"> Send me WhatsApp alerts</label></div>
 <div class="phonewrap"><div class="phone"><div class="pbar2"><span>${now()}</span><span>4G</span></div><div class="wah"><span class="wav">L</span><div><b>Live home</b><span>Business account</span></div></div><div class="wachat">${on?ms.slice(0,8).reverse().map(m=>`<div class="wab"><p>${esc(m.t)}</p><a href="#${m.link}">Open in Live home</a><span>${esc(m.at)}</span></div>`).join(''):'<p class="sm muted" style="text-align:center;padding:20px">WhatsApp alerts are off.</p>'}</div></div>
 <div class="card"><div class="hd"><h4>How it works</h4></div><div class="bd" style="display:grid;gap:10px"><p class="sm ink2">Messages use approved WhatsApp Business templates. Replies like “approve” still ask for the code in the app, so nothing is signed from a chat.</p><p class="sm ink2">Opt out any time here or by replying STOP.</p><p class="sample">Demo: these messages are shown here, not sent.</p></div></div></div>`};

/* ---------- home loan ---------- */
const SANCTION=11000000;let letters={};
LH.V.loan=()=>{const own=LH.TOTAL-SANCTION;let cum=0;const rows=LH.PAY.map(p=>{const before=cum;cum+=p.amt;const fromOwn=Math.max(0,Math.min(p.amt,own-before)),fromBank=p.amt-fromOwn;return {...p,fromOwn,fromBank}});
 const disb=rows.filter(p=>p.s==='paid').reduce((s,p)=>s+p.fromBank,0),nx=rows.find(p=>p.s==='next'||p.s==='req');
 return `<div class="ph"><div><h1>Home loan</h1><p>Your own contribution pays the first instalments; the bank pays the rest, stage by stage, once it gets a demand letter with proof.</p></div></div>
 <div class="kv"><div><small>Loan sanctioned</small><b class="num">${L(SANCTION)}</b><div class="sm muted">Sample Bank</div></div><div><small>Your contribution</small><b class="num">${L(own)}</b><div class="sm muted">paid first</div></div><div><small>Bank has paid</small><b class="num">${L(disb)}</b></div><div><small>Still to come from the bank</small><b class="num">${L(SANCTION-disb)}</b></div></div>
 <div class="grid"><div class="card"><div class="scroll"><table class="stk"><thead><tr><th>Stage</th><th class="r">From you</th><th class="r">From the bank</th><th>Status</th></tr></thead><tbody>${rows.map(p=>`<tr><td>${p.n}</td><td class="r num">${p.fromOwn?L(p.fromOwn):'–'}</td><td class="r num">${p.fromBank?L(p.fromBank):'–'}</td><td>${p.s==='paid'?`<span class="tag ok">Paid ${p.d}</span>`:letters[p.n]?'<span class="tag">Letter sent to bank</span>':p===nx?'<span class="tag warn">Next</span>':'<span class="sm muted">Later</span>'}</td></tr>`).join('')}</tbody></table></div></div>
 <div class="card"><div class="hd"><h4>Bank demand letter</h4></div><div class="bd" style="display:grid;gap:12px">${nx?`<p class="sm ink2">When ${nx.n.toLowerCase()} is complete, the bank needs a letter from the developer with the stage, the amount and proof. Live home fills it in from the site photos and the payment plan.</p><button class="btn pri" type="button" id="lnLet">Prepare the letter for ${esc(nx.n.toLowerCase())}</button>`:'<p class="sm">All stages are paid.</p>'}<p class="sample">Sample bank and amounts. Pre-EMI interest and tax certificates come next.</p></div></div></div>`};
document.addEventListener('click',e=>{if(!e.target.closest('#lnLet'))return;const own=LH.TOTAL-SANCTION;let cum=0,nx=null,fb=0;for(const p of LH.PAY){const before=cum;cum+=p.amt;if(!nx&&(p.s==='next'||p.s==='req')){nx=p;fb=p.amt-Math.max(0,Math.min(p.amt,own-before))}}
 const m=modal(`<div class="docpg letter"><div class="spread"><b>Orbit Developers</b><span class="sm muted">${LH.today()} 2026</span></div><p style="margin-top:16px">To the Branch Manager, Sample Bank, Baner branch</p><p><b>Request for disbursement: ${esc(nx.n)} stage, Skyline Residences Tower B, flat 1204</b></p>
  <p>The ${esc(nx.n.toLowerCase())} stage for flat 1204 (allottee ${OWNER}, home loan account ending 4471) is complete. Under the construction-linked payment plan, ${nx.p}% of the agreement value, ${L(nx.amt)}, is now due, of which ${L(fb)} is payable from the sanctioned loan.</p>
  <p>Attached: stage completion photos stamped on site, the payment plan, and the architect’s completion certificate.</p><div class="lphotos"><img src="img/living_today.webp" alt="Site photo"><img src="img/pano_kitchen_today.webp" alt="Site photo"><img src="img/doll_today.webp" alt="Site cutaway"></div>
  <p style="margin-top:18px">For Orbit Developers<br><span class="muted">Authorised signatory</span></p></div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" type="button" onclick="window.print()">Print or save as PDF</button><button class="btn pri" type="button" id="lnSend">Send to the bank</button></div>`,{wide:1,label:'Bank demand letter'});
 m.querySelector('#lnSend').onclick=()=>{letters[nx.n]=1;closeM();LH.notify('Owner',`Demand letter for ${nx.n.toLowerCase()} sent to Sample Bank. Disbursement usually takes 5 to 7 working days.`,'loan');toast('Sent to the bank. You’ll be told when it pays.');LH.route(true)}});

/* ---------- material list from the design studio ---------- */
const RATE={floor:{'Engineered oak':3200,'Walnut':3900,'Italian marble':5000,'Kota stone':1450,'Vitrified tile':1900},counter:{'White marble':9000,'Black granite':5200,'Beige quartz':14000},kfloor:{'Warm grey tile':1500,'White tile':1500,'Terrazzo':2600},slat:{'Walnut slats':2800,'Oak slats':2400,'Charcoal slats':2200,'Ivory slats':2200},cab:{'White lacquer':16000,'Sage':17500,'Navy':17500,'Graphite':17500,'Walnut veneer':24000}};
function boq(){const S=LH.studio;if(!S)return[];const d=S.draft,C=Object.fromEntries(S.CATS.map(c=>[c.k,c])),price=(k,v)=>(C[k].opts.find(o=>o[0]===v)||[])[2]||0;
 const r=[['Wall paint, living and dining',`${d.wall}, 2 coats`,10.5,'L',420],['Feature wall panelling',d.slat,9,'m²',RATE.slat[d.slat]||2400],['Floor, living and dining',`${d.floor}, 8% extra for cutting`,46,'m²',RATE.floor[d.floor]||3000],['Kitchen base cabinets',d.cab,3.6,'running m',RATE.cab[d.cab]||16000],['Kitchen wall cabinets',d.cab,3,'running m',(RATE.cab[d.cab]||16000)*.7],['Countertop',d.counter,2.2,'m²',RATE.counter[d.counter]||9000],['Backsplash tiles',d.splash,3.2,'m²',1400],['Kitchen floor tiles',`${d.kfloor}, 8% extra`,13.3,'m²',RATE.kfloor[d.kfloor]||1500]];
 if(d.tv!=='None')r.push(['Television',d.tv,1,'unit',price('tv',d.tv)]);if(d.fridge!=='None')r.push(['Fridge',d.fridge,1,'unit',price('fridge',d.fridge)]);
 for(const it of d.items){for(const c of S.CATS)for(const o of c.opts)if(o[1]===it)r.push([o[0],c.n,1,'unit',o[2]])}
 return r.map(([item,spec,q,u,rate])=>({item,spec,q,u,rate:Math.round(rate),amt:Math.round(q*rate)}))}
LH.V.boq=()=>{const r=boq(),tot=r.reduce((s,x)=>s+x.amt,0);return `<div class="ph"><div><h1>Material list</h1><p>Built from the current design in the studio: what to order, how much, and roughly what it costs. Change a choice in the studio and this updates.</p></div><div class="row"><a class="btn" href="#studio">Change choices</a><button class="btn" type="button" id="bqCsv">Download CSV</button><button class="btn pri" type="button" id="bqSend">${owner()?'Send to the site team':'Send to the contractor'}</button></div></div>
 <div class="card"><div class="scroll"><table class="stk"><thead><tr><th>Item</th><th>Specification</th><th class="r">Quantity</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${r.map(x=>`<tr><td>${esc(x.item)}</td><td class="muted">${esc(x.spec)}</td><td class="r num">${x.q} ${x.u}</td><td class="r num">${inr(x.rate)}</td><td class="r num">${inr(x.amt)}</td></tr>`).join('')}<tr class="tot"><td><b>Total</b></td><td></td><td></td><td></td><td class="r num"><b>${inr(tot)}</b></td></tr></tbody></table></div></div>
 <p class="sample">Quantities are estimated from the plan and rates are samples; the site team confirms both before ordering.</p>`};
document.addEventListener('click',e=>{if(e.target.closest('#bqCsv')){const r=boq(),csv=['Item,Specification,Quantity,Unit,Rate,Amount',...r.map(x=>[x.item,x.spec,x.q,x.u,x.rate,x.amt].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(','))].join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='flat-1204-material-list.csv';document.body.appendChild(a);a.click();a.remove();toast('Material list downloaded.');return}
 if(e.target.closest('#bqSend')){LH.notify(owner()?'Builder':'Owner',`Material list for flat 1204 shared: ${boq().length} items.`,'boq');toast('Shared. They’ll confirm quantities before ordering.')}});

/* ---------- interiors after possession ---------- */
const STUDIOS=[{n:'Grain and Grid Interiors',d:'Full interiors, modular kitchen and wardrobes',k:1,w:'8 to 10 weeks'},{n:'Northlight Modular',d:'Modular kitchen and wardrobes only',k:.55,w:'5 weeks'},{n:'Casa Baner Studio',d:'Furniture, lighting and soft furnishings',k:.38,w:'4 weeks'}];let asked={};
LH.V.interiors=()=>{const base=boq().reduce((s,x)=>s+x.amt,0)+480000;return `<div class="ph"><div><h1>Interiors</h1><p>Studios quote on the design you already chose, so you don’t brief anyone from scratch. Work starts after possession.</p></div></div>
 <div class="icards">${STUDIOS.map(s=>`<div class="card icard"><div class="bd" style="display:grid;gap:10px"><span class="tag">Sample partner</span><h3>${esc(s.n)}</h3><p class="sm muted">${esc(s.d)}</p><div class="spread"><span class="sm muted">Estimate from your design</span><b class="num">${L(Math.round(base*s.k/10000)*10000)}</b></div><div class="spread sm"><span class="muted">Time on site</span><span>${s.w}</span></div><button class="btn ${asked[s.n]?'':'pri'} sm" type="button" data-iq="${esc(s.n)}" ${asked[s.n]?'disabled':''}>${asked[s.n]?'Quote requested':'Ask for a detailed quote'}</button></div></div>`).join('')}</div>
 <p class="sample">Sample studios and estimates. Live home earns a referral fee from studios; it never changes the order they’re shown in.</p>`};
document.addEventListener('click',e=>{const b=e.target.closest('[data-iq]');if(!b)return;asked[b.dataset.iq]=1;toast(`${b.dataset.iq} will call you within a day with a detailed quote.`);LH.route(true)});

/* ---------- developer: every flat ---------- */
const TOW={A:12,B:16,C:14},PERF=4;let pT='B',pF='all',pSel='B-1204';
const rnd=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967295};
const flat=(t,f,n)=>{const id=`${t}-${f}${String(n).padStart(2,'0')}`,r=rnd(id),sold=r>.12;if(id==='B-1204')return{id,sold:1,dec:LH.openD().length,pay:0,sn:SN.filter(s=>s.st!=='closed').length,buyer:OWNER};
 return{id,sold,dec:sold&&r>.55?1+Math.floor(r*3):0,pay:sold&&rnd(id+'p')>.86?1:0,sn:sold&&rnd(id+'s')>.7?1+Math.floor(rnd(id+'q')*4):0,buyer:sold?['A. Joshi','R. Iyer','P. Shah','M. Khan','N. Rao','S. Patil','K. Menon','D. Gupta'][Math.floor(rnd(id+'b')*8)]:''}};
const all=()=>Object.entries(TOW).flatMap(([t,fl])=>Array.from({length:fl},(_,i)=>Array.from({length:PERF},(_,j)=>flat(t,i+1,j+1))).flat());
const hit=x=>pF==='dec'?x.dec:pF==='pay'?x.pay:pF==='sn'?x.sn:x.sold;
LH.V.portfolio=()=>{const A=all(),sold=A.filter(x=>x.sold),T=A.filter(x=>x.id[0]===pT),sel=A.find(x=>x.id===pSel);
 return `<div class="ph"><div><h1>All flats</h1><p>Skyline Residences: ${A.length} flats in 3 towers. See where buyers are waiting, what’s unpaid and which snags are open.</p></div><button class="btn pri" type="button" id="pfMsg">Send a notice</button></div>
 <div class="kv"><div><small>Sold</small><b class="num">${sold.length}</b><div class="sm muted">of ${A.length}</div></div><div><small>Decisions waiting</small><b class="num">${sold.reduce((s,x)=>s+x.dec,0)}</b><div class="sm muted">in ${sold.filter(x=>x.dec).length} flats</div></div><div><small>Payments overdue</small><b class="num">${sold.filter(x=>x.pay).length}</b><div class="sm muted">flats</div></div><div><small>Open snags</small><b class="num">${sold.reduce((s,x)=>s+x.sn,0)}</b></div></div>
 <div class="grid"><div class="card"><div class="hd"><div class="seg" role="group" aria-label="Tower">${Object.keys(TOW).map(t=>`<button type="button" data-pt="${t}" class="${pT===t?'on':''}">Tower ${t}</button>`).join('')}</div><div class="seg" role="group" aria-label="Highlight">${[['all','Sold'],['dec','Decisions'],['pay','Overdue'],['sn','Snags']].map(([k,t])=>`<button type="button" data-pf2="${k}" class="${pF===k?'on':''}">${t}</button>`).join('')}</div></div>
  <div class="bd"><div class="heat" role="grid" aria-label="Tower ${pT} flats by floor">${Array.from({length:TOW[pT]},(_,i)=>TOW[pT]-i).map(f=>`<div class="hr" role="row"><span class="hf num">${f}</span>${T.filter(x=>x.id.startsWith(`${pT}-${f}`)&&x.id.length===`${pT}-${f}`.length+2).map(x=>`<button type="button" role="gridcell" class="hc${hit(x)?' on':''}${x.sold?'':' unsold'}${x.id===pSel?' sel':''}" data-pc="${x.id}" aria-label="Flat ${x.id}${x.sold?'':' unsold'}">${x.id.slice(2)}</button>`).join('')}</div>`).join('')}</div>
  <p class="sm muted" style="margin-top:10px">Blue: flats with ${pF==='all'?'a buyer':pF==='dec'?'decisions waiting':pF==='pay'?'an overdue payment':'open snags'}. Grey outline: unsold.</p></div></div>
 <div class="card"><div class="hd"><h4>Flat ${esc(sel.id.replace('-',' '))}</h4>${sel.sold?'<span class="tag ok">Sold</span>':'<span class="tag">Unsold</span>'}</div><div class="bd" style="display:grid;gap:10px">${sel.sold?`<div class="spread sm"><span class="muted">Buyer</span><span>${esc(sel.buyer)}</span></div><div class="spread sm"><span class="muted">Decisions waiting</span><span class="num">${sel.dec}</span></div><div class="spread sm"><span class="muted">Payment</span><span>${sel.pay?'<span class="tag warn">Overdue</span>':'On time'}</span></div><div class="spread sm"><span class="muted">Open snags</span><span class="num">${sel.sn}</span></div>
  ${sel.id==='B-1204'?'<a class="btn pri sm" href="#site-week">Open flat 1204</a>':`<button class="btn sm" type="button" data-pn="${sel.id}">Remind ${esc(sel.buyer)}</button><p class="sample">Only flat 1204 has full sample data.</p>`}`:'<p class="sm muted">No buyer yet.</p>'}</div></div></div>`};
document.addEventListener('click',e=>{if(location.hash!=='#portfolio')return;const t=e.target;const a=t.closest('[data-pt]');if(a){pT=a.dataset.pt;LH.route(true);return}const f=t.closest('[data-pf2]');if(f){pF=f.dataset.pf2;LH.route(true);return}const c=t.closest('[data-pc]');if(c){pSel=c.dataset.pc;LH.route(true);return}
 const n=t.closest('[data-pn]');if(n){toast(`Reminder sent to flat ${n.dataset.pn} in the app and on WhatsApp.`);return}
 if(t.closest('#pfMsg')){const m=modal(`<h3>Send a notice</h3><label class="f">To<select class="in" id="nTo"><option>Every buyer in Tower ${pT}</option><option>Buyers with decisions waiting</option><option>Buyers with overdue payments</option><option>All buyers, all towers</option></select></label><label class="f">Message<textarea class="in" id="nTx">Water supply will be off on Sunday, 10 am to 2 pm, for the overhead tank connection.</textarea></label><div class="row" style="justify-content:flex-end"><button class="btn" type="button" data-mclose>Cancel</button><button class="btn pri" type="button" id="nGo">Send by app and WhatsApp</button></div>`,{label:'Send a notice'});
  m.querySelector('#nGo').onclick=()=>{const to=m.querySelector('#nTo').value,A=all().filter(x=>x.sold),k=to.includes('decisions')?A.filter(x=>x.dec).length:to.includes('overdue')?A.filter(x=>x.pay).length:to.includes('All')?A.length:A.filter(x=>x.id[0]===pT).length;closeM();LH.notify('Owner','Notice from Orbit Developers: '+m.querySelector('#nTx').value.trim(),'messages');toast(`Sent to ${k} buyers.`)}}});

/* refresh the WhatsApp page when alerts are switched */
document.addEventListener('change',e=>{if(e.target.dataset?.ch&&location.hash==='#messages')setTimeout(()=>LH.route(true),0)});
/* plan upload is read automatically (demo) */
document.addEventListener('change',e=>{if(e.target.id!=='pUp'||!e.target.files[0])return;setTimeout(()=>{const n=document.querySelector('#pUp')?.closest('.card');if(!n)return;n.querySelector('.bd').insertAdjacentHTML('beforeend','<div class="reading" role="status"><i></i><span>Reading the plan: walls, doors, windows, room names…</span></div>');
 setTimeout(()=>{LH.readPlan?.();toast('Plan read. Check the rooms it found.')},2200)},50)},true);
}
