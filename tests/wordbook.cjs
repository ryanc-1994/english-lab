const assert=require('node:assert/strict');require('../wordbook-core.js');const c=WordbookCore;
assert.equal(c.normalize(' Designer. '),'designer');assert.equal(c.normalize('two words'),'');assert.equal(c.normalize('你好'),'');assert.equal(c.normalize('x'.repeat(51)),'');assert.equal(c.normalize('don’t'),"don't");
assert.equal(c.findLocal('designer',[],[]).meaning,'设计师');assert.equal(c.findLocal('constructor',[],[]),null);assert.equal(c.findLocal('unknownword',[],[]),null);
const courses=[{words:[{word:'hello',meaning:'你好',ipa:'test'}]}];assert.equal(c.findLocal('hello',courses,[]).source,'课程词库');
let list=c.upsert([],{word:'Designer',meaning:'设计师',example:'My sister is a designer.'});list=c.upsert(list,{word:'designer',meaning:'设计者'});assert.equal(list.length,1);assert.equal(list[0].meaning,'设计者');assert.equal(c.findLocal('designer',[],list).source,'词汇本');assert.equal(c.upsert([],{word:'test'})[0].meaning,'释义待补充');assert.throws(()=>c.upsert([],{word:'two words'}));
console.log('Passed: word selection validation, local Chinese definitions, course lookup, saved definition priority, deduplication, and missing-meaning fallback.');
