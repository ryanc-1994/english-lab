(function(){
const q=s=>document.querySelector(s),page=q('#workspace-page'),practicePage=q('#practice-page');let studio=null,editingId=null,draftId=null,resourceIds=[],pageVersion=0,recorder=null,recordedURL=null,recordingRun=0;const enc=encodeURIComponent;
function go(path){if(location.hash==='#'+path)route();else location.hash=path}
function message(text){const el=q('#studio-status');if(el)el.textContent=text}
function courseUrl(id){return '/course/'+enc(id)}
function stopRecording(){recordingRun++;window.SpeakingFeedback?.cancel();if(recorder&&recorder.state!=='inactive')recorder.stop();recorder?.stream.getTracks().forEach(t=>t.stop());recorder=null;if(recordedURL)URL.revokeObjectURL(recordedURL);recordedURL=null}
const priorRender=render;
render=function(){priorRender();practicePage.hidden=false;page.hidden=true;history.replaceState(null,'','#'+courseUrl(courses[current].id)+'/practice/'+tab);updateBreadcrumb(courses[current])};
const practiceExit=document.createElement('dialog');
practiceExit.id='practice-exit';
practiceExit.setAttribute('aria-label','练习导航');
practiceExit.innerHTML=`<nav class="practice-exit-grid">
 <a href="#/home" aria-label="首页" title="首页">${UiIcons.svg('home')}</a>
 <a href="#/review" aria-label="错题本" title="错题本">${UiIcons.svg('book')}</a>
 <button id="practice-previous-page" aria-label="返回上一页面" title="返回上一页面">${UiIcons.svg('back')}</button>
 <button data-exit-step="1" aria-label="下一题" title="下一题">${UiIcons.svg('forward')}</button>
 </nav><button id="resume-practice" aria-label="继续练习" title="继续练习">X</button>`;
document.body.append(practiceExit);
practiceExit.querySelectorAll('a').forEach(link=>link.onclick=()=>practiceExit.close());
practiceExit.querySelector('#practice-previous-page').onclick=()=>{
 const navigation=window.navigation;
 const previous=navigation?.entries()[navigation.currentEntry.index-1]?.url;
 if(previous){
  const url=new URL(previous);
  if(url.origin===location.origin&&url.pathname===location.pathname&&url.hash.startsWith('#/')){
   practiceExit.close();
   history.back();
   return;
  }
 }
 go(reviewMode?'/review':courseUrl(courses[current].id));
};
practiceExit.querySelectorAll('[data-exit-step]').forEach(button=>button.onclick=()=>{
 const arrow=q('[data-practice-step="'+button.dataset.exitStep+'"]');
 practiceExit.close();
 arrow?.click();
});
practiceExit.querySelector('#resume-practice').onclick=()=>{practiceExit.close();const answer=q('.submitted-analysis');if(answer&&answerShown)answer.focus();else q('#typing')?.focus()};
function bindPracticeBack(){
 q('#practice-back').onclick=()=>{
  practiceExit.querySelectorAll('[data-exit-step]').forEach(button=>{
   const arrow=q('[data-practice-step="'+button.dataset.exitStep+'"]');
   button.disabled=!arrow||arrow.disabled;
  });
  practiceExit.showModal();
 };
}
function practiceBack(){return `<button id="practice-back" class="icon-button round-action" aria-label="返回菜单" title="返回菜单">${UiIcons.svg('back')}</button>`}
function updateBreadcrumb(c){
 if(tab==='type'){q('#course-breadcrumb').replaceChildren();return}
 q('#course-breadcrumb') .innerHTML=`${practiceBack()} <a href="#/typing/${enc(CourseCategories.forCourse(c.id))}">${esc(CourseCategories.name(CourseCategories.forCourse(c.id)))}</a> / <a href="#${courseUrl(c.id)}">${esc(c.title)}</a> / 练习`;bindPracticeBack()}
function pageBack(path,label){
 return `<a class="page-back icon-button round-action" href="#${path}" aria-label="${label}" title="${label}">${UiIcons.svg('back')}</a>`;
}
function showAdminCategory(id){const category=CourseCategories.list().find(c=>c.id===id);if(!category){page.innerHTML=`<h1>分类不存在</h1><a class="page-back icon-button round-action" href="#/home" aria-label="返回主页" title="返回主页">${UiIcons.svg("back")}</a>`;return}const list=CourseBoard.sort(courses.filter(c=>CourseCategories.forCourse(c.id)===id),id);page.innerHTML=`<header class="course-page-heading">${pageBack("/admin","返回课程管理")}<h1><button id="category-title-edit" class="category-title-edit" type="button">${esc(category.name)}</button></h1><div class="category-actions page-header-actions"><button id="category-add-course">${UiIcons.svg('plus')} 创建课程</button></div></header><div class="row category-actions page-header-actions"><button id="category-delete-courses" class="icon-button" title="删除所选课程" aria-label="删除所选课程" disabled>${UiIcons.svg("trash")}</button><button id="category-undo-delete" class="icon-button round-action" aria-label="撤销删除课程" title="撤销删除课程" hidden>${UiIcons.svg("undo")}</button></div><p class="hint">${list.length} 门课程${id==='newconcept'?' · 以下为原创入门课程，不是教材原文。':''}</p><p id="course-board-status" role="status"></p><div class="course-grid course-board">${list.map(c=>`<article class="card course-tile" data-course-id="${esc(c.id)}" draggable="true"><div class="window-actions">${cardIcon('trash','删除 '+c.title,'data-remove-card')}${cardIcon('edit','编辑 '+c.title,`data-edit-course="${esc(c.id)}"`)}<button type="button" class="window-control window-control--select" data-select-card aria-pressed="false" title="选择课程" aria-label="选择 ${esc(c.title)}"></button></div><a draggable="false" href="#${courseUrl(c.id)}"><h3>${esc(c.title)}</h3><span>${c.words.length} 个词汇 · ${saved[c.id]?.complete?'跟打已完成':'继续学习'}</span></a></article>`).join('')}</div>${list.length?'':'<p>此分类还没有课程，点击“创建课程”开始。</p>'}`;bindCategoryTitle(id);CourseBoard.mount(page.querySelector('.course-board'),id);page.querySelectorAll('[data-edit-course]').forEach(button=>button.onclick=()=>go('/admin/course/'+enc(button.dataset.editCourse)+'/edit'));q('#category-add-course').onclick=()=>{editingId=null;studio=null;go('/admin/create');setTimeout(()=>{const select=q('#studio-category');if(select){select.value=id;select.dispatchEvent(new Event('change'))}},0)}}
function skillCard(id,title,description){
 return `<article class="card skill-card"><h3 id="skill-${id}-title">${esc(title)}</h3><p id="skill-${id}-desc">${esc(description)}</p><button type="button" class="skill-card-trigger" data-skill="${id}" aria-labelledby="skill-${id}-title skill-${id}-desc"></button></article>`;
}
async function showCourse(c,version){page.innerHTML=`<h1 class="course-detail-title"><a href="#/typing/${enc(CourseCategories.forCourse(c.id))}">${esc(CourseCategories.name(CourseCategories.forCourse(c.id)))}</a>-${esc(c.title)}</h1><div class="course-grid course-skill-grid">${practiceTabVisible(c,"type")?`<a class="card" href="#${courseUrl(c.id)}/practice/type"><h3>打字练习</h3><p>${courseTypingItems(c).length} 项，可跟打或听写。</p></a>`: ""}${moduleVisible(c,"words")?`<a class="card" href="#${courseUrl(c.id)}/practice/words"><h3>词汇探索</h3><p>看中文写英文，完成后展开拓展。</p></a>`: ""}${moduleVisible(c,"reading")?skillCard('reading','阅读练习','阅读课程文本，记录理解。'):''}${skillCard('writing','写作练习','提交写作，查看基础词汇与语法反馈。')}</div><section id="course-skill"></section><div id="course-resources">正在加载资料…</div>`;page.querySelectorAll('[data-skill]').forEach(b=>b.onclick=()=>showSkill(c,b.dataset.skill));try{const files=await mediaStore('readonly',s=>s.getAll());if(version!==pageVersion)return;const list=files.filter(f=>f.courseId===c.id||c.resourceIds?.includes(f.id));q('#course-resources').replaceChildren();for(const f of list){const row=document.createElement('article');row.className='card';const title=document.createElement('h3');title.textContent=f.name;const open=document.createElement('button');open.textContent=f.kind==='pdf'?'阅读 PDF':'播放资料';open.onclick=()=>openMedia(f);row.append(title,open);if(f.kind==='audio'){const learn=document.createElement('button');learn.textContent='听力测试 / 听写';learn.onclick=()=>openAudioLesson(f.id);row.append(learn)}q('#course-resources').append(row)}}catch{if(version===pageVersion)q('#course-resources').textContent='资料加载失败，请重试。'}}
function renderCourseReading(card,course,text){
 const vocabulary=moduleVisible(course,'readingWords')&&course.words.length
  ? `<section class="reading-vocabulary"><h4>本课词汇</h4><dl>${course.words.map(word=>`<div><dt><strong lang="en">${esc(word.word)}</strong> <span class="phonetic">${esc(word.ipa)}</span></dt><dd>${esc(word.meaning)}</dd></div>`).join('')}</dl></section>`
  : '';
 card.innerHTML=`<h3>课程阅读</h3><p class="preserve-lines">${esc(text||'此课程尚未设置阅读材料，请编辑课程添加。')}</p>${vocabulary}`;
}
function renderCourseWriting(card,course){
 card.innerHTML='<h3>写作练习</h3><p id="writing-prompt"></p><textarea id="course-writing" rows="7" placeholder="在这里写作" aria-label="写作练习"></textarea><button id="save-writing" type="button">提交</button><div id="writing-status" class="grammar-feedback" role="status"></div>';
 q('#writing-prompt').textContent=course.writingPrompt||'用本课词汇写一段介绍自己生活的英文。';
 const input=q('#course-writing'),output=q('#writing-status'),key='typelearn-writing:'+course.id;
 try{input.value=localStorage.getItem(key)||''}catch{}
 q('#save-writing').onclick=async()=>{
  let saved=true;
  try{localStorage.setItem(key,input.value)}catch{saved=false}
  await showGrammarFeedback(input,output,course.words);
  if(!saved)output.append(document.createTextNode('保存失败，请检查存储空间。'));
 };
}
function showSkill(c,skill){stopRecording();const el=q('#course-skill');let text=c.readingText||c.words.map(w=>w.example).filter(Boolean).join('\n');el.innerHTML='';const card=document.createElement('article');card.className='card';el.append(card);if(skill==='reading'){renderCourseReading(card,c,text);return}if(skill==='writing'){renderCourseWriting(card,c);return}card.innerHTML='<h3>口语练习</h3><p id="speaking-prompt" class="preserve-lines"></p><div class="choices"><button id="speak-model">听示范</button><button id="record-speaking">开始录音</button><button id="stop-speaking" disabled>结束录音</button></div><p id="speaking-status" role="status"></p><audio id="speaking-playback" controls hidden></audio><p class="hint">录音仅在当前页面回听及本机识别，不上传服务器；切换页面后清除。识别差异提示可能读错或漏读的词，不是专业发音评分。首次检查需联网下载模型。</p>';const prompt=c.speakingPrompt||text||'Hello, I am learning English.';q('#speaking-prompt').textContent=prompt;q('#speak-model').onclick=()=>Pronunciation.speak(prompt,q('#speaking-status'));q('#record-speaking').onclick=async()=>{const button=q('#record-speaking'),recordingToken=++recordingRun;SpeakingFeedback.cancel();button.disabled=true;try{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('当前浏览器不支持录音');const stream=await navigator.mediaDevices.getUserMedia({audio:true});if(!button.isConnected||recordingToken!==recordingRun){stream.getTracks().forEach(t=>t.stop());return}const chunks=[];recorder=new MediaRecorder(stream);recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(button.isConnected&&recordingToken===recordingRun){if(recordedURL)URL.revokeObjectURL(recordedURL);const recordedBlob=new Blob(chunks,{type:chunks[0]?.type||'audio/webm'});recordedURL=URL.createObjectURL(recordedBlob);q('#speaking-playback').src=recordedURL;q('#speaking-playback').hidden=false;q('#speaking-status').textContent='录音完成，可以回听';SpeakingFeedback.assess(recordedBlob,prompt,q('#speaking-status'));button.disabled=false;q('#stop-speaking').disabled=true}};recorder.start();q('#stop-speaking').disabled=false;q('#speaking-status').textContent='正在录音…'}catch(err){button.disabled=false;if(q('#speaking-status'))q('#speaking-status').textContent='未能录音：'+err.message}};q('#stop-speaking').onclick=()=>{if(recorder?.state==='recording')recorder.stop()}}
function createCategoryDialog(container,backLabel,onCreated){
 const dialog=document.createElement('dialog');
 dialog.className='category-create-dialog';
 dialog.setAttribute('aria-label','创建分类');
 dialog.innerHTML=`<form>
  <h2>创建分类</h2>
  <label>分类名称<input name="name" maxlength="40" required autofocus></label>
  <p role="status"></p>
  <div class="choices"><button type="button" class="icon-button round-action" aria-label="${esc(backLabel)}" title="${esc(backLabel)}">${UiIcons.svg('back')}</button><button type="submit">确认添加</button></div>
 </form>`;
 container.append(dialog);
 const form=dialog.querySelector('form'),input=form.elements.namedItem('name'),status=form.querySelector('[role=status]');
 form.querySelector('button[type=button]').onclick=()=>dialog.close();
 form.onsubmit=event=>{
  event.preventDefault();
  let id;
  try{id=CourseCategories.create(input.value)}
  catch(error){status.textContent=error.message;input.focus();return}
  dialog.close();
  onCreated(id);
 };
 return ()=>{
  form.reset();
  status.textContent='';
  dialog.showModal();
 };
}
function setupCategoryDialog(container){
 const select=container.querySelector('#studio-category');
 let previous=select.value;
 const open=createCategoryDialog(container,'返回课程编辑',id=>{
  select.innerHTML=CourseCategories.options(id)+'<option value="__create__">＋ 创建分类…</option>';
  previous=id;
  message('分类已创建并选中');
 });
 select.addEventListener('change',()=>{
  if(select.value!=='__create__'){previous=select.value;return}
  select.value=previous;
  open();
 });
}
function createStudio(course){editingId=course?.id||null;draftId=editingId||'course-'+crypto.randomUUID();resourceIds=[...(course?.resourceIds||[])];studio=document.createElement('section');studio.className='course-studio';studio.innerHTML=`<a class="page-back icon-button round-action" href="#${course?'/admin/category/'+enc(CourseCategories.forCourse(course.id)):'/admin'}" aria-label="返回课程管理" title="返回课程管理">${UiIcons.svg("back")}</a><header>COURSE STUDIO</header><h1>${course?'编辑课程':'创建课程'}</h1><p class="hint">命名与分类 → 上传资料 → 识别并编辑练习 → 保存课程</p><div class="card"><div class="studio-columns"><label>课程名称<input id="studio-title" maxlength="100" placeholder="例如：新概念第一册 · 第一单元"></label><label>课程分类<select id="studio-category">${CourseCategories.options(course?CourseCategories.forCourse(course.id):'general')}<option value="__create__">＋ 创建分类…</option></select></label></div></div><div class="card"><h2>上传文件</h2><div id="studio-dropzone" class="upload-zone" role="button" tabindex="0" aria-label="点击上传文件，或在此粘贴图片">${UiIcons.svg('upload')}<strong>点击选择文件 · 拖入文件 · 粘贴图片</strong><p>支持 PDF、音频、视频、TXT 和图片。PDF 与图片可识别文字；音频可生成听力与听写；视频可播放学习。</p><input id="studio-upload" type="file" accept="application/pdf,.pdf,audio/*,video/*,.txt,text/plain,image/*" multiple hidden></div><div class="row"><select id="studio-existing" aria-label="选择已有资料"></select><button id="studio-attach" aria-label="关联资料"><span>关联</span><span>资料</span></button></div><div id="studio-files"></div></div><div class="card"><h2>识别并编辑课程</h2><section class="editor-module"><div class="studio-module-heading"><h3>1. 词汇</h3><label><input type="checkbox" data-studio-module="words"> 在练习中显示词汇</label></div><label>英文 | 中文 | 音标 | 英文例句 | 例句中文 | 词性<textarea id="studio-words" rows="5" placeholder="hello | 你好 | /həˈləʊ/ | Hello, Robin. | 你好，罗宾。"></textarea></label><p class="hint">缺少音标或词性时自动补全，存疑的词性可手动填写。</p></section>
<section class="editor-module"><div class="studio-module-heading"><h3 id="studio-reading-heading">2. 阅读</h3><label><input type="checkbox" data-studio-module="reading"> 在练习中显示阅读</label></div><textarea id="studio-reading" aria-labelledby="studio-reading-heading" rows="6" placeholder="粘贴或识别后的英文阅读文本"></textarea><div class="choices"><button id="studio-extract-words">识别词汇、短语和句子</button><button id="studio-review-words">逐条审核文本</button></div></section>
<section class="editor-module"><div class="studio-module-heading"><h3>3. 短语</h3><label><input type="checkbox" data-studio-module="phrases"> 在练习中显示短语</label></div><label>英文 | 中文 | 音标<textarea id="studio-phrases" rows="4"></textarea></label></section>
<section class="editor-module"><div class="studio-module-heading"><h3>4. 句子</h3><label><input type="checkbox" data-studio-module="sentences"> 在练习中显示句子</label></div><label>英文 | 中文 | 音标<textarea id="studio-sentences" rows="4"></textarea></label><details><summary>写作设置</summary><div hidden><textarea id="studio-speaking"></textarea></div><label>写作练习要求<textarea id="studio-writing" rows="3"></textarea></label></details></section><section class="editor-module"><div class="studio-module-heading"><h3>5. 语法</h3><label><input type="checkbox" data-studio-module="grammar"> 在练习中显示语法</label></div><label>使用原创主题模板<select id="studio-rule"><option value="">保留当前编辑内容</option>${CourseBuilder.rules.map((r,i)=>`<option value="${i}">${esc(r.title)}</option>`).join('')}</select></label><label>语法讲解<textarea id="studio-grammar" rows="3"></textarea></label><label>练习题<input id="studio-question"></label><label>选项（选填，每行一个）<textarea id="studio-options" rows="3"></textarea></label><label>正确答案（填写选项时必填）<input id="studio-answer"></label><div id="studio-extra-questions"></div><button type="button" id="studio-add-question">添加题目</button></section></div><div class="studio-save"><p id="studio-status" role="status"></p><button id="studio-save">保存并打开课程页面</button></div>`;
page.replaceChildren(studio);studio.querySelectorAll('[data-studio-module]').forEach(input=>{input.checked=moduleVisible(course,input.dataset.studioModule)});q('#studio-title').value=course?.title||'';q('#studio-reading').value=course?.readingText||'';q('#studio-words').value=LanguageItems.encode(course?.words||[]);q('#studio-phrases').value=LanguageItems.encode(course?.phrases||[]);q('#studio-sentences').value=LanguageItems.encode(course?.sentences||[]);q('#studio-speaking').value=course?.speakingPrompt||'';q('#studio-writing').value=course?.writingPrompt||'用本课词汇写五个关于自己的英文句子。';setGrammar(course||CourseBuilder.rules[0]);
for(const question of course?.grammarQuestions||[])addGrammarQuestion(question);
q('#studio-add-question').onclick=()=>{
 q('[data-studio-module=grammar]').checked=true;
 addGrammarQuestion().focus();
};
const vocabulary=q('#studio-words');
const completeVocabulary=async()=>{
 const previous=vocabulary.value;
 const lines=previous.split('\n').filter(line=>line.trim());
 const rows=LanguageItems.decode(previous,'word').map((row,i)=>({...row,meaning:lines[i].split('|')[1]?.trim()||''}));
 if(!rows.length||rows.length>500)return;
 const filled=await LanguageItems.completeVocabulary(rows,rows.concat(courses.flatMap(c=>c.words)));
 if(vocabulary.isConnected&&document.activeElement!==vocabulary&&vocabulary.value===previous&&filled.some((word,i)=>word.ipa!==rows[i].ipa||word.pos!==rows[i].pos))vocabulary.value=LanguageItems.encode(filled);
};
vocabulary.addEventListener('blur',completeVocabulary);
completeVocabulary();
q('#studio-rule').onchange=e=>{if(e.target.value!=='')setGrammar(CourseBuilder.rules[+e.target.value])};setupCategoryDialog(studio);q('#studio-review-words').onclick=()=>{openPDFBuilder();CourseStudio.accepting=true;q('#pdf-text').value=q('#studio-reading').value;q('#pdf-text').dispatchEvent(new Event('input'));q('#pdf-text').focus()};q('#studio-extract-words').onclick=async()=>{
 const editor=studio,button=q('#studio-extract-words');
 const source=q('#studio-reading').value;
 const items=LanguageItems.collect(source,courses.flatMap(c=>c.words)).slice(0,500);
 if(!items.length){message('未找到英文内容');return}
 const previous=Object.fromEntries(['words','phrases','sentences'].map(key=>[key,q('#studio-'+key).value]));
 button.disabled=true;
 try{
  await Promise.all(items.map(async item=>{if(!item.ipa)item.ipa=await LanguageItems.lookupIPA(item.word)}));
  if(studio!==editor||!editor.isConnected||q('#studio-reading').value!==source)return;
  for(const [key,rows] of Object.entries(LanguageItems.partition(items))){
   const field=q('#studio-'+key);
   if(field.value!==previous[key])continue;
   const existing=LanguageItems.decode(field.value,{words:'word',phrases:'phrase',sentences:'sentence'}[key]);
   const keys=new Set(existing.map(item=>item.word.toLowerCase()));
   const additions=rows.filter(item=>!keys.has(item.word.toLowerCase()));
   if(additions.length)field.value=[field.value.trim(),LanguageItems.encode(additions)].filter(Boolean).join('\n');
  }
  message('已识别 '+items.length+' 条英文内容，请核对分类与音标。');
 }finally{button.disabled=false}
};q('#studio-attach').onclick=()=>{const id=q('#studio-existing').value;if(!id)return;if(!resourceIds.includes(id))resourceIds.push(id);renderFiles();message('已关联已有资料，保存课程后生效。')};q('#studio-upload').onchange=upload;const zone=q('#studio-dropzone');zone.onclick=e=>{if(e.target.id!=='studio-upload')q('#studio-upload').click()};zone.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();q('#studio-upload').click()}};zone.onpaste=e=>{const files=[...e.clipboardData.items].filter(x=>x.type.startsWith('image/')).map(x=>x.getAsFile()).filter(Boolean);if(files.length&&!q('#studio-upload').disabled){e.preventDefault();upload({files,target:q('#studio-upload')})}};zone.ondragover=e=>{e.preventDefault();zone.classList.add('dragover')};zone.ondragleave=()=>zone.classList.remove('dragover');zone.ondrop=e=>{e.preventDefault();zone.classList.remove('dragover');if(!q('#studio-upload').disabled)upload({files:[...e.dataTransfer.files],target:q('#studio-upload')})};q('#studio-save').onclick=saveStudio;renderFiles()}
function setGrammar(c){for(const field of ['grammar','question','answer'])q('#studio-'+field).value=c[field]||'';q('#studio-options').value=(c.options||[]).join('\n')}
function addGrammarQuestion(values={}){
 const question=document.createElement('fieldset');
 question.className='studio-extra-question';
 question.innerHTML='<legend>附加题目</legend><label>练习题<input name="question"></label><label>选项（选填，每行一个）<textarea name="options" rows="3"></textarea></label><label>正确答案（填写选项时必填）<input name="answer"></label><button type="button">移除此题</button>';
 for(const key of ['question','answer'])question.querySelector('[name='+key+']').value=values[key]||'';
 question.querySelector('[name=options]').value=(values.options||[]).join('\n');
 question.querySelector('button').onclick=()=>{question.remove();q('#studio-add-question').focus()};
 q('#studio-extra-questions').append(question);
 return question.querySelector('[name=question]');
}
function readGrammarQuestions(){
 return [...q('#studio-extra-questions').children].map(row=>{
  const read=key=>row.querySelector('[name='+key+']').value.trim();
  return {question:read('question'),answer:read('answer'),options:read('options').split('\n').map(value=>value.trim()).filter(Boolean)};
 }).filter(row=>row.question||row.answer||row.options.length);
}
function addTranscriptToSentences(editor,segments){
 if(editor!==studio||!editor.isConnected)return;
 const field=editor.querySelector('#studio-sentences');
 const keys=new Set(field.value.split('\n').map(line=>line.split('|')[0].trim().toLowerCase()));
 const rows=[];
 for(const segment of segments){
  const text=segment.text.replace(/[|\s]+/g,' ').trim();
  for(const part of text.match(/.{1,300}(?:\s|$)|.{1,300}/g)||[]){
   const word=part.trim(),key=word.toLowerCase();
   if(!/[a-z]/i.test(word)||keys.has(key))continue;
   rows.push({word,meaning:'',ipa:'',example:''});
   keys.add(key);
  }
 }
 if(rows.length){
  field.value=[field.value.trim(),LanguageItems.encode(rows)].filter(Boolean).join('\n');
  editor.querySelector('[data-studio-module=sentences]').checked=true;
 }
 field.focus({preventScroll:true});
 field.scrollIntoView({block:'center'});
 field.setSelectionRange(field.value.length,field.value.length);
 message(rows.length?'已加入 '+rows.length+' 条转写，请在句子框中核对后保存课程。':'没有可追加的英文句子。');
}
async function renderFiles(){
 const editor=studio,target=q('#studio-files');
 if(!target)return;
 try{
  const files=await mediaStore('readonly',s=>s.getAll());
  if(!target.isConnected)return;
  const select=q('#studio-existing');
  select.replaceChildren(new Option('选择已有视频、音频或 PDF',''));
  for(const file of files.filter(f=>!resourceIds.includes(f.id)&&f.courseId!==draftId)){
   select.append(new Option(file.name,file.id));
  }
  target.replaceChildren();
  for(const f of files.filter(f=>resourceIds.includes(f.id)||f.courseId===draftId)){
   if(!resourceIds.includes(f.id))resourceIds.push(f.id);
   const row=document.createElement('div'),name=document.createElement('strong');
   row.className='media-entry';
   name.textContent=f.name;
   row.append(name);
   const addButton=(label,action,title)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    if(title)button.title=title;
    button.onclick=()=>action(button);
    row.append(button);
   };
   if(f.kind==='pdf'){
    addButton('识别',()=>{CourseStudio.accepting=true;convertSavedPDF(f.file,q('#studio-category').value)});
   }else if(f.kind==='image'){
    addButton('识别',button=>recognizeImage(f,button));
   }else if(f.kind==='audio'){
    addButton('识别',()=>openAudioLesson(f.id),'识别并编辑听力或听写');
    addButton('转写',async button=>{
     button.disabled=true;
     try{
      const latest=await mediaStore('readonly',s=>s.get(f.id));
      if(!target.isConnected)return;
      const segments=latest?.audioLesson?.segments;
      if(segments?.length)addTranscriptToSentences(editor,segments);
      else await openAudioLesson(f.id,{onTranscript:parts=>addTranscriptToSentences(editor,parts)});
     }catch(error){if(target.isConnected)message('无法转写：'+error.message)}
     finally{button.disabled=false}
    });
   }else if(f.kind==='text'){
    addButton('识别',async button=>{
     button.disabled=true;
     try{
      const text=await f.file.text();
      if(!target.isConnected)return;
      const field=editor.querySelector('#studio-reading');
      if(!field.value.includes(text))field.value=[field.value,text].filter(Boolean).join('\n');
      field.focus();
     }catch(error){if(target.isConnected)message('无法读取文本：'+error.message)}
     finally{button.disabled=false}
    });
   }else{
    addButton('查看视频',()=>openMedia(f));
   }
   const courseId=draftId;
   addButton('删除',async button=>{
    button.disabled=true;
    try{
     const latest=await mediaStore('readonly',s=>s.get(f.id));
     if(latest?.courseId===courseId)await mediaStore('readwrite',s=>s.put({...latest,courseId:null}));
     if(draftId!==courseId||studio!==editor)return;
     resourceIds=resourceIds.filter(id=>id!==f.id);
     if(target.isConnected){renderFiles();message('已从课程取消关联，原文件仍在资料页。')}
    }catch{if(target.isConnected)message('移除失败')}
    finally{button.disabled=false}
   },'从此课程移除资料');
   target.append(row);
  }
 }catch{if(target.isConnected)message('资料加载失败')}
}
async function recognizeImage(f,button){button.disabled=true;let worker;try{message('正在准备图片文字识别…');if(!window.Tesseract)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';script.onload=resolve;script.onerror=()=>reject(Error('识别组件下载失败'));document.head.append(script)});worker=await Tesseract.createWorker('eng+chi_sim',1,{logger:p=>{if(p.status==='recognizing text')message('图片识别 '+Math.round(p.progress*100)+'%')}});const result=await worker.recognize(f.file);if(q('#studio-reading'))q('#studio-reading').value+=(q('#studio-reading').value?'\n':'')+result.data.text;message('图片文字已加入阅读文本，请核对识别结果。')}catch(err){message('识别失败：'+err.message)}finally{worker?.terminate();button.disabled=false}}
async function upload(event){
 const editor=studio;
 const input=event.target,save=editor.querySelector('#studio-save');
 const files=event.files||[...input.files];
 const courseId=draftId,category=editor.querySelector('#studio-category').value;
 input.disabled=true;
 save.disabled=true;
 try{
  for(const file of files){
   const kind=mediaFileKind(file);
   const reading=kind==='text'?await file.text():null;
   const id=crypto.randomUUID();
   await mediaStore('readwrite',store=>store.put({id,name:file.name,file,kind,category,courseId,createdAt:Date.now()}));
   if(studio===editor&&draftId===courseId)resourceIds.push(id);
   if(reading!==null){
    const field=editor.querySelector('#studio-reading');
    field.value+=(field.value?'\n':'')+reading;
   }
  }
  if(editor.isConnected)message('资料已上传，可点击识别工具编辑内容。');
 }catch(error){
  if(editor.isConnected)message('上传未全部完成：'+error.message);
 }finally{
  input.value='';
  input.disabled=false;
  save.disabled=false;
  if(editor.isConnected)await renderFiles();
  else await listMedia();
 }
}
async function saveStudio(){const button=q('#studio-save');button.disabled=true;try{const title=q('#studio-title').value.trim();if(!title)throw Error('请填写课程名称');const editor=studio;const field=q('#studio-words');let words;let vocabulary;
do{
 vocabulary=field.value;
 const rows=LanguageItems.decode(vocabulary,'word');
 if(rows.length>500)throw Error('词汇最多 500 条');
 words=await LanguageItems.completeVocabulary(rows,rows.concat(courses.flatMap(course=>course.words)));
 if(studio!==editor||!editor.isConnected)return;
}while(field.value!==vocabulary);
words=words.map(row=>({...row,...CourseBuilder.splitExample(row.example,row.exampleZh)}));const phrases=LanguageItems.decode(q('#studio-phrases').value,'phrase'),sentences=LanguageItems.decode(q('#studio-sentences').value,'sentence');if([...phrases,...sentences].some(item=>!/[a-z]/i.test(item.word)||item.word.length>300)||words.length+phrases.length+sentences.length>500)throw Error('请检查短语、句子及词汇的英文内容，总数最多 500 条');const existing=courses.find(c=>c.id===draftId);const modules={...existing?.modules,...Object.fromEntries([...studio.querySelectorAll('[data-studio-module]')].map(input=>[input.dataset.studioModule,input.checked]))};const c={...existing,id:draftId,title,updatedAt:Date.now(),description:existing?.description || '',words,phrases,sentences,modules,resourceIds:[...resourceIds],readingText:q('#studio-reading').value,speakingPrompt:q('#studio-speaking').value,writingPrompt:q('#studio-writing').value,grammar:q('#studio-grammar').value,grammarQuestions:readGrammarQuestions(),question:q('#studio-question').value,options:q('#studio-options').value.split('\n').map(x=>x.trim()).filter(Boolean),answer:q('#studio-answer').value.trim()};if(c.grammarQuestions.some(row=>!row.question||row.options.length&&(row.options.length<2||!row.options.includes(row.answer))))throw Error('请检查附加语法题的题目、选项与答案。');if(c.options.length&&(c.options.length<2||!c.question.trim()||!c.options.includes(c.answer)))throw Error('如填写语法选项，请提供题目、至少两个选项，并填写与选项一致的答案。');if(!valid(c))throw Error('请检查词汇格式，或将短语和句子填到对应区域。');if(!words.length&&!phrases.length&&!sentences.length&&!resourceIds.length&&!c.readingText.trim()&&!c.grammarQuestions.length)throw Error('请至少添加一项练习、阅读内容或一个文件');const category=q('#studio-category').value;CourseCategories.assign(c.id,category);const index=courses.findIndex(x=>x.id===c.id);if(index>=0&&index<seeds.length){const overrides=JSON.parse(localStorage.getItem('typelearn-course-overrides')||'{}');overrides[c.id]=c;localStorage.setItem('typelearn-course-overrides',JSON.stringify(overrides))}else{const imported=courses.slice(seeds.length).filter(x=>x.id!==c.id);localStorage.setItem('typelearn-imports',JSON.stringify([...imported,c]))}if(index>=0)courses[index]=c;else courses.push(c);current=courses.findIndex(x=>x.id===c.id);shell();CourseStudio.accepting=false;studio=null;go(courseUrl(c.id))}catch(err){message('未保存：'+err.message)}finally{button.disabled=false}}
window.CourseStudio={accepting:false,accept(c){if(!studio)return;q('#studio-words').value=LanguageItems.encode(c.words);q('#studio-phrases').value=LanguageItems.encode(c.phrases||[]);q('#studio-sentences').value=LanguageItems.encode(c.sentences||[]);q('#studio-reading').value=q('#pdf-text').value;setGrammar(c);this.accepting=false;message('PDF 内容已加入课程编辑区，请核对后保存课程。')}};
function bindCategoryTitle(id){
 const button=q('#category-title-edit');
 button.onclick=()=>{
  const input=document.createElement('input');
  input.className='category-title-input';input.maxLength=40;input.value=CourseCategories.name(id);
  input.setAttribute('aria-label','分类名称');
  button.hidden=true;button.after(input);input.focus();input.select();
  let finished=false;
  const finish=(save,restoreFocus)=>{
   if(finished)return;
   const status=q('#course-board-status');
   if(save){
    try{
     CourseCategories.rename(id,input.value);
     button.textContent=CourseCategories.name(id);status.textContent='';
    }catch(error){status.textContent=error.message;input.setAttribute('aria-invalid','true');return}
   }
   finished=true;input.remove();button.hidden=false;
   if(restoreFocus)button.focus();
  };
  input.addEventListener('keydown',event=>{
   if(event.isComposing)return;
   if(event.key==='Enter'||event.key==='Escape'){event.preventDefault();finish(event.key==='Enter',true)}
  });
  input.addEventListener('blur',()=>finish(true,false));
 };
}
function editCategory(id){
 const dialog=document.createElement('dialog');
 const members=courses.filter(course=>CourseCategories.forCourse(course.id)===id);
 dialog.setAttribute('aria-labelledby','edit-category-title');
 dialog.innerHTML=`<form><h2 id="edit-category-title">重命名与编辑分类</h2>
  <label>分类名称<input name="categoryName" maxlength="40" required autofocus value="${esc(CourseCategories.name(id))}"></label>
  ${members.length?'<h3>调整课程所属分类</h3>':''}
  ${members.map(course=>`<label>${esc(course.title)}<select data-member="${esc(course.id)}">${CourseCategories.options(id)}</select></label>`).join('')}
  <p role="status"></p><div class="choices"><button type="button" class="icon-button round-action" aria-label="返回主页" title="返回主页">${UiIcons.svg('back')}</button><button type="submit">保存分类</button></div></form>`;
 document.body.append(dialog);
 const form=dialog.querySelector('form');
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 form.querySelector('button[type=button]').onclick=()=>dialog.close();
 form.onsubmit=event=>{
  event.preventDefault();
  try{
   const assignments=Object.fromEntries([...form.querySelectorAll('[data-member]')].map(select=>[select.dataset.member,select.value]));
   CourseCategories.edit(id,form.elements.namedItem('categoryName').value,assignments);
   dialog.close();
   route();
  }catch(error){form.querySelector('[role=status]').textContent=error.message}
 };
 dialog.showModal();
}
function cardIcon(icon,label,attributes=''){
 const control=['edit','trash'].includes(icon)?' window-control':'';
 return `<button type="button" class="icon-button${control}" aria-label="${esc(label)}" title="${esc(label)}" ${attributes}>${UiIcons.svg(icon)}</button>`;
}
function editReviewItem(item,refresh){
 const dialog=document.createElement('dialog');
 const label=item?'编辑词汇':'添加词汇';
 dialog.className='review-editor';
 dialog.setAttribute('aria-label',label);
 dialog.innerHTML=`<form id="review-add"><h2>${label}</h2>
  <label>词汇、短语或句子<input name="term" maxlength="300" required autofocus value="${esc(item?.word||'')}"></label>
  <label>音标（选填）<input name="ipa" maxlength="300" value="${esc(item?.ipa||'')}"></label>
  <label>中文释义（选填）<input name="meaning" maxlength="300" value="${esc(item?.meaning||'')}"></label>
  <p role="status"></p><div class="choices"><button type="button" data-cancel>取消</button><button type="submit">${item?'保存修改':'确认添加'}</button></div></form>`;
 document.body.append(dialog);
 const form=dialog.querySelector('form');
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 form.querySelector('[data-cancel]').onclick=()=>dialog.close();
 form.onsubmit=event=>{
  event.preventDefault();
  const data=new FormData(form);
  try{
   ReviewBook.saveItem({word:data.get('term'),ipa:data.get('ipa'),meaning:data.get('meaning')},item?.word);
   dialog.close();
   refresh();
  }catch(error){form.querySelector('[role=status]').textContent=error.message}
 };
 dialog.showModal();
}
function showReviewBook(){
 const items=ReviewBook.list();
 page.innerHTML=`<a href="#/home" class="page-back icon-button round-action" aria-label="返回主页" title="返回主页">${UiIcons.svg('back')}</a>
 <div class="row review-heading"><div class="review-controls page-header-actions" aria-label="复习操作">${cardIcon('plus','添加词汇','id="review-create"')}<button id="start-review" ${items.length?'':'disabled'}>${UiIcons.svg('forward')} 开始复习</button></div></div>
 <p id="review-status" role="status"></p>
 ${items.length?`<div class="review-list">${items.map((item,index)=>`<article class="card">
 <div class="window-actions">${cardIcon('edit','编辑 '+item.word,`data-edit-review="${index}"`)}</div>
 <h3 lang="en">${esc(item.word)}</h3>${item.ipa?`<p class="phonetic">${esc(item.ipa)}</p>`:''}${item.meaning?`<p>${esc(item.meaning)}</p>`:''}
 <p class="hint">${esc(LanguageItems.labels[item.type]||'词汇')}${item.mistakes?' · 错误 '+item.mistakes+' 次':''}${item.collected?' · 已收藏':''}</p></article>`).join('')}</div>`:'<p>答错的词句和双击收藏的内容会出现在这里。</p>'}`;
 q('#start-review').onclick=()=>go('/review/practice');
 q('#review-create').onclick=()=>editReviewItem(null,showReviewBook);
 page.querySelectorAll('[data-edit-review]').forEach(button=>button.onclick=()=>editReviewItem(items[Number(button.dataset.editReview)],showReviewBook));
}
// Keep removal available only inside the management page.
function mountReviewManager(){
 const list=page.querySelector('#review-manager');
 const items=ReviewBook.list();
 list.innerHTML=items.map((item,index)=>`<li class="category-tile"><span>${esc(item.word)}</span>
  <div class="category-row-actions">${cardIcon('trash','删除 '+item.word,`data-delete-review="${index}"`)}</div></li>`).join('');
 list.parentElement.hidden=!items.length;
 list.onclick=event=>{
  const button=event.target.closest('[data-delete-review]');
  if(!button)return;
  const item=items[Number(button.dataset.deleteReview)];
  if(!confirm('确认从错题本删除「'+item.word+'」？'))return;
  try{ReviewBook.remove(item.word);mountReviewManager()}
  catch{alert('未能保存，请检查浏览器存储。')}
 };
}
function showPartsOfSpeech(){
 const scope=PartsOfSpeech.groups.map(([title,rows])=>`<section class="pos-group"><h2>${title}</h2><div class="course-grid">${rows.map(([english,abbreviation,chinese,use,example,translation])=>`<article class="card">
  <h3><span lang="en">${english}</span> <span class="pos-abbr">${abbreviation}</span></h3><p><strong>${chinese}</strong> · ${use}</p>
  <p lang="en">${esc(example).replace(/\[([^\]]+)\]/g,'<mark>$1</mark>')}</p><p class="hint">${translation}</p>
 </article>`).join('')}</div></section>`).join('');
 page.innerHTML=`<a href="#/home" class="page-back icon-button round-action" aria-label="返回主页" title="返回主页">${UiIcons.svg('back')}</a>
 <h1>${esc(readPartsShortcut().title)}</h1><p class="hint">缩写采用常见词典写法，不同词典可能略有不同。</p>${scope}`;
}
const partsShortcutKey='typelearn-parts-shortcut';
function readPartsShortcut(){
 try{
  const state=JSON.parse(localStorage.getItem(partsShortcutKey)||'{}');
  return {title:typeof state?.title==='string'&&state.title.trim()?state.title:'词性',hidden:state?.hidden===true};
 }catch{return {title:'词性',hidden:false}}
}
const homeShortcuts=[
 {id:'review',label:'复习',path:'/review',read:ReviewBook.shortcut,update:ReviewBook.updateShortcut},
 {id:'pos',label:'词性',path:'/parts-of-speech',read:readPartsShortcut,
  update:patch=>localStorage.setItem(partsShortcutKey,JSON.stringify({...readPartsShortcut(),...patch}))}
];
function homeShortcutRows(){
 return homeShortcuts.map(({id,label,path,read})=>{
  const state=read();
  if(state.hidden)return '';
  return `<li class="category-tile">
   <a href="#${path}">${esc(state.title)}</a>
   <div class="category-row-actions">
    ${cardIcon('edit','编辑'+label,`id="edit-${id}-shortcut"`)}
    ${cardIcon('trash','移除'+label,`id="remove-${id}-shortcut"`)}
   </div>
  </li>`;
 }).join('');
}
function bindHomeShortcuts(){
 const report=message=>{q('#category-feedback').textContent=message};
 for(const {id,label,read,update} of homeShortcuts){
  if(read().hidden){
   q('.home-management').insertAdjacentHTML('beforeend',cardIcon('undo','恢复'+label,`id="restore-${id}-shortcut"`));
   q('#restore-'+id+'-shortcut').onclick=()=>{
    try{update({hidden:false});route()}
    catch{report('未能保存，请检查浏览器存储。')}
   };
   continue;
  }
  q('#edit-'+id+'-shortcut').onclick=()=>{
   const dialog=document.createElement('dialog');
   const titleLabel='编辑'+label;
   dialog.className='review-editor';
   dialog.setAttribute('aria-label',titleLabel);
   dialog.innerHTML=`<form><h2>${titleLabel}</h2><label>名称<input name="title" maxlength="40" required autofocus value="${esc(read().title)}"></label><p role="status"></p><div class="choices"><button type="button" data-cancel>取消</button><button type="submit">保存</button></div></form>`;
   document.body.append(dialog);
   dialog.addEventListener('close',()=>dialog.remove(),{once:true});
   dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
   dialog.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    const title=new FormData(event.currentTarget).get('title').trim();
    if(!title){dialog.querySelector('[role=status]').textContent='请输入名称。';return}
    try{update({title});dialog.close();route()}
    catch{dialog.querySelector('[role=status]').textContent='未能保存，请检查浏览器存储。'}
   };
   dialog.showModal();
  };
  q('#remove-'+id+'-shortcut').onclick=()=>{
   try{update({hidden:true});route();report(label+'已移除，可随时恢复。')}
   catch{report('未能保存，请检查浏览器存储。')}
  };
 }
}
let homePreviewURLs=[];
function homeCategories(){
 return CourseBoard.sort(CourseCategories.list().filter(category=>
  category.id!=='general'||homeCourseCount(category)>0),CourseBoard.HOME);
}
function homeCourseCount(category){
 return CourseBoard.sort(courses.filter(course=>CourseCategories.forCourse(course.id)===category.id),category.id).length;
}
async function showHome(){
 page.classList.add('home-page');
 page.innerHTML=`<section class="home-library" aria-label="学习资料">
  <header class="home-library-heading" aria-hidden="true"></header>
  <div class="home-media-grid" aria-live="polite">正在加载资料…</div>
 </section>`;
 const grid=page.querySelector('.home-media-grid');
 try{
  const files=await mediaStore('readonly',store=>store.getAll());
  if(!grid.isConnected)return;
  grid.replaceChildren();
  if(!files.length){
   grid.innerHTML='<div class="home-media-empty"><p>暂无学习资料。</p></div>';
   return;
  }
  for(const file of files)grid.append(homeResourceCard(file));
 }catch{
  if(grid.isConnected)grid.textContent='暂时无法读取本地资料。';
 }
}
function homeResourceCard(file){
 const card=document.createElement('article');
 card.className='home-media-card';
 const isAudio=file.kind==='audio';
 const icon={pdf:'book',video:'video',image:'image',text:'book'}[file.kind]||'folder';
 card.innerHTML=`<button class="home-media-preview" data-kind="${esc(file.kind)}" type="button" aria-label="${isAudio?'播放':'查看'} ${esc(file.name)}">
  ${isAudio&&(/excuse[\s_-]*me/i.test(file.name)||file.category==='newconcept')?'<img class="home-book-cover" src="nce1-cover.webp" alt="" loading="lazy">':''}
  <span aria-hidden="true">${isAudio?'<span class="home-play-icon">▶</span>':UiIcons.svg(icon)}</span>
 </button>
 <div class="home-media-body">
  <p class="home-media-type">${esc(mediaKindNames[file.kind]||'文件')}</p>
  <h2>${esc(file.name)}</h2>
  <button type="button" class="home-media-open">进入课程</button>
 </div>`;
 const preview=card.querySelector('.home-media-preview');
 if(file.cover){
  preview.querySelector('.home-book-cover')?.remove();
  const image=document.createElement('img');
  image.alt='';
  image.className='custom-cover';
  image.src=URL.createObjectURL(file.cover);
  homePreviewURLs.push(image.src);
  preview.prepend(image);
 }else if(file.kind==='image'||file.kind==='video'){
  const element=document.createElement(file.kind==='image'?'img':'video');
  element.hidden=true;
  singleMediaPreview(file,element,preview);
 }
 if(!file.cover&&file.kind==='pdf'&&window.renderPDFThumbnail){
  const canvas=document.createElement('canvas');
  canvas.hidden=true;
  preview.append(canvas);
  requestAnimationFrame(()=>window.renderPDFThumbnail(file.file,canvas).catch(()=>{}));
 }
 preview.onclick=()=>openMedia(file,{play:isAudio});
 card.querySelector('.home-media-open').onclick=()=>{
  const available=window.homeTypingCourses();
  const course=available.find(c=>c.id===file.homeCourseId)
   ||available.find(c=>c.id===file.courseId)
   ||available.find(c=>c.resourceIds?.includes(file.id))
   ||(file.category&&file.category!=='general'&&typingCourses(file.category,true)[0]);
  if(course)go('/typing/'+enc(CourseCategories.forCourse(course.id))+'/'+enc(course.id)+'/material');
  else if(file.category&&CourseCategories.list().some(c=>c.id===file.category)&&file.category!=='general')go('/typing/'+enc(file.category));
  else alert('这份资料尚未关联打字课程。');
 };
 return card;
}
function singleMediaPreview(file,element,preview){
 const url=mediaPreviewURL(file);
 homePreviewURLs.push(url);
 element.setAttribute('aria-hidden','true');
 if(file.kind==='video'){
  element.preload='auto';
  element.muted=true;
  element.playsInline=true;
  element.addEventListener('loadeddata',()=>{element.hidden=false},{once:true});
 }else{
  element.alt='';
  element.loading='lazy';
  element.addEventListener('load',()=>{element.hidden=false},{once:true});
 }
 element.src=url;
 preview.append(element);
}
let activeAudio;
window.clearMediaPreviews=()=>{
 activeAudio?.pause();
 activeAudio=null;
 homePreviewURLs.forEach(url=>URL.revokeObjectURL(url));
 homePreviewURLs=[];
};
function inlineAudio(card,file){
 const preview=card.querySelector('.home-media-preview');
 const icon=preview.querySelector('.home-play-icon');
 const controls=document.createElement('div');
 controls.className='inline-audio';
 controls.innerHTML='<button>播放</button><button disabled>停止</button><button>听力 / 听写</button>';
 const [play,stop,lesson]=controls.children;
 const audio=document.createElement('audio');
 audio.preload='none';
 audio.src=mediaPreviewURL(file);
 homePreviewURLs.push(audio.src);
 function sync(){
  play.textContent=audio.paused?(audio.currentTime&&!audio.ended?'继续':'播放'):'暂停';
  icon.textContent=audio.paused?'▶':'Ⅱ';
  preview.setAttribute('aria-label',play.textContent+' '+file.name);
  stop.disabled=audio.ended||(audio.paused&&!audio.currentTime);
 }
 audio.onplay=audio.onpause=audio.onended=sync;
 preview.onclick=play.onclick=async()=>{
  if(!audio.paused){audio.pause();return}
  if(activeAudio!==audio)activeAudio?.pause();
  activeAudio=audio;
  try{await audio.play()}catch(error){if(error.name!=='AbortError')alert('无法播放该音频，请检查文件格式。')}
 };
 stop.onclick=()=>{audio.pause();audio.currentTime=0;sync()};
 lesson.onclick=()=>{audio.pause();window.openAudioLesson(file.id)};
 card.querySelector('.home-media-open').replaceWith(controls,audio);
}
window.materialCard=file=>{
 const card=homeResourceCard(file);
 if(file.kind==='audio')inlineAudio(card,file);
 else{
  const open=card.querySelector('.home-media-open');
  open.textContent='查看原文件';
  open.onclick=()=>openMedia(file);
 }
 return card;
};
function managementHeader(title){
 return `<header class="management-heading"><h2>${title}</h2>
 <details class="create-options"><summary>创建</summary>
 <div><button data-create="category">分类</button><button data-create="course">课程</button>${title==='资料管理'?'<button data-create="upload">上传资料</button>':''}</div></details></header>`;
}
function courseTable(){
 const rows=CourseBoard.sort(courses,'all').map(course=>`<tr>
  <td><a href="#${courseUrl(course.id)}">${esc(course.title)}</a></td>
  <td>${esc(CourseCategories.name(CourseCategories.forCourse(course.id)))}</td>
  <td>${recordDate(course.updatedAt||course.createdAt)}</td>
  <td>${cardIcon('edit','编辑课程 '+course.title,`data-course-edit="${esc(course.id)}"`)}</td>
  <td>${cardIcon('trash','删除课程 '+course.title,`data-course-remove="${esc(course.id)}"`)}</td>
 </tr>`).join('');
 return `<div class="table-scroll"><table aria-label="课程管理"><thead><tr><th>名称</th><th>分类</th><th>日期</th><th>编辑</th><th>删除</th></tr></thead><tbody>${rows||'<tr><td colspan="5">暂无课程</td></tr>'}</tbody></table></div>`;
}
function showAdmin(){
 const categories=homeCategories();
 page.innerHTML=`${managementHeader('课程管理')}${courseTable()}
 <div class="manage-tools"><button id="restore-course" ${CourseBoard.hasRemoved()?'':'hidden'}>撤销删除课程</button></div>
 <section class="admin-resources">${managementHeader('资料管理')}
 <input type="file" id="admin-upload" accept="${mediaFileTypes}" multiple hidden>
 <section id="media-list" class="table-scroll" data-manage="true">正在加载资料…</section></section>
 <details class="home-management"><summary>分类与快捷入口</summary>
   <ul class="category-board">${homeShortcutRows()}${categories.map(c=>`<li class="category-tile" draggable="true" data-course-id="${esc(c.id)}">
    <a draggable="false" href="#/admin/category/${enc(c.id)}">${esc(c.name)}</a>
    <div class="category-row-actions">
     ${cardIcon('edit','重命名与编辑分类 '+c.name,`data-edit-category="${esc(c.id)}"`)}
     ${cardIcon('trash','删除 '+c.name,`data-remove-category="${esc(c.id)}" ${c.id==='general'?'disabled':''}`)}
    </div>
   </li>`).join('')}</ul>
   <p id="category-feedback" role="status"></p>
   ${CourseCategories.canUndo()?`<button id="undo-category" class="icon-button round-action" aria-label="撤销删除分类" title="撤销删除分类">${UiIcons.svg("undo")}</button>`:''}
 </details>
 <details class="home-management"><summary>错题本管理</summary><ul id="review-manager" class="category-board"></ul></details>`;
 mountReviewManager();
 const createCategory=createCategoryDialog(page,'返回后台',id=>go('/admin/category/'+enc(id)));
 const upload=q('#admin-upload');
 upload.onchange=async()=>{try{await importMediaFiles(upload,'general')}catch(error){alert(error.message)}};
 page.querySelectorAll('[data-create]').forEach(button=>button.onclick=()=>{
  button.closest('details').open=false;
  if(button.dataset.create==='category')createCategory();
  else if(button.dataset.create==='upload')upload.click();
  else{editingId=null;studio=null;go('/admin/create')}
 });
 page.querySelectorAll('.create-options').forEach(menu=>{
  menu.ontoggle=()=>{if(menu.open)page.querySelectorAll('.create-options').forEach(other=>{if(other!==menu)other.open=false})};
  menu.onkeydown=e=>{if(e.key==='Escape')menu.open=false};
  menu.onfocusout=e=>{if(!menu.contains(e.relatedTarget))menu.open=false};
 });
 page.querySelectorAll('[data-course-edit]').forEach(b=>b.onclick=()=>go('/admin/course/'+enc(b.dataset.courseEdit)+'/edit'));
 page.querySelectorAll('[data-course-remove]').forEach(b=>b.onclick=()=>{
  if(!confirm('确认删除课程「'+b.closest('tr').cells[0].textContent+'」？'))return;
  CourseBoard.hide(b.dataset.courseRemove);
  route();
 });
 q('#restore-course').onclick=()=>{CourseBoard.restoreLast();route()};
 void listMedia();
 bindHomeShortcuts();
 CourseBoard.mount(q('.category-board'),CourseBoard.HOME);
 page.querySelectorAll('[data-edit-category]').forEach(button=>{
  button.onclick=()=>editCategory(button.dataset.editCategory);
 });
 page.querySelectorAll('[data-remove-category]').forEach(button=>{
  button.onclick=()=>{
   try{
    CourseCategories.remove(button.dataset.removeCategory);
    route();
    q('#category-feedback').textContent='分类已删除，课程已移入默认分类，资料保留。';
   }catch(error){q('#category-feedback').textContent=error.message}
  };
 });
 const undo=q('#undo-category');
 if(undo)undo.onclick=()=>{CourseCategories.undo();route()};
}
function showMediaLibrary(){
 page.innerHTML=`<header class="course-page-heading">
  ${pageBack('/home','返回首页')}
  <h1>资料</h1>
 </header>
 <section id="media-list" class="home-media-grid" aria-label="学习资料">正在加载资料…</section>`;
 void listMedia();
}
let typingCategory=null;
let typingCourseId=null;
let fromMaterial=false;
function typingCourses(category,material=fromMaterial){
 const candidates=courses.filter(course=>practiceTabVisible(course,'type')&&courseTypingItems(course).length);
 const matching=category==='all'?candidates:candidates.filter(course=>CourseCategories.forCourse(course.id)===category);
 const visible=CourseBoard.sort(matching,category);
 // A linked textbook can still use its bundled lessons without undoing board deletions.
 if(material&&category==='newconcept'&&!visible.length)return matching.filter(course=>courses.indexOf(course)<seeds.length);
 return visible;
}
window.homeTypingCourses=()=>[...new Set([...typingCourses('all',true),...typingCourses('newconcept',true)])];
window.typingCourseSelectors=()=>{
 if(reviewMode)return '';
 const category=typingCategory??CourseCategories.forCourse(courses[current].id);
 const available=typingCourses(category);
 const courseId=typingCategory===null?courses[current].id:typingCourseId;
 const option=(value,label,selected)=>`<option value="${esc(value)}"${value===selected?' selected':''}>${esc(label)}</option>`;
 return `<select id="typing-category" aria-label="课程分类" title="课程分类">${option('all','全部分类',category)}${CourseCategories.list().map(item=>option(item.id,item.name,category)).join('')}</select>
 <select id="typing-course" aria-label="课程名称" title="课程名称"${available.length?'':' disabled'}>${available.length?available.map(item=>option(item.id,item.title,courseId)).join(''):option('','暂无课程','')}</select>`;
};
window.typingBackLink=()=>{
 if(reviewMode)return '';
 const path=typingCategory===null?courseUrl(courses[current].id):'/home';
 return `<a class="typing-back icon-button round-action" href="#${path}" aria-label="返回" title="返回">${UiIcons.svg('back')}</a>`;
};
document.addEventListener('change',event=>{
 const {id,value}=event.target;
 if(id==='typing-category')go('/typing/'+enc(value)+(fromMaterial?'/first/material':''));
 if(id==='typing-course')go('/typing/'+enc(q('#typing-category').value)+'/'+enc(value)+(fromMaterial?'/material':''));
});
function showTyping(categoryId,requestedCourseId){
 const categories=CourseCategories.list();
 const recent=CourseCategories.forCourse(courses[current].id);
 const firstCourse=typingCourses('all')[0];
 const defaultCategory=typingCourses(recent).length?recent:firstCourse?CourseCategories.forCourse(firstCourse.id):'all';
 const category=categoryId==='all'||categories.some(item=>item.id===categoryId)?categoryId:defaultCategory;
 const available=typingCourses(category);
 const course=available.find(item=>item.id===requestedCourseId)
  ||(!categoryId?available.find(item=>item===courses[current]):null)||available[0];
 typingCategory=category;
 typingCourseId=course?.id||null;
 page.hidden=true;
 practicePage.hidden=false;
 practicePage.classList.add('typing-hub');
 history.replaceState(null,'','#/typing/'+enc(category)+(course?'/'+enc(course.id):'')+(fromMaterial&&course?'/material':''));
 waitForTypingStart=true;
 tab='type';
 if(course){
  current=courses.indexOf(course);
  priorRender();
 }else{
  priorTypingSession=null;
  reviewMode=false;
  started=0;
  order=[];
  practice();
 }
 q('#title').textContent='';
 q('#course-breadcrumb').replaceChildren();
}
function showReviewPractice(){
 if(!ReviewBook.list().length){go('/review');return}
 page.hidden=true;practicePage.hidden=false;practicePage.classList.add('review-practice');
 q('#course-breadcrumb').innerHTML=practiceBack()+' <a href="#/review">错题本</a>';
 bindPracticeBack();
 q('#title').textContent='复习练习';
 q('#total').textContent='';
 startReview();
}
function showStudio(course){
 if(!studio||editingId!==(course?.id||null))createStudio(course);
 else page.replaceChildren(studio);
}
async function route(){
 const version=++pageVersion;
 window.clearMediaPreviews();
 page.classList.remove('home-page','admin-page');
 stopRecording();
 Pronunciation.cancel();
 if(practiceExit.open)practiceExit.close();
 window.SourceVoice?.stop();
 practicePage.classList.remove('review-practice','typing-hub');
 typingCategory=null;
 typingCourseId=null;
 waitForTypingStart=false;
 window.clearInterval(clockTimer);
 practicePage.hidden=true;
 page.hidden=false;
 const parts=location.hash.slice(1).split('/').filter(Boolean).map(segment=>{
  try{return decodeURIComponent(segment)}catch{return segment}
 });
 const [section,id,action,mode]=parts;
 function replacePath(path){
  history.replaceState(null,'','#'+path);
  return route();
 }
 fromMaterial=section==='typing'&&mode==='material';
 if(section==='typing'){showTyping(id,action);return}
 if(section==='parts-of-speech'){showPartsOfSpeech();return}
 if(section==='review'){if(id==='practice')showReviewPractice();else showReviewBook();return}
 if(section==='home'){showHome();return}
 if(section==='materials'){showMediaLibrary();return}
 if(section==='courses'||section==='learning-space')return replacePath('/admin');
 if(section==='create')return replacePath('/admin/create');
 if(section==='category')return replacePath('/typing/'+enc(id||'general'));
 if(section==='admin'){
  page.classList.add('admin-page');
  if(id==='create'){showStudio();return}
  if(id==='category'){showAdminCategory(action||'general');return}
  if(id==='course'&&mode==='edit'){
   const course=courses.find(item=>item.id===action);
   if(course){showStudio(course);return}
  }
  showAdmin();
  return;
 }
 if(section==='course'){
  const course=courses.find(item=>item.id===id);
  if(!course){page.innerHTML=`<h1>课程不存在或已删除</h1>${pageBack('/home','返回主页')}`;return}
  if(action==='edit')return replacePath('/admin/course/'+enc(id)+'/edit');
  if(action==='practice'){
   current=courses.indexOf(course);
   tab=['type','words','grammar'].includes(mode)?mode:'type';
   practicePage.hidden=false;
   page.hidden=true;
   waitForTypingStart=tab==='type';
   priorRender();
   updateBreadcrumb(course);
   return;
  }
  await showCourse(course,version);
  return;
 }
 go('/home');
}
// Tab changes receive their own URL without resetting input a second time.
document.addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b&&location.hash.includes('/practice/'))history.replaceState(null,'','#'+courseUrl(courses[current].id)+'/practice/'+tab)});
window.addEventListener('pagehide',stopRecording);window.addEventListener('hashchange',route);window.CoursePages={go};route();
})();
