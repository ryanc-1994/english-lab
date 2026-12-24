(function(root){
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function normalize(text){return String(text).replace(/\p{P}/gu,'')}
function matches(actual,expected){return normalize(actual).trimEnd()===normalize(expected).trimEnd()}
// Align whole words so a missing or extra word does not mark every later word wrong.
function submittedWords(expected,actual){
 const words=text=>[...text.matchAll(/\S+/gu)].flatMap(match=>{
  const value=normalize(match[0]);
  return value?[{value,start:match.index,end:match.index+match[0].length}]:[];
 });
 const target=words(expected),typed=words(actual).slice(0,500);
 let offset=0;
 const withSpacing=(items,text)=>items.map(item=>{
  const gap=normalize(text.slice(offset,item.start));
  offset=item.end;
  return {...item,gap};
 });
 const a=withSpacing(target,expected);
 offset=0;
 const b=withSpacing(typed,actual);
 const sameSequence=a.length===b.length&&a.every((word,index)=>word.value===b[index].value);
 const matrix=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
 for(let i=0;i<=a.length;i++)matrix[i][0]=i;
 for(let j=0;j<=b.length;j++)matrix[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  matrix[i][j]=Math.min(matrix[i-1][j]+1,matrix[i][j-1]+1,matrix[i-1][j-1]+Number(a[i-1].value!==b[j-1].value));
 }
 const errors=[],extras=[];
 let i=a.length,j=b.length;
 while(i||j){
  const source=a[i-1],answer=b[j-1];
  const same=source?.value===answer?.value;
  if(i&&j&&matrix[i][j]===matrix[i-1][j-1]+Number(!same)){
   if(!same||sameSequence&&source.gap!==answer.gap)errors.push(source);
   i--;j--;
  }else if(i&&matrix[i][j]===matrix[i-1][j]+1){
   errors.push(source);i--;
  }else{extras.push(answer.value);j--}
 }
 return {errors,extras:extras.reverse()};
}
function slots(expected,value='',cursor=value.length){const chars=[...normalize(expected).trimEnd()],typed=[...normalize(value)];const position=[...normalize(value.slice(0,cursor))].length;return Array.from({length:Math.max(chars.length,typed.length)},(_,i)=>{const target=chars[i]||'',entered=typed[i],space=target===' ';const state=entered===undefined?'':entered===target?'good':'bad';const display=(entered===undefined&&(/[a-z]/i.test(target)||space)||entered===' ')?'_':entered??target;return `<span class="letter-slot ${space?'slot-space':''} ${state} ${i===position?'slot-cursor':''}">${escape(display||'_')}</span>`}).join('')}
function highlight(expected,value){const typed=[...normalize(value)];let index=0;return [...expected].map(char=>{if(/\p{P}/u.test(char))return escape(char);const state=index<typed.length?(typed[index]===char?'good':'bad'):'';index++;return `<span class="${state}">${escape(char)}</span>`}).join('')}
function inputCounts(expected,previous,value){
 const before=[...normalize(previous)],after=[...normalize(value)],target=[...normalize(expected).trimEnd()];
 let prefix=0;
 while(prefix<before.length&&prefix<after.length&&before[prefix]===after[prefix])prefix++;
 let suffix=0;
 while(suffix<before.length-prefix&&suffix<after.length-prefix&&before[before.length-1-suffix]===after[after.length-1-suffix])suffix++;
 const inserted=after.slice(prefix,after.length-suffix);
 return {entered:inserted.length,correct:inserted.filter((char,index)=>char===target[prefix+index]).length};
}
let context,clickBuffer;
function prepare(){try{const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)return false;context??=new Audio({latencyHint:'interactive'});if(context.state==='suspended')context.resume().catch(()=>{});if(!clickBuffer){const rate=context.sampleRate;clickBuffer=context.createBuffer(1,Math.ceil(rate*.085),rate);const data=clickBuffer.getChannelData(0);for(let i=0;i<data.length;i++){const t=i/rate;const strike=(Math.random()*2-1)*Math.exp(-t*320);const metal=(Math.sin(2*Math.PI*2100*t)+.4*Math.sin(2*Math.PI*4300*t))*Math.exp(-t*90);const release=t>.018?(Math.random()*2-1)*Math.exp(-(t-.018)*200)*.3:0;data[i]=Math.max(-1,Math.min(1,strike*.7+metal*.25+release))}}return true}catch{return false}}
function clickSound(){try{if(!prepare())return;const source=context.createBufferSource(),gain=context.createGain();source.buffer=clickBuffer;source.playbackRate.value=.97+Math.random()*.06;gain.gain.value=.65;source.connect(gain);gain.connect(context.destination);source.start(context.currentTime);source.onended=()=>{source.disconnect();gain.disconnect()}}catch{}}
let lastErrorAt=-1;
function errorSound(){try{if(!prepare())return;const now=context.currentTime;if(now-lastErrorAt<.18)return;lastErrorAt=now;[0,.13].forEach((offset,i)=>{const oscillator=context.createOscillator(),gain=context.createGain(),t=now+offset;oscillator.type='square';oscillator.frequency.setValueAtTime(i?390:620,t);oscillator.frequency.exponentialRampToValueAtTime(i?260:460,t+.1);gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.19,t+.006);gain.gain.exponentialRampToValueAtTime(.001,t+.115);oscillator.connect(gain);gain.connect(context.destination);oscillator.start(t);oscillator.stop(t+.12);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()}})}catch{}}
function errorCount(expected,value){const a=[...normalize(expected).trimEnd()],b=[...normalize(value)];return b.reduce((n,c,i)=>n+(c!==a[i]?1:0),0)}
root.TypingEffects={submittedWords,normalize,matches,slots,highlight,clickSound,errorSound,errorCount,inputCounts,prepare};
})(typeof window==='undefined'?globalThis:window);
