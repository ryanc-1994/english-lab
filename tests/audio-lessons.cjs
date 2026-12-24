const assert=require('node:assert/strict');require('../audio-lessons-core.js');const c=AudioLessonsCore;
const rows=c.parse('[0-2.5] Hello, my friend.\n[2.5-5] We walk to school.',5);assert.equal(rows.length,2);assert.equal(rows[1].start,2.5);assert.equal(c.parse('Hello there.')[0].start,null);assert.throws(()=>c.parse('[4-2] Hello'));assert.throws(()=>c.parse('[0-8] Hello',5));assert.throws(()=>c.parse('[x-y] Hello'));assert.throws(()=>c.parse(''));assert.throws(()=>c.parse('中文'));assert.ok(c.check('HELLO my friend','Hello, my friend.'));assert.ok(!c.check('Hello friend','Hello my friend'));assert.ok(!c.check('',''));const question=c.question(rows[0]);assert.ok(question.prompt.includes('_____'));assert.ok(question.options.includes(question.answer));assert.equal(new Set(question.options.map(x=>x.toLowerCase())).size,4);assert.equal(c.parse('Hello\n'.repeat(200)).length,200);assert.throws(()=>c.parse('Hello\n'.repeat(201)));console.log('Passed: timed segments, manual transcripts, timestamp validation, listening choices, dictation scoring and size limits.');
const diff=globalThis.AudioLessonsCore;
assert.equal(c.differences('Hello friend','Hello friend').length,0);
assert.match(c.differences('Hello','Hello friend').join(''),/漏写.*friend/);
assert.match(c.differences('Hello dear friend','Hello friend').join(''),/多写/);
assert.match(c.differences('Hello frend','Hello friend').join(''),/拼写/);
console.log('Passed: missing, extra and misspelled word explanations.');
