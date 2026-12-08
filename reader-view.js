/* 阅读室·看书页（第二次会大改，先保留能用的版本） */
const TH={dark:['#000000','#d8d4cc','rgba(30,30,32,.94)'],paper:['#f5efe0','#3b3024','rgba(232,222,198,.96)'],white:['#ffffff','#1a1a1a','rgba(240,240,245,.96)'],gray:['#48484a','#ececec','rgba(70,70,72,.96)']};
function applyPrefs(keep){
  const el=$('#rtext'),m=el.scrollHeight-el.clientHeight,r=m>0?el.scrollTop/m:0,t=TH[prefs.bg]||TH.dark,R=$('#reader').style;
  R.setProperty('--rfs',prefs.fs+'px');R.setProperty('--rlh',prefs.lh);R.setProperty('--rbg',t[0]);R.setProperty('--rfg',t[1]);R.setProperty('--rbar',t[2]);
  $('#fsR').value=prefs.fs;$('#fsV').textContent=prefs.fs;$('#lhR').value=prefs.lh;$('#lhV').textContent=(+prefs.lh).toFixed(1);
  document.querySelectorAll('.sw').forEach(s=>s.classList.toggle('on',s.dataset.bg===prefs.bg));
  if(keep)el.scrollTop=r*(el.scrollHeight-el.clientHeight);
  SV('reader-prefs',prefs);
}
async function openBook(id){
  cur=books.find(b=>b.id===id);if(!cur)return;
  curText=await idbGet(id)||'';if(!curText){alert('这本书的内容找不到了，重新导入一下吧');cur=null;return}
  $('#reader').classList.remove('hide');applyPrefs();bars(false);showCh(cur.ch||0,cur.pos||0);
}
function showCh(i,pos){
  i=Math.max(0,Math.min(cur.chs.length-1,i));cur.ch=i;
  const s=cur.chs[i].s,e=i+1<cur.chs.length?cur.chs[i+1].s:curText.length;
  const lines=curText.slice(s,e).split('\n').map(l=>l.trim()).filter(Boolean);
  if(lines[0]===cur.chs[i].t)lines.shift();
  $('#rtext').innerHTML=`<h2>${esc(cur.chs[i].t)}</h2>`+lines.map(l=>`<p>${esc(l)}</p>`).join('')+`<div class="chend">${i+1<cur.chs.length?'<button class="nextbtn" id="endNext">下一章</button>':'全书完'}</div>`;
  $('#rtitle').textContent=cur.chs[i].t;
  const el=$('#rtext');requestAnimationFrame(()=>{el.scrollTop=pos*(el.scrollHeight-el.clientHeight);saveProg()});
}
function saveProg(){if(!cur)return;const el=$('#rtext'),m=el.scrollHeight-el.clientHeight;cur.pos=m>0?el.scrollTop/m:0;cur.last=Date.now();saveBooks()}
let stT;$('#rtext').addEventListener('scroll',()=>{clearTimeout(stT);stT=setTimeout(saveProg,300)});
const sheetOpen=()=>!$('#aa').classList.contains('hide')||!$('#toc').classList.contains('hide');
const closeSheets=()=>{$('#aa').classList.add('hide');$('#toc').classList.add('hide')};
function bars(show){$('#rtop').classList.toggle('show',show);$('#rbot').classList.toggle('show',show);if(!show)closeSheets()}
$('#rtext').addEventListener('click',e=>{
  if(e.target.id==='endNext'){showCh(cur.ch+1,0);return}
  if(String(getSelection()).length)return;
  if(sheetOpen()){closeSheets();return}
  bars(!$('#rtop').classList.contains('show'));
});
$('#rback').onclick=()=>{saveProg();$('#reader').classList.add('hide');cur=null;curText='';render()};
$('#prevC').onclick=()=>showCh(cur.ch-1,0);
$('#nextC').onclick=()=>showCh(cur.ch+1,0);
$('#aaB').onclick=()=>{const open=$('#aa').classList.contains('hide');closeSheets();if(open)$('#aa').classList.remove('hide')};
$('#tocB').onclick=()=>{const t=$('#toc');if(!t.classList.contains('hide')){closeSheets();return}closeSheets();
  t.innerHTML=`<div class="tochd">目录 · 共 ${cur.chs.length} 章</div>`+cur.chs.map((c,i)=>`<div class="tci${i===cur.ch?' on':''}" data-i="${i}" style="padding-left:${(c.l||0)*18}px">${esc(c.t)}</div>`).join('');
  t.classList.remove('hide');const on=t.querySelector('.on');on&&on.scrollIntoView({block:'center'})};
$('#toc').onclick=e=>{const x=e.target.closest('.tci');if(x){showCh(+x.dataset.i,0);bars(false)}};
document.querySelectorAll('.sb').forEach(b=>b.onclick=()=>{const k=b.dataset.k;let v=Math.round((+prefs[k]+(+b.dataset.d))*10)/10;v=k==='fs'?Math.max(14,Math.min(28,v)):Math.max(1.3,Math.min(2.4,v));prefs[k]=v;applyPrefs(true)});
$('#fsR').oninput=e=>{prefs.fs=+e.target.value;applyPrefs(true)};
$('#lhR').oninput=e=>{prefs.lh=+e.target.value;applyPrefs(true)};
document.querySelectorAll('.sw').forEach(s=>s.onclick=()=>{prefs.bg=s.dataset.bg;applyPrefs(true)});

/* 今日阅读时间：看书页开着、屏幕亮着才算 */
setInterval(()=>{if(cur&&document.visibilityState==='visible'){const k=today();times[k]=(times[k]||0)+10;SV('reader-time',times)}},10000);

/* 在小桌面里打开时：桌面已经给状态栏留了位置，这里不再重复留；底栏文字往上抬一点 */
if(self!==top){
  const s=document.createElement('style');
  s.textContent='.page{padding-top:4px!important}#rtext{padding-top:28px!important}.bar.top{padding-top:6px!important}#menu{top:50px!important}nav.tabbar{padding-bottom:30px!important}';
  document.head.appendChild(s);
}
