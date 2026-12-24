(function(){
const q=s=>document.querySelector(s);
let pdf=null,loading=null,worker=null,token=0,busy=false,pageTask=null;
const dialog=document.createElement('dialog');dialog.id='pdf-dialog';dialog.innerHTML=`
<div class="row"><h2>PDF 转课程</h2><button id="pdf-close">关闭</button></div>
<p class="hint">上传 PDF → 核对文字 → 编辑课程 → 保存练习</p>
<p class="hint">文件在浏览器内处理，不上传 PDF 或正文。首次使用需联网下载 PDF 解析、识别组件和语言包。请使用有权处理的资料。</p>
<label>选择 PDF（最多 50 MB）<input id="pdf-file" type="file" accept="application/pdf,.pdf"></label>
<p id="pdf-info"></p>
<div class="pdf-controls"><label>起始页 <input id="pdf-from" type="number" min="1" value="1"></label><label>结束页 <input id="pdf-to" type="number" min="1" value="1"></label>
<label>提取方式 <select id="pdf-mode"><option value="auto">自动：无文字页面使用扫描识别</option><option value="text">只提取文字</option><option value="ocr">全部使用扫描识别</option></select></label>
<label>扫描语言 <select id="pdf-lang"><option value="eng">英语</option><option value="eng+chi_sim">英语 + 简体中文</option></select></label>
<button id="pdf-extract" disabled>提取所选页面</button><button id="pdf-cancel" disabled>取消处理</button></div>
<p id="pdf-status" role="status" aria-live="polite">请选择 PDF，也可直接粘贴已有文字。</p>
<details><summary>查看原 PDF</summary><iframe id="pdf-source" title="PDF 原文预览"></iframe></details>
<label class="pdf-field">核对并编辑提取结果<textarea id="pdf-text" rows="9" placeholder="检查拼写、断行与标点；可删除不需要的内容。"></textarea></label>
<p id="pdf-types" class="hint" aria-live="polite"></p>
<p class="hint">扫描识别可能有误，复杂排版的阅读顺序也需要核对。每次最多处理 20 页。</p>
<label class="pdf-field">所属分类<select id="pdf-category" data-category-select>${CourseCategories.options()}</select></label><label class="pdf-field">课程名称<input id="pdf-title" maxlength="100" value="我的 PDF 课程"></label>
<button id="pdf-generate">根据文字生成课程草稿</button>
<section id="pdf-review" hidden><h3>课程预览与编辑</h3><p class="hint">按原文顺序核对词汇、短语和句子。识别出的音标可修改。</p><button id="pdf-add-row" type="button">添加词条</button><div id="pdf-rows"></div>
<p class="hint">语法主题、讲解和答题已移到课程的“语法工作坊”，保存后即可练习。</p>
<div class="pdf-save-bar"><p id="pdf-save-status" role="alert" aria-live="assertive">释义可留空，不影响开始练习。</p><button id="pdf-save">保存课程并开始练习</button></div></section>`;
document.body.append(dialog);
let sourceURL=null;
function status(s){q('#pdf-status').textContent=s}
function setBusy(v){busy=v;for(const id of ['pdf-file','pdf-from','pdf-to','pdf-mode','pdf-lang','pdf-generate','pdf-save','pdf-text'])q('#'+id).disabled=v;q('#pdf-extract').disabled=v||!pdf;q('#pdf-cancel').disabled=!v}
function timed(p,ms=90000){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('加载超时，请检查网络后重试。')),ms)})]).finally(()=>clearTimeout(timer))}
async function pdfLibrary(){let lib=await timed(import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs'));lib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';return lib}
window.renderPDFThumbnail=async function(file,canvas){
 const library=await pdfLibrary();
 if(!canvas.isConnected)return;
 const task=library.getDocument({data:await file.arrayBuffer(),isEvalSupported:false});
 try{
  const document=await task.promise;
  const page=await document.getPage(1);
  if(!canvas.isConnected)return;
  const size=page.getViewport({scale:1});
  const viewport=page.getViewport({scale:Math.min(1.5,600/Math.max(size.width,size.height))});
  canvas.width=Math.ceil(viewport.width);
  canvas.height=Math.ceil(viewport.height);
  await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
  if(canvas.isConnected)canvas.hidden=false;
 }finally{
  await task.destroy();
 }
};
async function ocrLibrary(){if(window.Tesseract)return;await timed(new Promise((resolve,reject)=>{let script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';script.onload=resolve;script.onerror=()=>{script.remove();reject(Error('扫描识别组件加载失败，请检查网络。'))};document.head.append(script)}))}
async function cancel(){token++;if(pageTask){pageTask.cancel();pageTask=null}if(worker){worker.terminate();worker=null}if(loading){loading.destroy();loading=null}setBusy(false);status('已取消，已提取的文字保留。')}
q('#pdf-cancel').onclick=cancel;
q('#pdf-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{if(window.CourseStudio)window.CourseStudio.accepting=false;cancel();if('speechSynthesis'in window)speechSynthesis.cancel()});
window.openPDFBuilder=function(){q('#pdf-category').value=q('#import-category').value||'general';if('speechSynthesis'in window)speechSynthesis.cancel();dialog.showModal()};
q('#pdf-open').onclick=window.openPDFBuilder;
async function loadPDF(file){if(!file)return;await cancel();let run=token;setBusy(true);if(pdf)pdf.destroy();pdf=null;q('#pdf-review').hidden=true;q('#pdf-text').value='';if(sourceURL)URL.revokeObjectURL(sourceURL);q('#pdf-source').removeAttribute('src');q('#pdf-info').textContent='';try{if(file.size>50*1024*1024)throw Error('PDF 不能超过 50 MB');status('正在打开 PDF…');let lib=await pdfLibrary();if(run!==token)return;loading=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});let doc=await timed(loading.promise);if(run!==token){doc.destroy();return}if(pdf)pdf.destroy();pdf=doc;loading=null;q('#pdf-info').textContent=`${file.name} · 共 ${pdf.numPages} 页`;q('#pdf-from').value=1;q('#pdf-to').value=Math.min(10,pdf.numPages);q('#pdf-title').value=file.name.replace(/\.pdf$/i,'');sourceURL=URL.createObjectURL(file);q('#pdf-source').src=sourceURL;status('PDF 已打开。选择页码后提取文字。')}catch(err){if(run===token)status('打开失败：'+(err.name==='PasswordException'?'请先提供已解密的 PDF。':err.message))}finally{if(run===token)setBusy(false)}};
q('#pdf-file').onchange=e=>loadPDF(e.target.files[0]);
window.convertSavedPDF=(file,category='general')=>{window.openPDFBuilder();q('#pdf-category').value=category;loadPDF(file)};
function pdfTextLines(items){
 let text='', previous=null;
 for(const item of items){
  if(typeof item.str!=='string')continue;
  if(previous&&!previous.hasEOL&&item.str&&item.transform&&previous.transform){
   const lineHeight=Math.max(1,Math.abs(previous.height||previous.transform[3]));
   if(Math.abs(item.transform[5]-previous.transform[5])>lineHeight*.6)text=text.trimEnd()+'\n';
  }
  text+=item.str+(item.hasEOL?'\n':' ');
  if(item.str||item.hasEOL)previous=item;
 }
 return text;
}
q('#pdf-extract').onclick=async()=>{if(!pdf||busy)return;const from=Number(q('#pdf-from').value),to=Number(q('#pdf-to').value);if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to<from||to>pdf.numPages||to-from>=20){status('请输入有效页码范围，每次最多 20 页。');return}const run=++token;setBusy(true);q('#pdf-review').hidden=true;q('#pdf-text').value='';let parts=[];try{for(let n=from;n<=to;n++){if(run!==token)return;status(`正在处理第 ${n} 页 / ${to} 页…`);const page=await pdf.getPage(n);let text='';if(q('#pdf-mode').value!=='ocr'){let content=await page.getTextContent();text=pdfTextLines(content.items)}
if(q('#pdf-mode').value==='ocr'||(q('#pdf-mode').value==='auto'&&text.replace(/\s/g,'').length<15)){
if(!worker){await ocrLibrary();if(run!==token)return;const pending=Tesseract.createWorker(q('#pdf-lang').value,1,{logger:m=>{if(run===token&&m.status==='recognizing text')status(`第 ${n} 页：扫描识别 ${Math.round((m.progress||0)*100)}%`)}});pending.then(w=>{if(run!==token)w.terminate()}).catch(()=>{});const readyWorker=await timed(pending,180000);if(run!==token){readyWorker.terminate();return}worker=readyWorker}
let viewport=page.getViewport({scale:1});const scale=Math.min(2,2400/Math.max(viewport.width,viewport.height));viewport=page.getViewport({scale});let canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);pageTask=page.render({canvasContext:canvas.getContext('2d'),viewport});await pageTask.promise;pageTask=null;let result=await timed(worker.recognize(canvas),180000);text=result.data.text;canvas.width=canvas.height=0;}
if(run!==token)return;parts.push(text.trim());q('#pdf-text').value=parts.join('\n\n');page.cleanup();}
reportTypes();status(`已处理 ${to-from+1} 页。请核对文字，再生成课程草稿。${parts.every(t=>!t)?'未找到文字，请尝试扫描识别。':''}`);
}catch(err){if(run===token)status('提取中断：'+err.message+' 已提取的文字仍可编辑。')}finally{if(run===token){if(worker){worker.terminate();worker=null}setBusy(false)}}};
q('#pdf-text').oninput=()=>{q('#pdf-review').hidden=true};
const pdfFields=[['word','英文'],['ipa','音标'],['meaning','中文释义'],['example','英文例句'],['exampleZh','例句中文']];
function addReviewRow(item={},after=null){
 const row=document.createElement('article');
 row.className='pdf-word';
 row.innerHTML=`<div class="pdf-word-head"><label><input type="checkbox" data-include checked> 收录词条</label>
 <label>类型 <select data-field="type">${Object.entries(LanguageItems.labels).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
 <button class="icon-button round-action" type="button" data-add title="在下方添加词条" aria-label="在下方添加词条">${UiIcons.svg('plus')}</button>
 <button class="icon-button round-action card-icon-action" type="button" data-remove title="删除此词条" aria-label="删除此词条">${UiIcons.svg('trash')}</button></div>`;
 row.querySelector('select').value=item.type||'word';
 for(const [key,label] of pdfFields){
  const field=document.createElement('label'),input=document.createElement('input');
  field.textContent=label;input.dataset.field=key;input.value=item[key]||'';input.maxLength=300;
  if(key==='ipa')input.placeholder='自动填充，也可手动修改';
  field.append(input);row.append(field);
 }
 const rows=q('#pdf-rows');
 rows.insertBefore(row,after?after.nextSibling:null);
 row.querySelector('[data-add]').onclick=()=>addReviewRow({},row).querySelector('[data-field=word]').focus();
 row.querySelector('[data-remove]').onclick=()=>row.remove();
 const word=row.querySelector('[data-field=word]'),ipa=row.querySelector('[data-field=ipa]');
 word.onchange=async()=>{
  const text=word.value.trim();
  row.querySelector('select').value=LanguageItems.type(text);
  if(!ipa.value){const value=await LanguageItems.lookupIPA(text);if(word.value.trim()===text&&!ipa.value)ipa.value=value}
 };
 return row;
}
function reportTypes(){
 const counts={word:0,phrase:0,sentence:0};
 for(const r of LanguageItems.collect(q('#pdf-text').value))counts[r.type]++;
 q('#pdf-types').textContent=Object.entries(counts).map(([id,count])=>LanguageItems.labels[id]+' '+count).join(' · ');
}
let typeTimer;
q('#pdf-text').addEventListener('input',()=>{clearTimeout(typeTimer);typeTimer=setTimeout(reportTypes,250)});
q('#pdf-add-row').onclick=()=>addReviewRow().querySelector('[data-field=word]').focus();
q('#pdf-generate').onclick=async()=>{
 try{
 const text=q('#pdf-text').value.trim();
 if(text.length>100000){status('文字过长，请分段处理，每次最多 10 万字符。');return}
 const items=LanguageItems.collect(text,courses.flatMap(c=>c.words));
 if(!items.length){status('未找到英文内容，请检查提取结果或粘贴文字。');return}
 q('#pdf-rows').replaceChildren();
 const rows=items.slice(0,500).map(item=>[item,addReviewRow(item)]);
 q('#pdf-review').hidden=false;
 reportTypes();
 status('已按原文顺序生成 '+rows.length+' 个词条。'+(items.length>500?'本次上限 500 条，请分批导入剩余内容。':''));
 await Promise.all(rows.map(async ([item,row])=>{
  if(item.ipa)return;
  const field=row.querySelector('[data-field=ipa]');
  const value=await LanguageItems.lookupIPA(item.word);
  if(row.isConnected&&!field.value&&row.querySelector('[data-field=word]').value===item.word)field.value=value;
 }));
 }catch(error){status('无法生成草稿：'+error.message)}
};
q('#pdf-save').onclick=()=>{q('#pdf-save-status').textContent='正在保存…';dialog.querySelectorAll('[aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));try{const words=[...q('#pdf-rows').children].filter(row=>row.querySelector('[data-include]').checked).map(row=>Object.fromEntries([...row.querySelectorAll('[data-field]')].map(input=>[input.dataset.field,input.value.trim()])));if(!words.length)throw Error('请至少收录一个词条');for(const word of words){Object.assign(word,CourseBuilder.splitExample(LanguageItems.clean(word.example),LanguageItems.clean(word.exampleZh)));if(!word.meaning)word.meaning='释义待补充'}let title=q('#pdf-title').value.trim();if(!title){q('#pdf-title').setAttribute('aria-invalid','true');q('#pdf-title').focus();throw Error('请填写课程名称')}let rule=CourseBuilder.rules[CourseBuilder.draft(q('#pdf-text').value).rule];const grouped=LanguageItems.partition(words);const course={id:'pdf-'+crypto.randomUUID(),title,description:'从 PDF 文字整理 · 已人工核对',...grouped,readingText:q('#pdf-text').value,grammar:rule.grammar,question:rule.question,answer:rule.answer,options:[...rule.options]};if(words.some(item=>!item.word||!/[a-z]/i.test(item.word)))throw Error('请填写每条收录内容的英文。');if(words.length>500)throw Error('每次最多收录 500 条。');if(!valid(course)){const field=[...q('#pdf-rows').children].filter(row=>row.querySelector('[data-include]').checked).map(row=>row.querySelector('[data-field=word]')).find(input=>! /^[a-zA-Z][a-zA-Z '\-]*$/.test(input.value.trim()));if(field){field.setAttribute('aria-invalid','true');field.focus();throw Error('请修改已标出的单词：仅支持英文字母、空格、撇号和连字符。')}throw Error('课程格式不正确，请检查词条。')}if(window.CourseStudio?.accepting){window.CourseStudio.accept(course);dialog.close();return}CourseCategories.assign(course.id,q('#pdf-category').value);q('#course-category-filter').value='all';let imported=[...courses.slice(seeds.length),course];localStorage.setItem('typelearn-imports',JSON.stringify(imported));courses.push(course);current=courses.length-1;tab='type';dialog.close();render()}catch(err){const message=err.name==='QuotaExceededError'?'浏览器存储空间不足，请清理空间后重试。':err.message;q('#pdf-save-status').textContent='尚未保存：'+message;status('尚未保存：'+message)}};
})();
