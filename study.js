pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const $=id=>document.getElementById(id);
const COLORS=['#a9a35a','#e8dfd0','#c9b8a6','#9fb1a3','#d9c2c0','#b7a9c9'];
const FIELDS=['base','key','model','aiName','persona','about','elKey','elVoice','elModel'];
let books=JSON.parse(localStorage.getItem('books')||'[]');
let words=JSON.parse(localStorage.getItem('words')||'[]');
let cur=null,doc=null,wIdx=0,tab='ex',busy=false,stopFlag=false,selText='';
let curView='shelfView',bgKey='all',cvId=null,userFF=null;
const bgURL={},coverURL={};
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SPK='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a3 3 0 0 1 0 6"/><path d="M18.5 6.5a7 7 0 0 1 0 11"/></svg>';
const N=()=>localStorage.getItem('aiName')||'学习搭子';
function applyName(){document.querySelectorAll('.nm').forEach(e=>e.textContent=N());}

/* ===== 手机里的小仓库 ===== */
let _db=null;
function db(){
  if(_db) return Promise.resolve(_db);
  return new Promise((ok,bad)=>{
    const r=indexedDB.open('studyroom',2);
    r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('pdfs'))d.createObjectStore('pdfs');if(!d.objectStoreNames.contains('audio'))d.createObjectStore('audio');};
    r.onsuccess=()=>{_db=r.result;ok(_db);};
    r.onerror=()=>bad(r.error);
  });
}
async function dbDo(store,mode,fn){
  const d=await db();
  return new Promise((ok,bad)=>{const t=d.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>bad(t.error);t.onabort=()=>bad(t.error);});
}
const putPdf=(id,buf)=>dbDo('pdfs','readwrite',s=>s.put(buf,id));
const getPdf=id=>dbDo('pdfs','readonly',s=>s.get(id));
const delPdf=id=>dbDo('pdfs','readwrite',s=>s.delete(id));
const putKV=(k,v)=>dbDo('pdfs','readwrite',s=>s.put(v,k));
const getKV=k=>dbDo('pdfs','readonly',s=>s.get(k));
const delKV=k=>dbDo('pdfs','readwrite',s=>s.delete(k));
function saveBooks(){localStorage.setItem('books',JSON.stringify(books));}
function toast(t){const el=$('toast');el.textContent=t;el.classList.toggle('hide',!t);}

function compress(file,max){
  return new Promise((ok,bad)=>{
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{
      let w=img.naturalWidth,h=img.naturalHeight;
      const s=Math.min(1,max/Math.max(w,h));
      w=Math.round(w*s);h=Math.round(h*s);
      const c=document.createElement('canvas');c.width=w;c.height=h;
      c.getContext('2d').drawImage(img,0,0,w,h);
      URL.revokeObjectURL(url);
      c.toBlob(b=>{if(!b)return bad(new Error('图片处理失败'));b.arrayBuffer().then(ok,bad);},'image/jpeg',0.85);
    };
    img.onerror=()=>{URL.revokeObjectURL(url);bad(new Error('这张图打不开，换一张试试'));};
    img.src=url;
  });
}
function hexA(h,a){
  h=String(h||'#000000').replace('#','');
  if(h.length===3) h=h.split('').map(c=>c+c).join('');
  const n=parseInt(h,16)||0;
  return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')';
}

