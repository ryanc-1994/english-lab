(function(root){
const groups=[
 ['基本词性',[
  ['Noun','n.','名词','指人、事物、地点或抽象概念，可作主语或宾语。','The [teacher] opened a [book].','老师打开了一本书。'],
  ['Pronoun','pron.','代词','代替名词或名词短语，避免重复。','[She] gave [me] a book.','她给了我一本书。'],
  ['Verb','v.','动词','表示动作、状态或变化，构成谓语的核心。','They [work] near the school.','他们在学校附近工作。'],
  ['Adjective','adj.','形容词','描述名词的性质，也可在系动词后作表语。','The [red] bag is [heavy].','那个红色的包很重。'],
  ['Adverb','adv.','副词','修饰动词、形容词、其他副词或整个句子。','She speaks [very] [clearly].','她讲得很清楚。'],
  ['Determiner','det.','限定词','位于名词前，限定所指范围、归属或数量。','[These] books are for [my] class.','这些书是给我班上的。'],
  ['Preposition','prep.','介词','与名词短语等构成介词短语，表达时间、位置、方向等关系。','The keys are [under] the table.','钥匙在桌子下面。'],
  ['Conjunction','conj.','连词','连接词、短语或分句。','We stayed inside [because] it rained.','因为下雨，我们留在了室内。'],
  ['Interjection','interj.','感叹词','独立表达情绪、惊讶或反应。','[Wow], that was fast!','哇，那真快！'],
  ['Numeral','num.','数词','表示数量或顺序，在不同用法中可充当限定词等成分。','[Three] students finished the exercise.','三名学生完成了练习。'],
  ['Particle','part.','小品词','参与构成特定语法结构或短语动词。','Please turn [off] the lights.','请关灯。'],
 ]],
 ['常见细分',[
  ['Proper Noun','proper n.','专有名词','表示专有名称，通常首字母大写。','[London] is a large city.','伦敦是一座大城市。'],
  ['Common Noun','common n.','普通名词','表示同类的人、事物或概念。','The [city] has a new [library].','这座城市有一座新图书馆。'],
  ['Countable Noun','C','可数名词','可用数词计数，通常有单复数。','I bought two [apples].','我买了两个苹果。'],
  ['Uncountable Noun','U','不可数名词','表示通常不直接按个数计算的事物或概念。','We need some [information].','我们需要一些信息。'],
  ['Transitive Verb','vt. / T','及物动词','可直接带宾语，说明动作涉及的对象。','She [opened] the window.','她打开了窗户。'],
  ['Intransitive Verb','vi. / I','不及物动词','这个用法可以不带直接宾语。','The baby [slept] well.','宝宝睡得很好。'],
  ['Linking Verb','linking v.','系动词','连接主语和表语，说明主语的状态或特征。','The soup [smells] good.','这汤闻起来很香。'],
  ['Auxiliary Verb','aux. v.','助动词','与主要动词共同构成时态、疑问、否定或被动。','They [have] finished the work.','他们已经完成了工作。'],
  ['Modal Verb','modal v.','情态动词','表达能力、可能性、义务等，后面接动词原形。','You [should] call her.','你应该给她打电话。'],
  ['Article','art.','冠词','限定名词，包括 a、an、the，通常归入限定词。','I saw [an] owl in [the] garden.','我在花园里看到一只猫头鹰。'],
  ['Coordinating Conjunction','coord. conj.','并列连词','连接语法地位相同的成分。','We can walk [or] take a bus.','我们可以走路或坐公交。'],
  ['Subordinating Conjunction','subord. conj.','从属连词','引导从句，并表达原因、条件或时间等关系。','Call me [when] you arrive.','你到了就给我打电话。'],
  ['Cardinal Numeral','card. num.','基数词','回答「多少」。','[Five] people joined the class.','五个人加入了这个班。'],
  ['Ordinal Numeral','ord. num.','序数词','表示排列中的顺序。','Her office is on the [second] floor.','她的办公室在二楼。'],
 ]]
];
root.PartsOfSpeech={groups};
})(window);
