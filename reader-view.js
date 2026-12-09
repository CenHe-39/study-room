/* 阅读室·看书页 第二次①：左右翻页、页码、点屏幕出×和功能按钮 */
const TH={dark:['#000000','#d8d4cc','rgba(30,30,32,.94)'],paper:['#f5efe0','#3b3024','rgba(232,222,198,.96)'],white:['#ffffff','#1a1a1a','rgba(240,240,245,.96)'],gray:['#48484a','#ececec','rgba(70,70,72,.96)']};
const inFrame=self!==top;
const R=$('#reader');

/* 看书页的样子 */
(function(){
  const st=document.createElement('style');
  st.textContent=`
#reader{--st:${inFrame?'0px':'env(safe-area-inset-top)'};--sb:${inFrame?'22px':'env(safe-area-inset-bottom)'};overflow:hidden}
#rview{position:absolute;left:0;right:0;top:calc(var(--st) + 46px);bottom:calc(var(--sb) + 46px);overflow:hidden}
#rpage,#rmeasure{height:100%;column-gap:48px;column-fill:auto;padding:0 24px;font-size:var(--rfs);line-height:var(--rlh);position:relative}
#rpage{will-change:transform}
#rmeasure{position:absolute;left:0;top:0;width:100%;visibility:hidden;pointer-events:none}
#rpage h2,#rmeasure h2{font-size:1.3em;margin:0 0 1em;font-weight:600}
#rpage p,#rmeasure p{margin:0 0 .6em;text-indent:2em;text-align:justify}
.rt{position:absolute;left:64px;right:64px;top:calc(var(--st) + 13px);text-align:center;font-size:15px;font-weight:600;opacity:.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#rclose,#rfn{position:absolute;right:16px;border:none;background:rgba(128,128,128,.28);color:var(--rfg);display:flex;align-items:center;justify-content:center;padding:0;opacity:0;pointer-events:none;transition:opacity .2s}
#rclose{top:calc(var(--st) + 6px);width:34px;height:34px;border-radius:50%}
#rfn{bottom:calc(var(--sb) + 4px);width:40px;height:40px;border-radius:12px}
#reader.ui #rclose,#reader.ui #rfn{opacity:1;pointer-events:auto}
#rpn{position:absolute;left:70px;right:70px;bottom:calc(var(--sb) + 14px);text-align:center;font-size:13px;opacity:.5;font-variant-numeric:tabular-nums}
#reader.ui #rpn{font-size:15px;font-weight:600;opacity:.6}
#rmenu{position:absolute;right:16px;bottom:calc(var(--sb) + 54px);width:220px;border-radius:14px;overflow:hidden;background:var(--rbar);backdrop-filter:blur(30px) saturate(180%);-webkit-backdrop-filter:blur(30px) saturate(180%);box-shadow:0 10px 30px rgba(0,0,0,.35);z-index:4;transform-origin:bottom right;animation:pop .18s ease-out}
#rmenu div{padding:13px 16px;font-size:17px}
#rmenu div+div{border-top:.5px solid rgba(128,128,128,.35)}
`;
  document.head.appendChild(st);
})();

/* 看书页的骨架 */
R.innerHTML=`<div id="rview"><div id="rpage"></div><div id="rmeasure"></div></div>
<div class="rt" id="rbt"></div>
<button id="rclose"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
<div id="rpn"></div>
<button id="rfn"><svg width="20" height="16" viewBox="0 0 20 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 3h16M2 8h16M5 13h10"/></svg></button>
<div id="rmenu" class="hide"><div data-a="toc">目录</div><div data-a="aa">字号与背景</div></div>
<div class="sheet hide" id="aa">
  <div class="row"><label>字号</label><button class="sb" data-k="fs" data-d="-1">A-</button><input type="range" id="fsR" min="14" max="28" step="1"><button class="sb" data-k="fs" data-d="1">A+</button><span class="v" id="fsV"></span></div>
  <div class="row"><label>行距</label><button class="sb" data-k="lh" data-d="-0.1">−</button><input type="range" id="lhR" min="1.3" max="2.4" step="0.1"><button class="sb" data-k="lh" data-d="0.1">+</button><span class="v" id="lhV"></span></div>
  <div class="row" style="justify-content:space-around;margin-bottom:4px">
    <button class="sw" data-bg="white" style="background:#fff"></button>
    <button class="sw" data-bg="paper" style="background:#f5efe0"></button>
    <button class="sw" data-bg="gray" style="background:#48484a"></button>
    <button class="sw" data-bg="dark" style="background:#000"></button>
  </div>
</div>
<div class="sheet hide" id="toc"></div>`;