/* ===== 装修 ===== */
const THEME_DEF={bg:'#141414',card:'#1f1f1f',btn:'#c9a45c',text:'#eeeeee',dbg:'#f6f3ee',dcard:'#ffffff',dbtn:'#c9a45c',dtext:'#222222',rad:14,fs:16,bd:'#555555',bdOn:false,st:'def',cv:'def',mode:'night'};
const TK={cBg:'bg',cCard:'card',cBtn:'btn',cText:'text',cRad:'rad',cFs:'fs',cBd:'bd',cBdOn:'bdOn',cSt:'st',cCv:'cv'};
const DAYK={bg:'dbg',card:'dcard',btn:'dbtn',text:'dtext'};
function tkey(id,t){const k=TK[id];return (t.mode==='day'&&DAYK[k])||k;}
function theme(){let t={};try{t=JSON.parse(localStorage.getItem('theme')||'{}');}catch(e){}return Object.assign({},THEME_DEF,t);}
function saveTheme(t){localStorage.setItem('theme',JSON.stringify(t));}
function applyTheme(){
  const t=theme(),r=document.documentElement.style,day=t.mode==='day';
  const bg=day?t.dbg:t.bg,card=day?t.dcard:t.card,btn=day?t.dbtn:t.btn,text=day?t.dtext:t.text;
  r.setProperty('--bg',bg);r.setProperty('--card',card);r.setProperty('--btn',btn);r.setProperty('--text',text);
  r.setProperty('--rad',t.rad+'px');
  r.setProperty('--fs',t.fs+'px');
  r.setProperty('--cardA',hexA(card,.6));
  r.setProperty('--bdc',t.bdOn?t.bd:(t.st==='glass'?(day?'rgba(0,0,0,.1)':'rgba(255,255,255,.22)'):'transparent'));
  document.body.classList.toggle('st-half',t.st==='half');
  document.body.classList.toggle('st-glass',t.st==='glass');
  document.body.classList.toggle('day',day);
  $('modeBtn').textContent=day?'夜间':'日间';
  $('modeTip').textContent='现在改的是'+(day?'日间':'夜间')+'的颜色';
  $('vFs').textContent=t.fs;$('vRad').textContent=t.rad;
}
function fillTheme(){
  const t=theme();
  Object.keys(TK).forEach(id=>{const el=$(id);if(el.type==='checkbox')el.checked=!!t[TK[id]];else el.value=t[tkey(id,t)];});
}
Object.keys(TK).forEach(id=>{
  const el=$(id);
  const h=()=>{
    const t=theme();
    t[tkey(id,t)]=el.type==='checkbox'?el.checked:(el.type==='range'?+el.value:el.value);
    saveTheme(t); applyTheme();
    if(id==='cCv') drawShelf();
  };
  el.addEventListener('input',h); el.addEventListener('change',h);
});
function stepT(id,d){const el=$(id);el.value=Math.min(+el.max,Math.max(+el.min,+el.value+d));el.dispatchEvent(new Event('input'));}
function toggleMode(){const t=theme();t.mode=t.mode==='day'?'night':'day';saveTheme(t);applyTheme();fillTheme();drawShelf();}
function resetTheme(){if(!confirm('颜色、字号和样式都恢复成默认的吗？背景图和字体不会动。'))return;const m=theme().mode;saveTheme({mode:m});applyTheme();fillTheme();drawShelf();}

/* ===== 字体 ===== */
async function useFont(buf,name){
  const f=new FontFace('UserFont',buf);
  await f.load();
  if(userFF) document.fonts.delete(userFF);
  document.fonts.add(f); userFF=f;
  document.documentElement.style.setProperty('--ff','"UserFont"');
  $('fontName').textContent=name||'已换';
}
async function loadFont(){
  try{const v=await getKV('__font');if(v&&v.b)await useFont(v.b,v.n);}catch(e){}
}
$('fontFile').onchange=async e=>{
  const f=e.target.files[0]; e.target.value=''; if(!f) return;
  if(f.size>40*1024*1024&&!confirm('这个字体有'+Math.round(f.size/1048576)+'M，很大，可能会卡，还要用吗？')) return;
  try{
    toast('正在加载字体…');
    const buf=await f.arrayBuffer();
    await useFont(buf,f.name);
    await putKV('__font',{b:buf,n:f.name});
    toast('');
  }catch(err){toast('');alert('这个文件用不了，要ttf、otf或woff格式的字体');}
};
async function clearFont(){
  await delKV('__font').catch(()=>{});
  if(userFF){document.fonts.delete(userFF);userFF=null;}
  document.documentElement.style.setProperty('--ff','-apple-system');
  $('fontName').textContent='手机自带';
}

