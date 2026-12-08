const $=id=>document.getElementById(id);
if(self!==top){try{parent.closeApp();}catch(e){}}
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const L='fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
const SVG={
  study:'<svg viewBox="0 0 24 24" '+L+'><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path d="M9 7.5h6"/></svg>',
  money:'<svg viewBox="0 0 24 24" '+L+'><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.2"/></svg>',
  reader:'<svg viewBox="0 0 24 24" '+L+'><path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/></svg>',
  set:'<svg viewBox="0 0 24 24" '+L+'><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/></svg>'
};
const APPS=[{id:'study',name:'自习室',url:'study.html'},{id:'money',name:'小账本',url:'money.html'},{id:'reader',name:'阅读室',url:'reader.html'},{id:'set',name:'设置'}];
const DEF={grid:['study','money','reader'],dock:['set']};
const imgURL={};
let H=loadH(),editing=false,pd=null,lp=null,drag=null,cur=null;

function loadH(){
  let h={};try{h=JSON.parse(localStorage.getItem('desk')||'{}');}catch(e){}
  const ok=id=>APPS.some(a=>a.id===id);
  h.grid=(h.grid||DEF.grid.slice()).filter(ok);
  h.dock=(h.dock||DEF.dock.slice()).filter(ok).slice(0,4);
  APPS.forEach(a=>{if(!h.grid.includes(a.id)&&!h.dock.includes(a.id))h.grid.push(a.id);});
  h.names=h.names||{};h.img=h.img||{};
  return h;
}
function saveH(){localStorage.setItem('desk',JSON.stringify(H));}
const ODEF={splash:true,at:true,cdName:'六级',cdDate:'2026-12-12',name:'',atX:null,atY:null};
function opt(){let o={};try{o=JSON.parse(localStorage.getItem('deskOpt')||'{}');}catch(e){}return Object.assign({},ODEF,o);}
function setOpt(p){localStorage.setItem('deskOpt',JSON.stringify(Object.assign(opt(),p)));}
function toast(t){$('toast').textContent=t;$('toast').classList.toggle('hide',!t);}

let _db=null;
function db(){
  if(_db) return Promise.resolve(_db);
  return new Promise((ok,bad)=>{
    const r=indexedDB.open('studyroom',2);
    r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('pdfs'))d.createObjectStore('pdfs');if(!d.objectStoreNames.contains('audio'))d.createObjectStore('audio');};
    r.onsuccess=()=>{_db=r.result;ok(_db);};r.onerror=()=>bad(r.error);
  });
}
async function dbDo(mode,fn){
  const d=await db();
  return new Promise((ok,bad)=>{const t=d.transaction('pdfs',mode),r=fn(t.objectStore('pdfs'));t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>bad(t.error);});
}
const getImg=k=>dbDo('readonly',s=>s.get(k)).catch(()=>null);
const putImg=(k,b)=>dbDo('readwrite',s=>s.put({t:'image/jpeg',b},k));
const delImg=k=>dbDo('readwrite',s=>s.delete(k)).catch(()=>{});
const blobURL=b=>URL.createObjectURL(new Blob([b],{type:'image/jpeg'}));
function compress(file,max){
  return new Promise((ok,bad)=>{
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{
      let w=img.naturalWidth,h=img.naturalHeight;const s=Math.min(1,max/Math.max(w,h));w=Math.round(w*s);h=Math.round(h*s);
      const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);URL.revokeObjectURL(url);
      c.toBlob(b=>{if(!b)return bad(new Error('图片处理失败'));b.arrayBuffer().then(ok,bad);},'image/jpeg',0.88);
    };
    img.onerror=()=>{URL.revokeObjectURL(url);bad(new Error('这张图打不开'));};img.src=url;
  });
}
async function pickImg(input,max,key,done){
  const f=input.files[0];input.value='';if(!f)return;
  try{toast('正在处理图片…');const b=await compress(f,max);await putImg(key,b);toast('');done(blobURL(b));}
  catch(err){toast('');alert('图片存不下：'+err.message);}
}

const TDEF={bg:'#141414',card:'#1f1f1f',btn:'#c9a45c',text:'#eeeeee',dbg:'#f6f3ee',dcard:'#ffffff',dbtn:'#c9a45c',dtext:'#222222'};
function rawTheme(){try{return JSON.parse(localStorage.getItem('theme')||'{}');}catch(e){return {};}}
function applyTheme(){
  const t=Object.assign({},TDEF,rawTheme()),day=t.mode==='day',r=document.documentElement.style;
  r.setProperty('--bg',day?t.dbg:t.bg);r.setProperty('--card',day?t.dcard:t.card);
  r.setProperty('--btn',day?t.dbtn:t.btn);r.setProperty('--text',day?t.dtext:t.text);
  document.body.classList.toggle('day',day);
}

