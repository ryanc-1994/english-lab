let mediaDB,mediaURL;
const mediaReady=new Promise((resolve,reject)=>{const r=indexedDB.open('typelearn-media',1);r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id'});r.onsuccess=()=>{mediaDB=r.result;resolve()};r.onerror=()=>reject(r.error)});
async function mediaStore(mode,action){await mediaReady;return new Promise((resolve,reject)=>{let tx=mediaDB.transaction('files',mode),request=action(tx.objectStore('files'));tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
const mediaKindNames={pdf:'PDF',audio:'音频',video:'视频',image:'图片',text:'TXT'};
let mediaListVersion=0;
async function updateMedia(id,changes){
 const result=await mediaStore('readwrite',store=>{
  const request=store.get(id);
  request.onsuccess=()=>{
   if(request.result)store.put({...request.result,...changes});
  };
  return request;
 });
 if(!result)throw Error('资料不存在');
}
function addHomeSettings(actions,file,courseCell){
 const target=document.createElement('select');
 target.setAttribute('aria-label','首页对应课程：'+file.name);
 target.add(new Option('自动匹配课程',''));
 for(const course of window.homeTypingCourses()){
  target.add(new Option(CourseCategories.name(CourseCategories.forCourse(course.id))+' - '+course.title,course.id));
 }
 target.value=file.homeCourseId||'';
 if(target.selectedIndex<0)target.selectedIndex=0;
 const input=document.createElement('input');
 input.type='file';
 input.hidden=true;
 input.accept='image/jpeg,image/png,image/webp';
 const upload=document.createElement('button');
 upload.textContent=file.cover?'更换封面':'上传封面';
 upload.onclick=()=>input.click();
 const reset=document.createElement('button');
 reset.textContent='恢复默认封面';
 reset.hidden=!file.cover;
 async function save(changes){
  try{await updateMedia(file.id,changes);await listMedia()}
  catch{alert('保存失败，请检查浏览器存储空间。');await listMedia()}
 }
 target.onchange=()=>save({homeCourseId:target.value});
 reset.onclick=()=>save({cover:null});
 input.onchange=async()=>{
  const image=input.files[0];
  if(!image)return;
  input.value='';
  if(!input.accept.split(',').includes(image.type))return alert('请选择 JPG、PNG 或 WebP 图片。');
  const url=URL.createObjectURL(image);
  try{
   const preview=new Image();
   preview.src=url;
   await preview.decode();
   await save({cover:image});
  }catch{alert('图片无法打开，请更换文件。')}
  finally{URL.revokeObjectURL(url)}
 };
 if(courseCell)courseCell.append(target);
 actions.append(input,upload,reset);
 if(file.cover&&courseCell){
  const thumb=document.createElement('img');
  thumb.alt='当前首页封面';
  thumb.className='cover-thumbnail';
  thumb.onload=thumb.onerror=()=>URL.revokeObjectURL(thumb.src);
  thumb.src=URL.createObjectURL(file.cover);
  actions.prepend(thumb);
 }
}
function recordDate(value){
 const date=new Date(value||NaN);
 return Number.isNaN(date.getTime())?'—':date.toLocaleDateString('sv-SE');
}
function mediaEditor(file){
 const dialog=document.createElement('dialog');
 dialog.className='media-editor';
 dialog.innerHTML=`<form><h2>编辑资料</h2><label>名称<input required maxlength="255" name="filename"></label>
 <label>分类<select name="category">${CourseCategories.options(file.category)}</select></label>
 <div class="extra"></div><div class="choices"><button type="button">取消</button><button>保存</button></div></form>`;
 const form=dialog.querySelector('form');
 form.elements.filename.value=file.name;
 form.querySelector('button').onclick=()=>dialog.close();
 if(file.kind==='pdf'){
  const convert=document.createElement('button');
  convert.type='button';
  convert.textContent='转为课程';
  convert.onclick=()=>{dialog.close();window.convertSavedPDF(file.file,file.category)};
  form.querySelector('.extra').append(convert);
 }
 form.onsubmit=async event=>{
  event.preventDefault();
  const name=form.elements.filename.value.trim();
  if(!name)return;
  try{
   await updateMedia(file.id,{name,category:form.elements.category.value,updatedAt:Date.now()});
   dialog.close();
   await listMedia();
  }catch{alert('保存失败，请重试')}
 };
 dialog.onclose=()=>dialog.remove();
 document.body.append(dialog);
 dialog.showModal();
}
function mediaTableRow(file){
 const row=document.createElement('tr');
 row.innerHTML=`<td><button class="file-title"></button></td><td></td><td></td><td></td><td></td>
 <td><button class="icon-button" aria-label="编辑资料">${UiIcons.svg('edit')}</button></td>
 <td><button class="icon-button" aria-label="删除资料">${UiIcons.svg('trash')}</button></td>`;
 const cells=row.cells;
 const title=cells[0].firstElementChild;
 title.textContent=file.name;
 title.onclick=()=>openMedia(file);
 cells[1].textContent=CourseCategories.name(file.category||'general');
 cells[2].textContent=recordDate(file.updatedAt||file.createdAt||file.file.lastModified);
 addHomeSettings(cells[4],file,cells[3]);
 cells[5].firstElementChild.onclick=()=>mediaEditor(file);
 cells[6].firstElementChild.onclick=()=>deleteMaterial(file);
 return row;
}
async function deleteMaterial(file){
 if(!confirm('确认删除资料「'+file.name+'」？'))return;
 try{await mediaStore('readwrite',store=>store.delete(file.id));await listMedia()}
 catch{alert('删除失败，请重试')}
}
async function listMedia(){
 const list=$('#media-list');
 if(!list)return;
 const version=++mediaListVersion;
 try{
  const files=await mediaStore('readonly',store=>store.getAll());
  if(!list.isConnected||version!==mediaListVersion)return;
  window.clearMediaPreviews();
  list.replaceChildren();
  if(!files.length){list.textContent='暂无资料。';return}
  if(list.dataset.manage==='true'){
   list.innerHTML='<table aria-label="资料管理"><thead><tr><th>名称</th><th>分类</th><th>日期</th><th>课程</th><th>封面</th><th>编辑</th><th>删除</th></tr></thead><tbody></tbody></table>';
   const body=list.querySelector('tbody');
   for(const file of files)body.append(mediaTableRow(file));
  }else{
   for(const file of files)list.append(window.materialCard(file));
  }
 }catch(error){
  console.error(error);
  if(list.isConnected&&version===mediaListVersion)list.textContent='暂时无法读取资料。';
 }
}
function mediaPreviewURL(file){
 const mime={pdf:'application/pdf',text:'text/plain'}[file.kind];
 return URL.createObjectURL(mime&&file.file.type!==mime?file.file.slice(0,file.file.size,mime):file.file);
}
function closeMedia(){ $('#media-view').replaceChildren();if(mediaURL)URL.revokeObjectURL(mediaURL);mediaURL=null; }
function openMedia(file,{play=false}={}){
 closeMedia();
 const view=$('#media-view');
 mediaURL=mediaPreviewURL(file);
 $('#media-title').textContent=file.name;
 const tag={pdf:'iframe',image:'img',text:'pre',audio:'audio',video:'video'}[file.kind];
 if(tag){
  const el=document.createElement(tag);
  if(file.kind==='text'){
   el.textContent='正在读取文本…';
   file.file.text().then(text=>{el.textContent=text},()=>{el.textContent='无法预览，请下载原文件。'});
  }else{
   el.src=mediaURL;
   if(file.kind==='pdf')el.title=file.name;
   else if(file.kind==='image'){el.alt=file.name;el.style.maxWidth='100%'}
   else{
    el.controls=true;
    el.onerror=()=>{
     const warning=document.createElement('p');
     warning.textContent='浏览器无法播放此编码，请使用下方链接打开文件。';
     view.append(warning);
    };
   }
  }
  view.append(el);
 }
 const download=document.createElement('a');
 download.href=mediaURL;
 download.textContent='下载原文件';
 download.download=file.name;
 view.append(download);
 $('#media-dialog').showModal();
 if(play)view.querySelector('audio')?.play().catch(()=>{});
}
$('#close-media').onclick=()=>$('#media-dialog').close();$('#media-dialog').addEventListener('close',closeMedia);
const mediaFileTypes='application/pdf,.pdf,audio/*,video/*,.txt,text/plain,image/*';
function mediaFileKind(file){
 const kind=/\.txt$/i.test(file.name)||file.type==='text/plain'?'text':
  /\.pdf$/i.test(file.name)||file.type==='application/pdf'?'pdf':file.type.split('/')[0];
 if(!Object.hasOwn(mediaKindNames,kind))throw Error('不支持的文件类型：'+file.name);
 if(file.size>200*1024*1024)throw Error(file.name+' 超过 200 MB');
 if(kind==='text'&&file.size>1000000)throw Error(file.name+' 超过 TXT 文件的 1 MB 上限');
 return kind;
}
async function importMediaFiles(input,category){
 const files=[...input.files];
 input.disabled=true;
 try{
  let audioId=null;
  for(const file of files){
   const kind=mediaFileKind(file),id=crypto.randomUUID();
   await mediaStore('readwrite',store=>store.put({id,name:file.name,kind,file,category,createdAt:Date.now()}));
   if(files.length===1&&kind==='audio')audioId=id;
  }
  return audioId;
 }finally{
  input.value='';
  input.disabled=false;
  await listMedia();
 }
}
$('#media-import').onchange=async event=>{
 const input=event.target;
 try{
  const audioId=await importMediaFiles(input,input.dataset.category||'general');
  if(audioId)await window.openAudioLesson(audioId);
 }catch(error){
  alert('导入未全部完成：'+error.message+'。已成功导入的资料会保留。');
 }
};
