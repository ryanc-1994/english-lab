(function(root){
const repeatGap=1200;
let accent='en-GB',gender='',repeat=1,run=0,repeatTimer;
try{
 const saved=localStorage.getItem('typelearn-accent');
 if(['en-US','en-GB'].includes(saved))accent=saved;
 const savedGender=localStorage.getItem('typelearn-voice-gender');
 if(['male','female'].includes(savedGender))gender=savedGender;
 repeat=Math.min(5,Math.max(1,Math.floor(Number(localStorage.getItem('typelearn-speech-repeat')))||1));
}catch{}
function setAccent(value){
 if(!['en-US','en-GB'].includes(value))return;
 accent=value;
 try{localStorage.setItem('typelearn-accent',accent)}catch{}
}
function setVoice(locale,choice){
 setAccent(locale);
 gender=choice;
 try{localStorage.setItem('typelearn-voice-gender',gender)}catch{}
}
function setRepeat(value){
 repeat=Math.min(5,Math.max(1,Math.floor(value)||1));
 try{localStorage.setItem('typelearn-speech-repeat',String(repeat))}catch{}
}
const voiceNames={
 male:/\b(?:Daniel|Arthur|Oliver|Alex|Fred|Tom|Aaron|Evan|Rocko|Guy|Ryan|David|Brian|George|Thomas|Andrew|Eric|Mark)\b/i,
 female:/\b(?:Kate|Serena|Stephanie|Martha|Samantha|Victoria|Ava|Susan|Zira|Aria|Jenny|Libby|Sonia|Michelle|Emma|Karen|Allison|Shelley)\b/i
};
function cancel(){run++;if(repeatTimer!==undefined)clearTimeout(repeatTimer);repeatTimer=undefined;root.speechSynthesis?.cancel()}
function speak(text,output,options={}){
 const report=message=>{if(output)output.textContent=message};
 const synth=root.speechSynthesis;
 if(!synth){report('当前浏览器不支持朗读');return}
 cancel();
 const token=run,count=options.repeat||1;
 const voices=synth.getVoices();
 const clarity=voice=>{
  const name=voice.name||'';
  if(/natural|neural|premium|enhanced/i.test(name))return 4;
  if(/google|microsoft/i.test(name))return 3;
  if(/Daniel|Sonia|Libby|Ryan|Samantha|Ava|Jenny|Aria|Guy/i.test(name))return 2;
  return 1;
 };
 const localVoices=voices.filter(v=>v.lang.replace('_','-').toLowerCase()===accent.toLowerCase()).sort((a,b)=>clarity(b)-clarity(a));
 const preferred=gender?localVoices.find(v=>voiceNames[gender]?.test(v.name||'')):localVoices[0];
 const voice=preferred||localVoices[0];
 report(gender&&!preferred?'当前设备未提供所选口音的'+(gender==='male'?'男':'女')+'声，将尝试默认语音。':voices.length&&!voice?'系统未提供所选口音的语音，将尝试默认语音。':'');
 function play(remaining){
  if(token!==run)return;
  const utterance=new root.SpeechSynthesisUtterance(text);
  utterance.lang=accent;
  utterance.rate=.9;
  if(voice)utterance.voice=voice;
  utterance.onend=()=>{if(token===run&&remaining>1)repeatTimer=setTimeout(()=>play(remaining-1),repeatGap)};
  utterance.onerror=e=>{if(token===run&&!['canceled','interrupted'].includes(e.error))report('朗读未能播放，请检查系统语音后重试。')};
  synth.speak(utterance);
 }
 play(count);
}
root.Pronunciation={repeatGap,getAccent:()=>accent,getGender:()=>gender,getRepeat:()=>repeat,setRepeat,setAccent,setVoice,speak,cancel,label:()=>accent==='en-US'?'美音':'英音'};
})(typeof window==='undefined'?globalThis:window);