const WC={0:'晴',1:'晴间多云',2:'多云',3:'阴',45:'雾',48:'雾',51:'毛毛雨',53:'毛毛雨',55:'毛毛雨',56:'冻雨',57:'冻雨',61:'小雨',63:'中雨',65:'大雨',66:'冻雨',67:'冻雨',71:'小雪',73:'中雪',75:'大雪',77:'雪粒',80:'阵雨',81:'阵雨',82:'暴雨',85:'阵雪',86:'阵雪',95:'雷雨',96:'雷雨',99:'雷雨'};
function drawWeather(w,msg){
  $('wx').innerHTML='<div class="wx1">盐城</div>'+(w
    ?'<div class="wx2">'+Math.round(w.t)+'°</div><div class="wx3">'+(WC[w.c]||'')+'<br>最高'+Math.round(w.hi)+'° 最低'+Math.round(w.lo)+'°</div>'
    :'<div class="wx3">'+(msg||'加载中…')+'</div>');
}
async function loadWeather(){
  let c=null;try{c=JSON.parse(localStorage.getItem('wxCache')||'null');}catch(e){}
  drawWeather(c&&c.w);
  if(c&&Date.now()-c.ts<30*60000) return;
  try{
    const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=33.35&longitude=120.16&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FShanghai&forecast_days=1');
    const j=await r.json();
    const w={t:j.current.temperature_2m,c:j.current.weather_code,hi:j.daily.temperature_2m_max[0],lo:j.daily.temperature_2m_min[0]};
    localStorage.setItem('wxCache',JSON.stringify({ts:Date.now(),w}));drawWeather(w);
  }catch(e){if(!c)drawWeather(null,'天气没连上');}
}
function drawDate(){
  const d=new Date(),o=opt();let t2=(d.getMonth()+1)+'月',t3='';
  if(o.cdDate){
    const td=new Date();td.setHours(0,0,0,0);
    const n=Math.round((new Date(o.cdDate+'T00:00:00')-td)/86400000),nm=esc(o.cdName||'那天');
    if(n>0){t2='离'+nm+'还有';t3=n+' 天';}
    else if(n===0){t2='今天就是';t3=nm+'，加油';}
  }
  $('dw').innerHTML='<div class="dt1"><b>'+d.getDate()+'</b><span>周<br>'+'日一二三四五六'[d.getDay()]+'</span></div><div class="dt2">'+t2+'</div>'+(t3?'<div class="dt3">'+t3+'</div>':'');
}

function appEl(id){
  const a=APPS.find(x=>x.id===id),u=imgURL[id];
  const el=document.createElement('div');el.className='app';el.dataset.id=id;
  el.innerHTML='<div class="ic">'+(u?'':SVG[id])+'</div><div class="lb"></div>';
  if(u) el.querySelector('.ic').style.backgroundImage='url("'+u+'")';
  el.querySelector('.lb').textContent=H.names[id]||a.name;
  return el;
}
function render(){
  const g=$('grid'),k=$('dock');g.innerHTML='';k.innerHTML='';
  H.grid.forEach(id=>g.appendChild(appEl(id)));
  H.dock.forEach(id=>k.appendChild(appEl(id)));
}
async function loadImgs(){
  for(const id of Object.keys(H.img)){const v=await getImg('icon_'+id);if(v&&v.b)imgURL[id]=blobURL(v.b);}
  render();
}
function setWall(u){$('wall').style.backgroundImage=u?'url("'+u+'")':'';document.body.classList.toggle('haswall',!!u);}
async function loadWall(){const v=await getImg('__bg_home');if(v&&v.b)setWall(blobURL(v.b));}
async function clearWall(){await delImg('__bg_home');setWall(null);}

