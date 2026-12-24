document.querySelectorAll('[data-nav-icon]').forEach(icon=>{
 icon.innerHTML=UiIcons.svg(icon.dataset.navIcon);
});

document.addEventListener('click',e=>{const action=e.target.closest('[data-import-type]');if(action){const input=$('#media-import');input.dataset.category=$('#import-category').value;input.accept={video:'video/*',audio:'audio/*',pdf:'application/pdf,.pdf'}[action.dataset.importType];$('#import-menu').open=false;input.click()}if(e.target.closest('#pdf-open')||e.target.closest('#manage-categories'))$('#import-menu').open=false;if(!$('#import-menu').contains(e.target))$('#import-menu').open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#import-menu').open=false}});
