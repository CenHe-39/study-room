/* ===== 书里面：笔记、习题册、做题 ===== */
const DO=['列重点','大白话讲解','出题'],QN=[5,10,20],QT=['普通单选','病例单选'],QD=['基础','正常','刁钻'];
const QFMT='题目放在回复最后：先单独一行写 ===题目===，下一行开始只写一个JSON数组，不要代码块，不要别的文字。每一项：{"q":"题干","o":["选项1","选项2","选项3","选项4"],"a":正确选项的序号（0到3的数字），"e":"解析，用大白话，说清为什么对、别的为什么错"}。选项前面不要写A、B、C、D。题目和答案不要在前面的正文里再写一遍。';
let notes=[],quizzes=[],curNote=null,curQuiz=null,bTab='note';
let ro=null,reqMode='new',pending=null,lastReq=null,bBusy=false;

function sys(){return systemPrompt()+'\n\n回复用markdown排版，可以用小标题、粗体、列表、表格。如果要出单选题，'+QFMT;}
function scrollEnd(){window.scrollTo(0,document.body.scrollHeight);}
async function saveNotes(){if(!cur)return;try{await putKV('notes_'+cur.id,notes);}catch(e){toast('笔记存不下了：'+e.message);setTimeout(()=>toast(''),5000);}}
async function saveQuiz(){if(!cur)return;try{await putKV('quiz_'+cur.id,quizzes);}catch(e){toast('题目存不下了：'+e.message);setTimeout(()=>toast(''),5000);}}
function sortedNotes(){return notes.slice().sort((a,b)=>(a.from-b.from)||(a.time-b.time));}
function sortedQuiz(){return quizzes.slice().sort((a,b)=>(a.from-b.from)||(a.time-b.time));}
function qName(s){return s.title+(s.no>1?' · 第'+s.no+'组':'');}
function qState(s){return s.done?('做过了，对了'+s.score+'/'+s.qs.length):(s.picks.some(x=>x>=0)?'做了一半':'还没做');}

/* ===== markdown ===== */
function inl(s){
  return s.replace(/`([^`]+)`/g,'<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>')
    .replace(/__([^_]+)__/g,'<b>$1</b>')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g,'$1<i>$2</i>');
}
const HR=/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const SEP=/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
function isTbl(l,n){return /\|/.test(l)&&n!==undefined&&/\|/.test(n)&&SEP.test(n);}
function isBlock(l,n){return HR.test(l)||isTbl(l,n)||/^\s*(#{1,6}\s|```|&gt;|[-*+]\s+|\d+[.)]\s+|&lt;\/?(details|summary))/.test(l);}
function md(src){
  const L=esc(src).replace(/\r/g,'').split('\n');
  const cells=l=>l.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(c=>c.trim());
  let h='',i=0;
  while(i<L.length){
    const l=L[i];
    if(!l.trim()){i++;continue;}
    if(/^\s*```/.test(l)){const b=[];i++;while(i<L.length&&!/^\s*```/.test(L[i]))b.push(L[i++]);i++;h+='<pre>'+b.join('\n')+'</pre>';continue;}
    const m=l.match(/^\s*(#{1,6})\s+(.*)$/);
    if(m){const n=Math.min(3,m[1].length);h+='<h'+n+'>'+inl(m[2])+'</h'+n+'>';i++;continue;}
    if(HR.test(l)){h+='<hr>';i++;continue;}
    if(isTbl(l,L[i+1])){
      const hd=cells(l);i+=2;const rows=[];
      while(i<L.length&&L[i].trim()&&/\|/.test(L[i]))rows.push(cells(L[i++]));
      h+='<table><tr>'+hd.map(c=>'<th>'+inl(c)+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+inl(c)+'</td>').join('')+'</tr>').join('')+'</table>';
      continue;
    }
    if(/^\s*&gt;/.test(l)){const b=[];while(i<L.length&&/^\s*&gt;/.test(L[i]))b.push(L[i++].replace(/^\s*&gt;\s?/,''));h+='<blockquote>'+inl(b.join('<br>'))+'</blockquote>';continue;}
    if(/^\s*[-*+]\s+/.test(l)){const b=[];while(i<L.length&&/^\s*[-*+]\s+/.test(L[i]))b.push(L[i++].replace(/^\s*[-*+]\s+/,''));h+='<ul>'+b.map(x=>'<li>'+inl(x)+'</li>').join('')+'</ul>';continue;}
    if(/^\s*\d+[.)]\s+/.test(l)){const b=[];while(i<L.length&&/^\s*\d+[.)]\s+/.test(L[i]))b.push(L[i++].replace(/^\s*\d+[.)]\s+/,''));h+='<ol>'+b.map(x=>'<li>'+inl(x)+'</li>').join('')+'</ol>';continue;}
    if(/^\s*&lt;\/?(details|summary)/.test(l)){h+=inl(l);i++;continue;}
    const b=[l];i++;
    while(i<L.length&&L[i].trim()&&!isBlock(L[i],L[i+1]))b.push(L[i++]);
    h+='<p>'+inl(b.join('<br>'))+'</p>';
  }
  return h.replace(/&lt;(\/?)(details|summary)&gt;/g,'<$1$2>').replace(/&lt;br\s*\/?&gt;/g,'<br>');
}