let W=0,pg=0,pages=1,pc=[],pcKey='',mTimer=null,tx=null;
const chLen=j=>(j+1<cur.chs.length?cur.chs[j+1].s:curText.length)-cur.chs[j].s;

function chHTML(i){
  const s=cur.chs[i].s,e=i+1<cur.chs.length?cur.chs[i+1].s:curText.length;
  const lines=curText.slice(s,e).split('\n').map(l=>l.trim()).filter(Boolean);
  if(lines[0]===cur.chs[i].t)lines.shift();
  let h=`<h2>${esc(cur.chs[i].t)}</h2>`+lines.map(l=>`<p>${esc(l)}</p>`).join('');
  return h.replace(/<\/(p|h2)>$/,'<span class="end"></span></$1>');
}
function setCols(){
  W=$('#rview').clientWidth;const cw=(W-48)+'px';
  $('#rpage').style.columnWidth=cw;$('#rmeasure').style.columnWidth=cw;
  const key=prefs.fs+'|'+prefs.lh+'|'+W+'|'+$('#rview').clientHeight;
  if(key!==pcKey){pc=[];pcKey=key}
}
function countPages(el){const e=el.querySelector('.end');return e?Math.floor(e.offsetLeft/W)+1:1}
function place(anim){const r=$('#rpage');r.style.transition=anim?'transform .3s ease':'none';r.style.transform=`translateX(${-pg*W}px)`}

function showCh(i,where){
  i=Math.max(0,Math.min(cur.chs.length-1,i));cur.ch=i;
  const r=$('#rpage');r.innerHTML=chHTML(i);
  pages=countPages(r);pc[i]=pages;
  pg=where==='last'?pages-1:Math.min(pages-1,Math.round((where||0)*pages));
  place(false);saveProg();showPN();
}
function saveProg(){if(!cur)return;cur.pos=pages>1?pg/pages:0;cur.last=Date.now();saveBooks()}
function fadeIn(){const r=$('#rpage');r.animate&&r.animate([{opacity:0},{opacity:1}],{duration:250})}
function next(){
  if(pg<pages-1){pg++;place(true);saveProg();showPN()}
  else if(cur.ch<cur.chs.length-1){showCh(cur.ch+1,0);fadeIn()}
  else place(true);
}
function prev(){
  if(pg>0){pg--;place(true);saveProg();showPN()}
  else if(cur.ch>0){showCh(cur.ch-1,'last');fadeIn()}
  else place(true);
}

/* 页码：量过的章按真实页数，没量完的先估一个 */
function showPN(){
  if(!cur)return;
  const n=cur.chs.length;let mc=0,mp=0;
  for(let j=0;j<n;j++)if(pc[j]){mc+=chLen(j);mp+=pc[j]}
  const cpp=mp?mc/mp:800,P=j=>pc[j]||Math.max(1,Math.round(chLen(j)/cpp));
  let before=0,tot=0;for(let j=0;j<n;j++){const p=P(j);if(j<cur.ch)before+=p;tot+=p}
  const now=before+pg+1;
  $('#rpn').textContent=R.classList.contains('ui')?`第${now}页（共${tot}页）`:now;
}
function measureAll(){
  clearTimeout(mTimer);let j=0;const m=$('#rmeasure');
  const step=()=>{
    if(!cur)return;let k=0;
    while(j<cur.chs.length&&k<3){if(!pc[j]){m.innerHTML=chHTML(j);pc[j]=countPages(m);k++}j++}
    m.innerHTML='';showPN();
    if(j<cur.chs.length)mTimer=setTimeout(step,30);
  };
  mTimer=setTimeout(step,300);
}
function repage(){if(!cur||R.classList.contains('hide'))return;const f=pages>1?pg/pages:0;setCols();showCh(cur.ch,f);measureAll()}

function applyPrefs(re){
  const t=TH[prefs.bg]||TH.dark,s=R.style;
  s.setProperty('--rfs',prefs.fs+'px');s.setProperty('--rlh',prefs.lh);s.setProperty('--rbg',t[0]);s.setProperty('--rfg',t[1]);s.setProperty('--rbar',t[2]);
  $('#fsR').value=prefs.fs;$('#fsV').textContent=prefs.fs;$('#lhR').value=prefs.lh;$('#lhV').textContent=(+prefs.lh).toFixed(1);
  document.querySelectorAll('#aa .sw').forEach(x=>x.classList.toggle('on',x.dataset.bg===prefs.bg));
  SV('reader-prefs',prefs);
  if(re)repage();
}
async function openBook(id){
  cur=books.find(b=>b.id===id);if(!cur)return;
  curText=await idbGet(id)||'';if(!curText){alert('这本书的内容找不到了，重新导入一下吧');cur=null;return}
  R.classList.remove('hide','ui');closeAll();$('#rbt').textContent=cur.title;applyPrefs(false);
  requestAnimationFrame(()=>{setCols();showCh(cur.ch||0,cur.pos||0);measureAll()});
}

