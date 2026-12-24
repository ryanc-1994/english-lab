(function(root){
const verbForms={
 go:['goes','went'],like:['likes','liked'],work:['works','worked'],play:['plays','played'],
 study:['studies','studied'],want:['wants','wanted'],need:['needs','needed'],
 live:['lives','lived'],eat:['eats','ate'],drink:['drinks','drank'],watch:['watches','watched'],
 read:['reads'],write:['writes','wrote'],make:['makes','made'],take:['takes','took'],
 hope:['hopes','hoped'],plan:['plans','planned'],try:['tries','tried'],learn:['learns','learned'],
 see:['sees','saw'],do:['does','did'],have:['has','had'],visit:['visits','visited']
};
const baseVerbs=Object.keys(verbForms).join('|');
const clearInfinitives='go|eat|drink|write|see|visit|live|learn';
const singularVerbs=Object.fromEntries(Object.entries(verbForms).map(([base,[singular]])=>[singular,base]));
const inflectedVerbs=Object.fromEntries(Object.entries(verbForms).flatMap(([base,forms])=>forms.map(form=>[form,base])));
const misspellings={teh:'the',recieve:'receive',becuase:'because',freind:'friend',langauge:'language',studing:'studying'};
const singularSubject='(?:he|she|it)';
const pluralSubject='(?:I|you|we|they)';
const sentenceStart='(?:^|(?<=[.!?]))[ \\t\\r\\n]*';

function spellingIssues(text,words,dictionary,issues){
 const known=new Set(words.flatMap(({word})=>word.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g)||[]));
 const alphabet='abcdefghijklmnopqrstuvwxyz';
 for(const match of text.matchAll(/\b[A-Za-z]+(?:['’-][A-Za-z]+)*\b/g)){
  const token=match[0],word=token.toLowerCase(),start=match.index,end=start+token.length;
  if(!/^[a-z]{4,32}$/.test(word)||known.has(word)||Object.hasOwn(dictionary,word))continue;
  if(issues.some(issue=>start<issue.end&&end>issue.start))continue;
  const candidates=new Set(),courseCandidates=new Set();
  function consider(candidate){
   if(known.has(candidate))courseCandidates.add(candidate);
   else if(Object.hasOwn(dictionary,candidate))candidates.add(candidate);
  }
  for(let i=0;i<=word.length;i++){
   const before=word.slice(0,i),after=word.slice(i);
   if(after)consider(before+after.slice(1));
   if(after.length>1)consider(before+after[1]+after[0]+after.slice(2));
   for(const letter of alphabet){
    consider(before+letter+after);
    if(after)consider(before+letter+after.slice(1));
   }
  }
  const plausible=courseCandidates.size?courseCandidates:candidates;
  if(plausible.size!==1||!courseCandidates.size&&token!==word)continue;
  const [replacement]=plausible;
  const suggestion=token===word?replacement:replacement[0].toUpperCase()+replacement.slice(1);
  issues.push({start,end,text:token,suggestion,reason:'可能拼错了这个词，请核对。'});
 }
}

function writing(text,words=[],dictionary=null){
 const issues=[];
 function add(pattern,reason,fix){
  for(const match of text.matchAll(pattern)){
   const original=match[0].trimStart();
   const start=match.index+match[0].length-original.length;
   issues.push({start,end:start+original.length,text:original,reason,suggestion:fix(match)});
  }
 }
 add(/\b(I)\s+(?:is|are)\b/gi,'I 作主语时，be 动词用 am。',()=> 'I am');
 add(/\b(he|she|it)\s+(?:am|are)\b/gi,'第三人称单数主语搭配 is。',m=>m[1]+' is');
 add(/\b(you|we|they)\s+(?:is|am)\b/gi,'you / we / they 搭配 are。',m=>m[1]+' are');
 // Match simple sentences conservatively to avoid treating object pronouns as subjects.
 add(new RegExp(sentenceStart+'('+singularSubject+')\\s+('+baseVerbs+')\\b','gi'),
  '一般现在时，第三人称单数主语需要搭配动词的单数形式。',m=>m[1]+' '+verbForms[m[2].toLowerCase()][0]);
 add(new RegExp(sentenceStart+'('+pluralSubject+')\\s+('+Object.keys(singularVerbs).join('|')+')\\b','gi'),
  'I / you / we / they 搭配动词原形。',m=>m[1]+' '+singularVerbs[m[2].toLowerCase()]);
 add(new RegExp("\\b((?:do|does|did)(?:\\s+not|n['’]t)|(?:can|could|will|would|should|must)(?:\\s+not)?|(?:could|would|should|must)n['’]t|can['’]t|won['’]t)\\s+("+Object.keys(inflectedVerbs).join('|')+")\\b",'gi'),
  '这里的助动词后应使用动词原形。',m=>m[1]+' '+inflectedVerbs[m[2].toLowerCase()]);
 add(/\b(he|she|it)\s+(don['’]t|do not)\b/gi,'第三人称单数的现在时否定用 does not。',m=>m[1]+(m[2].includes(' ')?' does not':" doesn't"));
 add(/\b(you|we|they|I)\s+(doesn['’]t|does not)\b/gi,'I / you / we / they 的现在时否定用 do not。',m=>m[1]+(m[2].includes(' ')?' do not':" don't"));
 add(new RegExp('\\b(want(?:s|ed)?|need(?:s|ed)?|hope(?:s|d)?|plan(?:s|ned)?|decide(?:s|d)?|agree(?:s|d)?|learn(?:s|ed)?)\\s+('+clearInfinitives+')\\b(?!\\s+and\\b)','gi'),
  '这里的动词后接 to + 动词原形。',m=>m[1]+' to '+m[2]);
 add(/\b(go|goes|went|going)\s+(school|class|college|university)\b(?!\s+and\s+[a-z])/gi,
  '去这个地方时，go 后通常接 to。',m=>m[1]+' to '+m[2]);
 add(/\b(I|he|she|it|you|we|they)\s+(am|is|are)\s+(go|eat|drink|watch|walk|listen|sleep)\b/gi,
  'be 后面的动作要用 -ing 形式。',m=>m[1]+' '+m[2]+' '+m[3]+'ing');
 add(/\b(this|that)\s+(books|students|people|cars|things|days)\b/gi,
  '复数名词应搭配 these 或 those。',m=>(m[1].toLowerCase()==='this'?'these':'those')+' '+m[2]);
 add(/\bi\b/g,'代词 I 应大写。',()=> 'I');
 add(/\b(teh|recieve|becuase|freind|langauge|studing)\b/gi,'常见拼写错误。',m=>misspellings[m[0].toLowerCase()]);
 add(/\b(a)\s+(apple|orange|umbrella|egg|hour)\b/gi,'这个词以元音音素开头，使用 an。',m=>(m[1]==='A'?'An ':'an ')+m[2]);
 add(/\b(an)\s+(book|desk|teacher|car|university)\b/gi,'这个词以辅音音素开头，使用 a。',m=>(m[1]==='An'?'A ':'a ')+m[2]);

 if(dictionary)spellingIssues(text,words,dictionary,issues);
 const hasEnglish=/[A-Za-z]/.test(text);
 const used=words.filter(w=>new RegExp('\\b'+String(w.word).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i').test(text)).map(w=>w.word);
 const comment=!hasEnglish?'请输入英文后提交。':issues.length?`✕ 发现 ${issues.length} 处问题`:'✓ 未发现明显语法错误';
 return {issues:issues.sort((a,b)=>a.start-b.start),comment,used,hasEnglish};
}
root.LearningFeedback={writing};
})(typeof window==='undefined'?globalThis:window);
