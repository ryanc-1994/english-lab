const seeds=[
['初次见面','问候、身份与 be 动词','hello|/həˈləʊ/|你好|Hello, I am Robin.','name|/neɪm/|名字|My name is Robin.','teacher|/ˈtiːtʃə/|教师|Our teacher is kind.','I 和 am 搭配；单数第三人称用 is；you / we / they 用 are。','My neighbour ___ a teacher.','is','am','are'],
['身边的物品','冠词、指示词与名词','bag|/bæɡ/|包|This bag is light.','orange|/ˈɒrɪndʒ/|橙子|I have an orange.','desk|/desk/|书桌|The desk is clean.','a 用在辅音音素前，an 用在元音音素前。判断依据是发音，而非字母。','There is ___ orange on my desk.','an','a','two'],
['我的空间','方位介词与存在句','room|/ruːm/|房间|My room has a window.','under|/ˈʌndə/|在下面|The bag is under the desk.','window|/ˈwɪndəʊ/|窗户|Open the window, please.','There is 后接单数或不可数名词；There are 后接复数。in / on / under 表示不同空间关系。','There ___ two windows in the room.','are','is','am'],
['日常节奏','一般现在时与频率','morning|/ˈmɔːnɪŋ/|早晨|I read every morning.','walk|/wɔːk/|步行|We walk to the park.','usually|/ˈjuːʒuəli/|通常|She usually cooks at home.','一般现在时描述习惯。主语为 he / she / it 时，肯定句动词通常加 s。否定句用 does not 加动词原形。','Mia ___ to work every day.','walks','walk','walking'],
['正在发生','现在进行时','cook|/kʊk/|做饭|I am cooking rice.','read|/riːd/|阅读|She is reading a note.','listen|/ˈlɪsən/|听|We are listening to music.','现在进行时由 am / is / are + 动词 ing 构成，表示此刻正在进行的动作。','They ___ cooking now.','are','is','do'],
['昨天与明天','过去时与未来计划','visit|/ˈvɪzɪt/|拜访|We visited a friend yesterday.','yesterday|/ˈjestədeɪ/|昨天|It rained yesterday.','tomorrow|/təˈmɒrəʊ/|明天|I will call you tomorrow.','规则动词过去式通常加 ed；计划可以用 be going to + 动词原形表达。时间词帮助判断时态。','We ___ a friend yesterday.','visited','visit','visiting']];
let courses=seeds.map((s,i)=>({id:'original-'+i,title:s[0],description:s[1],words:s.slice(2,5).map(v=>{let [word,ipa,meaning,example]=v.split('|');return{word,ipa,meaning,example}}),grammar:s[5],question:s[6],answer:s[7],options:s.slice(7)}));
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let saved={};try{saved=JSON.parse(localStorage.getItem('typelearn-progress')||'{}');if(!saved||typeof saved!=='object')saved={};let imported=JSON.parse(localStorage.getItem('typelearn-imports')||'[]');if(Array.isArray(imported))courses.push(...imported.filter(valid))}catch{}
try{const overrides=JSON.parse(localStorage.getItem('typelearn-course-overrides')||'{}');courses=courses.map(c=>valid(overrides[c.id])?overrides[c.id]:c)}catch{}
let preferences={auto:true,sound:true,showMeaning:false};try{Object.assign(preferences,JSON.parse(localStorage.getItem('typelearn-settings')||'{}'))}catch{}
let answered=new Set(), answerShown=false, clockTimer, reviewMode=false;
let priorTypingSession=null;
let pausedAt=0, pendingPauseEnter=false;
let waitForTypingStart=false,typedCharacters=0,correctCharacters=0,lastTypedValue='';
function clearTypingCounts(){typedCharacters=0;correctCharacters=0;lastTypedValue=''}
function typingMetrics(){
 const seconds=elapsed();
 return {
  'practice-clock':clockText(),
  'practice-input-count':typedCharacters,
  'practice-wpm':seconds?Math.round(correctCharacters*12/seconds):0,
  'practice-correct-count':correctCharacters,
  'practice-accuracy':typedCharacters?Math.round(100*correctCharacters/typedCharacters)+'%':'—'
 };
}
function refreshTypingMetrics(){
 for(const [id,value] of Object.entries(typingMetrics())){
  const element=$('#'+id);
  if(element)element.textContent=value;
 }
}
function speakCurrent(repeat=priorTypingSession?Math.max(2,Pronunciation.getRepeat()):Pronunciation.getRepeat()){
 if(!order[index])return;
 if(!priorTypingSession&&!reviewMode&&window.SourceVoice?.enabled())SourceVoice.speak(order[index].word,courses[current],$('#feedback'),repeat);
 else Pronunciation.speak(order[index].word,$('#feedback'),{repeat});
}
function elapsed(){return started?Math.max(0,Math.floor(((pausedAt||Date.now())-started)/1000)):0}
function clockText(){const seconds=elapsed();return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':')}
function startClock(){
 window.clearInterval?.(clockTimer);
 clockTimer=window.setInterval?.(()=>{
  const clock=$('#practice-clock');
  if(!clock){window.clearInterval?.(clockTimer);return}
  refreshTypingMetrics();
 },1000);
}
const practiceSettingIcons={auto:'auto',sound:'music',showMeaning:'translate'};
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-setting]');
 if(!button)return;
 const key=button.dataset.setting;
 if(!Object.hasOwn(practiceSettingIcons,key))return;
 const enabled=preferences[key]=!preferences[key];
 const label=UiIcons.setting(key,enabled);
 button.setAttribute('aria-pressed',String(enabled));
 button.setAttribute('aria-label',label);
 if(key!=='auto')button.title=label;
 if(key==='showMeaning')button.closest('.practice').dataset.showMeaning=String(enabled);
 if(key==='auto'){
  const trigger=$('#auto-voice-menu');
  if(trigger)trigger.dataset.auto=String(enabled);
  if(enabled&&started)speakCurrent();
  else{window.SourceVoice?.stop();Pronunciation.cancel()}
 }
 try{localStorage.setItem('typelearn-settings',JSON.stringify(preferences))}catch{}
});

