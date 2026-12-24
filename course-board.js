(function(root){
let orders={};try{orders=JSON.parse(localStorage.getItem('typelearn-course-order')||'{}')||{}}catch{}
let removed=[];try{removed=JSON.parse(localStorage.getItem("typelearn-hidden-courses")||"[]");if(!Array.isArray(removed))removed=[]}catch{}
function sort(list,category){if(category!==HOME)list=list.filter(c=>!removed.includes(c.id));const order=Array.isArray(orders[category])?orders[category]:[];return [...list].sort((a,b)=>{const ai=order.indexOf(a.id),bi=order.indexOf(b.id);return (ai<0?1e6:ai)-(bi<0?1e6:bi)})}
const HOME="__home_categories__";
function mount(grid,category){if(!grid)return;let moving=null,changed=false;const save=()=>{try{orders[category]=[...grid.children].map(el=>el.dataset.courseId).filter(Boolean);localStorage.setItem('typelearn-course-order',JSON.stringify(orders))}catch{const status=document.querySelector(category===HOME?'#category-feedback':'#course-board-status');if(status)status.textContent='排序暂未保存，请检查存储空间。'}};const reposition=(target,x,y)=>{if(!moving||!target||target===moving||target.parentElement!==grid)return;const rect=target.getBoundingClientRect();const after=category===HOME?y>rect.top+rect.height/2:y>rect.top+rect.height*.7||(y>=rect.top+rect.height*.3&&x>rect.left+rect.width/2);grid.insertBefore(moving,after?target.nextSibling:target);changed=true};
grid.addEventListener('click',e=>{const button=e.target.closest('[data-select-card]');if(button){const card=button.closest('[data-course-id]'),on=button.getAttribute('aria-pressed')!=='true';button.setAttribute('aria-pressed',String(on));card.classList.toggle('is-selected',on);const count=grid.querySelectorAll('.is-selected').length;document.querySelector('#category-delete-courses').disabled=!count;document.querySelector('#course-board-status').textContent=count?'已选择 '+count+' 门课程':''}if(changed&&e.target.closest('a')){e.preventDefault();changed=false}});
grid.addEventListener('dragstart',e=>{const card=e.target.closest('[data-course-id]');if(!card)return;moving=card;changed=false;card.classList.add('is-dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',card.dataset.courseId)});grid.addEventListener('dragover',e=>{if(!moving)return;e.preventDefault();reposition(e.target.closest('[data-course-id]'),e.clientX,e.clientY)});grid.addEventListener('drop',e=>{if(!moving)return;e.preventDefault();save()});grid.addEventListener('dragend',()=>{moving?.classList.remove('is-dragging');moving=null;if(changed)save();setTimeout(()=>changed=false,0)});
if(category===HOME){
 grid.addEventListener('keydown',event=>{
  const link=event.target.closest('a');
  if(!link||!event.altKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
  const card=link.closest('[data-course-id]');
  if(!card)return;
  const before=['ArrowLeft','ArrowUp'].includes(event.key);
  const target=before?card.previousElementSibling:card.nextElementSibling;
  event.preventDefault();
  if(target?.dataset.courseId){grid.insertBefore(card,before?target:target.nextSibling);save();link.focus()}
 });
 return;
}
const del=document.querySelector('#category-delete-courses');
const undo=document.querySelector('#category-undo-delete');
const status=document.querySelector('#course-board-status');
let deleted=[];
undo.hidden=!removed.length;
function removeCards(cards){
 if(!cards.length)return;
 const ids=cards.map(card=>card.dataset.courseId);
 try{
  const next=[...new Set([...removed,...ids])];
  localStorage.setItem('typelearn-hidden-courses',JSON.stringify(next));
  removed=next;
  deleted.push(...cards.map(card=>({card,next:card.nextSibling})));
  cards.forEach(card=>card.remove());
  undo.hidden=false;
  del.disabled=!grid.querySelector('.is-selected');
  status.textContent='已删除 '+cards.length+' 门课程，可撤销；学习记录和资料保留。';
 }catch{
  status.textContent='删除未保存，请检查存储空间。';
 }
}
del.onclick=()=>removeCards([...grid.querySelectorAll('.is-selected')]);
grid.addEventListener('click',event=>{
 const button=event.target.closest('[data-remove-card]');
 if(button)removeCards([button.closest('[data-course-id]')]);
});
undo.onclick=()=>{
 try{
  if(!deleted.length){
   localStorage.setItem('typelearn-hidden-courses','[]');
   removed=[];
   location.reload();
   return;
  }
  const ids=deleted.map(entry=>entry.card.dataset.courseId);
  const next=removed.filter(id=>!ids.includes(id));
  localStorage.setItem('typelearn-hidden-courses',JSON.stringify(next));
  removed=next;
  for(const {card,next:sibling} of deleted.reverse()){
   grid.insertBefore(card,sibling?.parentElement===grid?sibling:null);
  }
  deleted=[];
  undo.hidden=!removed.length;
  del.disabled=!grid.querySelector('.is-selected');
  status.textContent='课程已恢复。';
 }catch{
  status.textContent='恢复失败，请重试。';
 }
};

}
function setRemoved(next){
 localStorage.setItem('typelearn-hidden-courses',JSON.stringify(next));
 removed=next;
}
root.CourseBoard={sort,mount,HOME,hasRemoved:()=>removed.length>0,
 hide:id=>setRemoved([...new Set([...removed,id])]),restoreLast:()=>setRemoved(removed.slice(0,-1))};})(typeof window==='undefined'?globalThis:window);