/* 点屏幕和左右滑 */
const menuOpen=()=>['#rmenu','#aa','#toc'].some(s=>!$(s).classList.contains('hide'));
function closeAll(){['#rmenu','#aa','#toc'].forEach(s=>$(s).classList.add('hide'))}
function toggleUI(){R.classList.toggle('ui');if(!R.classList.contains('ui'))closeAll();showPN()}
function tap(x){
  if(menuOpen()){closeAll();return}
  if(x<W*0.25)prev();else if(x>W*0.75)next();else toggleUI();
}
const V=$('#rview');
V.addEventListener('touchstart',e=>{if(e.touches.length>1)return;const t=e.touches[0];tx={x:t.clientX,y:t.clientY,t:Date.now(),dx:0,h:null}},{passive:true});
V.addEventListener('touchmove',e=>{
  if(!tx)return;const t=e.touches[0],dx=t.clientX-tx.x,dy=t.clientY-tx.y;
  if(tx.h===null&&Math.hypot(dx,dy)>8)tx.h=Math.abs(dx)>Math.abs(dy);
  if(tx.h&&!String(getSelection())){e.preventDefault();tx.dx=dx;const r=$('#rpage');r.style.transition='none';r.style.transform=`translateX(${-pg*W+dx}px)`}
},{passive:false});
V.addEventListener('touchend',()=>{
  if(!tx)return;const s=tx;tx=null;
  if(String(getSelection()).length)return;
  if(s.h){if(s.dx<-50)next();else if(s.dx>50)prev();else place(true);return}
  if(s.h===null&&Date.now()-s.t<400)tap(s.x);
});
if(!('ontouchstart' in window))V.addEventListener('click',e=>tap(e.clientX));

/* 按钮 */
$('#rclose').onclick=()=>{saveProg();clearTimeout(mTimer);R.classList.add('hide');R.classList.remove('ui');closeAll();cur=null;curText='';render()};
$('#rfn').onclick=e=>{e.stopPropagation();const m=$('#rmenu'),open=m.classList.contains('hide');closeAll();if(open)m.classList.remove('hide')};
$('#rmenu').onclick=e=>{const a=e.target.dataset.a;if(!a)return;closeAll();if(a==='aa')$('#aa').classList.remove('hide');else openToc()};
function openToc(){
  const t=$('#toc');
  t.innerHTML=`<div class="tochd">目录 · 共 ${cur.chs.length} 章</div>`+cur.chs.map((c,i)=>`<div class="tci${i===cur.ch?' on':''}" data-i="${i}" style="padding-left:${(c.l||0)*18}px">${esc(c.t)}</div>`).join('');
  t.classList.remove('hide');const on=t.querySelector('.on');on&&on.scrollIntoView({block:'center'});
}
$('#toc').onclick=e=>{const x=e.target.closest('.tci');if(x){closeAll();R.classList.remove('ui');showCh(+x.dataset.i,0)}};
document.querySelectorAll('#aa .sb').forEach(b=>b.onclick=()=>{const k=b.dataset.k;let v=Math.round((+prefs[k]+(+b.dataset.d))*10)/10;v=k==='fs'?Math.max(14,Math.min(28,v)):Math.max(1.3,Math.min(2.4,v));prefs[k]=v;applyPrefs(true)});
$('#fsR').onchange=e=>{prefs.fs=+e.target.value;applyPrefs(true)};
$('#lhR').onchange=e=>{prefs.lh=+e.target.value;applyPrefs(true)};
document.querySelectorAll('#aa .sw').forEach(s=>s.onclick=()=>{prefs.bg=s.dataset.bg;applyPrefs(false)});
addEventListener('resize',()=>setTimeout(repage,200));

/* 今日阅读时间：看书页开着、屏幕亮着才算 */
setInterval(()=>{if(cur&&document.visibilityState==='visible'){const k=today();times[k]=(times[k]||0)+10;SV('reader-time',times)}},10000);

/* 在小桌面里打开时：书库那几页不重复留状态栏位置，底栏抬一点 */
if(inFrame){
  const s=document.createElement('style');
  s.textContent='.page{padding-top:4px!important}#menu{top:50px!important}nav.tabbar{padding-bottom:30px!important}';
  document.head.appendChild(s);
}
