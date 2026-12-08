/* 阅读室·书库：导入、书架、立即阅读、搜寻 */
const $=s=>document.querySelector(s);
const LS=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const SV=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
let books=LS('reader-books',[]);
books.forEach(b=>{if(!b.author)b.author='未知的作者';if(!b.type)b.type='TXT'});
let prefs=Object.assign({fs:19,lh:1.8,bg:'dark',view:'grid',sort:'recent',goal:30},LS('reader-prefs',{}));
let times=LS('reader-time',{});
let cur=null,curText='',selMode=false,selected=new Set(),tabNow='now';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const saveBooks=()=>SV('reader-books',books);
const pct=b=>b.chs.length?Math.min(100,Math.round(((b.ch||0)+(b.pos||0))/b.chs.length*100)):0;
const hue=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%360;return h};
const cover=b=>{const h=hue(b.title);return `<div class="cover" style="background:linear-gradient(160deg,hsl(${h},22%,34%),hsl(${h},28%,16%))"><span>${esc(b.title)}</span></div>`};
const dots='<button class="bmore">···</button>';
const chev=(w=8,h=14)=>`<svg width="${w}" height="${h}" viewBox="0 0 8 14"><path d="M1.5 1.5L6.5 7l-5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ico={
 plus:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14" stroke-linecap="round"/></svg>',
 check:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9.5"/><path d="M7.5 12.3l3 3 6-6.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 grid:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/></svg>',
 list:'<svg width="22" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1" fill="currentColor"/><circle cx="3.5" cy="12" r="1" fill="currentColor"/><circle cx="3.5" cy="18" r="1" fill="currentColor"/></svg>'
};

/* 正文存在 IndexedDB */
const dbp=new Promise((res,rej)=>{const r=indexedDB.open('thane-reader',1);r.onupgradeneeded=()=>r.result.createObjectStore('texts');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const idb=(mode,fn)=>dbp.then(d=>new Promise((res,rej)=>{const tx=d.transaction('texts',mode);const q=fn(tx.objectStore('texts'));tx.oncomplete=()=>res(q&&q.result);tx.onerror=()=>rej(tx.error)}));
const idbPut=(id,t)=>idb('readwrite',s=>s.put(t,id));
const idbGet=id=>idb('readonly',s=>s.get(id));
const idbDel=id=>idb('readwrite',s=>s.delete(id));

/* 导入中的提示 */
function loading(msg){const l=$('#loading');if(msg===false){l.classList.add('hide');return}$('#ltext').textContent=msg;l.classList.remove('hide')}
const loadScript=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('工具加载失败，网不好的话等一下再试'));document.head.appendChild(s)});

/* TXT */
async function readTxt(f){const buf=await f.arrayBuffer();try{return new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){return new TextDecoder('gbk').decode(buf)}}
function split(text){
  const re=/^[ \t\u3000]*((?:第[0-9零一二三四五六七八九十百千万两〇]+[章节回卷集部篇]|序章|楔子|番外|尾声|后记)[^\n]{0,30})[ \t\u3000]*$/gm;
  const chs=[];let m;
  while((m=re.exec(text)))chs.push({t:m[1].trim(),s:m.index});
  if(chs.length&&text.slice(0,chs[0].s).trim().length>20)chs.unshift({t:'开头',s:0});
  if(!chs.length){for(let s=0,n=1;s<text.length;n++){let e=Math.min(text.length,s+5000);const nl=text.indexOf('\n',e);if(nl>0&&nl-e<500)e=nl+1;chs.push({t:'第'+n+'部分',s});s=e}}
  return chs.length?chs:[{t:'正文',s:0}];
}

/* PDF */
const PDFJS='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
async function readPdf(f){
  if(!window.pdfjsLib){loading('第一次导入 PDF，正在加载工具…');await loadScript(PDFJS+'pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js'}
  const pdf=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise;
  const starts=[];let text='';
  for(let i=1;i<=pdf.numPages;i++){
    if(i%5===1)loading(`正在读取 PDF：${i} / ${pdf.numPages} 页`);
    const pg=await pdf.getPage(i);const tc=await pg.getTextContent();
    starts.push(text.length);let line='';
    for(const it of tc.items){line+=it.str;if(it.hasEOL){text+=line+'\n';line=''}}
    if(line)text+=line+'\n';text+='\n';pg.cleanup();
  }
  if(text.replace(/\s/g,'').length<50)throw new Error('这个 PDF 是扫描的图片，读不出文字');
  let chs=[];
  try{const ol=await pdf.getOutline();
    const walk=async(items,l)=>{for(const o of items){try{let d=o.dest;if(typeof d==='string')d=await pdf.getDestination(d);if(d){const idx=await pdf.getPageIndex(d[0]);chs.push({t:o.title.trim(),s:starts[idx]||0,l})}}catch(e){}
      if(o.items&&o.items.length&&l<1)await walk(o.items,l+1)}};
    if(ol&&ol.length)await walk(ol,0);
  }catch(e){}
  chs.sort((a,b)=>a.s-b.s);
  if(!chs.length)chs=starts.filter((s,i)=>i%10===0).map((s,i)=>({t:`第 ${i*10+1} 页起`,s}));
  let author='';try{const m=await pdf.getMetadata();author=(m.info&&m.info.Author)||''}catch(e){}
  return {text,chs,author};
}

/* EPUB */
const BLK=/^(P|DIV|H[1-6]|LI|TR|BLOCKQUOTE|SECTION|ARTICLE|PRE|HR|TABLE|UL|OL)$/;
function htmlText(node){let s='';for(const c of node.childNodes){if(c.nodeType===3)s+=c.nodeValue.replace(/\s+/g,' ');else if(c.nodeType===1){const t=c.tagName.toUpperCase();if(t==='SCRIPT'||t==='STYLE')continue;if(t==='BR'){s+='\n';continue}const b=BLK.test(t);if(b)s+='\n';s+=htmlText(c);if(b)s+='\n'}}return s}
const pjoin=(b,h)=>{const out=[];for(const p of (b+h).split('/')){if(p==='..')out.pop();else if(p&&p!=='.')out.push(p)}return out.join('/')};
const dirOf=p=>p.includes('/')?p.slice(0,p.lastIndexOf('/')+1):'';
async function readEpub(f){
  if(!window.JSZip){loading('第一次导入 EPUB，正在加载工具…');await loadScript('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js')}
  const zip=await JSZip.loadAsync(await f.arrayBuffer());
  const rd=p=>{const e=zip.file(p)||zip.file(decodeURIComponent(p));return e?e.async('string'):Promise.resolve('')};
  const xml=s=>new DOMParser().parseFromString(s,'application/xml');
  const html=s=>new DOMParser().parseFromString(s,'text/html');
  const rf=xml(await rd('META-INF/container.xml')).getElementsByTagNameNS('*','rootfile')[0];
  if(!rf)throw new Error('这个 EPUB 文件好像坏了');
  const opfPath=rf.getAttribute('full-path'),base=dirOf(opfPath),opf=xml(await rd(opfPath));
  const meta=tag=>{const e=opf.getElementsByTagNameNS('*',tag)[0];return e?e.textContent.trim():''};
  const man={};for(const it of opf.getElementsByTagNameNS('*','item'))man[it.getAttribute('id')]={href:it.getAttribute('href'),type:it.getAttribute('media-type')||'',props:it.getAttribute('properties')||''};
  const spine=[...opf.getElementsByTagNameNS('*','itemref')].map(r=>man[r.getAttribute('idref')]).filter(Boolean);
  let text='';const fileStart={},heads=[];
  for(let i=0;i<spine.length;i++){
    if(i%3===0)loading(`正在读取 EPUB：${i+1} / ${spine.length}`);
    const path=pjoin(base,spine[i].href);const doc=html(await rd(path));
    const body=doc.body;if(!body)continue;
    const t=htmlText(body).split('\n').map(l=>l.trim()).filter(Boolean).join('\n');
    if(!t)continue;
    fileStart[path]=text.length;
    const h=body.querySelector('h1,h2,h3');heads.push({t:(h&&h.textContent.trim().slice(0,40))||'',s:text.length});
    text+=t+'\n\n';
  }
  if(!text.trim())throw new Error('这个 EPUB 里没读到文字');
  let chs=[];
  const add=(label,href,nb,l)=>{if(!label||!href)return;const p=pjoin(nb,href.split('#')[0]);if(p in fileStart)chs.push({t:label.trim().slice(0,60),s:fileStart[p],l})};
  const ncx=Object.values(man).find(m=>m.type==='application/x-dtbncx+xml');
  const nav=Object.values(man).find(m=>m.props.includes('nav'));
  try{
    if(ncx){const np=pjoin(base,ncx.href),nb=dirOf(np),d=xml(await rd(np));
      const walk=(el,l)=>{for(const n of el.children){if(n.localName!=='navPoint')continue;const lab=n.getElementsByTagNameNS('*','text')[0],ct=n.getElementsByTagNameNS('*','content')[0];if(lab&&ct)add(lab.textContent,ct.getAttribute('src'),nb,l);if(l<1)walk(n,l+1)}};
      const nm=d.getElementsByTagNameNS('*','navMap')[0];if(nm)walk(nm,0)}
    if(!chs.length&&nav){const np=pjoin(base,nav.href),nb=dirOf(np),d=html(await rd(np));const n=d.querySelector('nav');
      if(n)n.querySelectorAll('a[href]').forEach(a=>{const li=a.closest('li');add(a.textContent,a.getAttribute('href'),nb,li&&li.parentElement&&li.parentElement.closest('li')?1:0)})}
  }catch(e){}
  chs.sort((a,b)=>a.s-b.s);
  chs=chs.filter((c,i,a)=>i===0||c.s!==a[i-1].s);
  if(!chs.length)chs=heads.map((h,i)=>({t:h.t||`第${i+1}部分`,s:h.s}));
  if(chs.length&&chs[0].s>0)chs.unshift({t:'开头',s:0});
  return {text,chs,title:meta('title'),author:meta('creator')};
}

/* 切换和渲染 */
function tab(n){tabNow=n;['now','lib','find'].forEach(x=>{$('#p-'+x).classList.toggle('hide',x!==n);$('#t-'+x).classList.toggle('on',x===n)});if(n!=='lib'){selMode=false;selected.clear()}$('#menu').classList.add('hide');render()}
function render(){renderNow();renderLib();renderFind()}
const fmt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const ARC='M6 152A144 144 0 0 1 294 152';
function renderNow(){
  const sec=times[today()]||0,p=Math.min(100,sec/60/prefs.goal*100),done=p>=100;
  const rec=books.filter(b=>b.last).sort((a,b)=>b.last-a.last);
  let h='';
  if(!rec.length)h+=`<div class="emptycard"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="5" height="18" rx="1"/><rect x="9.5" y="3" width="5" height="20" rx="1"/><path d="M16.4 6.6l4-1.1 4.3 15.9-4 1.1z"/></svg><span>你没有正在阅读的图书。去书库点右上角的 ··· 导入 txt、PDF 或 EPUB 吧。</span></div>`;
  else h+=`<div class="sech" id="toLib">之前读过 ${chev(9,16)}</div><div class="hrow">${rec.slice(0,10).map(b=>`<div class="book hcard" data-id="${b.id}">${cover(b)}<div class="hci"><div class="t">${esc(b.title)}</div><div class="a">${esc(b.author)}</div><div class="p">${b.type} · ${pct(b)}%</div></div>${dots}</div>`).join('')}</div>`;
  const mid=done
    ?`<div class="donec"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><div class="dmin">${Math.floor(sec/60)} 分钟</div>`
    :`<div class="l2">${fmt(sec)}</div><div class="l3"><span class="goalSet" id="goalSet">（目标 ${prefs.goal} 分钟）${chev(7,12)}</span></div>`;
  h+=`<div class="goal"><h3>阅读目标</h3><div class="gs">找一本好书，设定一个目标，养成每天阅读的习惯。</div>
  <div class="arcw"><svg viewBox="0 0 300 158"><path class="abg" pathLength="100" d="${ARC}"/><path class="afg" pathLength="100" d="${ARC}" stroke-dasharray="${p} 100" style="opacity:${p>0?1:0}"/></svg>
  <div class="atext"><div class="l1">今日阅读进度</div>${mid}</div></div>
  ${done?`<div class="adj"><span class="goalSet" id="goalSet">调整目标 ${chev(7,12)}</span></div>`:''}
  ${rec[0]?`<button class="contbtn book" data-id="${rec[0].id}"><b>继续阅读</b><span>${esc(rec[0].title)}</span></button>`:''}</div>`;
  $('#nowBox').innerHTML=h;
}
function bookItem(b){
  return `<div class="book${selected.has(b.id)?' sel':''}" data-id="${b.id}">${cover(b)}<div class="info"><div class="t">${esc(b.title)}</div><div class="a">${esc(b.author)}</div></div><div class="meta"><span>${b.last?pct(b)+'%':'新'}</span>${selMode?'':dots}</div>${selMode?'<i class="chk"></i>':''}</div>`;
}
function sorted(){
  const arr=[...books];
  if(prefs.sort==='recent')arr.sort((a,b)=>(b.last||b.added)-(a.last||a.added));
  else if(prefs.sort==='title')arr.sort((a,b)=>a.title.localeCompare(b.title,'zh'));
  else if(prefs.sort==='author')arr.sort((a,b)=>a.author.localeCompare(b.author,'zh')||a.title.localeCompare(b.title,'zh'));
  else arr.sort((a,b)=>a.added-b.added);
  return arr;
}
function renderLib(){
  const arr=sorted();
  $('#libList').className=prefs.view;
  $('#libList').innerHTML=arr.length?arr.map(bookItem).join(''):'<div class="empty" style="grid-column:1/-1">点右上角 ··· 导入书</div>';
  $('#libCount').textContent=books.length?`共 ${books.length} 本`:'';
  $('#done').classList.toggle('hide',!selMode);$('#more').classList.toggle('hide',selMode);
  $('#delBar').classList.toggle('hide',!(selMode&&tabNow==='lib'));$('#delBtn').textContent=selected.size?`删除（${selected.size}）`:'删除';
}
function renderFind(){
  const q=$('#q').value.trim();const r=q?books.filter(b=>b.title.includes(q)||b.author.includes(q)):[];
  $('#findEmpty').classList.toggle('hide',!!q);
  $('#findList').innerHTML=q&&!r.length?'<div class="empty">没找到</div>':r.map(bookItem).join('');
}

/* 右上角菜单 */
function openMenu(){
  const ck=on=>`<span class="ck">${on?'✓':''}</span>`,s=prefs.sort;
  $('#menu').innerHTML=`
  <div class="mg"><div class="mi" data-a="import">${ck()}<span class="tx">导入书籍</span>${ico.plus}</div></div>
  <div class="mg"><div class="mi" data-a="sel">${ck()}<span class="tx">选取</span>${ico.check}</div></div>
  <div class="mg"><div class="mi" data-a="grid">${ck(prefs.view==='grid')}<span class="tx">格状</span>${ico.grid}</div><div class="mi" data-a="list">${ck(prefs.view==='list')}<span class="tx">列表</span>${ico.list}</div></div>
  <div class="mg"><div class="mh">排序方式…</div>
  <div class="mi" data-a="recent">${ck(s==='recent')}<span class="tx">最近阅读</span></div>
  <div class="mi" data-a="title">${ck(s==='title')}<span class="tx">书名</span></div>
  <div class="mi" data-a="author">${ck(s==='author')}<span class="tx">作者</span></div>
  <div class="mi" data-a="manual">${ck(s==='manual')}<span class="tx">手动</span></div></div>`;
  $('#menu').classList.remove('hide');
}
$('#more').onclick=e=>{e.stopPropagation();$('#menu').classList.contains('hide')?openMenu():$('#menu').classList.add('hide')};
$('#menu').onclick=e=>{
  const it=e.target.closest('.mi');if(!it)return;const a=it.dataset.a;
  $('#menu').classList.add('hide');
  if(a==='import'){$('#file').click();return}
  if(a==='sel'){selMode=true;selected.clear()}
  else if(a==='grid'||a==='list')prefs.view=a;
  else prefs.sort=a;
  SV('reader-prefs',prefs);render();
};
$('#file').onchange=async e=>{
  const files=[...e.target.files];e.target.value='';
  for(const f of files){
    try{
      const ext=(f.name.split('.').pop()||'').toLowerCase();
      loading('正在导入 '+f.name);
      let r;
      if(ext==='pdf')r=await readPdf(f);
      else if(ext==='epub')r=await readEpub(f);
      else{const t=(await readTxt(f)).replace(/\r\n?/g,'\n');r={text:t,chs:split(t)}}
      const id='b'+Date.now()+Math.random().toString(36).slice(2,6);
      await idbPut(id,r.text);
      books.push({id,title:(r.title||f.name.replace(/\.(txt|pdf|epub)$/i,'')).trim(),author:(r.author||'').trim()||'未知的作者',type:ext==='pdf'?'PDF':ext==='epub'?'EPUB':'TXT',chs:r.chs,ch:0,pos:0,added:Date.now(),last:0});
      saveBooks();
    }catch(err){alert(f.name+' 导入失败：'+(err.message||err))}
  }
  loading(false);render();
};
$('#done').onclick=()=>{selMode=false;selected.clear();render()};
async function delBooks(ids){for(const id of ids)await idbDel(id);books=books.filter(b=>!ids.includes(b.id));saveBooks();render()}
$('#delBtn').onclick=async()=>{if(!selected.size)return;if(!confirm(`删除这 ${selected.size} 本？进度也会一起删掉`))return;await delBooks([...selected]);selMode=false;selected.clear();render()};

/* 单本书的操作单 */
function bookSheet(b){
  const m=$('#asMask');
  m.innerHTML=`<div class="asg"><div class="ast">${esc(b.title)}</div><div class="asi" data-a="rename">改书名</div><div class="asi" data-a="author">改作者</div><div class="asi red" data-a="del">删除</div></div><div class="asg"><div class="asi bold" data-a="cancel">取消</div></div>`;
  m.classList.remove('hide');
  m.onclick=async e=>{
    const it=e.target.closest('.asi');if(!it&&e.target!==m)return;
    m.classList.add('hide');const a=it&&it.dataset.a;
    if(a==='rename'){const v=prompt('书名',b.title);if(v&&v.trim()){b.title=v.trim();saveBooks();render()}}
    else if(a==='author'){const v=prompt('作者',b.author);if(v&&v.trim()){b.author=v.trim();saveBooks();render()}}
    else if(a==='del'){if(confirm(`删除《${b.title}》？进度也会一起删掉`))await delBooks([b.id])}
  };
}

/* 点击统一处理 */
$('#q').oninput=renderFind;
$('#t-now').onclick=()=>tab('now');$('#t-lib').onclick=()=>tab('lib');$('#t-find').onclick=()=>tab('find');
document.querySelectorAll('.home').forEach(b=>b.onclick=()=>{history.length>1?history.back():location.href='index-new.html'});
document.addEventListener('click',e=>{
  if(!e.target.closest('#menu')&&!e.target.closest('#more'))$('#menu').classList.add('hide');
  if(e.target.closest('#reader')||e.target.closest('#asMask'))return;
  if(e.target.closest('#toLib')){tab('lib');return}
  if(e.target.closest('#goalSet')){const v=parseInt(prompt('每天想读多少分钟？',prefs.goal));if(v>0){prefs.goal=v;SV('reader-prefs',prefs);renderNow()}return}
  const b=e.target.closest('.book');if(!b)return;
  const bk=books.find(x=>x.id===b.dataset.id);if(!bk)return;
  if(e.target.closest('.bmore')){bookSheet(bk);return}
  if(selMode&&b.closest('#libList')){selected.has(bk.id)?selected.delete(bk.id):selected.add(bk.id);renderLib();return}
  openBook(bk.id);
});

render();
