const assert=require('node:assert/strict');require('../typing-effects.js');const t=TypingEffects;
assert.ok(!t.matches('HELLO','hello'));assert.ok(t.matches('Hello I am Robin','Hello, I am Robin.'));assert.ok(t.matches('Hello! I am Robin?','Hello, I am Robin.'));assert.ok(!t.matches('hello I am Robin','Hello, I am Robin.'));assert.ok(!t.matches('HelloI am Robin','Hello, I am Robin.'));assert.ok(!t.matches('Hello  I am Robin','Hello, I am Robin.'));assert.ok(!t.matches(' Hello I am Robin','Hello, I am Robin.'));assert.ok(t.matches('Dont stop','Don’t stop!'));assert.equal((t.slots('hello').match(/>_<\/span>/g)||[]).length,5);assert.ok(t.slots('hello','H').includes('bad'));assert.ok(t.slots('Hello','H').includes('good'));assert.equal(t.slots('Hi, Sam.','Hi S',4),t.slots('Hi, Sam.','Hi, S',5));assert.ok(!t.highlight('Hi, Sam.','Hi Sam').includes('bad'));assert.ok(t.highlight('Hi, Sam.','hi Sam').includes('bad'));assert.ok(t.slots('a','<').includes('&lt;'));t.clickSound();console.log('Passed: exact case and spacing, ignored punctuation, contractions, aligned slots/cursor and source feedback.');
assert.equal(t.errorCount('Hello','hello'),1);assert.equal(t.errorCount('Hello, Robin.','Hello Robin'),0);assert.equal(t.errorCount('Hello','Hello!'),0);assert.equal(t.errorCount('Hi','Hi '),1);t.errorSound();console.log('Passed: live error counting and unsupported-audio error-tone fallback.');
const submitted=TypingEffects.submittedWords;
assert.deepEqual(submitted('Hello, I am Robin.','Hello I are Robin').errors.map(w=>w.value),['am']);
assert.deepEqual(submitted('Hello, I am Robin.','I am Robin').errors.map(w=>w.value),['Hello']);
assert.deepEqual(submitted('Hello I am Robin','Hello I  am Robin').errors.map(w=>w.value),['am']);
assert.deepEqual(submitted('Hello I am Robin','Hello I am Robin today').extras,['today']);
console.log('Passed word alignment, omitted words, extra words and spacing.');

assert.match(t.slots('very much'),/class="letter-slot slot-space[^"]*">_<\/span>/);

assert.deepEqual(TypingEffects.inputCounts('Assembly','As','Assx'),{entered:2,correct:1});
assert.deepEqual(TypingEffects.inputCounts('Assembly','Assx','Ass'),{entered:0,correct:0});
assert.deepEqual(TypingEffects.inputCounts('Assembly','Assxmbly','Assembly'),{entered:1,correct:1});
