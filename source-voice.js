(function(root){
let audio=null,url=null,run=0,repeatTimer;
function stop(){
 run++;
 clearTimeout(repeatTimer);
 if(audio){audio.pause();audio=null}
 if(url){URL.revokeObjectURL(url);url=null}
}
function enabled(){return localStorage.getItem('typelearn-source-voice')==='true'}
function set(value){localStorage.setItem('typelearn-source-voice',String(value));stop()}
async function speak(text,course,output,repeat=1){
 stop();
 const token=run;
 Pronunciation.cancel();
 const report=message=>{if(token===run&&output)output.textContent=message};
 try{
  const files=await mediaStore('readonly',store=>store.getAll());
  if(token!==run)return;
  const normalize=value=>String(value).toLowerCase().replace(/[\p{P}\s]+/gu,'');
  const expected=normalize(text);
  for(const file of files.filter(f=>f.kind==='audio'&&(f.courseId===course.id||course.resourceIds?.includes(f.id)))){
   const clip=(file.audioLesson?.segments||[]).find(s=>normalize(s.text)===expected&&Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.end>s.start);
   if(!clip)continue;
   url=URL.createObjectURL(file.file);
   const player=audio=new Audio(url);
   let playing=false;
   function play(){
    if(token!==run)return;
    player.currentTime=clip.start;
    playing=true;
    player.play().catch(()=>{report('原音播放失败，请点击重试。');if(token===run)stop()});
   }
   function finish(){
    if(token!==run||!playing)return;
    playing=false;
    player.pause();
    if(--repeat>0)repeatTimer=setTimeout(play,Pronunciation.repeatGap);
    else stop();
   }
   player.onloadedmetadata=play;
   player.ontimeupdate=()=>{if(player.currentTime>=clip.end)finish()};
   player.onended=finish;
   report('正在播放上传录音的对应片段。');
   return;
  }
  report('没有匹配的原音片段。请先为关联音频保存带时间标记的原文，或选择英音 / 美音。');
 }catch{report('原音读取失败，请重试。')}
}
root.SourceVoice={enabled,set,speak,stop};
root.addEventListener('hashchange',stop);
})(window);
