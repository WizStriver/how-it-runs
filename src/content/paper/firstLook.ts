// @Author: XieBaoBin

import type { FirstLook } from '../../knowledge/firstLook'

export const firstLooks = {
  translation: {
    prompt: [
      'Both red ink and blue ink start with “encre” in French. Which note tells you the missing color?',
      '红墨水和蓝墨水译成法语，开头都写 encre。想补上颜色，该看哪张纸条？',
    ],
    choices: [
      ['The French start', '只看已写法语'],
      ['The English note', '回看英语原句'],
    ],
    correct: 1,
    why: [
      'The French word “encre” tells us only that it is ink. Switch the English color and see which French word changes.',
      '法语 encre 只告诉我们这是墨水。换一下英文里的颜色，看看法语里哪个词跟着变。',
    ],
  },
  architecture: {
    prompt: [
      'The first word on a card is “bank”. Where would you look for clues to whether it means a place for money or the side of a river?',
      '卡片上的 bank 可以指银行，也可以指河岸。去哪里找线索，能帮你分清它指什么？',
    ],
    choices: [
      ['Read it all first', '先读完整句'],
      ['Read one word only', '只看第一个词'],
    ],
    correct: 0,
    why: [
      'The word “river” later on can clear up the meaning. Our reader can use the whole source sentence before the writer starts.',
      '后面出现的 river（河流）能帮你判断。模型读完整句原文，再开始写译文。',
    ],
  },
  'self-attention': {
    prompt: [
      'You hear “bat”, “cave” and “wings” together. What makes you think of the animal instead of a baseball bat?',
      '听到「苹果」「手机」「充电」，什么线索让你想到品牌而非水果？',
    ],
    choices: [
      ['The other words', '旁边两个词'],
      ['The word “bat” alone', '只看「苹果」'],
    ],
    correct: 0,
    why: [
      'The surrounding words change how we read “bat”. Next see how much information “bank” takes from “river” and “boat”.',
      '旁边的词帮我们读懂「苹果」。接着看 bank 从 river（河流）和 boat（船）各取多少信息。',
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
      '“Le chat noir” means “the black cat”. The last French word, “noir”, means black. Where can the writer find a clue for the second English word?',
      '法语 le chat noir 按顺序是「这只、猫、黑色」，英文却是 the black cat。要写英文第二个词 black，该去哪里找线索？',
    ],
    choices: [
      ['Only the second word', '只看第二个词'],
      ['Look ahead to “noir”', '往后看 noir'],
    ],
    correct: 1,
    why: [
      'Colors can come after the noun in French. The writer can draw on every source word and give the biggest share to “noir”.',
      '法语可以把颜色放在名词后面。写英文时可以参考全部原文词，把最大份额给 noir。',
    ],
  },
  scaling: {
    prompt: [
      'Each extra point doubles your tickets. In round A you lead by 1 point. In round B you lead by 10. When do you have almost all the tickets?',
      '平分时双方各有一张票。你每多得 1 分，手里的票数就翻倍。A 局领先 1 分，B 局领先 10 分。哪局你几乎能拿到全部票？',
    ],
    choices: [
      ['B · 10 points ahead', 'B 局，领先 10 分'],
      ['A · 1 point ahead', 'A 局，领先 1 分'],
    ],
    correct: 0,
    why: [
      'Doubling ten times gives 1,024 tickets to 1. Attention uses a different multiplier, about 2.72. Try shrinking the gap before handing out shares.',
      '连翻十次倍，双方票数就成了 1024 比 1。注意力每分约乘 2.72。试试先缩小分差再分份额。',
    ],
  },
  'multi-head': {
    prompt: [
      'One block is the closest match in color, another in shape. Which report keeps both clues?',
      '一块积木颜色最像，另一块形状最像。怎么记录才能保留这两条线索？',
    ],
    choices: [
      ['Keep one overall winner', '只记总分第一名'],
      ['Keep both matches', '分别记两项的结果'],
    ],
    correct: 1,
    why: [
      'One winner can hide the other match. Two attention heads can each collect a different clue. Compare the result with one head switched off.',
      '只记一个冠军会漏掉另一条线索。两个注意力头可以分别取回不同信息。关掉其中一个头，比比结果。',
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
      'The clear sheet carries only the edits. A shortcut delivers the original to the point where the two are added. After that the model adjusts the combined numbers.',
      '透明纸上只有改动。捷径把原值直接送到两份相加的地方。相加后，模型还会调整这组数。',
    ],
  },
  'weight-tying': {
    prompt: [
      'Reading and answering use the same 50 animal cards. Which plan needs fewer printed rows?',
      '读题、选答都用相同的 50 张动物卡。哪种办法要印的行数更少？',
    ],
    choices: [
      ['Two separate charts', '做两张分开的表'],
      ['One shared chart', '读写共用同一张表'],
    ],
    correct: 1,
    why: [
      'One shared chart needs 50 rows instead of 100. Watch how the same row helps the model both read a word and score it as a possible answer.',
      '两张表共需 100 行，共用一张只需 50 行。看看同一行数怎样既用来读词，又用来给候选词打分。',
    ],
  },
  complexity: {
    prompt: [
      'Four friends sit in a row. The first wants everyone to hear a message. Which way needs fewer rounds?',
      '四个人排成一排，第一个人要让所有人知道消息。怎么传，需要的轮数更少？',
    ],
    choices: [
      ['Tell everyone at once', '同时告诉所有人'],
      ['Pass down the line', '排队逐个传纸条'],
    ],
    correct: 0,
    why: [
      'One announcement reaches everyone. Passing a note takes three turns. Compare 4 words with 16 to see why fewer rounds can still mean more calculations.',
      '一起说只要一轮，逐个传要三轮。把 4 个词换成 16 个词，看看为什么轮数少，计算量却可能更大。',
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
      'Pack books 2, 3, 6 and 7 cm tall in pairs. Each box fits its taller book exactly. Which pairing leaves less air above the shorter books?',
      '把高 2、3、6、7 厘米的书两两装箱，每箱按其中较高的一本定高度。怎么配对让矮书上方的空隙最小？',
    ],
    choices: [
      ['2 with 6, 3 with 7', '2 配 6，3 配 7'],
      ['2 with 3, 6 with 7', '2 配 3，6 配 7'],
    ],
    correct: 1,
    why: [
      'Close heights leave 1 + 1 = 2 cm of gaps. Mixing heights leaves 4 + 4 = 8. Try the same pairings with sentences and count the empty spaces.',
      '相近的书放一起，只空出 1 + 1 = 2 厘米。高矮混放会空出 4 + 4 = 8 厘米。试着用同样的方法给句子配对。',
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
      'One bump may pass quickly. Remembering recent directions softens its effect. Set the second slope to −1 to see the two directions partly cancel.',
      '一次颠簸可能很快就过去。记住前几步的方向可以减轻影响。把第二次斜率选成 −1，看两个方向怎样抵消一部分。',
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
      'Two paths can carry a message. During practice one closes at random. Can the other still deliver its part?',
      '两条路都能送消息。练习时其中一条偶尔会封路，另一条还能送到自己的那份吗？',
    ],
    choices: [
      ['Yes, one path is open', '能，另一路还通着'],
      ['Both paths must stop', '两路都得停下'],
    ],
    correct: 0,
    why: [
      'The open path still carries its number. Switch the second path off and on. Watch what it sends when it gets a turn.',
      '直通的路仍然会送来它的数。关掉再打开第二条路，看看轮到它时会送来多少。',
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
      'Path A starts smoothly but ends in deep mud. Path B starts slowly and stays dry. Is the easiest first step enough to pick the fastest whole route?',
      'A 路起步轻松，后面却全是泥坑。B 路开头费劲，后面一路干爽。只看第一步就能选出全程最快的路吗？',
    ],
    choices: [
      ['No, B might win', '不能，B 可能反超'],
      ['Yes, A must win', '能，A 一定更快'],
    ],
    correct: 0,
    why: [
      'Path B can win later if we keep it in the running. Try keeping two possible first words and compare the complete phrases.',
      '留下 B 才有机会看到它后来反超。试试保留两个候选开头，再比一比完整短语。',
    ],
  },
  bleu: {
    prompt: [
      'The target is “the black bird”. A says “bird black the”. B says “a black bird”. Which keeps two neighboring words in order?',
      '原句是「那只 黑色的 鸟」。甲写「鸟 黑色的 那只」，乙写「一只 黑色的 鸟」。谁保留了相邻两个词的顺序？',
    ],
    choices: [
      ['B · a black bird', '乙，黑色的 鸟'],
      ['A · bird black the', '甲，鸟 黑色的'],
    ],
    correct: 0,
    why: [
      'Only B keeps “black bird” together in order. The score checks longer groups too. See what happens when the last word is repeated.',
      '只有乙保留了「黑色的 鸟」的顺序。评分还会检查更长的词组。看看重复最后一个词会怎样。',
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
      'Changing several things at once makes the cause hard to pin down. Check the settings carefully. In the one-head test, the authors also widened that head to keep the total width similar.',
      '同时改很多项，很难判断是哪一项起了作用。读表时也要留意配套改动。比如只用一个头时，作者也加宽了它，让总宽度相近。',
    ],
  },
  parsing: {
    prompt: [
      'In “the birds eat seeds”, one team marks “the birds” as the doer. Another marks “eat seeds” as the doer. The brackets fit both times. Are both labels right?',
      '「小鸟 吃种子」里，一人把「小鸟」标成谁在做，另一人把「吃种子」也标成谁在做。两边括号都配齐了，标签都对吗？',
    ],
    choices: [
      ['Yes, both have brackets', '对，括号都齐了'],
      ['Only “the birds” is right', '只有「小鸟」标对'],
    ],
    correct: 1,
    why: [
      '“Eat seeds” tells us what the birds do. A correct group needs both the right words and the right label. Change the second label and count the matches.',
      '「吃种子」说的是做什么。圈对词还要标对类别。改改第二组的标签，看这次能对几组。',
    ],
  },
  subwords: {
    prompt: [
      'You stamp “low”, “lower” and “lowest” one letter at a time. Which two-letter stamp would save more work, “lo” or “er”?',
      '把 low、lower 和 lowest 逐字母盖章。新刻一枚双字母印章，选 lo 还是 er 更省力？',
    ],
    choices: [
      ['Stamp “lo”', '选 lo'],
      ['Stamp “er”', '选 er'],
    ],
    correct: 0,
    why: [
      '“lo” appears three times and “er” once. Each double stamp saves one press. Change how often a word appears to see which pair gets joined first.',
      'lo 出现三次，er 只出现一次。每用一次双字母印章就少按一下。改变词的出现次数，看看哪对字母先合并。',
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
      'Both answers start with 1 point. Each word multiplies the score by 0.8. Which answer finishes with more points?',
      '两个答案都从 1 分起步，每写一个词，分数就乘 0.8。哪个答案最后分数更高？',
    ],
    choices: [
      ['Five words', '五个词的答案'],
      ['One word', '一个词的答案'],
    ],
    correct: 1,
    why: [
      'One word keeps 0.8. Five keep about 0.33. Longer answers have more chances to lose points. Try the length adjustment to see when the winner changes.',
      '一个词还剩 0.8 分，五个词只剩约 0.33 分。长答案多了几次扣分机会。试试按长度调整分数，看看谁能反超。',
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
      'Each oven warms two muffins without adding or removing any. The same tray passes through six ovens. How many muffins come out?',
      '一盘有两个蛋糕，依次经过六个只负责加热的烤炉。中间没有增减，最后盘里有几个蛋糕？',
    ],
    choices: [
      ['2 muffins', '还是 2 个'],
      ['12 muffins', '变成 12 个'],
    ],
    correct: 0,
    why: [
      'The same two muffins get warmer each time. Likewise, each layer changes the numbers in each row. Follow two translation rows through all six layers.',
      '两个蛋糕每次都会变热，数量不变。模型的每一层也会修改每行里的数。选解码器，跟着两行译文走过六层。',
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
      'You lost three toy cars. Your dog brings back five toys, including two missing cars. What total tells you how much of your lost collection you got back?',
      '你丢了 3 辆玩具车。小狗叼回 5 件玩具，其中 2 辆是你丢的车。要算丢的车找回了几分之几，该除以几？',
    ],
    choices: [
      ['5 returned toys', '叼回的 5 件玩具'],
      ['3 lost cars', '原本丢的 3 辆小车'],
    ],
    correct: 1,
    why: [
      'You found 2 of the 3 missing cars. A different question asks how many of the 5 toys were yours. Compare these two fractions with the cards below.',
      '丢的 3 辆里找回 2 辆。要是问叼回的玩具里几件是你丢的，才除以 5。用下面的卡片也算一算这两个比例。',
    ],
  },
  'mean-factor': {
    prompt: [
      'Everyone passes gate one. A quarter of them pass gate two. Can you make both gates equally hard and keep a quarter of the players at the end? How many should pass each gate?',
      '第一关人人过，第二关只过四分之一。想让两关同样难，最后仍有四分之一的人通关。每关该让多少人通过？',
    ],
    choices: [
      ['Half of those entering', '每关过一半'],
      ['A quarter each time', '每关过四分之一'],
    ],
    correct: 0,
    why: [
      'Start with 16 players. Half make 8, then half of 8 make 4. That is one quarter of the original 16. Try two different chances and find their equal replacement.',
      '16 人出发，先过一半剩 8 人，再过一半剩 4 人，正好占原来的四分之一。换一组难度不同的关卡试试。',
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
      'Dust an apple with cinnamon. Does rinsing the apple before adding the cinnamon taste the same as rinsing it afterward?',
      '往苹果上撒肉桂粉。先冲洗再撒粉，和先撒粉再冲洗，吃起来会一样吗？',
    ],
    choices: [
      ['Yes, same taste', '一样，顺序无关'],
      ['No, order matters', '不一样，顺序很关键'],
    ],
    correct: 1,
    why: [
      'Rinsing afterward washes some powder away. The model also has two steps whose order can matter. Follow the middle number through both arrangements.',
      '撒完再冲会洗掉一些粉。模型里也有两个步骤，调换顺序可能改变结果。跟着中间那个数走两遍。',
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
      'Each bar has its own controls. Find the two numbers for the middle box below. Reset all the controls and check that box again.',
      '每一条都有自己的旋钮。找出下面中间一格的两个旋钮读数，再把全部旋钮复位，看看中间格变成了多少。',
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
      ['Yes, the guess changes', '会，猜测跟着变'],
      ['No, the note is hidden', '不会，纸条被封住了'],
    ],
    correct: 1,
    why: [
      'Swapping a future word tests whether information actually leaks backward. Toggle the mask below to watch how turning it off lets the future noun alter today’s output.',
      '只换后面的词看前面输出变不变，是最直接的因果检验。下面开关遮罩，看看放开后未来词怎样立刻改动前面的结果。',
    ],
  },
  vector: {
    prompt: [
      'A note says “red first, blue second” and gives the counts [2, 1]. If someone reads them in the opposite order, what goes wrong?',
      '纸条约好「先红后蓝」，记着 [2, 1]。有人把顺序读反了，会弄错什么？',
    ],
    choices: [
      ['The count for each color', '每种颜色的数量'],
      ['The total block count', '积木总数'],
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
      'Two teams score −1 and −3. The higher score always gets more tickets, and both teams get some. Which team gets the bigger share?',
      '两队得分是 −1 和 −3。约好两队都有票，得分高的多拿。哪队分到的票更多？',
    ],
    choices: [
      ['−1 gets more', '−1 分的拿更大块'],
      ['The team with −3', '得 −3 分的队'],
    ],
    correct: 0,
    why: [
      '−1 is closer to zero, so it is the higher score. Try the rule below to turn any two scores into positive shares that add to 100%.',
      '−1 更接近零，所以分数更高。试试下面的规则，看看怎样让两边都拿到正的份额，合起来刚好 100%。',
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
      'The cone costs a dollar even when you buy no scoops. That fixed addition is a bias. Try changing the input and see which adjustments stay the same.',
      '即使不买冰淇淋球，筒还是要收 1 元。这笔固定调整叫偏置。换一组输入，找出哪两笔调整一直没变。',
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
