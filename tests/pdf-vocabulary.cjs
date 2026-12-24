const assert = require('node:assert/strict');
require('../course-builder.js');
const draft = CourseBuilder.draft(
  "w h i t e [ w a i t ] 白色\ni v o r y ［ ‘aivəri ］ 乳白色\norange /ˈɒrɪndʒ/ 橙色\nwhite [waɪt] 白色"
);
assert.deepEqual(draft.words.map(({word, ipa, count}) => [word, ipa, count]), [
  ['white', '/wait/', 2], ['ivory', '/ˈaivəri/', 1], ['orange', '/ˈɒrɪndʒ/', 1]
]);
assert.equal(draft.words[0].meaning, '白色');
assert.equal(draft.words[0].example, '');
assert.equal(draft.ipaCount, 3);
const prose = CourseBuilder.draft('We listen to music.', [{word:'music', ipa:'/ˈmjuːzɪk/'}]);
assert.equal(prose.words.find(w => w.word === 'music').ipa, '/ˈmjuːzɪk/');
console.log('Passed spaced PDF headwords, source IPA, and ordinary prose.');