function setEdit(on){editing=on;document.body.classList.toggle('editing',on);}
const scr=$('screen');
const pt=e=>{const t=e.changedTouches[0];return {x:t.clientX,y:t.clientY};};
scr.addEventListener('touchstart',e=>{
  if(e.touches.length>1)return;
  const p=pt(e),app=e.target.closest('.app');
  pd={app,x:p.x,y:p.y,moved:false,lpd:false};
  if(app&&!editing) lp=setTimeout(()=>{lp=null;setEdit(true);if(pd)pd.lpd=true;},500);
},{passive:true});
scr.addEventListener('touchmove',e=>{
  if(!pd)return;const p=pt(e);
  if(!pd.moved&&Math.hypot(p.x-pd.x,p.y-pd.y)>8){
    pd.moved=true;if(lp){clearTimeout(lp);lp=null;}
    if(editing&&pd.app)startDrag(p);
  }
  if(editing)e.preventDefault();
  if(drag)moveDrag(p);
},{passive:false});
scr.addEventListener('touchend',e=>{
  if(lp){clearTimeout(lp);lp=null;}
  const s=pd;pd=null;if(!s)return;
  if(drag){endDrag();return;}
  if(s.moved||s.lpd)return;
  e.preventDefault();
  if(s.app){const id=s.app.dataset.id;editing?openIcon(id):openApp(id);}
  else if(editing)setEdit(false);
});
scr.addEventListener('touchcancel',()=>{if(lp){clearTimeout(lp);lp=null;}if(drag)endDrag();pd=null;});
if(!('ontouchstart' in window)) scr.addEventListener('click',e=>{const a=e.target.closest('.app');if(a){editing?openIcon(a.dataset.id):openApp(a.dataset.id);}});
document.addEventListener('contextmenu',e=>{if(e.target.closest('.app'))e.preventDefault();});

function startDrag(p){
  const app=pd.app,r=app.getBoundingClientRect(),gh=app.cloneNode(true);
  gh.id='ghost';gh.style.left=r.left+'px';gh.style.top=r.top+'px';gh.style.width=r.width+'px';
  document.body.appendChild(gh);app.classList.add('ph');
  drag={app,gh,ox:p.x-r.left,oy:p.y-r.top};
}
function moveDrag(p){
  drag.gh.style.left=(p.x-drag.ox)+'px';drag.gh.style.top=(p.y-drag.oy)+'px';
  drag.gh.style.visibility='hidden';
  const t=document.elementFromPoint(p.x,p.y);
  drag.gh.style.visibility='';
  if(!t)return;
  const over=t.closest('.app'),box=t.closest('#dock')||t.closest('#grid');
  if(!box)return;
  const k=$('dock');
  if(box===k&&drag.app.parentNode!==k&&k.children.length>=4)return;
  if(over&&over!==drag.app&&over.parentNode===box){
    const list=[...box.children],a=list.indexOf(drag.app),b=list.indexOf(over);
    box.insertBefore(drag.app,(a>-1&&a<b)?over.nextSibling:over);
  }else if(!over&&drag.app.parentNode!==box){
    box.appendChild(drag.app);
  }
}
function endDrag(){
  drag.gh.remove();drag.app.classList.remove('ph');drag=null;
  H.grid=[...$('grid').children].map(x=>x.dataset.id);
  H.dock=[...$('dock').children].map(x=>x.dataset.id);
  saveH();
}

function fixFrame(){
  try{
    const d=$('frame').contentDocument;if(!d||!d.head)return;
    let s=d.getElementById('__desk');
    if(!s){s=d.createElement('style');s.id='__desk';d.head.appendChild(s);}
    s.textContent='html,body{min-height:100%!important}.wrap{padding-top:12px!important}#toast{top:12px!important}.tabbar{padding-bottom:26px!important}';
  }catch(e){}
}
$('frame').addEventListener('load',fixFrame);
function openApp(id){
  if(id==='set')return openSet();
  const a=APPS.find(x=>x.id===id);if(!a||!a.url)return;
  $('frame').src=a.url+'?v='+Date.now();
  $('appBox').classList.add('on');
}
function closeApp(){
  $('appBox').classList.remove('on');$('frame').src='about:blank';
  applyTheme();drawDate();
}
window.closeApp=closeApp;