let lastTypingErrors=0;
let current=0,tab='type',index=0,errors=0,started=0,order=[],locked=false;function valid(c){return c&&typeof c.id==='string'&&typeof c.title==='string'&&typeof c.description==='string'&&Array.isArray(c.words)&&c.words.length>=0&&c.words.length<=500&&c.words.every(w=>['word','ipa','meaning','example'].every(k=>typeof w[k]==='string')&&/^[a-zA-Z][a-zA-Z0-9 .&’'\-]*$/.test(w.word))&&['grammar','question','answer'].every(k=>typeof c[k]==='string')&&Array.isArray(c.options)&&(c.options.length===0||c.options.length>=2&&c.options.every(v=>typeof v==='string')&&c.options.includes(c.answer)&&!!c.question.trim())}
function persist(){try{localStorage.setItem('typelearn-progress',JSON.stringify(saved))}catch{alert('浏览器存储不可用，学习进度未能保存。')}}
function shell(){let c=courses[current];$('#courses').innerHTML=courses.map((x,i)=>(typeof CourseCategories!=='undefined'&&!CourseCategories.matches(x.id))?'':`<div class="course-item"><button class="${i===current?'active':''}" data-course="${i}">${String(i+1).padStart(2,'0')} · ${esc(x.title)} ${saved[x.id]?.complete?'✓':''}</button></div>`).join('');$('#title').textContent='';$('#total').textContent=`已完成 ${courses.filter(c=>saved[c.id]?.complete).length} / ${courses.length} 课程`;document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.hidden=!practiceTabVisible(c,b.dataset.tab)})}
function moduleVisible(course,key){
 return key==='readingWords'?course?.modules?.readingWords===true:course?.modules?.[key]!==false;
}
function practiceTabVisible(course,mode){
 if(mode==='type')return ['words','phrases','sentences'].some(key=>moduleVisible(course,key));
 return moduleVisible(course,mode);
}
function courseTypingItems(course){
 const sentences=moduleVisible(course,'sentences');
 const words=moduleVisible(course,'words')?course.words.flatMap(word=>{
  const pair=CourseBuilder.splitExample(word.example,word.exampleZh);
  return sentences&&pair.example?[word,{word:pair.example,ipa:'',meaning:pair.exampleZh||'例句练习',sentence:true}]:[word];
 }):[];
 const phrases=moduleVisible(course,'phrases')?course.phrases||[]:[];
 return words.concat(phrases,sentences?course.sentences||[]:[]).filter(item=>item.word.trim()).map(item=>({...item,word:item.word.trim()}));
}
function render(){priorTypingSession=null;reviewMode=false;Pronunciation.cancel();window.SourceVoice?.stop();shell();locked=false;let c=courses[current];if(!practiceTabVisible(c,tab)){$('#content').innerHTML='<article class="card">本课程未显示此练习模块。</article>';return}if(tab==='type'){index=0;errors=0;started=waitForTypingStart?0:Date.now();clearTypingCounts();answered=new Set();order=courseTypingItems(c);practice()}else if(tab==='words'){$('#content').innerHTML=c.words.map(w=>`<article class="card vocab-card"><div class="bilingual-row vocab-prompt"><div><span class="eyebrow">中文</span><h3>${esc(w.meaning)}</h3></div><div class="answer-column"><label><span class="eyebrow">ENGLISH</span><input class="vocab-answer" data-recall="${esc(w.word)}" aria-label="${esc(w.meaning)}的英文" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="输入英文" title="按 Enter 检查答案"></label><p class="feedback" role="status"></p></div></div><div class="word-extension" hidden><span class="eyebrow">拓展练习</span><p class="phonetic">${esc(w.word)} ${esc(w.ipa)}</p><div class="bilingual-row"><p>${esc(CourseBuilder.splitExample(w.example,w.exampleZh).example)}</p>${CourseBuilder.splitExample(w.example,w.exampleZh).exampleZh?`<p>${esc(CourseBuilder.splitExample(w.example,w.exampleZh).exampleZh)}</p>`:''}</div><p>用这个词写一个关于自己的句子，再改写成否定句或疑问句。</p><form class="vocab-grammar"><label>我的拓展句<textarea name="sentence" rows="2" placeholder="写下你的原创句子"></textarea></label><button type="submit">提交检查</button><div class="grammar-feedback" role="status"></div></form></div></article>`).join('')}else{renderGrammar(c)}}
async function showGrammarFeedback(input,output,words){
 const submitted=input.value;
 const pending=document.createElement('div');
 pending.textContent='正在检查…';
 output.dataset.result='';
 output.replaceChildren(pending);
 input.oninput=()=>output.replaceChildren();
 const dictionary=await LanguageItems.pronunciationDictionary();
 if(!pending.isConnected||input.value!==submitted)return;
 const result=LearningFeedback.writing(submitted,words,dictionary);
 const message=document.createElement('div');
 message.className='grammar-message';
 message.textContent=result.comment;
 output.dataset.result=result.issues.length?'error':result.hasEnglish?'ok':'empty';
 output.replaceChildren(message);
 for(const issue of result.issues){
  const button=document.createElement('button');
  button.type='button';
  button.className='writing-issue';
  button.textContent=`第 ${issue.start+1} 字符 · ${issue.text} → ${issue.suggestion}。 ${issue.reason}`;
  button.onclick=()=>{
   input.focus();
   if(input.value===submitted)input.setSelectionRange(issue.start,issue.end);
  };
  output.append(button);
 }
}
document.addEventListener('submit',event=>{
 const form=event.target;
 if(!form.matches('.vocab-grammar'))return;
 event.preventDefault();
 showGrammarFeedback(form.elements.namedItem('sentence'),form.querySelector('.grammar-feedback'),courses[current].words);
});
function settingIcon(key){
 const icon=practiceSettingIcons[key];
 const help=UiIcons.setting(key,preferences[key]);
 return `<button class="icon-button" data-setting="${key}" aria-pressed="${preferences[key]}" aria-label="${help}" ${key==='auto'?'':`title="${help}"`}>${UiIcons.svg(icon)}</button>`;
}
function startReview(){
 priorTypingSession=null;
 reviewMode=true;
 Pronunciation.cancel();
 index=0;errors=0;started=Date.now();clearTypingCounts();answered=new Set();locked=false;
 order=ReviewBook.list().map(item=>({...item,meaning:item.meaning||'释义待补充'}));
 practice();
}
function typingKind(item){
 return item.sentence?'sentence':item.type||LanguageItems.type(item.word);
}
function dictationItems(){
 return order.filter(item=>typingKind(item)!=='sentence');
}
function toggleDictation(){
 const typed=$('#typing')?.value||'';
 window.SourceVoice?.stop();
 Pronunciation.cancel();
 if(priorTypingSession){
  const previous=priorTypingSession;
  priorTypingSession=null;
  ({order,index,errors,answered}=previous);
  started=previous.elapsed===null?0:Date.now()-previous.elapsed;
  ({typedCharacters,correctCharacters}=previous);
  locked=false;
  practice();
  const input=$('#typing');
  input.value=previous.typed;
  lastTypedValue=previous.typed;
  input.dispatchEvent(new Event('input',{bubbles:true}));
  if(previous.answerShown){
   answerShown=true;
   showItemAnalysis(order[index],previous.typed,true);
  }
  return;
 }
 const items=dictationItems();
 if(!items.length)return;
 priorTypingSession={order,index,errors,answered,elapsed:started?(pausedAt||Date.now())-started:null,typed,answerShown,typedCharacters,correctCharacters};
 order=items;
 index=0;
 errors=0;
 answered=new Set();
 if(started)started=Date.now();
 clearTypingCounts();
 practice();
}
function practiceToolbar(dictation){
 return `<div class="practice-bar">
   ${window.typingBackLink?.()||''}
   <div class="practice-options">
    ${window.typingCourseSelectors?.()||''}
    ${settingIcon('showMeaning')}
    ${dictation?'':`<button type="button" id="show-answer" class="icon-button" aria-label="答案显示" title="答案显示" aria-expanded="false" aria-controls="practice-answer">${UiIcons.svg('openBook')}</button>`}
    <button type="button" id="dictation-mode" class="icon-button" aria-label="听写模式" title="听写模式" aria-pressed="${dictation}" ${!dictation&&!dictationItems().length?'disabled':''}>${UiIcons.svg('headphones')}</button>
    <div class="speech-control" id="repeat-control">
     <button class="icon-button" id="auto-voice-menu" data-auto="${preferences.auto}" aria-label="自动朗读与重复次数" aria-expanded="false">${UiIcons.svg('auto')}</button>
     <div id="repeat-menu" class="pronunciation-options speech-popover" hidden>
      <div class="repeat-options"><button data-repeat-step="-1" aria-label="减少重复次数">−</button><output id="speech-repeat">×${Pronunciation.getRepeat()}</output><button data-repeat-step="1" aria-label="增加重复次数">＋</button></div>
      <div class="auto-switch">${settingIcon('auto')}</div>
     </div>
    </div>
    <div class="speech-control" id="voice-control">
     <button id="speak" class="icon-button" aria-label="声音列表" aria-expanded="false" title="声音列表">${UiIcons.svg('sound')}</button>
     <div class="pronunciation-options speech-popover" id="pronunciation-menu" hidden>${[['en-GB','英音'],['en-US','美音']].flatMap(([locale,label])=>[['male','男声'],['female','女声']].map(([gender,voice])=>`<button data-accent="${locale}" data-gender="${gender}" aria-pressed="${(reviewMode||!window.SourceVoice?.enabled())&&Pronunciation.getAccent()===locale&&Pronunciation.getGender()===gender}">${label} · ${voice}</button>`)).join('')}${reviewMode||dictation?'':`<button data-source-voice aria-pressed="${!!window.SourceVoice?.enabled()}">原音回放</button>`}</div>
    </div>
    ${settingIcon('sound')}
    <button type="button" id="practice-start" class="practice-start">${started?'暂停':'开始'}</button>
   </div>
 </div>`;
}
function typingStats(){
 const metrics=typingMetrics();
 return `
  <section class="typing-stats" aria-label="练习统计">
   <div class="typing-progress"><progress class="practice-progress" aria-label="已答对题目" value="${answered.size}" max="${order.length}"></progress><span>${answered.size} / ${order.length}</span></div>
   <dl>${[['practice-clock','时间'],['practice-input-count','输入次数'],['practice-wpm','WPM'],['practice-correct-count','正确数'],['practice-accuracy','正确率']].map(([id,label])=>`<div><dt>${label}</dt><dd id="${id}">${metrics[id]}</dd></div>`).join('')}</dl>
  </section>`;
}
function practice(){
 lastTypingErrors=0;
 lastTypedValue='';
 answerShown=false;
 pausedAt=0;
 pendingPauseEnter=false;
 if(!order.length){$('#content').innerHTML='<article class="card practice">'+(window.typingCourseSelectors?.()||'')+'<p>这个分类还没有可练习的课程。</p></article>';return}
 const item=order[index];
 const dictation=Boolean(priorTypingSession);
 $('#content').innerHTML=`<article class="card practice typing-workspace" data-show-meaning="${preferences.showMeaning}">
  ${practiceToolbar(dictation)}
  <div class="practice-input-row">
   <button class="icon-button round-action" data-practice-step="-1" aria-label="上一题" title="上一题" ${index===0?'disabled':''}>${UiIcons.svg('back')}</button>
   <div class="typing-entry-row">
   <div class="slot-input${dictation?' dictation-input':''}">
    <div id="practice-answer" class="answer-popover word-analysis word-analysis--multiword" role="region" aria-label="当前答案" hidden></div>
    ${dictation?'':`<div id="typing-slots" class="typing-slots" aria-hidden="true">${TypingEffects.slots(item.word)}</div>`}
    <input id="typing" class="typing" ${started?'':'disabled'} autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="输入当前英文，按 Enter 提交" ${dictation?'placeholder="听音后输入英文"':''}>
   </div>
   <button type="button" class="icon-button typing-pronounce" id="dictation-replay" title="朗读当前题" aria-label="朗读当前题">${UiIcons.svg('sound')}</button>
   </div>
   <div class="typing-prompt-details">
    ${!dictation&&item.ipa?`<p class="typing-ipa" lang="en">${esc(item.ipa)}</p>`:''}
    ${hasTranslation(item)?`<p class="practice-translation" lang="zh-CN">${esc(item.meaning)}</p>`:''}
   </div>
   <button class="icon-button round-action" data-practice-step="1" aria-label="下一题" title="下一题" ${index===order.length-1?'disabled':''}>${UiIcons.svg('forward')}</button>
   <button type="button" id="resume-typing" hidden>按任意键继续</button>
  </div>
  <p class="feedback" id="feedback" role="status"></p>
  <p class="hint">按 Enter 提交 · 区分大小写与空格 · 忽略标点</p>
  ${typingStats()}

 </article>`;
 if(started){
  $('#typing').focus();
  startClock();
  if(dictation||preferences.auto)speakCurrent();
 }
}
function hasTranslation(item){
 return item.meaning&&!['释义待补充','例句练习'].includes(item.meaning);
}
function renderItemAnalysis(panel,item,result){
 const kind=typingKind(item);
 const multiword=kind!=='word';
 const analysis=LanguageItems.analyze(item.word,kind,[item,...courses.flatMap(course=>course.words)]);
 const translation=multiword&&hasTranslation(item)?item.meaning:'';
 const tokens=analysis.tokens.length?analysis.tokens:[{token:item.word,offset:0,ipa:item.ipa,meaning:item.meaning}];
 function card(token,wrong){
  const state=!result?'preview':wrong?'bad':'good';
  const meaning=token.meaning&&token.meaning!=='释义待补充'?token.meaning:'';
  const role=token.role||(multiword&&token.expansion?'缩写':'');
  const topLabel=result?(token.pos||(!multiword&&!role?'词性待确认':'')):'';
  const badge=[role,topLabel].filter(Boolean).join(' · ');
  return `<div class="analysis-item"><small class="analysis-role"><span>${esc(badge)}</span></small>
   <article class="analysis-token analysis-token--${state}" ${result?`aria-label="${esc(token.token)} · ${wrong?'有误':'正确'}"`:''}>
    <span class="phonetic">${esc(token.ipa||'')}</span><strong>${esc(token.token)}</strong>
    <span class="token-meaning">${esc(meaning)}</span>
    ${!result?`<span class="analysis-pos">${esc(token.pos||'')}</span>`:''}
    ${token.expansion?`<span>= ${esc(token.expansion)}</span>`:''}
   </article></div>`;
 }
 panel.innerHTML=`${!result&&multiword&&item.ipa?`<p class="phonetic answer-phrase-ipa">${esc(item.ipa)}</p>`:''}
  <div class="analysis-tokens">${tokens.map(token=>card(token,result?.errors.some(word=>token.offset>=word.start&&token.offset<word.end))).join('')}
  ${result?.extras.map(token=>card({token,role:'多输'},true)).join('')||''}</div>
  ${translation?`<p class="analysis-translation">${esc(translation)}</p>`:''}
  ${result&&analysis.note?`<p class="hint">${esc(analysis.note)}</p>`:''}`;
 if(multiword||!result){
  const phonetics=panel.querySelectorAll('.analysis-token .phonetic');
  tokens.forEach((token,index)=>{
   if(!token.ipa)LanguageItems.lookupIPA(token.token).then(ipa=>{
    if(ipa&&panel.isConnected)phonetics[index].textContent=ipa;
   });
  });
 }
}
// Preserve the original token layout and live IPA updates inside a scalable SVG.
function fitAnswerImage(panel){
 if(panel.firstElementChild?.tagName==='svg')return;
 const ns='http://www.w3.org/2000/svg';
 const image=document.createElementNS(ns,'svg');
 const box=document.createElementNS(ns,'foreignObject');
 const content=document.createElement('div');
 content.className='answer-art';
 content.append(...panel.childNodes);
 box.append(content);
 image.append(box);
 image.setAttribute('role','img');
 image.setAttribute('preserveAspectRatio','xMidYMid meet');
 panel.append(image);
 const width=content.querySelectorAll('.analysis-item').length>1?840:390;
 box.setAttribute('width',width);
 box.setAttribute('height',1);
 function resize(){
  const height=content.offsetHeight+4;
  box.setAttribute('height',height);
  image.setAttribute('viewBox',`0 0 ${width} ${height}`);
  image.setAttribute('aria-label',content.textContent.trim());
 }
 resize();
 new ResizeObserver(resize).observe(content);
}
function showItemAnalysis(item,submitted,correct){
 toggleAnswer(false);
 const input=$('#typing'),slot=input.closest('.slot-input');
 if(correct){input.readOnly=true;slot.closest('.practice-input-row').classList.add('has-submitted-answer')}
 document.querySelector('.submitted-analysis')?.remove();
 const panel=document.createElement('section');
 panel.className='word-analysis submitted-analysis'+(typingKind(item)==='word'?'':' word-analysis--multiword');
 panel.tabIndex=-1;
 panel.setAttribute('aria-label','提交后的词句分析');
 renderItemAnalysis(panel,item,correct?{errors:[],extras:[]}:TypingEffects.submittedWords(item.word,submitted));
 const hint=document.createElement('p');
 hint.className='hint';
 hint.textContent=correct?(answered.size===order.length?'按 Enter 查看结果':'按 Enter 进入下一题'):'修改后按 Enter 重新提交';
 panel.append(hint);
 if(correct){slot.after(panel);fitAnswerImage(panel);panel.focus({preventScroll:true})}
 else{slot.closest('.practice-input-row').after(panel);input.focus({preventScroll:true})}
}
function toggleAnswer(open,submitted){
 const panel=$('#practice-answer'),button=$('#show-answer');
 if(!panel)return;
 const show=open??panel.hidden;
 if(show&&answerShown)return;
 if(show&&(submitted!==undefined||!panel.hasChildNodes())){
  const content=document.createElement('div');
  content.className='answer-popover-content';
  panel.replaceChildren(content);
  const item=order[index];
  renderItemAnalysis(content,item,submitted===undefined?null:TypingEffects.submittedWords(item.word,submitted));
 }
 panel.hidden=!show;
 if(show)fitAnswerImage(panel);
 button?.setAttribute('aria-expanded',String(show));
}
function activeTypingInput(){
 return !started||locked||$('#practice-page').hidden||document.querySelector('dialog[open]')?null:$('#typing');
}
function pauseTyping(){
 if(pausedAt||!activeTypingInput())return;
 pausedAt=Date.now();
 pendingPauseEnter=false;
 const resume=$('#resume-typing');
 $('#practice-start').textContent='继续';
 resume.hidden=false;
 resume.closest('.practice-input-row').classList.add('typing-paused');
}
function resumeTyping(){
 const input=activeTypingInput();
 if(!input)return;
 if(pausedAt){
  started+=Date.now()-pausedAt;
  pausedAt=0;
  $('#practice-start').textContent='暂停';
  const resume=$('#resume-typing');
  resume.hidden=true;
  resume.closest('.practice-input-row').classList.remove('typing-paused');
 }
 (answerShown&&!priorTypingSession?$('.submitted-analysis'):input)?.focus({preventScroll:true});
}
function continuePractice(){
 if(answered.size===order.length){
  locked=true;
  window.clearInterval?.(clockTimer);
  const course=courses[current],seconds=elapsed();
  if(!reviewMode&&!priorTypingSession){saved[course.id]={...saved[course.id],complete:true,errors,seconds,date:new Date().toISOString()};persist();shell();}
  $('#content').innerHTML=`<article class="card practice"><h2>${priorTypingSession?'本轮听写完成':reviewMode?'本轮复习完成':'本课练习完成'} ✓</h2>${typingStats()}<p>错误提交 ${errors} 次</p><button id="again">再练一次</button>${priorTypingSession?' <button id="dictation-mode">返回跟打</button>':''}</article>`;
  return;
 }
 index=index+1<order.length?index+1:order.findIndex((_,i)=>!answered.has(i));
 practice();
}
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.course!==undefined){current=+b.dataset.course;render()}if(b.dataset.tab){tab=b.dataset.tab;render()}if(b.dataset.sourceVoice!==undefined){SourceVoice.set(true);toggleSpeechMenu('pronunciation-menu','speak',false);speakCurrent()}
if(b.dataset.accent){window.SourceVoice?.set(false);Pronunciation.setVoice(b.dataset.accent,b.dataset.gender);toggleSpeechMenu('pronunciation-menu','speak',false);document.querySelectorAll('[data-accent]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.accent===Pronunciation.getAccent()&&el.dataset.gender===Pronunciation.getGender())));speakCurrent()}
if(b.id==='practice-start'){
 if(!started){started=Date.now();practice()}
 else if(pausedAt)resumeTyping();
 else pauseTyping();
}
if(b.id==='show-answer')toggleAnswer();
if(b.id==='dictation-mode')toggleDictation();
if(b.id==='dictation-replay')speakCurrent(priorTypingSession?undefined:1);
if(b.id==='speak')toggleSpeechMenu('pronunciation-menu','speak');
if(b.id==='auto-voice-menu')toggleSpeechMenu('repeat-menu','auto-voice-menu');
if(b.dataset.repeatStep){Pronunciation.setRepeat(Pronunciation.getRepeat()+Number(b.dataset.repeatStep));$('#speech-repeat').textContent='×'+Pronunciation.getRepeat()}
if(b.dataset.practiceStep){const next=index+Number(b.dataset.practiceStep);if(next>=0&&next<order.length){index=next;Pronunciation.cancel();window.SourceVoice?.stop();practice()}}

if(b.dataset.answer)gradeGrammar(courses[current],b.dataset.answer);if(b.id==='again'){if(priorTypingSession){index=errors=0;answered=new Set();started=Date.now();clearTypingCounts();locked=false;practice()}else if(reviewMode)startReview();else render()}});
document.addEventListener('input',event=>{
 const input=event.target;
 if(input.id!=='typing')return;
 if(!event.isComposing&&started&&!pausedAt&&!answerShown){
  const counts=TypingEffects.inputCounts(order[index].word,lastTypedValue,input.value);
  typedCharacters+=counts.entered;
  correctCharacters+=counts.correct;
  refreshTypingMetrics();
 }
 lastTypedValue=input.value;
 pendingPauseEnter=false;
 toggleAnswer(false);
 if(priorTypingSession)return;
 $('#typing-slots').innerHTML=TypingEffects.slots(order[index].word,input.value,input.selectionStart??input.value.length);
 const mistakes=TypingEffects.errorCount(order[index].word,input.value);
 if(preferences.sound&&!event.isComposing&&mistakes>lastTypingErrors)TypingEffects.errorSound();
 lastTypingErrors=mistakes;
});
function submitTyping(input){
 const item=order[index];
 if(!TypingEffects.matches(input.value,item.word)){
  if(preferences.sound)TypingEffects.errorSound();
  errors++;
  if(input.value.trim())window.ReviewBook?.record(item,'mistake');
  $('#feedback').textContent=priorTypingSession?'查看答案，修改后按 Enter 重新提交。':'红色标出拼写、大小写或空格有误的词。';
  if(priorTypingSession)toggleAnswer(true,input.value);
  else showItemAnalysis(item,input.value,false);
  return;
 }
 answered.add(index);
 answerShown=true;
 $('.practice-progress').value=answered.size;
 $('.typing-progress span').textContent=answered.size+' / '+order.length;
 if(priorTypingSession){
  toggleAnswer(false);
  input.readOnly=true;
  $('#feedback').textContent=answered.size===order.length?'正确 · 按 Enter 查看结果':'正确 · 按 Enter 进入下一题';
 }else showItemAnalysis(item,input.value,true);
}
document.addEventListener('keydown',event=>{
 if(event.isComposing||event.repeat)return;
 if(event.key!=='Enter'){
  pendingPauseEnter=false;
  return;
 }
 const input=event.target;
 if(input.dataset.recall){
  const card=input.closest('article');
  const ok=input.value.trim().toLowerCase()===input.dataset.recall.toLowerCase();
  card.querySelector('.feedback').textContent=ok?'✓ 正确':'检查拼写后，再按 Enter';
  if(!ok&&input.value.trim()){
   const item=courses[current].words.find(word=>word.word===input.dataset.recall);
   window.ReviewBook?.record(item,'mistake');
  }
  if(ok){card.querySelector('.word-extension').hidden=false;card.classList.add('unlocked')}
  return;
 }
 const onTyping=input.id==='typing'||input.closest('.submitted-analysis');
 if(!onTyping||locked||!started)return;
 event.preventDefault();
 if(answerShown){
  continuePractice();
  return;
 }
 const typed=TypingEffects.normalize(input.value).trimEnd();
 const expected=TypingEffects.normalize(order[index].word).trimEnd();
 if(!typed||typed.length<expected.length){
  if(pendingPauseEnter)pauseTyping();
  else pendingPauseEnter=true;
  return;
 }
 pendingPauseEnter=false;
 submitTyping(input);
});
document.addEventListener('keydown',event=>{
 if(!pausedAt||!activeTypingInput()||event.target?.id==='practice-start'||event.isComposing||event.repeat)return;
 if(event.target?.closest?.('button,a,select,textarea')&&event.target.id!=='resume-typing')return;
 if(event.metaKey||event.ctrlKey||event.altKey||['Shift','Control','Alt','Meta','Tab'].includes(event.key))return;
 event.preventDefault();
 event.stopImmediatePropagation();
 resumeTyping();
},true);
document.addEventListener('click',event=>{
 if(event.target.closest('#resume-typing')){
  resumeTyping();
  return;
 }
 if(event.target.closest('button,a,summary,input,textarea,select,label,[contenteditable],[role="button"],dialog,.word-analysis'))return;
 if(window.getSelection?.()?.isCollapsed===false)return;
 resumeTyping();
});
render();

