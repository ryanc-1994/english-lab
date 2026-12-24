let grammarChoices={};
try{grammarChoices=JSON.parse(localStorage.getItem('typelearn-grammar-topics')||'{}')||{}}catch{}
function grammarTopic(c){return grammarChoices[c.id]??'course'}
const grammarVariants=[
 [{question:'My sister ___ a designer.',answer:'is',options:['is','am','are']},{question:'I ___ ready for the lesson.',answer:'am',options:['am','is','are']}],
 [{question:'Look! The cat ___ sleeping on the chair.',answer:'is',options:['is','are','am']},{question:'We are ___ lunch right now.',answer:'cooking',options:['cooking','cook','cooked']}],
 [{question:'Last night, Sam ___ his room.',answer:'cleaned',options:['cleaned','cleans','clean']},{question:'They ___ to the museum yesterday.',answer:'walked',options:['walked','walk','walking']}],
 [{question:'Mia is going to ___ a cake tomorrow.',answer:'make',options:['make','made','makes']},{question:'I will ___ you next week.',answer:'visit',options:['visit','visited','visits']}],
 [{question:'Leo has ___ umbrella in his bag.',answer:'an',options:['an','a','two']},{question:'There is ___ book on the shelf.',answer:'a',options:['a','an','three']}]
];
const grammarQuestionIndexes={};
function grammarQuestionKey(c){return c.id+':'+grammarTopic(c)}
function grammarQuestions(c){
 const selected=grammarTopic(c);
 const base=selected==='course'?null:CourseBuilder.rules[Number(selected)];
 if(base)return [base,...(grammarVariants[Number(selected)]||[])].map(row=>({...base,...row}));
 const extra=Array.isArray(c.grammarQuestions)?c.grammarQuestions:[];
 return [c,...extra.filter(row=>typeof row?.question==='string'&&typeof row.answer==='string'&&Array.isArray(row.options)&&row.options.every(option=>typeof option==='string')).map(row=>({...c,...row}))].filter(row=>row.question?.trim());
}
function getGrammar(c){
 const questions=grammarQuestions(c);
 return questions[(grammarQuestionIndexes[grammarQuestionKey(c)]||0)%questions.length]||c;
}
document.addEventListener('click',e=>{
 if(!e.target.closest('#next-grammar'))return;
 const c=courses[current],key=grammarQuestionKey(c);
 grammarQuestionIndexes[key]=((grammarQuestionIndexes[key]||0)+1)%grammarQuestions(c).length;
 renderGrammar(c);
});
function gradeGrammar(c,answer){
 const g=getGrammar(c);
 const ok=answer===g.answer;
 $('#feedback').textContent=ok?'回答正确！'+g.grammar:'再试一次：'+g.grammar;
 if(ok){
  saved[c.id]={...saved[c.id],grammar:true,grammarTopics:{...saved[c.id]?.grammarTopics,[grammarTopic(c)]:true}};
  persist();
 }
}
document.addEventListener('submit',event=>{
 if(event.target.id!=='grammar-written-answer')return;
 event.preventDefault();
 gradeGrammar(courses[current],event.target.elements.namedItem('answer').value.trim());
});
function renderGrammar(c){
 const g=getGrammar(c),total=grammarQuestions(c).length;
 const done=saved[c.id]?.grammarTopics?.[grammarTopic(c)];
 const position=total?((grammarQuestionIndexes[grammarQuestionKey(c)]||0)%total)+1:0;
 const written=g.answer&&!g.options.length;
 $('#content').innerHTML=`<article class="card"><label>语法练习主题 <select id="grammar-topic"><option value="course">本课语法</option>${CourseBuilder.rules.map((r,i)=>`<option value="${i}">${esc(r.title)}</option>`).join('')}</select></label><p class="hint">${g.options.length||written?'选择主题后阅读讲解并答题。':'可阅读讲解或切换主题。'}${done?'此主题已答对 ✓':''}</p><h3>理解规则</h3><p>${esc(g.grammar||'本课未添加语法讲解。')}</p><p class="hint">迁移练习：替换句中的主语，并观察动词是否需要改变。</p></article>${g.question?.trim()?`<article class="card"><div class="row"><p class="hint">${grammarTopic(c)==='course'?'本课练习':esc(g.title)}${total>1?` · 第 ${position} / ${total} 题`:''}</p>${total>1?'<button id="next-grammar">换一题</button>':''}</div><h3>${esc(g.question)}</h3><div class="choices">${[...g.options].sort(()=>Math.random()-.5).map(v=>`<button data-answer="${esc(v)}">${esc(v)}</button>`).join('')}</div>${written?'<form id="grammar-written-answer"><label>答案<input name="answer" required></label><button>提交答案</button></form>':''}<p class="feedback" id="feedback" role="status"></p></article>`:''}`;
 $('#grammar-topic').value=String(grammarTopic(c));
}
document.addEventListener('change',e=>{if(e.target.id!=='grammar-topic')return;const c=courses[current];const next={...grammarChoices,[c.id]:e.target.value};try{localStorage.setItem('typelearn-grammar-topics',JSON.stringify(next));grammarChoices=next;renderGrammar(c)}catch{alert('主题设置未能保存，请检查浏览器存储空间。')}});
function getCourseTrash(){try{const data=JSON.parse(localStorage.getItem('typelearn-course-trash')||'[]');return Array.isArray(data)?data.filter(item=>valid(item.course)):[]}catch{return[]}}
function showCourseNotice(message=''){const trash=getCourseTrash();$('#course-notice').innerHTML=`${esc(message)}${trash.length?`<button id="restore-course" class="icon-button round-action" aria-label="撤销删除 ${esc(trash[trash.length-1].course.title)}" title="撤销删除 ${esc(trash[trash.length-1].course.title)}">${globalThis.UiIcons?.svg("undo")||"↶"}</button>`:''}`}
function saveCourseLists(next,trash){const old=localStorage.getItem('typelearn-course-trash');localStorage.setItem('typelearn-course-trash',JSON.stringify(trash));try{localStorage.setItem('typelearn-imports',JSON.stringify(next.slice(seeds.length)))}catch(err){if(old===null)localStorage.removeItem('typelearn-course-trash');else localStorage.setItem('typelearn-course-trash',old);throw err}}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;try{if(b.dataset.deleteCourse){const i=courses.findIndex(c=>c.id===b.dataset.deleteCourse);if(i<seeds.length)return;const course=courses[i],activeId=courses[current].id,next=courses.filter(c=>c.id!==course.id);saveCourseLists(next,[...getCourseTrash(),{course,position:i}]);courses=next;current=Math.max(0,courses.findIndex(c=>c.id===activeId));render();showCourseNotice('课程已删除，可撤销。')}if(b.id==='restore-course'){const trash=getCourseTrash(),item=trash.pop();if(!item)return;if(courses.some(c=>c.id===item.course.id)){showCourseNotice('同一课程已存在，无法重复恢复。');return}const next=[...courses];const position=Math.min(Math.max(seeds.length,item.position),next.length);next.splice(position,0,item.course);saveCourseLists(next,trash);courses=next;current=position;render();showCourseNotice('课程已恢复。')}}catch{showCourseNotice('操作未完成，请检查浏览器存储空间。')}});
showCourseNotice();