function closeM(){$('icMask').classList.add('hide');}
function openIcon(id){cur=id;$('inName').value=H.names[id]||APPS.find(a=>a.id===id).name;$('icMask').classList.remove('hide');}
function saveIcon(){
  const v=$('inName').value.trim(),def=APPS.find(a=>a.id===cur).name;
  if(v&&v!==def)H.names[cur]=v;else delete H.names[cur];
  saveH();render();closeM();
}
$('icFile').onchange=e=>pickImg(e.target,300,'icon_'+cur,u=>{imgURL[cur]=u;H.img[cur]=true;saveH();render();});
async function resetIcon(){
  await delImg('icon_'+cur);delete imgURL[cur];delete H.img[cur];delete H.names[cur];
  saveH();render();closeM();
}
function resetDesk(){
  if(!confirm('图标恢复默认的位置吗？名字和图片不会动。'))return;
  H.grid=DEF.grid.slice();H.dock=DEF.dock.slice();saveH();render();
  toast('恢复好了');setTimeout(()=>toast(''),1500);
}

const SK=['base','key','model','elKey','elVoice','elModel'];
function openSet(){
  const o=opt();
  $('pName').value=o.name||'';
  $('oDay').checked=rawTheme().mode==='day';
  $('oSplash').checked=!!o.splash;
  $('oAT').checked=!!o.at;
  $('oCdName').value=o.cdName||'';
  $('oCdDate').value=o.cdDate||'';
  SK.forEach(k=>$('s_'+k).value=localStorage.getItem(k)||'');
  $('setView').classList.add('on');
}
function closeSet(){$('setView').classList.remove('on');drawDate();}
$('pName').oninput=e=>setOpt({name:e.target.value});
$('oDay').onchange=e=>{const t=rawTheme();t.mode=e.target.checked?'day':'night';localStorage.setItem('theme',JSON.stringify(t));applyTheme();};
$('oSplash').onchange=e=>setOpt({splash:e.target.checked});
$('oAT').onchange=e=>{setOpt({at:e.target.checked});showAT();};
$('oCdName').oninput=e=>setOpt({cdName:e.target.value});
$('oCdDate').onchange=e=>setOpt({cdDate:e.target.value});
SK.forEach(k=>$('s_'+k).addEventListener('input',e=>localStorage.setItem(k,e.target.value.trim())));
$('wallFile').onchange=e=>pickImg(e.target,1600,'__bg_home',setWall);
function setAv(u){const a=$('av');a.style.backgroundImage=u?'url("'+u+'")':'';a.textContent=u?'':'+';}
$('avFile').onchange=e=>pickImg(e.target,300,'__avatar',setAv);
async function loadAv(){const v=await getImg('__avatar');if(v&&v.b)setAv(blobURL(v.b));}

const at=$('at');let atd=null;
function showAT(){
  const o=opt();at.style.display=o.at?'flex':'none';
  const x=o.atX!=null?o.atX:innerWidth-66,y=o.atY!=null?o.atY:innerHeight*0.6;
  placeAT(x,y);
}
function placeAT(x,y){
  x=Math.max(6,Math.min(innerWidth-58,x));y=Math.max(40,Math.min(innerHeight-70,y));
  at.style.left=x+'px';at.style.top=y+'px';
}
at.addEventListener('touchstart',e=>{const p=pt(e),r=at.getBoundingClientRect();atd={x:p.x,y:p.y,ox:p.x-r.left,oy:p.y-r.top,moved:false};},{passive:true});
at.addEventListener('touchmove',e=>{
  if(!atd)return;e.preventDefault();const p=pt(e);
  if(Math.hypot(p.x-atd.x,p.y-atd.y)>6)atd.moved=true;
  if(atd.moved)placeAT(p.x-atd.ox,p.y-atd.oy);
},{passive:false});
at.addEventListener('touchend',e=>{
  if(!atd)return;e.preventDefault();
  if(atd.moved){
    const r=at.getBoundingClientRect(),x=r.left+26<innerWidth/2?6:innerWidth-58;
    placeAT(x,r.top);setOpt({atX:x,atY:r.top});
  }else goHome();
  atd=null;
});
if(!('ontouchstart' in window)) at.addEventListener('click',goHome);
function goHome(){
  if($('appBox').classList.contains('on'))closeApp();
  else if($('setView').classList.contains('on'))closeSet();
  else if(editing)setEdit(false);
}

function splash(){
  const s=$('splash');
  if(!opt().splash||sessionStorage.getItem('splashed')){s.remove();return;}
  sessionStorage.setItem('splashed','1');
  const go=()=>{s.classList.add('out');setTimeout(()=>s.remove(),500);};
  const t=setTimeout(go,1700);
  s.addEventListener('click',()=>{clearTimeout(t);go();});
}

function init(){
  applyTheme();splash();
  drawDate();setInterval(drawDate,60000);
  loadWeather();render();loadImgs();loadWall();loadAv();showAT();
}
init();
