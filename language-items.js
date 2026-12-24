(function(root){
const abbreviations=/^(?:[A-Z]{2,}|[A-Za-z](?:\.[A-Za-z])+\.?|[A-Z][A-Z0-9]+)$/;
const labels={word:'词汇',phrase:'短语',sentence:'句子'};
const wordPattern=/[A-Za-z](?:\.[A-Za-z])+\.?|[A-Za-z]+(?:['’-][A-Za-z]+)*|\d+(?:\.\d+)?%?/g;
const subject=/^(?:I|you|he|she|it|we|they|this|that|there|who|what|where|when|why|how)\s/i;
const verb=/\b(?:am|is|are|was|were|be|has|have|had|does|do|did|will|can|should|must|would|could|take|need|want|go|like|work|visit|offer|make|use|help)\b/i;
function type(text){
 const tokens=text.match(wordPattern)||[];
 if(tokens.length<2||abbreviations.test(text))return 'word';
 if(/[.!?]$/.test(text.trim())||subject.test(text)&&verb.test(text)||/^(?:please\s+|let['’]s\s+|(?:do|does|is|are|can|will|could|would)\s+(?:you|I|we|they|he|she|it)\b)/i.test(text)||/^\w+['’](?:ll|re|ve|m)\s/i.test(text))return 'sentence';
 return 'phrase';
}
function clean(text){return text.replace(/[：:，,]/g,' ').replace(/\s+/g,' ').trim()}
function parse(text){
 const rows=[];
 for(const line of text.split(/\r?\n/)){
  const value=line.trim().replace(/^(?:\d+\s*[.、)）．]|[•●▪])\s*/,'');
  if(!value)continue;
  const bilingual=value.match(/^(.*?[A-Za-z].*?)\s*[:：]\s*(\p{Script=Han}.*)$/u)||value.match(/^(.*?[A-Za-z].*?)\s+(\p{Script=Han}.*)$/u);
  const head=(bilingual?.[1]||value).trim();
  const phonetic=head.match(/\s*(?:\[([^\]]+)\]|［([^］]+)］|\/([^/]+)\/)\s*$/);
  let word=(phonetic?head.slice(0,phonetic.index):head).trim();
  if(!/^[A-Za-z]/.test(word)||/\p{Script=Han}/u.test(word))continue;
  if(!bilingual&&!phonetic&&/^[A-Z\s]+$/.test(word)&&word.includes(' '))continue;
  if(phonetic&&/^(?:[A-Za-z]\s+)+[A-Za-z]$/.test(word))word=word.replace(/\s+/g,'');
  const symbols=(phonetic?.[1]||phonetic?.[2]||phonetic?.[3]||'').replace(/\s+/g,'').replace(/[‘’']/g,'ˈ');
  const kind=type(word);
  word=clean(word);
  if(!word||word.length>300)continue;
  rows.push({word,type:kind,ipa:symbols?'/'+symbols+'/':'',meaning:clean(bilingual?.[2]||''),example:'',exampleZh:'',count:1});
 }
 return rows;
}
function collect(text,known=[]){
 const rows=parse(text);
 const structured=rows.some(r=>r.meaning||r.ipa)||rows.length>1&&rows.every(r=>r.type!=='sentence');
 const source=structured?rows:rows.length?rows:(root.CourseBuilder?.draft(text,known).words||[]);
 const unique=new Map();
 for(const row of source){
  const key=row.word.toLowerCase();
  const previous=unique.get(key);
  if(previous){previous.count++;previous.ipa ||= row.ipa;previous.meaning ||= row.meaning;continue}
  const entry=known.find(w=>w.word.toLowerCase()===key);
  unique.set(key,{...row,type:row.type||type(row.word),count:row.count||1,ipa:row.ipa||entry?.ipa||'',meaning:row.meaning||entry?.meaning||''});
 }
 return [...unique.values()];
}
function decode(text,kind){
 return text.split('\n').filter(line=>line.trim()).map(line=>{
  const [word,meaning='',ipa='',example='',exampleZh='',pos='']=line.split('|').map(v=>v.trim());
  return {word,meaning:meaning||'释义待补充',ipa,example,exampleZh,...(pos?{pos}:{}),type:kind};
 });
}
const encode=rows=>rows.map(r=>[r.word,r.meaning,r.ipa,r.example,r.exampleZh||'',...(r.pos?[r.pos]:[])].join(' | ')).join('\n');
function partition(rows){
 return {words:rows.filter(r=>r.type==='word'),phrases:rows.filter(r=>r.type==='phrase'),sentences:rows.filter(r=>r.type==='sentence')};
}
let dictionaryPromise;
function pronunciationDictionary(){
 return dictionaryPromise??=fetch('ipa-dictionary.json').then(response=>{
   if(!response.ok)throw Error('Dictionary unavailable');
   return response.json();
  }).catch(()=>null);
}
async function lookupIPA(text){
 const words=text.toLowerCase().replace(/[‘’]/g,"'").match(/[a-z]+(?:'[a-z]+)*/g)||[];
 if(!words.length||words.length>12||/\d/.test(text))return '';
 try{
  const dictionary=await pronunciationDictionary();
  const sounds=words.map(word=>dictionary&&Object.hasOwn(dictionary,word)?dictionary[word]:'');
  return sounds.every(Boolean)?'/'+sounds.join(' ')+'/':'';
 }catch{return ''}
}
const contractions={"i'll":"I will","i'm":"I am","i've":"I have","we're":"we are","you're":"you are","they're":"they are","can't":"cannot","don't":"do not","doesn't":"does not","won't":"will not","it's":"it is / it has","he's":"he is / he has","she's":"she is / she has","that's":"that is / that has","didn't":"did not","we'll":"we will","you'll":"you will","they'll":"they will"};
function analyze(text,kind,known=[]){
 const matches=[...text.matchAll(wordPattern)];
 const tokens=matches.map(match=>match[0]);
 const copula=/^(?:am|is|are|was|were|be)$/i;
 const pronoun=/^(?:i|you|he|she|it|we|they|me|him|her|us|them)$/i;
 const nounPhrase=kind==='phrase'&&/^(?:a|an|the|my|your|our|their|this|that|\d)/i.test(text);
 return {label:labels[kind]||labels[type(text)],note:nounPhrase?'名词短语可在句中作主语、宾语或表语，具体角色取决于上下文。':kind==='sentence'?'卡片标注依据常见词和句型。未确定的成分可结合上下文判断。':'',tokens:tokens.map((token,index)=>{
  const key=token.toLowerCase().replace(/’/g,"'");
  const expansion=contractions[key]||({JIT:'Just-in-Time',QA:'Quality Assurance',QC:'Quality Control',SKU:'Stock Keeping Unit',KPI:'Key Performance Indicator'})[token];
  const entry=known.find(w=>w.word.toLowerCase()===key);
  let pos='',role='';
  if(entry?.pos&&kind==='word')pos=entry.pos;
  else if(expansion){pos='Abbr. 缩写';if(index===0&&/^(i|you|he|she|we|they|it)'/.test(key)&&kind==='sentence')role='主语＋助动词或系动词'}
  else if(pronoun.test(key)){pos='Pron. 代词';if(index===0&&kind==='sentence')role='主语'}
  else if(/^(?:a|an|the|my|your|our|their|this|that)$/.test(key))pos='Det. 限定词';
  else if(/^\d/.test(key))pos='Num. 数词';
  else if(copula.test(key)){pos='Linking verb. 系动词';if(kind==='sentence')role='谓语'}
  else if(/^(?:will|can|could|should|would|must|do|does|did)$/.test(key))pos='Aux. 助动词';
  else if(nounPhrase&&index===tokens.length-1){pos='Noun. 名词';role='中心词'}
  else if(abbreviations.test(token))pos='Abbr. 缩写';
  else if(/^(?:black|blue|brown|gray|green|grey|orange|pink|purple|red|violet|white|yellow)$/.test(key))pos='Adj. 形容词 / Noun. 名词';
  else if(/^(?:assembly|workshop|machinery|storage|packaging|factory|warehouse|equipment|family|jelly|lily|book|teacher)$/.test(key)||/(?:tion|ment|ness|ity|ship|ance|ence)$/.test(key))pos='Noun. 名词';
  else if(/(?:able|ible|ous|ful|less|ive)$/.test(key))pos='Adj. 形容词';
  else if(/ly$/.test(key))pos='Adv. 副词';
  else if(index===1&&kind==='sentence'&&contractions[tokens[0].toLowerCase().replace(/’/g,"'")]&&verb.test(key)){pos='Verb. 动词';role='谓语'}
  return {token,offset:matches[index].index,expansion,pos,role,ipa:entry?.ipa||'',meaning:entry?.meaning==='释义待补充'?'':entry?.meaning||''};
 })};
}
async function completeVocabulary(rows,known=rows){
 return Promise.all(rows.map(async row=>{
  const matches=known.filter(item=>item.word.toLowerCase()===row.word.toLowerCase());
  const ipa=row.ipa||matches.find(item=>item.ipa)?.ipa||await lookupIPA(row.word);
  const pos=row.pos||matches.find(item=>item.pos)?.pos||analyze(row.word,'word').tokens[0]?.pos||'';
  return {...row,ipa,...(pos?{pos}:{})};
 }));
}
root.LanguageItems={labels,type,clean,collect,decode,encode,analyze,partition,lookupIPA,pronunciationDictionary,completeVocabulary};
})(typeof window==='undefined'?globalThis:window);
