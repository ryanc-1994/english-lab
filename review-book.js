(function(root){
const key='typelearn-review';
function stored(storageKey){
 try{const value=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(value)?value:[]}catch{return []}
}
const identity=word=>word.trim().replace(/[’‘]/g,"'").replace(/[.!?]+$/,'').replace(/\s+/g,' ').toLowerCase();
function list(){
 const items=new Map();
 for(const item of [...stored('typelearn-wordbook').filter(row=>typeof row?.word==='string').map(row=>({...row,collected:true})),...stored(key)]){
  if(!item||typeof item.word!=='string'||!item.word.trim())continue;
  const id=identity(item.word),previous=items.get(id);
  if(item.removed){items.delete(id);continue}
  items.set(id,{...item,word:item.word.trim(),type:item.type||root.LanguageItems.type(item.word),ipa:item.edited?(item.ipa||''):item.ipa||previous?.ipa||'',meaning:item.edited?(item.meaning||''):item.meaning&&item.meaning!=='释义待补充'?item.meaning:previous?.meaning||'',collected:!!(item.collected||previous?.collected)});
 }
 return [...items.values()];
}
function record(item,reason){
 const word=typeof item?.word==='string'?item.word.trim():'';
 if(!validWord(word))return false;
 try{
  const items=stored(key),id=identity(word);
  const index=items.findIndex(existing=>typeof existing?.word==='string'&&identity(existing.word)===id);
  const previous=items[index]?.removed?undefined:items[index];
  const next={...previous,word,type:item.type||(item.sentence?'sentence':root.LanguageItems.type(word)),ipa:previous?.edited?previous.ipa:item.ipa||previous?.ipa||'',meaning:previous?.edited?previous.meaning:item.meaning&&item.meaning!=='释义待补充'?item.meaning:previous?.meaning||'',collected:!!(previous?.collected||reason==='collected'),mistakes:(previous?.mistakes||0)+(reason==='mistake'?1:0)};
  if(index>=0)items[index]=next;else items.push(next);
  localStorage.setItem(key,JSON.stringify(items));
  return true;
 }catch{return false}
}
function validWord(word){
 return word&&word.length<=300&&/[a-z]/i.test(word)&&!/\p{Script=Han}/u.test(word);
}
function saveItem(input,original=''){
 const word=input.word.trim();
 if(!validWord(word))throw Error('请输入有效的英文单词、短语或句子。');
 const id=identity(word),oldId=identity(original),existing=list();
 const previous=existing.find(item=>identity(item.word)===(oldId||id));
 if(original&&oldId!==id&&existing.some(item=>identity(item.word)===id))throw Error('复习本里已有这条词句。');
 const items=stored(key).filter(item=>typeof item?.word==='string'&&![id,oldId].includes(identity(item.word)));
 if(oldId&&oldId!==id)items.push({word:original,removed:true});
 items.push({...previous,word,type:root.LanguageItems.type(word),ipa:input.ipa.trim(),meaning:input.meaning.trim(),edited:true,collected:previous?.collected||!original,mistakes:previous?.mistakes||0});
 localStorage.setItem(key,JSON.stringify(items));
}
function remove(word){
 const items=stored(key).filter(item=>typeof item?.word==='string'&&identity(item.word)!==identity(word));
 items.push({word,removed:true});
 localStorage.setItem(key,JSON.stringify(items));
}
const shortcutKey='typelearn-review-shortcut';
function shortcut(){
 try{
  const value=JSON.parse(localStorage.getItem(shortcutKey)||'{}');
  return {title:typeof value?.title==='string'&&value.title.trim()?value.title:'复习模式',hidden:value?.hidden===true};
 }catch{return {title:'复习模式',hidden:false}}
}
function updateShortcut(patch){
 localStorage.setItem(shortcutKey,JSON.stringify({...shortcut(),...patch}));
}
root.ReviewBook={list,record,saveItem,remove,shortcut,updateShortcut};
})(typeof window==='undefined'?globalThis:window);
