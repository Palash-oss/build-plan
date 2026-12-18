/* Motion layer: landing hero (rotating word + live 3D), reveals, counters, cursor glow, magnetic buttons,
   press ripples, page entry, sliding nav indicator. Everything settles instantly with reduced motion. */
(()=>{
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const ease=t=>1-Math.pow(2,-10*t);
const fmtIN=n=>Math.round(n).toLocaleString('en-IN');

/* counters */
function countTo(el,to,{dec=0,pre='',suf='',fmt}={}){if(reduce){el.textContent=pre+(fmt?fmtIN(to):to.toFixed(dec))+suf;return}const t0=performance.now(),dur=1400;
 (function f(now){const k=Math.min(1,(now-t0)/dur),v=to*ease(k);el.textContent=pre+(fmt?fmtIN(v):v.toFixed(dec))+suf;if(k<1)requestAnimationFrame(f)})(t0)}
function countText(el){const m=el.textContent.trim().match(/^([^\d-]*)([\d,]+(?:\.\d+)?)(.*)$/);if(!m)return;const raw=m[2].replace(/,/g,''),dec=(raw.split('.')[1]||'').length,to=parseFloat(raw);if(!isFinite(to)||to===0)return;
 const fmt=m[2].includes(',');countTo(el,to,{dec,pre:m[1],suf:m[3],fmt})}

/* reveal on scroll */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const t=e.target;t.classList.add('rv-in');io.unobserve(t);
 if(t.dataset.count!=null)countTo(t,+t.dataset.count,{fmt:t.dataset.fmt==='in'});t.querySelectorAll?.('[data-count]').forEach(c=>countTo(c,+c.dataset.count,{fmt:c.dataset.fmt==='in'}))}),{threshold:.12});
const scan=()=>$$('[data-rv]:not(.rv-in),[data-count]:not(.rv-in)').forEach(x=>io.observe(x));

/* cursor glow on cards */
document.addEventListener('pointermove',e=>{const c=e.target.closest?.('.glow,.card,.feat>div,.types button');if(!c)return;const r=c.getBoundingClientRect();c.style.setProperty('--mx',e.clientX-r.left+'px');c.style.setProperty('--my',e.clientY-r.top+'px')},{passive:true});

/* magnetic buttons */
if(!reduce&&matchMedia('(pointer:fine)').matches){
 document.addEventListener('pointermove',e=>{const b=e.target.closest?.('.mag');$$('.mag.pull').forEach(x=>{if(x!==b){x.classList.remove('pull');x.style.transform=''}});if(!b)return;const r=b.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);b.classList.add('pull');b.style.transform=`translate(${dx*.18}px,${dy*.3}px)`},{passive:true})}

/* press ripple */
document.addEventListener('pointerdown',e=>{if(reduce)return;const b=e.target.closest?.('.btn,.opt,.types button,.vchips button,.seg button,.cats button,.views button');if(!b||b.disabled)return;const r=b.getBoundingClientRect(),d=Math.max(r.width,r.height)*2.2;
 const s=document.createElement('span');s.className='rip';s.style.cssText=`width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;b.appendChild(s);setTimeout(()=>s.remove(),650)},{passive:true});

/* sliding nav indicator */
let navY=null,navH=null;
function navInd(){const nav=$('#nav');if(!nav)return;const on=nav.querySelector('a.on');let ind=nav.querySelector('.nind');if(!ind){ind=document.createElement('i');ind.className='nind';ind.setAttribute('aria-hidden','true');nav.prepend(ind)}
 if(!on){ind.style.opacity=0;return}const y=on.offsetTop,h=on.offsetHeight;
 if(navY!=null&&!reduce){ind.style.transition='none';ind.style.transform=`translateY(${navY}px)`;ind.style.height=navH+'px';ind.offsetWidth;ind.style.transition=''}
 ind.style.opacity=1;ind.style.transform=`translateY(${y}px)`;ind.style.height=h+'px';navY=y;navH=h}

/* page entry */
function enterView(keep){const v=$('#view');if(!v)return;navInd();if(keep||reduce){scan();return}
 v.classList.remove('vin');[...v.children].forEach((c,i)=>c.style.setProperty('--i',Math.min(i,8)));v.querySelectorAll('.stg i').forEach((c,i)=>c.style.setProperty('--i',i));v.offsetWidth;v.classList.add('vin');
 v.querySelectorAll('b.num').forEach((b,i)=>{if(i<12)countText(b)});scan()}
document.addEventListener('lh:view',e=>enterView(e.detail?.keep));
document.addEventListener('lh:site',()=>scan());

/* landing hero: rotating word synced with a live 3D model */
const WORD={flat:'flat',house:'bungalow',shop:'shop',office:'office',clinic:'clinic'},ORDER=['house','flat','office','shop','clinic'];
let hp=null,cur='house',auto=!reduce,heroSeen=true,timer=null;
function setWord(t){const rot=$('.rot');if(!rot)return;const old=rot.querySelector('span');const n=document.createElement('span');n.textContent=WORD[t];n.setAttribute('data-rotw','');
 if(reduce||!old){rot.replaceChildren(n);return}old.classList.add('out');setTimeout(()=>rot.replaceChildren(n),300)}
function setType(t){if(t===cur&&hp)return;cur=t;$$('[data-ht]').forEach(b=>{b.classList.toggle('on',b.dataset.ht===t);b.setAttribute('aria-pressed',b.dataset.ht===t)});setWord(t);hp?.update(window.LH.planOf(t))}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ht]');if(!b)return;auto=false;setType(b.dataset.ht)});
function heroInit(){const el=$('#hp3d');if(!el||hp||!window.Plan3D||!window.LH?.planOf)return;$('#hp3l')?.remove();hp=window.Plan3D.mount(el,{mini:true,auto:true,hour:16.75});if(!hp){el.insertAdjacentHTML('beforeend','<p class="tnote">3D needs WebGL, which is off in this browser.</p>');return}
 hp.update(window.LH.planOf(cur));new IntersectionObserver(es=>{heroSeen=es[0].isIntersecting}).observe(el);
 el.addEventListener('pointerdown',()=>{auto=false},{once:true});
 timer=setInterval(()=>{if(!auto||!heroSeen||document.hidden||$('#site')?.classList.contains('hide'))return;setType(ORDER[(ORDER.indexOf(cur)+1)%ORDER.length])},7000)}
if(window.Plan3D)setTimeout(heroInit,0);else window.addEventListener('plan3d-ready',heroInit,{once:true});

const start=()=>{scan();navInd()};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start();
window.LHMotion={countTo,navInd,scan};
})();
