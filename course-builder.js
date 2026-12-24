/* Browser-local, deterministic course drafting. No text is sent to a server. */
(function(root){
const rules=[
 {title:'be 动词',pattern:/\b(am|is|are)\b/i,grammar:'I 与 am 搭配，he / she / it 与 is 搭配，you / we / they 与 are 搭配。拓展：将肯定句改写成否定句，在 be 后加 not。',question:'My new notebook ___ blue.',answer:'is',options:['is','am','are']},
 {title:'现在进行时',pattern:/\b(am|is|are)\s+\w+ing\b/i,grammar:'现在进行时用 am / is / are + 动词 ing 表示正在发生的动作。拓展：用这个结构描述身边正在进行的两件事。',question:'The children ___ drawing now.',answer:'are',options:['are','is','am']},
 {title:'一般过去时',pattern:/\b(yesterday|last week|\w+ed)\b/i,grammar:'一般过去时描述过去发生的动作。规则动词通常加 ed，也有不规则形式。拓展：用 yesterday 写一个肯定句，再用 did not + 动词原形改写为否定句。',question:'Yesterday, we ___ the windows.',answer:'cleaned',options:['cleaned','clean','cleaning']},
 {title:'未来计划',pattern:/\b(will|going to|tomorrow)\b/i,grammar:'will + 动词原形可以表达将来的动作；be going to + 动词原形常用于计划。拓展：写出明天准备做的两件事。',question:'We will ___ a new game tomorrow.',answer:'play',options:['play','plays','played']},
 {title:'冠词',pattern:/\b(a|an|the)\b/i,grammar:'a 和 an 用于非特指的单数可数名词，按其后单词的起始音素选择。the 常用于双方已知的事物。拓展：在身边寻找三个物品，分别用 a 或 an 描述。',question:'There is ___ apple in the box.',answer:'an',options:['an','a','two']}
];
// Vocabulary lists often extract one PDF item per glyph, including inside IPA.
function vocabularyRows(text){
 const rows=new Map(), prose=[];
 const headword="[A-Za-z]+(?:['-][A-Za-z]+)*";
 const rowPattern=new RegExp("^\\s*(?:\\d+[.)、]\\s*)?("+headword+"(?:[ \\t]+"+headword+")*)\\s*(?:\\[([^\\]\\n]+)\\]|/([^/\\n]+)/)\\s*(.*)$");
 for(const line of text.split('\n')){
  const match=line.match(rowPattern);
  if(!match){prose.push(line);continue}
  const [ , head, brackets, slashes, tail]=match;
  const symbols=(brackets||slashes).replace(/\s+/g,'').replace(/[‘’']/g,'ˈ');
  if(!/^[a-zæ-ʯɡˈˌːˑ:.·()̩̯̃-]{1,100}$/iu.test(symbols)){prose.push(line);continue}
  const parts=head.split(/\s+/);
  const word=(parts.every(part=>part.length===1)?parts.join(''):head.replace(/\s+/g,' ')).toLowerCase();
  const meaning=/\p{Script=Han}/u.test(tail)?tail.trim():'';
  const existing=rows.get(word);
  if(existing){existing.count++;if(!existing.meaning)existing.meaning=meaning;continue}
  rows.set(word,{word,ipa:'/'+symbols+'/',meaning,example:'',count:1});
 }
 return {rows,prose:prose.join('\n')};
}
function draft(text,known=[]){
 const cleaned=text.replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/【/g,'[').replace(/】/g,']');
 const {rows,prose}=vocabularyRows(cleaned);
 const normalized=prose.replace(/[’‘]/g,"'").replace(/\r/g,'').replace(/([A-Za-z])-\n([A-Za-z])/g,'$1$2');
 const sentences=(normalized.match(/[^.!?\n]+[.!?]?/g)||[]).map(s=>s.trim()).filter(s=>/[A-Za-z]/.test(s));
 const tokens=normalized.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g)||[];
 const counts=new Map();for(const t of tokens){let word=t.toLowerCase();if(word.length>1&&word.length<30)counts.set(word,(counts.get(word)||0)+1)}
 const words=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([word,count])=>{let entry=known.find(w=>w.word.toLowerCase()===word);return {word,ipa:entry?.ipa||'',meaning:entry?.meaning||'',example:sentences.find(s=>new RegExp('\\b'+word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i').test(s)&&s.length<=220)||'',count}});
 const extracted=[...rows.values()].slice(0,500).map(row=>({...row,meaning:row.meaning||known.find(w=>w.word.toLowerCase()===row.word)?.meaning||''}));
 let rule=rules.findIndex(r=>r.pattern.test(normalized));if(rules[1].pattern.test(normalized))rule=1;
 return {words:extracted.length?[...extracted,...words.filter(w=>!rows.has(w.word)&&w.example.split(/\s+/).length>=3)].slice(0,500):words,ipaCount:extracted.length,rule:Math.max(0,rule),matched:rule!==-1};
}
function splitExample(example,translation=''){
 const text=String(example||'').replace(/[’‘]/g,"'");
 const chinese=(text.match(/[\u3400-\u9fff][\u3400-\u9fff\s，。！？、：；“”]*/g)||[]).join(' ').trim();
 const english=text.replace(/[\u3400-\u9fff]+/g,' ').replace(/[，。！？、：；“”]/g,' ').replace(/\s+/g,' ').trim();
 return {example:english,exampleZh:typeof translation==='string'&&translation.trim()?translation.trim():chinese};
}
root.CourseBuilder={draft,rules,splitExample};
})(typeof window==='undefined'?globalThis:window);
