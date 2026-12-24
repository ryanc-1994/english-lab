const assert=require('node:assert/strict');
require('../course-builder.js');
require('../language-items.js');
const rows=LanguageItems.collect(`BECOME A WORKPLACE POWERHOUSE
1. Factory Tour ： 工厂参观
2. Production Line：生产线
3. Assembly：组装
4. Quality Control：质量控制
w h i t e [waɪ:t] 白色
I'll take it, please.：我要买
`);
assert.deepEqual(rows.map(row=>row.word),['Factory Tour','Production Line','Assembly','Quality Control','white',"I'll take it please."]);
assert.deepEqual(rows.map(row=>row.type),['phrase','phrase','word','phrase','word','sentence']);
assert.equal(rows[4].ipa,'/waɪ:t/');
assert.equal(LanguageItems.analyze("I'll take it",'sentence').tokens[0].expansion,'I will');
assert.equal(LanguageItems.partition(rows).phrases.length,3);
console.log('Passed ordered bilingual terms, phrase/sentence detection, protected IPA punctuation and contraction analysis.');
