// @Author: XieBaoBin

import type { FirstLook } from '../../knowledge/firstLook'

export const firstLooks = {
  translation: {
    prompt: [
      'A gift card starts “encre ___”. Red and blue ink share that start. Where do you check next?',
      '法语卡片开头写着 encre ___，红墨水和蓝墨水开头一样。下一步该查哪里？',
    ],
    choices: [
      ['The French start', '只看已写法语'],
      ['The English note', '回看英语原句'],
    ],
    correct: 1,
    why: [
      'Both colors look identical in French so far, so only the English card settles the color. Below, check how the decoder reads the encoded English source.',
      '只看开头那段法语分不出颜色，必须回头查原句。下面的追踪会看解码器怎样从原句记忆里挑出颜色。',
    ],
  },
  architecture: {
    prompt: [
      'You are translating a tricky sentence card. Should you read the whole card before writing the first word?',
      '要翻译一张带多义词的短句卡，动笔写第一个词前，先读完全句有帮助吗？',
    ],
    choices: [
      ['Read it all first', '先读完整句'],
      ['Read one word only', '只看第一个词'],
    ],
    correct: 0,
    why: [
      'Later words often settle what an earlier word means. In this layout, the left side reads every source word before the right side writes one word at a time.',
      '后面的词常能帮前面的词定意思。这里左侧先把整句原文读全，右侧再从左到右逐词写译文。',
    ],
  },
  'self-attention': {
    prompt: [
      'You hear “bat” right next to “cave” and “wings”. Do nearby words help you pick the right meaning?',
      '句子里「苹果」挨着「手机」和「充电」。邻居词能帮你分清它的意思吗？',
    ],
    choices: [
      ['Neighbors help decide', '邻居词能帮忙定'],
      ['Check the word alone', '只看这一个词'],
    ],
    correct: 0,
    why: [
      'Neighbors rule out baseball bats and point to the animal. Below, watch how one word checks all neighbors in the same sentence and collects stronger weights from matches.',
      '周围的词会提示当前说的是品牌还是水果。下面看每个词怎样和同句所有词比对，并从最相关的邻居收信息。',
    ],
  },
  'causal-attention': {
    prompt: [
      'You guess a hidden story word by word. If the next line leaks into your view, can you test your real skill?',
      '看上文猜下一词时，如果下一行的答案漏进了视线，还能测出真本事吗？',
    ],
    choices: [
      ['Yes, peeking helps', '能，偷看更准'],
      ['No, cover future words', '不能，得遮住后面'],
    ],
    correct: 1,
    why: [
      'Peeking turns guessing into copying. Below, toggle the mask off and on to see how covering future words keeps earlier predictions unchanged.',
      '偷看后面就成了抄答案。下面试着开关遮罩，看看遮住未来词后，前面的预测怎样保持不变。',
    ],
  },
  'cross-attention': {
    prompt: [
      'English puts “black” first in “black cat”, while French puts “noir” last in “chat noir”. Must words align in order?',
      '中文说「黑猫」，法语写成「chat noir（猫 黑）」。翻译时一定要按从左到右顺序对吗？',
    ],
    choices: [
      ['Stay in order', '死按原顺序对'],
      ['Jump to the match', '直接跳到对应词'],
    ],
    correct: 1,
    why: [
      'Different languages flip word order. Below, trace how each translated word jumps directly to whichever source position holds the clue it needs.',
      '不同语言词序常会倒置。下面看译文每写一步，怎样直接跳去给原句最匹配的位置最高分。',
    ],
  },
  scaling: {
    prompt: [
      'Scores are 2 vs 1 in Round A, and 200 vs 100 in Round B. Which round makes a sharing rule pile almost everything on top?',
      'A 局得分是 2 对 1，B 局全放大成 200 对 100。按分差指数分份额时，哪局更容易一家独大？',
    ],
    choices: [
      ['Round B (huge gap)', 'B 局（分差太大）'],
      ['Round A (small gap)', 'A 局（分差更小）'],
    ],
    correct: 0,
    why: [
      'Oversized scores leave almost nothing for second place, flattening any learning feedback. Dividing by the width root pulls scores back into a balanced range.',
      '分差放得太大时，第一名几乎拿走 100%，微调斜率也跟着变平。除以坐标数的平方根，就是先把分数拉回温和尺度。',
    ],
  },
  'multi-head': {
    prompt: [
      'You want a Lego piece that is both red and flat. Should two helpers split color and shape, or let one merge both?',
      '找一块又红又扁的积木，是两个人分开盯颜色和形状再汇总，还是全混在一张表里看？',
    ],
    choices: [
      ['One blended check', '只用一张混合表'],
      ['Split and merge', '分头看再汇总'],
    ],
    correct: 1,
    why: [
      'Separate watchers do not compete over one checklist. Watch how two heads collect distinct clues side by side before mixing them into one answer.',
      '分开盯不同线索，就不用把所有关系硬挤进一套权重。下面看两个头分别算完后怎样拼在一起再混合。',
    ],
  },
  'positional-encoding': {
    prompt: [
      'Put “dog”, “chases”, “cat” in a bag and shake it. Without seat tags, can you still tell who chased whom?',
      '把「狗」「追」「猫」三张词卡放进袋子摇匀。不标座位号，还分得清谁追谁吗？',
    ],
    choices: [
      ['Yes, the words tell', '能，看词就行'],
      ['No, order is lost', '不能，顺序丢了'],
    ],
    correct: 1,
    why: [
      'Comparing cards in a bag ignores where each one sat. Below, watch how adding a different wave stamp per seat separates position 0 from position 2.',
      '袋子里的卡只看字面分不出先后。下面看给每个座位加上不同的波形标记后，同一个词站在不同位置会怎样区分。',
    ],
  },
  'ffn-postnorm': {
    prompt: [
      'You lay clear tracing paper over a drawing to add edits. If your new sketch goes wrong, is the base drawing still there?',
      '在底画上盖透明纸画修改，如果新画的那几笔偏了，底下的原画还在吗？',
    ],
    choices: [
      ['Yes, kept below', '在，原画保留着'],
      ['No, it is erased', '不在，已被擦掉'],
    ],
    correct: 0,
    why: [
      'Keeping the base drawing means the new layer only adds changes onto it. Below, see how the shortcut carries the input into addition before rescaling.',
      '透明纸只在底画上叠加增量，原画信号不会丢。下面看捷径怎样把原输入加回新变换，再一起做归一化。',
    ],
  },
  'weight-tying': {
    prompt: [
      'Fifty animal cards are used both to read clues and to pick answers. Should you print one shared chart or two separate ones?',
      '用 50 种动物卡玩读题和选答，是合用同一张对照表省事，还是做两张各不相干的表？',
    ],
    choices: [
      ['Two separate charts', '做两张分开的表'],
      ['One shared chart', '读写共用同一张表'],
    ],
    correct: 1,
    why: [
      'One chart halves table memory and keeps input and output words matching. Below, compare how scaling input lookups keeps them clearer than position waves.',
      '共用一张表既省参数，又让读写落在同一坐标系。下面看把输入查表数值放大后，怎样不被位置信号盖住。',
    ],
  },
  complexity: {
    prompt: [
      'Four friends around a table can talk all at once, instead of passing notes down a line. Which finishes faster?',
      '4 个人围坐小桌直接两两开口，比起排成一队逐个递纸条，哪种更利落？',
    ],
    choices: [
      ['All talk at once', '围桌直接对话'],
      ['Pass down the line', '排队逐个传纸条'],
    ],
    correct: 0,
    why: [
      'On short rows, connecting every pair skips waiting in line and does less total work. Drag sentence length below to find where direct linking starts costing more.',
      '短句时两两直连不仅不用排队，总步数往往还更少。下面拖动句长，看直接互连和逐词接力在哪里交叉。',
    ],
  },
  'path-count': {
    prompt: [
      'Seat 1 wants to send a note to Seat 8. How many passes does it take if neighbors can only hand off next door?',
      '1 号座给 8 号座递纸条，每次只能交给紧挨着的同桌，最少得经几次手？',
    ],
    choices: [
      ['1 pass', '1 次'],
      ['7 passes', '7 次'],
    ],
    correct: 1,
    why: [
      'Stepping door to door takes 7 hops where clues can fade, while a direct wire crosses in 1. Compare step counts below as you switch linking rules.',
      '挨个接力必须走 7 跳，直连通道则只需 1 跳。下面切换规则，直接对比两种连接的最短步数。',
    ],
  },
  training: {
    prompt: [
      'Your paper ball lands left of the hoop. Which way should you move your aim for the very next toss?',
      '纸团扔偏到了篮筐左边。下一次瞄准该往哪边微调？',
    ],
    choices: [
      ['Nudge toward right', '往右边调一点'],
      ['Aim farther left', '往更左边瞄'],
    ],
    correct: 0,
    why: [
      'Seeing where the target sits shows the exact direction to fix your mistake. Watch below how one parameter moves after checking the reference word.',
      '对照真实目标才能确定纠偏方向。下面看核对参考词之后，权重朝哪个方向挪动、下次概率怎么变。',
    ],
  },
  batching: {
    prompt: [
      'You have two thin pamphlets and two thick albums to pack in two equal boxes. Which pairing wastes less box foam?',
      '有两本薄手册和两本厚画册，分装两个一样高的箱子。怎么分装浪费的空位最少？',
    ],
    choices: [
      ['Mix thin and thick', '一薄一厚混装'],
      ['Thin together, thick too', '薄跟薄、厚跟厚'],
    ],
    correct: 1,
    why: [
      'Every box fits its tallest book, so mixing sizes pads the thin one with air. Below, group sentences by length and count the empty slots saved.',
      '每个箱子都得按最高的那本留高度，混装会多出大片空气。下面重新分组，数数省下了多少空白补位。',
    ],
  },
  adam: {
    prompt: [
      'A tiny pebble jerks your wagon handle sideways once. Should you swerve wildly or stay mostly with your steady path?',
      '拉小车时一颗小石子让把手突然歪了一下。该猛拐大弯，还是结合前几步的方向稳步微调？',
    ],
    choices: [
      ['Keep steady blend', '结合前几步稳着调'],
      ['Swerve hard right away', '只按这一歪猛拐'],
    ],
    correct: 0,
    why: [
      'One noisy bump can pull you off track if you forget prior steps. Follow two opposite moves below to see how a running average calms the swing.',
      '只看单步抖动很容易来回猛冲。下面连续走两步相反斜率，看滑动平均怎样把剧烈摆动压平。',
    ],
  },
  gradient: {
    prompt: [
      'On a foggy hillside, one step to the right feels lower than where you stand. Which move goes downhill?',
      '大雾里站山坡上，往右探半步觉得地势更低。往哪走是下坡？',
    ],
    choices: [
      ['Step to the right', '往更低的右边走'],
      ['Step to the left', '往反方向左边走'],
    ],
    correct: 0,
    why: [
      'Checking the local tilt tells you which way lowers the error without seeing the whole curve. Nudge the dial below to read the slope at this spot.',
      '不用看全山，量出脚下往哪边倾斜就能找下坡路。下面轻拨参数，亲手读出当前位置的局部斜率。',
    ],
  },
  schedule: {
    prompt: [
      'Starting a bike on loose gravel toward a stop line: is it safer to sprint full speed at second zero or build up gently?',
      '碎石路上刚起步蹬车，前方要稳稳停线。第 0 秒就全力冲刺安全，还是先慢稳住再加速、临近收慢？',
    ],
    choices: [
      ['Build up, then ease', '先稳步提速再收慢'],
      ['Sprint from zero', '起步就全力冲刺'],
    ],
    correct: 0,
    why: [
      'Big moves while weights are chaotic overshoot badly, and big moves near the end miss the target. Watch how warmup and decay trade off across training steps.',
      '刚起步参数乱时步子太猛容易跑偏，快到终点时不减速又会冲过头。下面对比预热与衰减两段谁起主导。',
    ],
  },
  smoothing: {
    prompt: [
      'In a guessing game where a prompt can be noisy, is it wiser to leave a tiny chance on other doors or go 100% all-in?',
      '玩偶尔会出歧义题的猜门游戏，是留一丁点机会给其他门，还是永远 100% 押死一扇门？',
    ],
    choices: [
      ['Always bet 100% on one', '永远 100% 押死一门'],
      ['Keep a tiny cushion', '给备选留一点余地'],
    ],
    correct: 1,
    why: [
      'Forcing 100% confidence drives scores to extremes and hurts on borderline examples. Adjust the target share below to see the exact fraction given to rivals.',
      '逼模型给 100% 绝对把握会把分数推向极端。下面调整目标确定度，直接看备选词分到了多少余量。',
    ],
  },
  dropout: {
    prompt: [
      'During practice, the coach rests one relay runner at random. Does the team stay brittle or learn backup paths?',
      '训练时教练随机让一名接力队员歇一轮，全队会变得更脆弱还是学会互相补位？',
    ],
    choices: [
      ['Learns backup paths', '学会多路补位'],
      ['Only one star carries', '只敢死靠一个人'],
    ],
    correct: 0,
    why: [
      'Any side link may switch off during a round, so useful signals spread out and the main path keeps carrying the base. Toggle dropout below to see what survives.',
      '支路随时可能被关掉，信号就不敢全押在某一点，而直通主路依然把底数送过去。下面开关屏蔽，看看什么留了下来。',
    ],
  },
  evidence: {
    prompt: [
      'To test if new shoes beat old shoes, should you time both pairs on the same flat track or one uphill and one downhill?',
      '比两双跑鞋谁更快，该在同一条平地跑道计时，还是一个跑上坡一个跑下坡？',
    ],
    choices: [
      ['Same flat track', '同一条平地跑道'],
      ['Up vs down hill', '分别跑上坡与下坡'],
    ],
    correct: 0,
    why: [
      'A higher score only counts when both models face the same dataset and setup. Pick a test row below to pair each model size with its exact score gap.',
      '只有在同一数据集和相同口径下，高出的分数才作数。下面选一组测试集，对照基础版与大模型的实测差距。',
    ],
  },
  beam: {
    prompt: [
      'Path A starts easy then hits mud; Path B starts stiff then turns smooth. What can picking step 1 miss?',
      'A 路第一步轻松但后面全泥坑，B 路第一步小跨步后面全是平路。每步只挑当前最省力的走法，会错过什么？',
    ],
    choices: [
      ['Better full trip', '会错过更好的整路'],
      ['Hitting the mud', '一定会避开泥坑'],
    ],
    correct: 0,
    why: [
      'The single top opening word can lead into a weak ending. Track two live paths below to see how keeping a second choice finds the better whole phrase.',
      '开头分数最高的单个词，后面可能接不下好句子。下面同时追踪两条候选路径，看多留一手怎样反超。',
    ],
  },
  bleu: {
    prompt: [
      'Target: “the black bird”. Guess A scrambles every word; Guess B keeps “black bird” together. Who keeps order?',
      '标准句是「黑鸟飞走了」。甲句词全乱序，乙句保留了「黑鸟」只换末尾一词。谁保留了词组顺序？',
    ],
    choices: [
      ['Guess B keeps order', '乙句保留词组顺序'],
      ['Both score identical', '两句词数一样就同分'],
    ],
    correct: 0,
    why: [
      'Counting single words alone misses jumbled grammar, so scoring checks neighboring chunks of 1 to 4 words too. Edit the guess below and watch each chunk count update.',
      '只数单个词抓不住语序乱套，所以还要数 2 词、3 词、4 词连续短语的命中。下面改几个词，看各级短语得分怎样变化。',
    ],
  },
  ablations: {
    prompt: [
      'Your cake rose higher today. To test if an extra egg caused it, should you change the flour and oven too, or just the egg?',
      '蛋糕今天发得特别好，想验明是不是多加了一个蛋起的作用，该把面粉和烤温全换了，还是只变鸡蛋数？',
    ],
    choices: [
      ['Change everything once', '一次全改看效果'],
      ['Change only the egg', '其余不动只改蛋'],
    ],
    correct: 1,
    why: [
      'Changing several knobs at once hides which one helped or hurt. Flip one design option below against the same base row to isolate its exact effect.',
      '好几项一起改就分不清是谁拉高了分数。下面对照同一基准行每次只动一项设置，看分数往哪边走。',
    ],
  },
  parsing: {
    prompt: [
      'When nesting small boxes inside a big box, what happens if you open two lids and forget to close one?',
      '大盒套小盒打包时，打开了两个盒盖却忘盖回其中一个，盒子的层套结构会怎样？',
    ],
    choices: [
      ['The boxes still align', '盒子还能照常对齐'],
      ['The nesting breaks', '嵌套结构会乱套'],
    ],
    correct: 1,
    why: [
      'Brackets mark nested word groups just like box lids, so balanced pairs keep phrases intact. Step through the brackets below to see which boxed spans match.',
      '括号就像箱盖一样把相邻词层层套成短语组，开合必须成对。下面检查序列生成的括号，核对哪些短语完全对上了。',
    ],
  },
  subwords: {
    prompt: [
      'You stamp letters one by one, and “lo” repeats in “low”, “lower”, “lowest”. Which two-letter stamp saves the most work?',
      '手里只有单字母印章，「low」「lower」「lowest」里「lo」反复出现。先新刻哪一对双字母印章最省事？',
    ],
    choices: [
      ['The pair “lo”', '把 lo 合成一枚'],
      ['A pair used once', '挑只用过一次的'],
    ],
    correct: 0,
    why: [
      'Turning the most common neighbor pair into one piece shrinks common words while keeping pieces for rare words. Adjust counts below to see which merge happens first.',
      '先把最常挨在一起的两个字合成一块，常用词变短、生词仍能拆开拼。下面改变出现次数，看谁先被合并。',
    ],
  },
  perplexity: {
    prompt: [
      'A sticker sits behind closed doors. Is guessing right out of 2 doors less surprising than guessing right out of 10?',
      '贴纸藏在门后。从 2 扇门里猜中，还是从 10 扇门里猜中，哪一种没那么让人意外？',
    ],
    choices: [
      ['2 doors (less surprise)', '2 扇门（更不意外）'],
      ['10 doors (less surprise)', '10 扇门（更不意外）'],
    ],
    correct: 0,
    why: [
      'A chance of 1/2 means narrowing it down to 2 equal doors instead of 10. Below, change the model’s chance on the true word and read the effective number of doors.',
      '猜中概率 1/2 相当于在 2 扇等机会门里挑，远比 10 扇门轻松。下面改写模型给真词的概率，观察等效门数怎样跳。',
    ],
  },
  'length-penalty': {
    prompt: [
      'Multiplying fractions below 1 shrinks products. Competing on raw products alone, does a 1-word answer beat 5?',
      '小于 1 的数连乘会越乘越小。若直接比概率连乘积，1 个词的短答会占 5 个词长句的便宜吗？',
    ],
    choices: [
      ['No, longer wins easily', '不会，长句天然占优'],
      ['Yes, short beats long', '会，短答少乘几次占优'],
    ],
    correct: 1,
    why: [
      'Four fewer fractions below 1 keep a clipped reply artificially high. Dividing by a length factor below lets longer complete answers catch up fairly.',
      '少乘四次小于 1 的小数，会让偷懒截断的短答分数虚高。下面开关长度归一化，看完整长句怎样反超。',
    ],
  },
  interpretation: {
    prompt: [
      'Box A and Box B both hold the exact same toy. If you stare 90% at Box B instead of Box A, does the toy you take home change?',
      'A 盒和 B 盒里装着完全一样的玩具。把 90% 的目光从 A 盒改盯到 B 盒，最后拿到手的玩具会变吗？',
    ],
    choices: [
      ['No, same toy inside', '不会，装的东西一样'],
      ['Yes, staring swaps it', '会，换个盒盯就变了'],
    ],
    correct: 0,
    why: [
      'Attention only sets how much weight goes to each box, not what content is stored inside. Watch below how shifting the brightest spot can leave the output unchanged.',
      '注意力权重只管分摊比例，不管盒子里装的内容一不一样。下面移动最亮的那一格，看传出来的数值变没变。',
    ],
  },
  blueprint: {
    prompt: [
      'A tray with 2 muffins rides through 6 identical ovens that change heat, not count. How many muffins leave oven 6?',
      '一盘 2 个蛋糕依次经过 6 个恒温烤炉，炉子只加热不加减个数。出第 6 个炉子时，盘上有几个蛋糕？',
    ],
    choices: [
      ['2 muffins', '还是 2 个'],
      ['12 muffins', '变成 12 个'],
    ],
    correct: 0,
    why: [
      'More layers refine each row in place instead of multiplying the number of positions. Step through the stack below to track the exact table width at each stage.',
      '叠再多层都是在原位深化每个位置的特征，不会把词元数量乘倍。下面跟踪两句词通过 6 层后的实际尺寸。',
    ],
  },
  phase: {
    prompt: [
      'A clock’s fast minute hand visits 12 over and over, while the hour hand moves slowly. Why read both hands together?',
      '时钟分针每小时都转回 12，时针走得慢得多。为什么合看两根针才能认准时刻？',
    ],
    choices: [
      ['Slow hand breaks ties', '慢针能区分第几圈'],
      ['Both always match', '两根针永远指一处'],
    ],
    correct: 0,
    why: [
      'When the fast clock repeats, the slow hand stands at a fresh spot, giving each turn its own mark. Below, move along positions to watch the fast and slow hands spin.',
      '快针绕回原位时，慢针走到了新刻度，合起来就能在很长段落里不重样。下面移动词位，对比快慢指针怎样转动。',
    ],
  },
  'overlap-counts': {
    prompt: [
      'You lost 3 cars; your puppy fetches 5 toys, 2 of them yours. Which total asks what fraction returned?',
      '丢了 3 辆小车，小狗叼回 5 件玩具里有 2 辆是你的车。算「丢的车找回几分之几」，分母用谁？',
    ],
    choices: [
      ['5 returned toys', '叼回的 5 件玩具'],
      ['3 lost cars', '原本丢的 3 辆小车'],
    ],
    correct: 1,
    why: [
      'Dividing the 2 hits by 3 asks how much you recovered, while dividing by 5 asks how clean the pile is. Switch lists below to match each fraction with its question.',
      '同样命中 2 辆，除以 3 问找全了多少（召回），除以 5 问叼回里有多少对（精确）。下面切换比对口径看清两种分母。',
    ],
  },
  'mean-factor': {
    prompt: [
      'A two-round game has a 1/2 chance per round (1/4 overall). What equal chance per round still gives 1/4?',
      '两关每关机会都是 1/2，两关连过是 1/4。要换成相等的单关概率保持总机会 1/4，单关是多少？',
    ],
    choices: [
      ['1/2 per round', '每关仍是 1/2'],
      ['1/8 per round', '劈成两半变 1/8'],
    ],
    correct: 0,
    why: [
      'Consecutive chances multiply instead of adding, so the equivalent single-step number comes from taking a root, not dividing by 2. Test unequal steps below.',
      '连续步骤的机会是相乘而不是相加，所以等效单步值要靠开方而不是直接折半。下面试试两步不等的概率怎么折中。',
    ],
  },
  'weighted-outcomes': {
    prompt: [
      'Half of a spinner pays 0 stickers and the other half pays 2. Over many spins, what is the average per spin?',
      '转盘一半印着 0 张贴纸，一半印着 2 张贴纸。多转很多次，平均每次大概得几张？',
    ],
    choices: [
      ['Always 2 stickers', '永远是 2 张'],
      ['1 sticker on average', '平均每次 1 张'],
    ],
    correct: 1,
    why: [
      'An average over many turns weights each wedge by its slice size, so the center can sit where no single slot lands. Adjust slice counts below to test this.',
      '按盘面份额加权后，长期均值完全可以落在盘面上没写的中间数。下面改动各格数量，对照每次期望得分。',
    ],
  },
  'norm-order': {
    prompt: [
      'You slice apples and dust them with cinnamon. Does washing the apples first give the same result as washing them after?',
      '苹果切块撒肉桂粉。是先洗苹果再切撒粉，和切完撒好粉再拿去冲洗，最后味道会一样吗？',
    ],
    choices: [
      ['Yes, same taste', '一样，顺序无关'],
      ['No, order matters', '不一样，顺序很关键'],
    ],
    correct: 1,
    why: [
      'Rescaling washes away part of whatever goes into it, so placing normalization before vs after adding changes the numbers. Compare both orders side by side below.',
      '归一化会重设进入它的数值尺度，所以摆在相加前还是相加后，留下的数字并不一样。下面用同一输入直接对比两种先后次序。',
    ],
  },
  'norm-affine': {
    prompt: [
      'Three bars share one ruler, then each keeps its own dial. Turning only the middle dial moves which bar?',
      '三条柱子先对齐到同一把尺上，随后各自配了独立伸缩旋钮。只拧中间那条的旋钮，哪条柱子会变？',
    ],
    choices: [
      ['Every bar moves', '三条一起跟着变'],
      ['Only the middle bar', '只有中间那条变'],
    ],
    correct: 1,
    why: [
      'Standardizing puts all features on a zeroed ruler, then each coordinate applies its own gain and shift so useful features recover scale independently.',
      '先统一对齐标尺后，每一维特征都会再乘自己专属的缩放系数、加上专属偏移。下面改动系数，看中间这一维怎样独立调整。',
    ],
  },
  'norm-shortcut': {
    prompt: [
      'You place a clear sheet over a photo and doodle on the sheet. If you change the doodle, does the photo underneath change?',
      '照片上盖一张透明膜画涂鸦。改透明膜上的涂鸦时，底下的原照片会跟着改吗？',
    ],
    choices: [
      ['No, stays intact', '不会，底照不变'],
      ['Yes, photo changes', '会，底照跟着变'],
    ],
    correct: 0,
    why: [
      'The shortcut wire delivers the untouched input x straight to the add junction, while the side branch supplies only an add-on change. Switch branch numbers below to verify.',
      '捷径线把原值 x 原样送进相加节点，支路只负责提供另外要加上的增量。下面改写支路数，检验捷径上是不是仍保留原样。',
    ],
  },
  'attention-mask-probe': {
    prompt: [
      'Today’s guess is written down; tomorrow’s note is sealed. Can swapping tomorrow’s note change today’s?',
      '今天的预测已经写在纸上，明天的消息封在信封里。换掉明天信封里的字条，会改掉今天的笔记吗？',
    ],
    choices: [
      ['Yes, it changes', '会改掉今天笔记'],
      ['No, if sealed shut', '封死就不会改'],
    ],
    correct: 1,
    why: [
      'Swapping a future word tests whether information actually leaks backward. Toggle the mask below to watch how turning it off lets the future noun alter today’s output.',
      '只换后面的词看前面输出变不变，是最直接的因果检验。下面开关遮罩，看看放开后未来词怎样立刻改动前面的结果。',
    ],
  },
  vector: {
    prompt: [
      'A bag report reads “red first, blue second: 2, 1”. Why does keeping that agreed slot order matter?',
      '约定好「先红后蓝」报出「2, 1」。守住这个前后顺序为什么重要？',
    ],
    choices: [
      ['Order sets meaning', '顺序决定谁是谁'],
      ['Total is always 3', '反正总数都是 3'],
    ],
    correct: 0,
    why: [
      'Swap the order without agreeing and 2 red, 1 blue becomes 2 blue, 1 red. Keep slot order fixed below so short number pairs stay clear to compare.',
      '不守顺序，2 红 1 蓝就会被误会成 2 蓝 1 红。下面试着添减积木，看固定位置的两个数怎样记录袋子里的东西。',
    ],
  },
  lookup: {
    prompt: [
      'Pool locker #4 holds a blue towel and #1 holds goggles. Does the number 4 tell you the towel color, or must you open #4?',
      '4 号柜放着蓝毛巾，1 号柜放着泳镜。单看柜号「4」能看出颜色吗，还是得按 4 号打开柜子？',
    ],
    choices: [
      ['4 means four times blue', '4 号代表蓝度 4 倍'],
      ['Open locker #4', '得打开 4 号柜来看'],
    ],
    correct: 1,
    why: [
      'The locker ID is only a row address, not a description of what sits inside. Select a word below to pull its stored numbers out of that row.',
      '编号只是门牌地址，本身不藏含义。下面选中一个词的编号，从参数表里翻开对应那一行取出坐标。',
    ],
  },
  dot: {
    prompt: [
      'You want 2 apples and 1 banana. Store A prices them $3 and $1. How do you add up your total bill?',
      '要买 2 个苹果和 1 根香蕉，A 店单价 3 元和 1 元。怎么算这家店的总账？',
    ],
    choices: [
      ['Multiply matches, add', '对应数量乘单价再加'],
      ['Add all four numbers', '四个数直接全加一起'],
    ],
    correct: 0,
    why: [
      'Pairing matching slots and summing turns two lists into one score. Match the cards below to watch which pairs multiply together.',
      '同格先相乘再把乘积加总，就把两排数变成一个得分。下面对照两张卡片，看看哪个键和查询配出最高分。',
    ],
  },
  share: {
    prompt: [
      'A jar has 3 green marbles and 1 yellow marble (4 total). Which fraction tells what share of the jar is yellow?',
      '罐里有 3 颗绿弹珠和 1 颗黄弹珠（共 4 颗）。黄弹珠占整罐的几分之几？',
    ],
    choices: [
      ['1 out of 3', '3 分之 1'],
      ['1 out of 4', '4 分之 1'],
    ],
    correct: 1,
    why: [
      'A share always divides one group by the total of every group so all pieces add to 1. Shift the counts below to see the slices update.',
      '算占比要把这一份除以全部总和，这样各份加起来才正好等于 1。下面改变两堆计数，看看份额怎么跟着变。',
    ],
  },
  probability: {
    prompt: [
      'Two teams finish with −1 and −3 points. If we turn scores into positive slices adding up to 100%, who gets more?',
      '两队得分是 −1 和 −3。如果都要换算成正数比例来分完 100%，哪队分得更大一块？',
    ],
    choices: [
      ['−1 gets more', '−1 分的拿更大块'],
      ['Neither gets a slice', '都是负数都没份'],
    ],
    correct: 0,
    why: [
      'Even negative scores can map smoothly to positive amounts while preserving order, then divide by their total to reach 100%.',
      '正负原始分数先按指数转成正数（大数依然更大）再除以总和，就能稳稳分完 100%。下面改写分数亲自看看。',
    ],
  },
  mix: {
    prompt: [
      'You pour 3 cups of hot water and 1 cup of cold water into one pitcher. Is the mix closer to hot or cold?',
      '壶里倒进 3 杯热水和 1 杯冷水混匀。水温会更偏向热水还是冷水？',
    ],
    choices: [
      ['Closer to cold', '更偏向冷水'],
      ['Closer to hot', '更偏向热水'],
    ],
    correct: 1,
    why: [
      'Each ingredient pulls the final mix toward itself according to its share. Watch below as two value cards blend in proportion to their weights.',
      '每份材料按所占权重把结果往自己这边拉。下面改变两张卡的权重，看取回的混合向量怎样移动。',
    ],
  },
  affine: {
    prompt: [
      'Ice cream costs $2 per scoop plus a $1 cone fee. If you order 0 scoops for just a cone, do you still pay $1?',
      '冰淇淋每球 2 元，另收 1 元蛋筒费。如果点 0 个球只拿空筒，还要付 1 元吗？',
    ],
    choices: [
      ['Yes, pay $1 base fee', '要，仍要付 1 元底费'],
      ['No, 0 times anything is 0', '不要，乘 0 全归零'],
    ],
    correct: 0,
    why: [
      'A layer multiplies inputs by weights and then adds a steady starting offset (bias) that remains even at zero. Change weights and bias below to see each effect.',
      '这一层把输入乘权重相加后再加一个固定偏移（偏置），哪怕输入是 0 也能抬起基准。下面调一调乘法和偏移各自改了哪里。',
    ],
  },
  spread: {
    prompt: [
      'Team A scored 49 and 51; Team B scored 10 and 90. Both average 50. Which pair is spread wider around 50?',
      '甲队考 49 和 51 分，乙队考 10 和 90 分，两队平均都是 50。哪队分数离中心散得更开？',
    ],
    choices: [
      ['Team A (49 and 51)', '甲队（49 和 51）'],
      ['Team B (10 and 90)', '乙队（10 和 90）'],
    ],
    correct: 1,
    why: [
      'Numbers with the same average can sit miles apart or huddle tight. Below, adjust the two inputs to watch how centering and dividing by spread standardize them.',
      '平均数相同的两组数，分散程度可能天差地别。下面改写两个数，看减去均值再除以离散幅度怎样把它们对齐。',
    ],
  },
} satisfies Record<string, FirstLook>
