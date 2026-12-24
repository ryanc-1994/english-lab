const assert=require('node:assert/strict');require('../learning-feedback.js');
const f=LearningFeedback.writing('I is a teacher. She are my freind. I did not went home.',[{word:'teacher'}]);
assert.equal(f.issues.length,4);assert.equal(f.used[0],'teacher');assert.equal(f.issues[0].suggestion,'I am');
assert.equal(LearningFeedback.writing('I am a teacher.').issues.length,0);
assert.match(LearningFeedback.writing('I am a teacher.').comment,/✓ 未发现明显语法错误/);
assert.match(LearningFeedback.writing('').comment,/请输入/);
assert.deepEqual(LearningFeedback.writing('She work here. We likes it. I will went home.').issues.map(x=>x.suggestion),['She works','We like','will go']);
assert.equal(LearningFeedback.writing('If I were you, I would go. She works here.').issues.length,0);
assert.equal(LearningFeedback.writing('I need work.').issues.length,0);
const dictionary=require('../ipa-dictionary.json');
const sample='I want go asssembly factory';
const course=[{word:'Assembly'}];
const issues=LearningFeedback.writing(sample,course,dictionary).issues;
assert.deepEqual(issues.map(({start,end,suggestion})=>[sample.slice(start,end),suggestion]),[
 ['want go','want to go'],['asssembly','assembly']
]);
assert.equal(LearningFeedback.writing('I want to go to an assembly factory.',course,dictionary).issues.length,0);
console.log('Passed writing feedback, locations, and obvious grammar checks.');