/* ===== 背景图 ===== */
const BGK=k=>k==='all'?'__bg':'__bg_'+k;
const PAGEBG={shelfView:'shelf',setView:'all',bookView:'book',wordView:'word',cardView:'word'};
function setBgURL(k,buf,type){
  if(bgURL[k]) URL.revokeObjectURL(bgURL[k]);
  bgURL[k]=buf?URL.createObjectURL(new Blob([buf],{type:type||'image/jpeg'})):null;
}
function applyBg(){
  const k=PAGEBG[curView], u=(k&&bgURL[k])||bgURL.all, L=$('bgLayer');
  if(u){L.style.backgroundImage='url("'+u+'")';L.classList.add('on');}
  else{L.style.backgroundImage='';L.classList.remove('on');}
}
function drawBgRows(){['all','shelf','word','book'].forEach(k=>{$('bs_'+k).textContent=bgURL[k]?'已换':'';});}
async function loadBgs(){
  for(const k of ['all','shelf','word','book']){
    try{const v=await getKV(BGK(k));if(v&&v.b)setBgURL(k,v.b,v.t);}catch(e){}
  }
  applyBg(); drawBgRows();
}
function pickBg(k){bgKey=k;$('bgFile').click();}
$('bgFile').onchange=async e=>{
  const f=e.target.files[0]; e.target.value=''; if(!f) return;
  try{
    toast('正在处理图片…');
    const b=await compress(f,1600);
    await putKV(BGK(bgKey),{t:'image/jpeg',b});
    setBgURL(bgKey,b,'image/jpeg'); applyBg(); drawBgRows(); toast('');
  }catch(err){toast('');alert('图片存不下：'+err.message);}
};
async function clearBg(k){
  await delKV(BGK(k)).catch(()=>{});
  setBgURL(k,null); applyBg(); drawBgRows();
}

/* ===== 封面 ===== */
async function loadCovers(){
  for(const b of books){
    if(!b.cover) continue;
    try{const v=await getKV('cover_'+b.id);if(v&&v.b)coverURL[b.id]=URL.createObjectURL(new Blob([v.b],{type:v.t||'image/jpeg'}));}catch(e){}
  }
  drawShelf();
}
function openCv(id){
  cvId=id; const b=books.find(x=>x.id===id); if(!b) return;
  $('cvTitle').textContent='《'+b.name+'》换封面';
  $('cvMask').classList.remove('hide');
}
function closeCv(){$('cvMask').classList.add('hide');cvId=null;}
$('coverFile').onchange=async e=>{
  const f=e.target.files[0]; e.target.value=''; if(!f||!cvId) return;
  const id=cvId, b=books.find(x=>x.id===id); if(!b) return;
  try{
    toast('正在处理图片…');
    const buf=await compress(f,600);
    await putKV('cover_'+id,{t:'image/jpeg',b:buf});
    if(coverURL[id]) URL.revokeObjectURL(coverURL[id]);
    coverURL[id]=URL.createObjectURL(new Blob([buf],{type:'image/jpeg'}));
    b.cover=true; saveBooks(); toast(''); closeCv(); drawShelf();
  }catch(err){toast('');alert('图片存不下：'+err.message);}
};
async function clearCover(){
  const id=cvId, b=books.find(x=>x.id===id); if(!b) return closeCv();
  await delKV('cover_'+id).catch(()=>{});
  if(coverURL[id]){URL.revokeObjectURL(coverURL[id]);delete coverURL[id];}
  b.cover=false; saveBooks(); closeCv(); drawShelf();
}

/* ===== 页面切换、设置 ===== */
function show(v){
  curView=v;
  ['shelfView','setView','bookView','wordView','cardView'].forEach(x=>$(x).classList.toggle('hide',x!==v));
  applyBg(); window.scrollTo(0,0);
}
function openSet(){FIELDS.forEach(k=>$(k).value=localStorage.getItem(k)||'');fillTheme();drawBgRows();show('setView');}
function saveSet(){FIELDS.forEach(k=>localStorage.setItem(k,$(k).value.trim()));applyName();alert('保存好了');show('shelfView');}
function backShelf(){
  doc=null;cur=null;
  if(typeof closeReq==='function') closeReq(true);
  if(typeof closeDrawer==='function') closeDrawer();
  closeCv();drawShelf();show('shelfView');
}

