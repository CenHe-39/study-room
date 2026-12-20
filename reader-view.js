/* 阅读室·看书页 第二次②：翻页、页码、毛玻璃菜单、目录、书签、搜寻 */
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
#rpage mark{background:rgba(255,214,10,.45);color:inherit;border-radius:2px}
.rt{position:absolute;left:64px;right:64px;top:calc(var(--st) + 13px);text-align:center;font-size:15px;font-weight:600;opacity:.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#rbmk{position:absolute;right:26px;top:var(--st);width:14px;height:28px;display:none}
#rclose,#rfn{position:absolute;right:16px;border:none;background:rgba(128,128,128,.28);color:var(--rfg);display:flex;align-items:center;justify-content:center;padding:0;opacity:0;pointer-events:none;transition:opacity .2s}
#rclose{top:calc(var(--st) + 6px);width:34px;height:34px;border-radius:50%}
#rfn{bottom:calc(var(--sb) + 4px);width:40px;height:40px;border-radius:12px}
#reader.ui #rclose,#reader.ui #rfn{opacity:1;pointer-events:auto}
#rpn{position:absolute;left:70px;right:70px;bottom:calc(var(--sb) + 14px);text-align:center;font-size:13px;opacity:.5;font-variant-numeric:tabular-nums}
#reader.ui #rpn{font-size:15px;font-weight:600;opacity:.6}
/* 毛玻璃菜单 */
#rmenu{position:absolute;right:16px;bottom:calc(var(--sb) + 54px);width:250px;display:flex;flex-direction:column;gap:8px;z-index:4;transform-origin:bottom right;animation:pop .18s ease-out}
.mrow,.msq button{background:var(--rbar);backdrop-filter:blur(30px) saturate(180%);-webkit-backdrop-filter:blur(30px) saturate(180%);color:var(--rfg);border-radius:16px;box-shadow:0 6px 20px rgba(0,0,0,.3)}
.mrow{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;font-size:17px}
.msq{display:flex;gap:8px}
.msq button{flex:1;height:50px;border:none;display:flex;align-items:center;justify-content:center;padding:0}
.dx{font-size:19px;font-weight:700}
.dx small{font-size:12px;font-weight:600}
#mbm.on path{fill:currentColor}
/* 目录和书签 */
#toc{top:calc(var(--st) + 50px)!important;bottom:calc(var(--sb) + 8px)!important;padding:0!important;display:flex;flex-direction:column;overflow:hidden!important;backdrop-filter:blur(30px) saturate(180%);-webkit-backdrop-filter:blur(30px) saturate(180%)}
.tochead{display:flex;align-items:center;gap:8px;padding:14px 16px 10px}
.segs{display:flex;background:rgba(128,128,128,.22);border-radius:9px;padding:2px}
.segs span{padding:5px 18px;border-radius:7px;font-size:14px;font-weight:600;opacity:.7}
.segs span.on{background:rgba(128,128,128,.45);opacity:1}
.tpct{margin-left:auto;font-size:14px;opacity:.6}
#tlist{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 16px 10px}
.bmi{position:relative;padding-right:34px!important}
.bt1{font-size:13px;opacity:.6}
.bt2{font-size:15px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bdel{position:absolute;right:0;top:50%;transform:translateY(-50%);background:none;border:none;color:inherit;font-size:22px;opacity:.5;padding:4px 8px}
.tempty{text-align:center;opacity:.55;padding:40px 10px;font-size:15px;line-height:1.6}
/* 搜寻 */
#rsearch{position:absolute;left:0;right:0;top:calc(var(--st) + 8px);bottom:0;background:var(--rbar);backdrop-filter:blur(30px) saturate(180%);-webkit-backdrop-filter:blur(30px) saturate(180%);color:var(--rfg);border-radius:12px 12px 0 0;z-index:6;display:flex;flex-direction:column;animation:up .28s ease-out;box-shadow:0 -6px 24px rgba(0,0,0,.3)}
.srh{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:.5px solid rgba(128,128,128,.35)}
.sfield{flex:1;display:flex;align-items:center;gap:6px;background:rgba(128,128,128,.25);border-radius:10px;padding:0 10px;height:38px}
.sfield svg{opacity:.6;flex:none}
#rq{flex:1;min-width:0;background:none;border:none;outline:none;color:var(--rfg);font-size:17px;padding:0}
#rqx{background:none;border:none;color:var(--rfg);font-size:17px;padding:4px 2px}
#rres{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 16px calc(var(--sb) + 10px)}
.rr{padding:12px 0;border-bottom:.5px solid rgba(128,128,128,.25)}
.rr small{display:block;font-size:12px;opacity:.55;margin:2px 0}
.rr div{font-size:15px;line-height:1.45}
.rr b{color:#ff9f0a;font-weight:600}
.rcount{font-size:13px;opacity:.55;padding:10px 0}
/* 小提示 */
#rtip{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);background:var(--rbar);backdrop-filter:blur(30px);-webkit-backdrop-filter:blur(30px);color:var(--rfg);padding:12px 20px;border-radius:14px;font-size:15px;z-index:9;box-shadow:0 8px 24px rgba(0,0,0,.3);white-space:nowrap}
`;
  document.head.appendChild(st);
})();

/* 看书页的骨架 */
R.innerHTML=`<div id="rview"><div id="rpage"></div><div id="rmeasure"></div></div>
<svg id="rbmk" viewBox="0 0 14 28" preserveAspectRatio="none"><path d="M0 0h14v28l-7-6-7 6z" fill="#ff453a"/></svg>
<div class="rt" id="rbt"></div>
<button id="rclose"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
<div id="rpn"></div>
<button id="rfn"><svg width="20" height="16" viewBox="0 0 20 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 3h16M2 8h16M5 13h10"/></svg></button>
<div id="rmenu" class="hide">
  <div class="mrow" data-a="toc"><span id="mtoc">目录</span><svg width="22" height="18" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 3h14M8 10h14M8 17h14"/><circle cx="2.5" cy="3" r="1.3" fill="currentColor" stroke="none"/><circle cx="2.5" cy="10" r="1.3" fill="currentColor" stroke="none"/><circle cx="2.5" cy="17" r="1.3" fill="currentColor" stroke="none"/></svg></div>
  <div class="mrow" data-a="find"><span>搜寻书籍</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="10.5" cy="10.5" r="7"/><path d="M16 16l5 5" stroke-linecap="round"/></svg></div>
  <div class="mrow" data-a="aa"><span>主题与设定</span><b class="dx">大<small>小</small></b></div>
  <div class="msq">
    <button data-a="speak"><svg width="24" height="22" viewBox="0 0 24 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 7.5a5 5 0 0 1 0 7M19 4.5a9 9 0 0 1 0 13"/></svg></button>
    <button data-a="bm" id="mbm"><svg width="18" height="22" viewBox="0 0 18 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M2 2h14v18l-7-5-7 5z"/></svg></button>
  </div>
</div>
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
<div class="sheet hide" id="toc"><div class="tochead"><div class="segs"><span data-t="c" class="on">目录</span><span data-t="b">书签</span></div><span class="tpct" id="tpct"></span></div><div id="tlist"></div></div>
<div id="rsearch" class="hide">
  <div class="srh"><div class="sfield"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="10.5" cy="10.5" r="7"/><path d="M16 16l5 5" stroke-linecap="round"/></svg><input id="rq" placeholder="输入文字或页码" autocomplete="off" enterkeyhint="search"></div><button id="rqx">取消</button></div>
  <div id="rres"></div>
</div>
<div id="rtip" class="hide"></div>`;

let W=0,pg=0,pages=1,pc=[],pcKey='',mTimer=null,tx=null,tocTab='c',sTimer=null,lastQ='';
const chLen=j=>(j+1<cur.chs.length?cur.chs[j+1].s:curText.length)-cur.chs[j].s;
const bms=()=>cur.bm||(cur.bm=[]);

/* 一章的正文；hit 是搜寻结果的位置，会标黄 */
function chHTML(i,hit){
  const s=cur.chs[i].s,e=i+1<cur.chs.length?cur.chs[i+1].s:curText.length;
  const raw=curText.slice(s,e).split('\n');
  let o=s,first=true,out='';
  for(const L of raw){
    const tl=L.trim(),lead=L.length-L.replace(/^\s+/,'').length;
    if(tl){
      if(first&&tl===cur.chs[i].t){first=false;o+=L.length+1;continue}
      first=false;
      let h;
      if(hit&&hit.off>=o+lead&&hit.off<o+lead+tl.length){const a=hit.off-o-lead;h=esc(tl.slice(0,a))+'<mark id="hit">'+esc(tl.slice(a,a+hit.len))+'</mark>'+esc(tl.slice(a+hit.len))}
      else h=esc(tl);
      out+='<p>'+h+'</p>';
    }
    o+=L.length+1;
  }
  const html=`<h2>${esc(cur.chs[i].t)}</h2>`+out;
  return html.replace(/<\/(p|h2)>$/,'<span class="end"></span></$1>');
}
function setCols(){
  W=$('#rview').clientWidth;const cw=(W-48)+'px';
  $('#rpage').style.columnWidth=cw;$('#rmeasure').style.columnWidth=cw;
  const key=prefs.fs+'|'+prefs.lh+'|'+W+'|'+$('#rview').clientHeight;
  if(key!==pcKey){pc=[];pcKey=key}
}
function countPages(el){const e=el.querySelector('.end');return e?Math.floor(e.offsetLeft/W)+1:1}
function place(anim){const r=$('#rpage');r.style.transition=anim?'transform .3s ease':'none';r.style.transform=`translateX(${-pg*W}px)`}
const xIn=el=>el.getBoundingClientRect().left-$('#rpage').getBoundingClientRect().left;

function showCh(i,where,hit){
  i=Math.max(0,Math.min(cur.chs.length-1,i));cur.ch=i;
  const r=$('#rpage');r.innerHTML=chHTML(i,hit);
  pages=countPages(r);pc[i]=pages;
  if(hit){const m=r.querySelector('#hit');pg=m?Math.max(0,Math.min(pages-1,Math.floor(xIn(m)/W))):0}
  else pg=where==='last'?pages-1:Math.min(pages-1,Math.round((where||0)*pages));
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
function pinfo(){
  const n=cur.chs.length;let mc=0,mp=0;
  for(let j=0;j<n;j++)if(pc[j]){mc+=chLen(j);mp+=pc[j]}
  const cpp=mp?mc/mp:800,P=j=>pc[j]||Math.max(1,Math.round(chLen(j)/cpp));
  let before=0,tot=0;for(let j=0;j<n;j++){const p=P(j);if(j<cur.ch)before+=p;tot+=p}
  return {P,now:before+pg+1,tot};
}
function bmIdx(){return bms().findIndex(b=>b.ch===cur.ch&&Math.min(pages-1,Math.round(b.f*pages))===pg)}
function showPN(){
  if(!cur)return;const {now,tot}=pinfo();
  $('#rpn').textContent=R.classList.contains('ui')?`第${now}页（共${tot}页）`:now;
  $('#rbmk').style.display=bmIdx()>=0?'block':'none';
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
function goPage(n){
  const {P}=pinfo();let acc=0;
  for(let j=0;j<cur.chs.length;j++){const p=P(j);if(n<=acc+p){showCh(j,p>1?(n-acc-1)/p:0);return}acc+=p}
  showCh(cur.chs.length-1,'last');
}
function chOf(off){let lo=0,hi=cur.chs.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(cur.chs[m].s<=off)lo=m;else hi=m-1}return lo}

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
const PANELS=['#rmenu','#aa','#toc','#rsearch'];
const menuOpen=()=>PANELS.some(s=>!$(s).classList.contains('hide'));
function closeAll(){PANELS.forEach(s=>$(s).classList.add('hide'))}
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

/* 小提示 */
function tip(t){const d=$('#rtip');d.textContent=t;d.classList.remove('hide');clearTimeout(d._t);d._t=setTimeout(()=>d.classList.add('hide'),1300)}

/* 关闭、菜单 */
$('#rclose').onclick=()=>{saveProg();clearTimeout(mTimer);R.classList.add('hide');R.classList.remove('ui');closeAll();cur=null;curText='';render()};
function openMenu(){
  const {now,tot}=pinfo();
  $('#mtoc').textContent='目录 · '+Math.round(now/tot*100)+'%';
  $('#mbm').classList.toggle('on',bmIdx()>=0);
  $('#rmenu').classList.remove('hide');
}
$('#rfn').onclick=e=>{e.stopPropagation();const open=$('#rmenu').classList.contains('hide');closeAll();if(open)openMenu()};
$('#rmenu').onclick=e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='bm'){toggleBm();return}
  if(a==='speak'){tip('小喇叭下一次接上，再等等我');return}
  closeAll();
  if(a==='toc')openToc('c');
  else if(a==='find')openFind();
  else if(a==='aa')$('#aa').classList.remove('hide');
};

/* 书签 */
function pageSnippet(){
  let pick=null;
  for(const c of $('#rpage').children){const p=Math.floor(xIn(c)/W);if(p===pg){pick=c;break}if(p<pg)pick=c;else break}
  return pick?pick.textContent.slice(0,40):cur.chs[cur.ch].t;
}
function toggleBm(){
  const i=bmIdx();
  if(i>=0){cur.bm.splice(i,1);tip('书签已移除')}
  else{bms().push({ch:cur.ch,f:pages>1?pg/pages:0,t:pageSnippet(),at:Date.now()});tip('已加书签')}
  saveBooks();$('#mbm').classList.toggle('on',bmIdx()>=0);showPN();
}

/* 目录和书签列表 */
function openToc(t){
  tocTab=t||tocTab;
  const {now,tot}=pinfo();$('#tpct').textContent=Math.round(now/tot*100)+'%';
  document.querySelectorAll('#toc .segs span').forEach(s=>s.classList.toggle('on',s.dataset.t===tocTab));
  const L=$('#tlist');
  if(tocTab==='c'){
    L.innerHTML=cur.chs.map((c,i)=>`<div class="tci${i===cur.ch?' on':''}" data-i="${i}" style="padding-left:${(c.l||0)*18}px">${esc(c.t)}</div>`).join('');
  }else{
    const b=bms().slice().sort((x,y)=>x.ch-y.ch||x.f-y.f);
    L.innerHTML=b.length?b.map(x=>`<div class="tci bmi" data-b="${x.at}"><div class="bt1">${esc(cur.chs[x.ch]?cur.chs[x.ch].t:'')}</div><div class="bt2">${esc(x.t)}</div><button class="bdel" data-d="${x.at}">×</button></div>`).join('')
      :'<div class="tempty">还没有书签。<br>在右下角菜单里点书签图标，就能把这一页标上。</div>';
  }
  $('#toc').classList.remove('hide');
  if(tocTab==='c'){const on=L.querySelector('.on');on&&on.scrollIntoView({block:'center'})}
}
$('#toc').onclick=e=>{
  const seg=e.target.closest('.segs span');if(seg){openToc(seg.dataset.t);return}
  const d=e.target.closest('.bdel');if(d){cur.bm=bms().filter(b=>String(b.at)!==d.dataset.d);saveBooks();openToc('b');showPN();return}
  const x=e.target.closest('.tci');if(!x)return;
  closeAll();R.classList.remove('ui');
  if(x.dataset.i!=null)showCh(+x.dataset.i,0);
  else{const b=bms().find(b=>String(b.at)===x.dataset.b);if(b)showCh(b.ch,b.f)}
};

/* 搜寻：文字或页码 */
function openFind(){$('#rq').value='';$('#rres').innerHTML='';$('#rsearch').classList.remove('hide');$('#rq').focus()}
$('#rqx').onclick=()=>{$('#rq').blur();closeAll()};
$('#rq').oninput=()=>{clearTimeout(sTimer);sTimer=setTimeout(doFind,250)};
$('#rq').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#rq').blur()}};
function doFind(){
  const q=$('#rq').value.trim(),box=$('#rres');lastQ=q;
  if(!q){box.innerHTML='';return}
  let h='';
  if(/^\d+$/.test(q)){const {tot}=pinfo(),n=Math.min(tot,Math.max(1,+q));h+=`<div class="rr" data-p="${n}"><div>前往第 ${n} 页</div><small>共 ${tot} 页</small></div>`}
  const hits=[];let i=curText.indexOf(q);
  while(i>=0&&hits.length<200){hits.push(i);i=curText.indexOf(q,i+q.length)}
  h+=`<div class="rcount">${hits.length?'找到 '+(hits.length>=200?'200+':hits.length)+' 处':'书里没找到这个词'}</div>`;
  h+=hits.map(o=>{
    const j=chOf(o),a=Math.max(0,o-14);
    const pre=curText.slice(a,o).replace(/\s+/g,' '),post=curText.slice(o+q.length,o+q.length+30).replace(/\s+/g,' ');
    return `<div class="rr" data-o="${o}"><small>${esc(cur.chs[j].t)}</small><div>${a>0?'…':''}${esc(pre)}<b>${esc(q)}</b>${esc(post)}…</div></div>`;
  }).join('');
  box.innerHTML=h;
}
$('#rres').onclick=e=>{
  const x=e.target.closest('.rr');if(!x)return;
  $('#rq').blur();closeAll();R.classList.remove('ui');
  if(x.dataset.p)goPage(+x.dataset.p);
  else{const o=+x.dataset.o;showCh(chOf(o),0,{off:o,len:lastQ.length})}
};

/* 字号与背景（第三块会换成苹果那种主题与设定） */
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