/* ===== 读回复：标题、正文、题目 ===== */
function cleanQs(arr){
  if(!Array.isArray(arr)) return null;
  const out=arr.map(x=>{
    if(!x||!x.q||!Array.isArray(x.o)||x.o.length<2) return null;
    let a=x.a;
    if(typeof a==='string'){const k='ABCDEFG'.indexOf(a.trim().toUpperCase()[0]);a=k>=0?k:parseInt(a);}
    a=+a; if(!(a>=0&&a<x.o.length)) return null;
    return {q:String(x.q),o:x.o.map(s=>String(s).replace(/^\s*[A-G]\s*[.、．:：)）]\s*/,'')),a,e:String(x.e||'')};
  }).filter(Boolean);
  return out.length?out:null;
}
function parseReply(t){
  let title='',body=String(t||''),qs=null;
  const MK='===题目===',k=body.indexOf(MK);
  if(k>=0){
    const raw=body.slice(k+MK.length),s=raw.indexOf('['),e=raw.lastIndexOf(']');
    if(s>=0&&e>s){try{qs=cleanQs(JSON.parse(raw.slice(s,e+1)));}catch(err){qs=null;}}
    if(qs) body=body.slice(0,k).trim();
  }
  const m=body.match(/^\s*(?:#+\s*)?(?:\*\*)?标题(?:\*\*)?\s*[:：]\s*(.+?)\s*(?:\n|$)/);
  if(m){title=m[1].replace(/\*\*/g,'').trim();body=body.slice(m[0].length).trim();}
  return {title,body,qs};
}
function buildAsk(o,mode){
  const p=[];
  if(mode==='new'){
    p.push('第一行只写：标题：xxx。标题根据这几页的内容概括章节和主题，不超过15个字，不写页码。');
    if(o.do.includes('列重点')) p.push('列出这几页的重点，用小标题和要点，短句。');
    if(o.do.includes('大白话讲解')) p.push('把难懂的知识点用大白话讲明白，别甩专业术语。');
  }
  if(mode==='more'||o.do.includes('出题')){
    p.push((mode==='more'?'根据前面的课本内容，再出':'出')+o.n+'道单选题，不要和之前出过的重复。题型：'+o.t.join('、')+'（病例单选就是先给一小段病例再提问）。难度：'+o.d+'。每题4个选项，只有一个正确答案。');
    p.push(QFMT);
  }
  if(o.extra) p.push('额外要求：'+o.extra);
  return p.join('\n');
}
function addQuiz(note,qs){
  const s={id:'q'+Date.now()+Math.random().toString(36).slice(2,5),noteId:note.id,title:note.title,from:note.from,no:quizzes.filter(x=>x.noteId===note.id).length+1,time:Date.now(),qs,picks:qs.map(()=>-1),done:false,score:0};
  quizzes.push(s); saveQuiz();
  return s.id;
}
function handleReply(n,text){
  const r=parseReply(text);
  const am={role:'assistant',content:text,show:r.body||'题目放进习题册了'};
  if(r.qs) am.quiz=addQuiz(n,r.qs);
  n.msgs.push(am);
}

/* ===== 打开书 ===== */
async function openBook(id){
  cur=books.find(x=>x.id===id); if(!cur) return;
  doc=null;curNote=null;curQuiz=null;pending=null;notes=[];quizzes=[];
  $('bookTitle').textContent=cur.name; $('pageInfo').textContent='正在打开…';
  $('newBox').classList.add('hide'); $('noteBox').classList.add('hide');
  show('bookView'); setTab('note');
  try{notes=(await getKV('notes_'+id))||[];}catch(e){notes=[];}
  try{quizzes=(await getKV('quiz_'+id))||[];}catch(e){quizzes=[];}
  if(!notes.length){
    let old=[];try{old=JSON.parse(localStorage.getItem('chat_'+id)||'[]');}catch(e){}
    if(old.length){notes.push({id:'n'+Date.now(),from:0,to:0,title:'以前的聊天',time:Date.now(),msgs:old});await saveNotes();}
  }
  const ln=notes.find(x=>x.id===cur.lastNote)||notes.slice().sort((a,b)=>b.time-a.time)[0];
  ln?openNote(ln.id):newNote();
  try{
    const buf=await getPdf(id); if(!buf) throw new Error('文件不见了，删掉重新添加试试');
    const d=await pdfjsLib.getDocument({data:buf}).promise;
    if(cur&&cur.id===id){doc=d;$('pageInfo').textContent='一共'+d.numPages+'页。页码按PDF里的算，不是书上印的。'+(cur.last?'上次看到第'+cur.last+'页。':'');}
  }catch(err){if(cur&&cur.id===id)$('pageInfo').textContent='打不开：'+err.message;}
}
function setTab(t){
  bTab=t;
  $('tNote').classList.toggle('on',t==='note'); $('tQuiz').classList.toggle('on',t==='quiz');
  $('noteArea').classList.toggle('hide',t!=='note'); $('quizArea').classList.toggle('hide',t!=='quiz');
  if(t==='quiz') drawQuiz();
  window.scrollTo(0,0);
}

/* ===== 目录抽屉 ===== */
function openDrawer(){drawDrawer();$('drawer').classList.add('on');$('dMask').classList.remove('hide');}
function closeDrawer(){$('drawer').classList.remove('on');$('dMask').classList.add('hide');}
function drawDrawer(){
  const L=$('dList'); L.innerHTML='';
  const add=(t,sub,on,fn)=>{const d=document.createElement('div');d.className='di'+(on?' on':'');d.innerHTML=esc(t)+(sub?'<span class="small">'+esc(sub)+'</span>':'');d.onclick=fn;L.appendChild(d);};
  if(bTab==='note'){
    $('dTitle').textContent='笔记';
    add('＋ 新建笔记','',!curNote,newNote);
    sortedNotes().forEach(n=>{const k=quizzes.filter(q=>q.noteId===n.id).length;add(n.title,k?k+'组题':'',curNote&&curNote.id===n.id,()=>openNote(n.id));});
  }else{
    $('dTitle').textContent='习题册';
    const Q=sortedQuiz();
    if(!Q.length) L.innerHTML='<div class="small" style="padding:10px">还没有题</div>';
    Q.forEach(s=>add(qName(s),s.qs.length+'道 · '+qState(s),curQuiz===s.id,()=>openQuiz(s.id)));
  }
}

/* ===== 笔记 ===== */
function newNote(){
  curNote=null; if(bTab!=='note') setTab('note');
  $('noteBox').classList.add('hide'); $('newBox').classList.remove('hide');
  $('nTip').textContent='';
  if(cur&&cur.last&&!$('from').value) $('from').value=cur.last+1;
  closeDrawer(); window.scrollTo(0,0);
}
function openNote(id){
  curNote=notes.find(x=>x.id===id)||null;
  if(!curNote) return newNote();
  if(bTab!=='note') setTab('note');
  cur.lastNote=id; saveBooks();
  $('newBox').classList.add('hide'); $('noteBox').classList.remove('hide');
  $('noteTitle').textContent=curNote.title; $('tip').textContent='';
  drawChat(); closeDrawer(); window.scrollTo(0,0);
}
async function delNote(){
  if(!curNote) return;
  if(!confirm('删掉《'+curNote.title+'》吗？它出的题也会从习题册里删掉。')) return;
  const id=curNote.id;
  notes=notes.filter(x=>x.id!==id); quizzes=quizzes.filter(x=>x.noteId!==id);
  await saveNotes(); await saveQuiz();
  const nx=sortedNotes()[0]; nx?openNote(nx.id):newNote();
}
function drawChat(){
  const box=$('chat'); box.innerHTML='';
  if(!curNote) return;
  curNote.msgs.forEach(m=>{
    const d=document.createElement('div');
    if(m.role==='user'){d.className='msg me';d.textContent=m.show||m.content;}
    else{d.className='msg ai md';d.innerHTML=md(m.show||m.content);}
    box.appendChild(d);
    const s=m.quiz&&quizzes.find(x=>x.id===m.quiz);
    if(s){
      const g=document.createElement('div'); g.className='goq';
      g.innerHTML='<div><b>'+s.qs.length+'道题</b><div class="small">'+qState(s)+'</div></div><button class="btn">去做题</button>';
      g.querySelector('button').onclick=()=>openQuiz(s.id);
      box.appendChild(g);
    }
  });
}
async function takeText(){
  if(!doc) return alert('书还没打开，等一下再点');
  const a=+$('from').value,b=+$('to').value;
  if(!a||!b||a>b||b>doc.numPages) return alert('页码不对，这本书一共'+doc.numPages+'页');
  $('nTip').textContent='正在取字…';
  try{
    const t=await pdfText(doc,a,b);
    if(t.replace(/\[第\d+页\]|\s/g,'').length<20){$('nTip').textContent='这几页几乎取不出字，可能是扫描的图片';return;}
    if(t.length>40000&&!confirm('有'+t.length+'个字，有点多，可能会出错。还要继续吗？')){$('nTip').textContent='';return;}
    pending={from:a,to:b,text:t}; cur.last=b; saveBooks();
    $('nTip').textContent='取好了，第'+a+'到'+b+'页，'+t.length+'个字';
    openReq('new');
  }catch(err){$('nTip').textContent='取字出错了：'+err.message;}
}

/* ===== 复习方式选项 ===== */
function defOpt(){return {do:['列重点','出题'],n:5,t:['普通单选'],d:'正常',extra:''};}
function loadOpt(){try{return Object.assign(defOpt(),JSON.parse(localStorage.getItem('opt_'+cur.id)||'{}'));}catch(e){return defOpt();}}
function drawOpt(){
  const mk=(box,list,isOn,click,fmt)=>{box.innerHTML='';list.forEach(v=>{const b=document.createElement('button');b.className='chip'+(isOn(v)?' on':'');b.textContent=fmt?fmt(v):v;b.onclick=()=>{click(v);drawOpt();};box.appendChild(b);});};
  const tog=(arr,v)=>{const i=arr.indexOf(v);if(i>=0){if(arr.length>1)arr.splice(i,1);}else arr.push(v);};
  mk($('oDo'),DO,v=>ro.do.includes(v),v=>tog(ro.do,v));
  mk($('oN'),QN,v=>ro.n===v,v=>{ro.n=v;},v=>v+'道');
  mk($('oT'),QT,v=>ro.t.includes(v),v=>tog(ro.t,v));
  mk($('oD'),QD,v=>ro.d===v,v=>{ro.d=v;});
  $('reqDo').classList.toggle('hide',reqMode!=='new');
  $('reqQ').classList.toggle('hide',reqMode==='new'&&!ro.do.includes('出题'));
}
function openReq(mode){
  if(mode==='more'&&!curNote) return alert('先打开一篇笔记');
  reqMode=mode||'new'; ro=loadOpt();
  $('reqHead').textContent=reqMode==='new'?'这几页想怎么复习？':'再出一组题';
  $('reqText').value=ro.extra||'';
  drawOpt(); $('reqMask').classList.remove('hide');
}
function closeReq(quiet){
  $('reqMask').classList.add('hide');
  if(!quiet&&reqMode==='new'&&pending) $('nTip').textContent='文字取好了还没发。想发的话再点一次"取出这几页的文字"';
}
function sendReq(){
  ro.extra=$('reqText').value.trim();
  localStorage.setItem('opt_'+cur.id,JSON.stringify(ro));
  $('reqMask').classList.add('hide');
  lastReq={mode:reqMode,o:JSON.parse(JSON.stringify(ro))};
  runReq();
}
async function runReq(){
  if(!lastReq) return;
  if(bBusy) return toast('上一条还在等回复');
  bBusy=true;
  try{if(lastReq.mode==='new') await makeNote(lastReq.o); else await moreQuiz(lastReq.o);}
  finally{bBusy=false;}
}
async function makeNote(o){
  if(!pending) return alert('先取出几页文字');
  const p=pending,tp=$('nTip');
  tp.textContent=N()+'在看第'+p.from+'到'+p.to+'页…';
  const content=buildAsk(o,'new')+'\n\n下面是课本内容（第'+p.from+'到'+p.to+'页）：\n'+p.text;
  try{
    const text=await callAI(sys(),[{role:'user',content}]);
    const r=parseReply(text);
    const note={id:'n'+Date.now(),from:p.from,to:p.to,time:Date.now(),msgs:[],
      title:r.title?r.title+'（'+p.from+'-'+p.to+'页）':'第'+p.from+'到'+p.to+'页'};
    note.msgs.push({role:'user',content,show:'第'+p.from+'到'+p.to+'页 · '+o.do.join('、')+(o.extra?' · '+o.extra:'')});
    const am={role:'assistant',content:text,show:r.body||'题目放进习题册了'};
    if(r.qs) am.quiz=addQuiz(note,r.qs);
    else if(o.do.includes('出题')){toast('题目格式不对，没放进习题册，原样留在笔记里了');setTimeout(()=>toast(''),5000);}
    note.msgs.push(am);
    notes.push(note); pending=null; await saveNotes();
    tp.textContent=''; $('from').value=''; $('to').value='';
    openNote(note.id);
  }catch(err){
    tp.innerHTML='出错了：'+esc(err.message)+' <button class="link" onclick="runReq()">再发一次</button>';
  }
}
async function moreQuiz(o){
  const n=curNote; if(!n) return;
  n.msgs.push({role:'user',content:buildAsk(o,'more'),show:'再出'+o.n+'道题 · '+o.t.join('、')+' · '+o.d+(o.extra?' · '+o.extra:'')});
  drawChat(); $('tip').textContent=N()+'在出题…'; scrollEnd();
  try{
    const text=await callAI(sys(),n.msgs.map(m=>({role:m.role,content:m.content})));
    handleReply(n,text); $('tip').textContent='';
  }catch(err){
    n.msgs.pop(); $('tip').innerHTML='出错了：'+esc(err.message)+' <button class="link" onclick="runReq()">再发一次</button>';
  }
  await saveNotes(); drawChat(); scrollEnd();
}
async function send(){
  if(bBusy) return toast('上一条还在等回复');
  const n=curNote; if(!n) return alert('先取出几页文字，或者从左上角目录选一篇笔记');
  const q=$('ask').value.trim(); if(!q) return;
  bBusy=true;
  n.msgs.push({role:'user',content:q,show:q});
  $('ask').value=''; drawChat(); $('tip').textContent=N()+'在看…'; scrollEnd();
  try{
    const text=await callAI(sys(),n.msgs.map(m=>({role:m.role,content:m.content})));
    handleReply(n,text); $('tip').textContent='';
  }catch(err){
    n.msgs.pop(); $('ask').value=q; $('tip').textContent='出错了：'+err.message+'。再点一次发送试试。';
  }
  bBusy=false; await saveNotes(); drawChat(); scrollEnd();
}

/* ===== 习题册 ===== */
function openQuiz(id){
  curQuiz=id;
  if(bTab!=='quiz') setTab('quiz'); else drawQuiz();
  closeDrawer(); window.scrollTo(0,0);
}
function drawQuiz(){
  const A=$('quizArea'),s=quizzes.find(x=>x.id===curQuiz);
  if(!s){
    curQuiz=null;
    const L=sortedQuiz();
    if(!L.length){A.innerHTML='<div class="small" style="text-align:center;padding:40px 0">还没有题。<br>在笔记里出题以后，会按章节放在这里。</div>';return;}
    A.innerHTML='';
    L.forEach(x=>{const c=document.createElement('div');c.className='card';c.innerHTML='<div style="font-weight:600">'+esc(qName(x))+'</div><div class="small">'+x.qs.length+'道题 · '+qState(x)+'</div>';c.onclick=()=>openQuiz(x.id);A.appendChild(c);});
    return;
  }
  const AB='ABCDEFG';
  let h='<div class="row" style="justify-content:space-between;flex-wrap:nowrap;margin-bottom:8px"><button class="link" onclick="openQuiz(null)">‹ 全部题</button><button class="link" style="color:#888" onclick="delQuiz()">删除这组</button></div>';
  h+='<h2 style="margin:0 0 4px;font-size:18px">'+esc(qName(s))+'</h2>';
  h+='<div class="small" style="margin-bottom:10px">'+(s.done?'对了'+s.score+'/'+s.qs.length+'道':'选了'+s.picks.filter(x=>x>=0).length+'/'+s.qs.length+'道，全选完再提交')+'</div>';
  s.qs.forEach((q,i)=>{
    h+='<div class="card qc"><div><b>'+(i+1)+'.</b> '+esc(q.q)+'</div>';
    q.o.forEach((o,j)=>{
      let c='opt';
      if(s.done){if(j===q.a)c+=' ok';else if(j===s.picks[i])c+=' no';}
      else if(s.picks[i]===j)c+=' sel';
      h+='<button class="'+c+'" data-i="'+i+'" data-j="'+j+'">'+AB[j]+'. '+esc(o)+'</button>';
    });
    if(s.done) h+='<div class="exp">'+(s.picks[i]===q.a?'答对了。':'正确答案是'+AB[q.a]+'。')+esc(q.e)+'</div>';
    h+='</div>';
  });
  h+=s.done?'<button class="btn" onclick="redoQuiz()">重做一遍</button>':'<button class="btn" onclick="submitQuiz()">提交</button>';
  A.innerHTML=h;
  if(!s.done) A.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{s.picks[+b.dataset.i]=+b.dataset.j;saveQuiz();drawQuiz();});
}
function submitQuiz(){
  const s=quizzes.find(x=>x.id===curQuiz); if(!s) return;
  const k=s.picks.filter(x=>x<0).length;
  if(k) return alert('还有'+k+'道没选');
  s.done=true; s.doneAt=Date.now(); s.score=s.qs.filter((q,i)=>s.picks[i]===q.a).length;
  saveQuiz(); drawQuiz(); window.scrollTo(0,0);
}
function redoQuiz(){
  const s=quizzes.find(x=>x.id===curQuiz); if(!s) return;
  s.picks=s.qs.map(()=>-1); s.done=false; s.score=0;
  saveQuiz(); drawQuiz(); window.scrollTo(0,0);
}
async function delQuiz(){
  const s=quizzes.find(x=>x.id===curQuiz); if(!s) return;
  if(!confirm('删掉这组题吗？')) return;
  quizzes=quizzes.filter(x=>x!==s); curQuiz=null;
  await saveQuiz(); drawQuiz();
}