/* ===== 书架 ===== */
function styleCover(el,b){
  const cv=theme().cv, u=coverURL[b.id];
  el.textContent=b.name;
  if(u){el.className='cover img'+(cv==='glass'?' framed':'');el.style.cssText='background-image:url("'+u+'")';return;}
  if(cv==='glass'){el.className='cover glass';el.style.cssText='';return;}
  el.className='cover';
  el.style.cssText=cv==='half'?'background:'+hexA(b.color,.55)+';color:var(--text)':'background:'+b.color;
}
function drawShelf(){
  const sh=$('shelf'); sh.innerHTML='';
  books.forEach(b=>{
    const el=document.createElement('div'); el.className='book';
    el.innerHTML='<div class="cover"></div><button class="del">×</button><div class="name"></div><div class="sub"></div>';
    const c=el.querySelector('.cover'); styleCover(c,b);
    el.querySelector('.name').textContent=b.name;
    el.querySelector('.sub').textContent=b.last?('上次看到第'+b.last+'页'):'未读过';
    c.onclick=()=>{if(sh.classList.contains('editing'))openCv(b.id);else openBook(b.id);};
    el.querySelector('.del').onclick=()=>removeBook(b.id);
    sh.appendChild(el);
  });
  const add=document.createElement('div'); add.className='book';
  add.innerHTML='<div class="cover add">+</div><div class="name" style="color:#888">添加PDF</div>';
  add.onclick=()=>$('addPdf').click();
  sh.appendChild(add);
}
$('addPdf').onchange=async e=>{
  for(const f of e.target.files){
    const id='b'+Date.now()+Math.random().toString(36).slice(2,6);
    try{await putPdf(id,await f.arrayBuffer());books.push({id,name:f.name.replace(/\.pdf$/i,''),color:COLORS[books.length%COLORS.length],last:0});saveBooks();}
    catch(err){alert(f.name+' 存不下：'+err.message);}
  }
  e.target.value=''; drawShelf();
};
function toggleEdit(){
  const on=$('shelf').classList.toggle('editing');
  $('editBtn').textContent=on?'完成':'编辑';
  $('editTip').classList.toggle('hide',!on);
}
async function removeBook(id){
  const b=books.find(x=>x.id===id);
  if(!confirm('把《'+b.name+'》从书架删掉吗？这本书的笔记和习题也会一起删掉。')) return;
  await delPdf(id).catch(()=>{});
  for(const k of ['cover_','notes_','quiz_']) await delKV(k+id).catch(()=>{});
  if(coverURL[id]){URL.revokeObjectURL(coverURL[id]);delete coverURL[id];}
  books=books.filter(x=>x.id!==id); saveBooks();
  localStorage.removeItem('chat_'+id); localStorage.removeItem('opt_'+id);
  drawShelf();
}

/* ===== 找站子要回复 ===== */
async function callAI(system,messages){
  const base=localStorage.getItem('base'),key=localStorage.getItem('key'),model=localStorage.getItem('model');
  if(!base||!key||!model) throw new Error('先去书架右上角的设置里填好地址、key和模型');
  const r=await fetch(base.replace(/\/+$/,'')+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},body:JSON.stringify({model,messages:[{role:'system',content:system},...messages]})});
  const raw=await r.text(); let j;
  try{j=JSON.parse(raw);}catch(e){throw new Error('站子返回的不是正常内容，状态码'+r.status);}
  if(!r.ok) throw new Error((j.error&&j.error.message)||('状态码'+r.status));
  const text=j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content;
  if(!text) throw new Error('回复是空的');
  return text;
}
async function pdfText(d,a,b){
  let t='';
  for(let i=a;i<=b;i++){const c=await (await d.getPage(i)).getTextContent();t+='\n[第'+i+'页]\n'+c.items.map(x=>x.str+(x.hasEOL?'\n':'')).join('');}
  return t;
}
function systemPrompt(){
  const p=localStorage.getItem('persona')||'帮我复习。说话用短句和大白话。';
  const about=localStorage.getItem('about')||'';
  return '你的名字是'+N()+'。\n'+p+(about?'\n\n关于用户：\n'+about:'')+'\n\n现在时间：'+new Date().toLocaleString('zh-CN',{hour12:false});
}

