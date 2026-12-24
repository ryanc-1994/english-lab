const assert=require('node:assert/strict');
require('../language-items.js');
const storage=new Map([
 ['typelearn-wordbook',JSON.stringify([{word:'hello',meaning:'你好',ipa:'/həˈləʊ/'}])]
]);
global.localStorage={getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)};
require('../review-book.js');
assert.equal(ReviewBook.record({word:'Hello  '},'mistake'),true);
assert.equal(ReviewBook.record({word:'Hello',meaning:'释义待补充'},'mistake'),true);
assert.equal(ReviewBook.record({word:"I'll take it."},'collected'),true);
assert.equal(ReviewBook.record({word:'只有中文'},'collected'),false);
assert.deepEqual(ReviewBook.list().map(item=>[item.word,item.type,item.meaning,item.mistakes,item.collected]),[
 ['Hello','word','你好',2,true],["I'll take it.",'sentence','',0,true]
]);
console.log('Passed review collection, legacy entries and mistake counts.');
ReviewBook.saveItem({word:'Greetings',ipa:'/ˈɡriːtɪŋz/',meaning:''},'Hello');
assert.equal(ReviewBook.list().some(item=>item.word.toLowerCase()==='hello'),false);
const edited=ReviewBook.list().find(item=>item.word==='Greetings');
assert.equal(edited.mistakes,2);
assert.equal(edited.meaning,'');
assert.equal(edited.ipa,'/ˈɡriːtɪŋz/');
ReviewBook.remove('Greetings');
assert.equal(ReviewBook.list().some(item=>item.word==='Greetings'),false);
ReviewBook.updateShortcut({title:'错题复习',hidden:true});
assert.deepEqual(ReviewBook.shortcut(),{title:'错题复习',hidden:true});
assert.equal(ReviewBook.list().length,1);
console.log('Passed editing, removing legacy entries and shortcut settings.');