const speechMenus=[['pronunciation-menu','speak','voice-control'],['repeat-menu','auto-voice-menu','repeat-control']];
function toggleSpeechMenu(id,buttonId,open){
 const menu=$('#'+id),button=$('#'+buttonId);
 if(!menu||!button)return;
 const show=open??menu.hidden;
 menu.hidden=!show;
 button.setAttribute('aria-expanded',String(show));
}
document.addEventListener('click',event=>{
 if(!event.target.closest('#practice-answer,#show-answer,[data-setting=showMeaning]'))toggleAnswer(false);
 for(const [id,buttonId,container] of speechMenus){
  const control=$('#'+container);
  if(control?.contains&&!control.contains(event.target))toggleSpeechMenu(id,buttonId,false);
 }
});
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 toggleAnswer(false);
 for(const [id,buttonId] of speechMenus)toggleSpeechMenu(id,buttonId,false);
});
document.addEventListener('dblclick',event=>{
 const primary=event.target.closest('.word-analysis');
 if(!primary||!order[index]||$('#practice-page').hidden)return;
 if(window.ReviewBook?.record(order[index],'collected')){
  $('#feedback').textContent='已加入复习本';
  event.preventDefault();
 }
});

for(const eventName of ['click','keyup','select'])document.addEventListener(eventName,e=>{if(e.target.id==='typing'&&$('#typing-slots'))$('#typing-slots').innerHTML=TypingEffects.slots(order[index].word,e.target.value,e.target.selectionStart??e.target.value.length)});

document.addEventListener('pointerdown',e=>{if(e.target.id==='typing'&&preferences.sound)TypingEffects.prepare()});
document.addEventListener('keydown',e=>{if(e.target.id==='typing'&&preferences.sound&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&(e.key.length===1||e.key==='Backspace'||e.key==='Enter'))TypingEffects.clickSound()});

document.addEventListener('keydown',e=>{if(e.code!=='Space'&&e.key!==' ')return;if(e.isComposing||e.repeat||e.ctrlKey||e.metaKey||!e.altKey||!document.querySelector('#typing'))return;const editing=e.target.closest('input,textarea,[contenteditable="true"],button,summary,select');if(editing&&e.target.id!=='typing')return;e.preventDefault();speakCurrent()});