/* ===== 念出来 ===== */
const player=new Audio();
let SILENT='';
function silent(){
  if(SILENT) return SILENT;
  const b=new ArrayBuffer(46),v=new DataView(b);
  const s=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i));};
  s(0,'RIFF');v.setUint32(4,38,true);s(8,'WAVE');s(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
  v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);s(36,'data');v.setUint32(40,2,true);v.setUint8(44,128);v.setUint8(45,128);
  SILENT=URL.createObjectURL(new Blob([b],{type:'audio/wav'}));
  return SILENT;
}
function sysSay(t){
  if(!window.speechSynthesis) return alert('这个浏览器不能用手机发音，换Safari或Chrome试试');
  speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(t);
  u.lang=/[\u4e00-\u9fa5]/.test(t)?'zh-CN':'en-US'; u.rate=0.9; speechSynthesis.speak(u);
}
function elHint(msg,status){
  const m=String(msg||'').toLowerCase();
  if(/voice/.test(m)&&/not.?found|does not exist|invalid/.test(m)) return '音色ID不对，要用自己账号里的音色';
  if(/permission/.test(m)) return 'key没开"文本转语音"权限';
  if(/quota|credit|character/.test(m)) return '积分不够了';
  if(/api.?key|unauthorized/.test(m)||status===401) return 'key填错了';
  return msg||('状态码'+status);
}
function readErr(buf){
  try{
    const j=JSON.parse(new TextDecoder().decode(buf));
    const d=j.detail;
    if(typeof d==='string') return d;
    if(d) return d.message||d.status||JSON.stringify(d);
    return j.message||'';
  }catch(e){return '';}
}
function toDataURL(buf){
  return new Promise((ok,bad)=>{const fr=new FileReader();fr.onload=()=>ok(fr.result);fr.onerror=()=>bad(fr.error);fr.readAsDataURL(new Blob([buf],{type:'audio/mpeg'}));});
}
async function playBuf(buf){
  try{
    player.src=URL.createObjectURL(new Blob([buf],{type:'audio/mpeg'}));
    await player.play();
  }catch(e){
    if(e.name==='NotAllowedError') throw new Error('浏览器不让自动放，再点一下喇叭');
    player.src=await toDataURL(buf);
    try{await player.play();}
    catch(e2){throw new Error('这个浏览器放不了声音，换Chrome或Safari试试');}
  }
}
async function speak(t){
  t=String(t||'').trim(); if(!t) return;
  if(localStorage.getItem('useEL')!=='1') return sysSay(t);
  const k=localStorage.getItem('elKey'),v=localStorage.getItem('elVoice'),m=localStorage.getItem('elModel')||'eleven_v4';
  if(!k||!v) return alert('先去设置里填ElevenLabs的key和音色ID');
  if(t.length>300&&!confirm('这段有'+t.length+'个字，念一次大约扣'+t.length+'积分，确定吗？')) return;
  player.src=silent(); player.play().catch(()=>{});
  const ck=m+'|'+v+'|'+t;
  let fresh=false;
  try{
    let buf=await dbDo('audio','readonly',s=>s.get(ck)).catch(()=>null);
    if(buf&&buf.byteLength<500){dbDo('audio','readwrite',s=>s.delete(ck)).catch(()=>{});buf=null;}
    if(!buf){
      toast(N()+'在念…');
      const r=await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent(v)+'?output_format=mp3_44100_128',{method:'POST',headers:{'xi-api-key':k,'Content-Type':'application/json','Accept':'audio/mpeg'},body:JSON.stringify({text:t,model_id:m})});
      const got=await r.arrayBuffer();
      const ct=r.headers.get('content-type')||'';
      if(!r.ok||/json|text|html/.test(ct)||got.byteLength<500) throw new Error('ElevenLabs没给声音：'+elHint(readErr(got),r.status));
      buf=got; fresh=true;
    }
    try{await playBuf(buf);}
    catch(e){if(!fresh)dbDo('audio','readwrite',s=>s.delete(ck)).catch(()=>{});throw e;}
    if(fresh) dbDo('audio','readwrite',s=>s.put(buf,ck)).catch(()=>{});
    toast('');
  }catch(err){
    let msg=err.message;
    if(/failed to fetch|load failed|network/i.test(msg)) msg='连不上ElevenLabs，看看网';
    toast('念不了：'+msg+'。也可以先关掉"用'+N()+'的声音"，用手机发音');
    setTimeout(()=>toast(''),7000);
  }
}
document.addEventListener('selectionchange',()=>{
  const s=String(window.getSelection()||'').trim();
  if(s){selText=s;$('selSay').classList.remove('hide');}
  else setTimeout(()=>{if(!String(window.getSelection()||'').trim())$('selSay').classList.add('hide');},400);
});
$('selSay').addEventListener('pointerdown',e=>e.preventDefault());
$('selSay').addEventListener('mousedown',e=>e.preventDefault());
$('selSay').onclick=()=>speak(selText);

/* ===== 单词本 ===== */
const WORD_SYS='你是英语老师，帮中国大学生备考六级。用户给的材料如果是单词表，就把里面每个词都整理出来；如果是文章，挑六级重点词，最多30个。只输出一个JSON数组，不要任何别的文字，不要代码块。每一项格式：{"w":"单词","ph":"美式音标","pos":"词性缩写","cn":"常用中文释义","ex":"简单的英文例句","excn":"例句中文","root":"词根词缀拆解，用大白话说，没有就写空字符串","tip":"好记的小技巧，没有就写空字符串"}';
function saveWords(){try{localStorage.setItem('words',JSON.stringify(words));}catch(e){alert('单词太多存不下了');}}
function units(){return [...new Set(words.map(w=>w.u||'未分组'))];}
function openWords(){
  $('wSrc').innerHTML='<option value="">不选</option>'+books.map(b=>'<option value="'+b.id+'">'+esc(b.name)+'</option>').join('');
  $('wStats').textContent='一共'+words.length+'个词，没背熟'+words.filter(w=>!w.known).length+'个';
  if(!busy) $('wTip').textContent='';
  show('wordView');
}
function split(t,size){
  const lines=t.split('\n'),out=[]; let c='';
  for(const l of lines){if(c.length+l.length>size&&c.trim()){out.push(c);c='';}c+=l+'\n';}
  if(c.trim()) out.push(c);
  return out;
}
function stopWords(){stopFlag=true;$('wTip').textContent='这一批整理完就停';}
async function makeWords(){
  if(busy) return;
  try{
    let src='';
    const id=$('wSrc').value;
    if(id){
      const a=+$('wFrom').value,b=+$('wTo').value;
      if(!a||!b||a>b) return alert('页码不对');
      $('wTip').textContent='正在取字…';
      const buf=await getPdf(id); if(!buf) throw new Error('这本书的文件不见了');
      const d=await pdfjsLib.getDocument({data:buf}).promise;
      if(b>d.numPages) return alert('这本书只有'+d.numPages+'页');
      src=await pdfText(d,a,b);
    }
    const t=$('wText').value.trim(); if(t) src+='\n'+t;
    if(!src.trim()) return alert('选一本书填页码，或者在大框里粘点内容');
    const parts=split(src,2500);
    if(!confirm('要分'+parts.length+'批整理，每批扣一次钱，确定吗？')){$('wTip').textContent='';return;}
    const unit=$('wUnit').value.trim()||'未分组';
    busy=true; stopFlag=false; $('stopBtn').classList.remove('hide');
    let n=0,bad=false;
    for(let i=0;i<parts.length;i++){
      if(stopFlag) break;
      $('wTip').textContent='第'+(i+1)+'/'+parts.length+'批，'+N()+'在整理…已经加了'+n+'个';
      try{
        const text=await callAI(WORD_SYS,[{role:'user',content:parts[i]}]);
        const s=text.indexOf('['),e=text.lastIndexOf(']');
        if(s<0||e<s) throw new Error('整理出来的格式不对');
        JSON.parse(text.slice(s,e+1)).forEach(x=>{
          if(!x||!x.w) return;
          if(words.some(y=>y.w.toLowerCase()===String(x.w).toLowerCase())) return;
          words.push(Object.assign({},x,{u:unit,known:false})); n++;
        });
        saveWords();
      }catch(err){
        bad=true;
        $('wTip').textContent='第'+(i+1)+'批出错了：'+err.message+'。前面整理好的'+n+'个已经存下了。';
        break;
      }
    }
    if(!bad){
      $('wText').value='';
      if(n){toast('加了'+n+'个新词');setTimeout(()=>toast(''),3000);openCards(unit);}
      else $('wTip').textContent='没有新词，可能都已经在单词本里了';
    }
  }catch(err){$('wTip').textContent='出错了：'+err.message;}
  finally{busy=false;$('stopBtn').classList.add('hide');}
}
function openCards(unit){
  $('cUnit').innerHTML='<option value="">全部</option>'+units().map(u=>'<option>'+esc(u)+'</option>').join('');
  $('cUnit').value=unit||'';
  $('useEL').checked=localStorage.getItem('useEL')==='1';
  wIdx=0; show('cardView'); drawWord();
}
function pool(){const u=$('cUnit').value;return u?words.filter(w=>(w.u||'未分组')===u):words;}
function wList(){return pool().filter(w=>!$('onlyNew').checked||!w.known);}
function drawWord(){
  const P=pool(),L=wList(),c=$('wCard');
  $('cCount').textContent='这一组'+P.length+'个，没背熟'+P.filter(w=>!w.known).length+'个';
  if(!L.length){c.innerHTML='<div class="small" style="text-align:center;padding:40px 0">'+(P.length?'都背熟了，厉害':'还没有单词')+'</div>';$('knowBtn').textContent='背熟了';return;}
  if(wIdx>=L.length) wIdx=L.length-1; if(wIdx<0) wIdx=0;
  const w=L[wIdx],bl=$('coverMean').checked?' blur':'';
  const re=new RegExp('('+String(w.w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi');
  let body='';
  if(tab==='ex') body=w.ex?'<div class="exen">'+esc(w.ex).replace(re,'<b>$1</b>')+' <button class="spk" id="sayE">'+SPK+'</button></div><div class="excn'+bl+'">'+esc(w.excn)+'</div>':'<div class="small">没有例句</div>';
  if(tab==='tip') body=w.tip?'<div>'+esc(w.tip)+'</div>':'<div class="small">没有助记</div>';
  if(tab==='root') body=w.root?'<div>'+esc(w.root)+'</div>':'<div class="small">没有词根词缀</div>';
  c.innerHTML='<div class="wd">'+esc(w.w)+'</div>'
    +'<div class="phr"><span>'+esc(w.ph)+'</span><button class="spk" id="sayW">'+SPK+'</button></div>'
    +(w.pos?'<div style="text-align:center"><span class="pos">'+esc(w.pos)+'</span></div>':'')
    +'<div class="mean'+bl+'">'+esc(w.cn)+'</div>'
    +'<div class="tabs"><button data-k="ex">例句</button><button data-k="tip">助记</button><button data-k="root">词根词缀</button></div>'
    +'<div>'+body+'</div>'
    +'<div class="row" style="justify-content:space-between;margin-top:18px"><span class="small">第'+(wIdx+1)+'/'+L.length+'个'+(w.u?' · '+esc(w.u):'')+(w.known?' · 已背熟':'')+'</span><button class="link" id="delW" style="color:#888">删除</button></div>';
  $('sayW').onclick=()=>speak(w.w);
  if($('sayE')) $('sayE').onclick=()=>speak(w.ex);
  c.querySelectorAll('.tabs button').forEach(b=>{b.classList.toggle('on',b.dataset.k===tab);b.onclick=()=>{tab=b.dataset.k;drawWord();};});
  c.querySelectorAll('.blur').forEach(el=>el.onclick=()=>el.classList.remove('blur'));
  $('delW').onclick=()=>{if(!confirm('删掉 '+w.w+' 吗？'))return;words=words.filter(x=>x!==w);saveWords();drawWord();};
  $('knowBtn').textContent=w.known?'取消背熟':'背熟了';
}
function moveW(d){const L=wList();if(!L.length)return;wIdx=(wIdx+d+L.length)%L.length;drawWord();}
function toggleKnow(){const L=wList();if(!L.length)return;const w=L[wIdx];w.known=!w.known;saveWords();if(!$('onlyNew').checked)moveW(1);else drawWord();}
function exportWords(){
  const s=JSON.stringify(words);
  const fallback=()=>{$('wText').value=s;alert('没能自动复制。内容放在下面的大框里了，全选复制，存到备忘录');};
  if(navigator.clipboard) navigator.clipboard.writeText(s).then(()=>alert('复制好了，粘到备忘录存着')).catch(fallback); else fallback();
}
function importWords(){
  const t=$('wText').value.trim();
  if(!t) return alert('先把导出的内容粘进下面的大框，再点导入');
  try{
    const arr=JSON.parse(t); let n=0;
    arr.forEach(x=>{if(!x||!x.w)return;if(words.some(y=>y.w.toLowerCase()===String(x.w).toLowerCase()))return;words.push(x);n++;});
    saveWords(); $('wText').value=''; alert('导入了'+n+'个词'); openWords();
  }catch(e){alert('内容格式不对，要粘导出的那一整段');}
}

applyTheme(); applyName(); drawShelf(); loadBgs(); loadCovers(); loadFont();

/* ===== key框的小眼睛 ===== */
(function(){
  var EYE='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var SHUT='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/></svg>';
  document.querySelectorAll('input.pw').forEach(function(inp){
    var w=document.createElement('div');
    w.style.position='relative';
    inp.parentNode.insertBefore(w,inp);
    w.appendChild(inp);
    inp.style.paddingRight='42px';
    var b=document.createElement('button');
    b.type='button';
    b.innerHTML=SHUT;
    b.style.cssText='position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:none;color:#888;padding:6px;line-height:0';
    b.onclick=function(){var on=inp.classList.toggle('pw');b.innerHTML=on?SHUT:EYE;};
    w.appendChild(b);
  });
})();
