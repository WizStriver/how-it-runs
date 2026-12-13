import type { FirstLook } from '../../knowledge/firstLook'

export const lessonLooks: Record<string, FirstLook> = {
  'nielsen-neurons': {
    prompt: ['The lamp starts at 3 points. Each switch takes away 2. How many switches bring it to zero or below?', '灯有 3 分，每开一个开关就扣 2 分。开几个才能让分数降到零或更低？'],
    choices: [['One', '一个'], ['Two', '两个']],
    correct: 1,
    why: [
      'After one switch there is still 1 point. After two the score is −1. A neuron can use that crossing to decide whether to light up.',
      '开一个还剩 1 分，开两个变成负 1 分。下面的神经元就看分数有没有过这条线，决定亮还是灭。',
    ],
  },
  'nielsen-digits': {
    prompt: ['If you erase the top bar of a handwritten 7, which of these digits might it start to resemble?', '擦掉手写数字 7 顶上的一横，剩下的笔画更像哪个数字？'],
    choices: [['1', '1'], ['0', '0']],
    correct: 0,
    why: [
      'The slanted stroke can look like a 1. Turn off the top squares and check whether the model uses the same clue as you.',
      '剩下的斜线有点像 1。把最上面几格关掉，看看模型和你用的是不是同一条线索。',
    ],
  },
  'nielsen-descent': {
    prompt: ['Suppose you always guess 2. You see only the cards 0 and 1. Which way would you change your guess to get closer to both?', '你每次都猜 2。这一轮只看见 0 和 1 两张卡。想离这两张都近一点，猜的数该怎么改？'],
    choices: [['Smaller', '调小'], ['Bigger', '调大']],
    correct: 0,
    why: [
      'Both cards pull the guess down. The hidden cards 3 and 4 pull up. A small group can point a different way from the whole set.',
      '这两张都让你往小调，没看到的 3 和 4 却会让你往大调。一次只看一小组，方向可能跟看全部时不同。',
    ],
  },
  'nielsen-ch2-matrix-forward': {
    prompt: ['Two judges see a 2 and a 5. One counts only the first number, the other only the second. Must their scores match?', '两位评委都看到 2 和 5。一位只算第一个数，另一位只算第二个。两人的分数会一样吗？'],
    choices: [['Yes', '会'], ['No', '不会']],
    correct: 1,
    why: [
      'The same pair gives one judge 2 and the other 5. Each row in the table tells a different neuron how to count the very same inputs.',
      '同一对数，一位给 2 分，一位给 5 分。下面表里每一行都告诉一个神经元该怎样给同一组输入打分。',
    ],
  },
  'nielsen-ch2-bp-equations': {
    prompt: ['A tap feeds two pipes. One pipe is closed. If you turn the tap a little, which pipe can change the water level in a cup?', '一个水龙头接两根管子，一根关着，一根开着。轻轻拧动龙头，哪根管子能改变杯里的水量？'],
    choices: [['The open one', '开着的'], ['The closed one', '关着的']],
    correct: 0,
    why: [
      'A change has to reach the cup to matter. Follow the routes back from the error to find which earlier settings can affect it.',
      '变化得一路传到杯子才有影响。顺着误差往回看，就能找出前面哪些旋钮有用、影响多大。',
    ],
  },
  'nielsen-ch2-minibatch-step': {
    prompt: ['One exercise says to turn a dial two marks left. Another says two marks right. If each has an equal vote, what is the result?', '一道题建议旋钮左转两格，另一道题建议右转两格。两票一样重，合起来该怎么动？'],
    choices: [['Turn two marks', '转两格'], ['Stay put', '留在原处']],
    correct: 1,
    why: [
      'The two suggestions cancel. In a batch, collect all the suggestions from the same starting point before turning the dial.',
      '两个建议正好抵消。一小组题先从同一个起点各提建议，合起来以后才真的转动旋钮。',
    ],
  },
  'nielsen-ch2-speed-big-picture': {
    prompt: ['Ten routes share the same final bridge. To work out the length of every route, how often must you measure that bridge?', '十条路最后都过同一座桥。要算每条路的长度，桥至少得量几次？'],
    choices: [['Once', '一次'], ['Ten times', '十次']],
    correct: 0,
    why: [
      'Measure the shared part once and reuse it. Working backward through a network also lets many earlier calculations share a later result.',
      '量一次，记下长度，十条路都能用。沿网络倒着算，许多前面的步骤也能共用后面已经算好的结果。',
    ],
  },
  'nielsen-ch3-cross-entropy-softmax': {
    prompt: ['A dial is ten marks off. One rule moves it one mark per try, another moves it five. Which gets closer after one try?', '旋钮离正确刻度差 10 格。一条规则每次向目标挪 1 格，另一条挪 5 格。只试一次，哪条离目标更近？'],
    choices: [['One mark', '挪 1 格'], ['Five marks', '挪 5 格']],
    correct: 1,
    why: [
      'Five marks leaves five to go. One mark leaves nine. Compare how far the two training rules move a dial after a very confident wrong answer.',
      '挪 5 格后还差 5 格，挪 1 格后还差 9 格。下面让模型很有把握地猜错一次，比较两种打分规则各让旋钮动多少。',
    ],
  },
  'nielsen-ch3-overfitting-l1-l2': {
    prompt: ['A student memorizes every answer on one sheet. What would tell you if they learned the rule?', '学生把一张练习纸的答案全背下来了。怎样检查他有没有学会规律？'],
    choices: [['Give a fresh sheet', '换一张新卷子'], ['Repeat that sheet', '再做同一张']],
    correct: 0,
    why: [
      'A fresh sheet checks whether the rule travels. A curve can pass through every practice point and still miss new ones.',
      '新题能检验以前学的规律能不能用上。曲线可以穿过每一个练习点，却猜不准新点。',
    ],
  },
  'nielsen-ch3-dropout-augmentation': {
    prompt: ['One teammate always gives the answer. If that teammate sometimes sits out during practice, who has to learn to help?', '平时总是同一个队员抢答。如果练习时偶尔让他休息，谁得试着帮忙？'],
    choices: [['Only that teammate', '只有抢答的人'], ['The other teammates', '其余队员']],
    correct: 1,
    why: [
      'Others must contribute when a familiar helper is missing. Here different helpers sit out on different rounds of training.',
      '熟悉的帮手缺席，其他人就得出力。下面的网络在练习时，每一轮都可能换一批帮手休息。',
    ],
  },
  'nielsen-ch3-weight-init': {
    prompt: ['A hundred people each add a drop to a cup. To keep the cup from overflowing, how should each pour change as more people join?', '一百个人往同一个杯子里加水。来的人越多，想让杯子不溢出来，每个人该怎么倒？'],
    choices: [['Pour less', '少倒些'], ['Pour more', '多倒些']],
    correct: 0,
    why: [
      'Many small contributions can add up. Network inputs can also cancel, so the experiment measures how spread out their totals become.',
      '许多小份也能攒成一大杯。网络里的数有正有负，还会互相抵消，所以实验要看加起来的结果散得有多开。',
    ],
  },
  'nielsen-ch3-hyperparams-splits': {
    prompt: ['You are one tile from a target. Would a jump of three tiles always get you closer?', '离目标只剩一格，往它那边跳三格，一定能更接近吗？'],
    choices: [['Yes', '一定'], ['No', '不一定']],
    correct: 1,
    why: [
      'You would land two tiles past it. A learning step can overshoot too. The experiment checks different step sizes on fresh examples.',
      '跳完会超过目标两格。学习时也可能一步迈过头。下面换几种步长，用新题检验哪种更好。',
    ],
  },
  'nielsen-ch3-momentum-neurons-stories': {
    prompt: ['A rolling ball gets a small push forward, then no push. On a smooth floor, does it stop immediately?', '小球在光滑的地板上向前滚。手松开以后，它会立即停住吗？'],
    choices: [['It keeps rolling', '还会往前滚'], ['It stops', '立即停住']],
    correct: 0,
    why: [
      'Some speed carries over. In the valley below, earlier pushes can add up along the valley while opposite sideways pushes cancel.',
      '上一步的速度还能留下来。沿谷底方向的推力可以累积，左右相反的推力却能互相抵消。',
    ],
  },
  'nielsen-bumps': {
    prompt: ['A light switches on at a red flag and off at a blue flag farther along. Where does it shine?', '沿路经过红旗时开灯，再经过蓝旗时关灯。走到哪一段灯是亮的？'],
    choices: [['Past both flags', '过了两面旗以后'], ['Between the flags', '两面旗之间']],
    correct: 1,
    why: [
      'The second switch cancels the first. Two smooth switches can also leave a raised patch between them.',
      '第二次开关抵消了第一次的作用。换成两道慢慢变化的开关，就能在中间留下一块凸起的平台。',
    ],
  },
  'nielsen-approximation': {
    prompt: ['A ramp rises steadily. You fit each flat step to the middle of its piece. Which staircase leaves smaller gaps?', '斜坡一直向上。每级台阶都照着那一小段的中点定高度。怎样让台阶和斜坡之间的空隙更小？'],
    choices: [['More, narrower steps', '多做几级窄台阶'], ['Fewer, wider steps', '少做几级宽台阶']],
    correct: 0,
    why: [
      'A narrower step follows a shorter stretch of slope. Move the slider and see where the biggest gap survives on a curve.',
      '台阶越窄，每级只需贴合更短的一段斜坡。下面把斜坡换成曲线，看看最大的空隙还留在哪里。',
    ],
  },
  'nielsen-towers': {
    prompt: ['Two paper strips cross on a grid. Each square earns one point per strip covering it. Where can it earn two points?', '一张纸上压着横、竖两条彩带。每盖住一格就给它加一分。哪里能拿到两分？'],
    choices: [['Along either strip', '任意一条带上'], ['At the crossing', '两条带相交处']],
    correct: 1,
    why: [
      'Only the crossing passes both tests. Combining a horizontal range with a vertical range picks out a small patch.',
      '只有交叉处同时过了两道检查。横向选一段，纵向也选一段，就能圈出一小块。',
    ],
  },
  'nielsen-ch5-vanishing-exploding': {
    prompt: ['Start with 8 beads. At each of three stops you keep half. How many reach the end?', '带着 8 颗珠子出发，经过三站，每站只留下手里的一半。终点还剩几颗？'],
    choices: [['1', '1 颗'], ['4', '4 颗']],
    correct: 0,
    why: [
      'Eight becomes four, then two, then one. Corrections that keep shrinking can barely reach the earliest layer.',
      '8 变 4，4 变 2，2 变 1。修改信号如果每过一层就缩小，到最前面可能只剩一点点。',
    ],
  },
  'nielsen-ch5-wide-matrix-products': {
    prompt: ['A photo is stretched sideways and squeezed from top to bottom. Does a circle in it stay round?', '把一张照片横向拉宽、纵向压扁。照片里的圆还会一样圆吗？'],
    choices: [['Yes', '会'], ['No', '不会']],
    correct: 1,
    why: [
      'The circle turns into an oval. One operation can stretch changes in one direction and shrink them in another.',
      '圆会变成椭圆。同一次操作能放大一个方向的变化，同时压小另一个方向的变化。',
    ],
  },
  'nielsen-ch5-other-obstacles': {
    prompt: ['A copier turns every shade of gray into black. Can the next copier tell which original square was lightest?', '复印机把所有深浅不同的灰格都印成了黑色。下一台复印机还能分清原来哪格最浅吗？'],
    choices: [['No', '分不清'], ['Yes', '分得清']],
    correct: 0,
    why: [
      'Identical copies have lost the clue. Watch how many different signals can still be told apart after several layers.',
      '印出来全都一样，区别就丢了。下面看一组不同的数过了几层以后，还剩多少差别。',
    ],
  },
  'nielsen-convolution': {
    prompt: ['A window looks for a dark square next to a bright one. If both squares move right, where should you try the same window?', '小窗口在找一暗一亮相邻的两格。两格一起往右挪了，想找回它们，窗口该怎么动？'],
    choices: [['Stay still', '停在原地'], ['Slide right', '往右滑']],
    correct: 1,
    why: [
      'The pattern stayed the same and only its address changed. A filter looks for one pattern in many places.',
      '图案没变，变的是位置。同一个滤镜沿着图像滑动，就能在不同地方找相同的图案。',
    ],
  },
  'nielsen-train-convnet': {
    prompt: ['A stamp leaves a crooked stripe on four cards. If you fix the stamp, which cards will look different on the next print?', '一枚印章在四张卡上都印出歪线。把印章修正后重新印，哪几张会变？'],
    choices: [['All four', '四张都会'], ['Only the last', '只有最后一张']],
    correct: 0,
    why: [
      'One stamp made all four marks. To fix a shared filter, we collect clues from each place where it was used.',
      '四处都用了同一枚印章。要改一张共用的滤镜，也要把各个使用位置传回来的线索合起来。',
    ],
  },
  'nielsen-vision-evaluation': {
    prompt: ['You get five guesses. The right animal is second on your list. Does it count as a hit?', '允许猜五次，正确的动物排在第二。按这个规则算猜中了吗？'],
    choices: [['No', '没猜中'], ['Yes', '猜中了']],
    correct: 1,
    why: [
      'Second is inside the first five. Change the rule to a single guess and the same list now misses.',
      '第二名在前五名里。规则改成只许猜一次，同样的名单就要算错。',
    ],
  },
  'nielsen-sequence-memory': {
    prompt: ['A bell rings once. Each beat leaves half the sound from the last beat. Does a silent beat erase the sound all at once?', '铃只响了一次。每过一拍，就留下上一拍一半的声音。安静一拍后，之前的声音全没了吗？'],
    choices: [['Some remains', '还留着一些'], ['All gone', '全没了']],
    correct: 0,
    why: [
      'A silent beat adds nothing but still lets the echo through. A memory can keep part of an old input without a new one.',
      '安静的一拍没有添新声音，回声却还在。记忆也能在没有新输入时保留一部分旧信息。',
    ],
  },
  'nielsen-generative-models': {
    prompt: ['You have learned what a face looks like. Which task asks you to make a new example?', '你已经见过很多张脸。下面哪件事需要你创造一个新样本？'],
    choices: [['Spot a face', '指出哪张是脸'], ['Draw a face', '自己画一张脸']],
    correct: 1,
    why: [
      'Drawing produces a possible picture. The two lights below use learned clues to make a possible new pattern.',
      '自己画会产生一幅可能的图。下面的两盏灯也会根据学到的线索，产生一种可能的新组合。',
    ],
  },
  'nielsen-feedback': {
    prompt: ['Two of ten visitors filled out a survey. Both were happy. Do we know how all ten felt?', '十位访客中只有两位填了问卷，他们都满意。现在知道十个人的感受了吗？'],
    choices: [['Only those two', '只知道两人的'], ['All ten', '知道全部十人的']],
    correct: 0,
    why: [
      'Eight voices are missing. A high score from people who respond can hide a very different result for everyone who tried.',
      '另外八个人还没有表态。只数愿意回复的人，得到的好评率可能和所有使用者的体验相差很大。',
    ],
  },
  'nielsen-simple-rules': {
    prompt: ['Two rules predict the same six flashes. They disagree on the seventh. Which flash should we watch to tell them apart?', '两条规则对前六次闪灯的预测都一样，到了第七次意见不同。要分辨它们，该看哪一次？'],
    choices: [['The sixth', '第六次'], ['The seventh', '第七次']],
    correct: 1,
    why: [
      'Watching a shared prediction cannot separate the rules. Pick a case where they predict different things and check what happens.',
      '两条规则都能解释第六次。选一个它们预测不同的情形，再去观察，才有机会分出哪条不对。',
    ],
  },
}

export const firstLooks: Record<string, FirstLook> = {
  'book-sigmoid': {
    prompt: ['A lamp changes slowly near dark and near full brightness. Where will a small turn of its dial make a bigger difference?', '有个调光旋钮，中间一段变化快，两端变化慢。同样拧一小格，哪里看起来变化最大？'],
    choices: [['In the middle', '中间'], ['At the bright end', '最亮那端']],
    correct: 0,
    why: [
      'The middle is the steep part. Near the ends, moving the dial changes the light only a little.',
      '中间那段最陡。到了两端，再拧一下灯光也只变一点。下面的平滑开关有同样的形状。',
    ],
  },
  'book-chain': {
    prompt: ['One machine doubles the number of beads. The next triples it. How many extra beads come out if one extra bead goes in?', '第一台机器把珠子数量翻倍，第二台再变成三倍。入口多放 1 颗，出口会多几颗？'],
    choices: [['5', '5 颗'], ['6', '6 颗']],
    correct: 1,
    why: [
      'One extra bead becomes two, then each of those becomes three. Changes passing through two steps pick up both multipliers.',
      '多出的 1 颗先变成 2 颗，2 颗再各变成 3 颗。变化连续经过两道工序，两个倍数就要相乘。',
    ],
  },
  'book-mean': {
    prompt: ['One friend stands three steps left of you. One stands a step right. Where is the midpoint?', '一位朋友在你左边 3 步，另一位在右边 1 步。两人的中点在哪里？'],
    choices: [['One step left', '左边 1 步'], ['Two steps left', '左边 2 步']],
    correct: 0,
    why: [
      'Count left as negative. (−3 + 1) ÷ 2 gives −1. Try the pair −3 and +3 next and see when the two slopes cancel.',
      '把左边记作负数，(−3 + 1) ÷ 2 得到 −1。下面再试试 −3 和 +3，看两道题给的斜率什么时候恰好抵消。',
    ],
  },
  'book-heldout': {
    prompt: ['You have used one set of puzzles to pick the best player. Which set gives you a fresh check of the winner?', '已经用一套谜题选出了冠军。想知道冠军遇到新题表现如何，该用哪一套？'],
    choices: [['The selection set', '选冠军时那套'], ['An untouched set', '没用过的一套']],
    correct: 1,
    why: [
      'The first set already influenced the choice. Keep a separate set sealed until you are ready for the final check.',
      '第一套题已经影响了选择。另留一套题，直到最后才拆开，才能检验新题上的表现。',
    ],
  },
  'book-window': {
    prompt: ['A window shows squares 1, 2 and 3. Slide it one square right. Which square just came into view?', '小窗口刚才罩住第 1、2、3 格。向右滑一格，刚进入窗口的是哪一格？'],
    choices: [['4', '第 4 格'], ['2', '第 2 格']],
    correct: 0,
    why: [
      'The window now covers 2, 3 and 4. It uses the same rule on a slightly different piece of the picture.',
      '现在窗口里是第 2、3、4 格。计算规则照旧，看到的那一小片图换了。',
    ],
  },
  'book-pixel': {
    prompt: ['A picture has five rows with three dots each. If you put every dot in a single line, how long is it?', '一幅图有五排，每排三个点。把所有点按行排成一长队，有几个点？'],
    choices: [['8', '8 个'], ['15', '15 个']],
    correct: 1,
    why: [
      'Five groups of three make fifteen. Reading each row in order gives every dot its own place in the input.',
      '五个三就是十五。逐行排好以后，每个点在输入的长队里都有自己的位置。',
    ],
  },
  'book-interval': {
    prompt: ['A gate opens at tile 3 and shuts at tile 7. Which tile is safely inside?', '走到第 3 格时开门，第 7 格时关门。站在哪一格时门一定开着？'],
    choices: [['5', '第 5 格'], ['8', '第 8 格']],
    correct: 0,
    why: [
      'Five comes after the opening and before the closing. Two switches can mark the two ends of a region.',
      '第 5 格过了开门处，还没到关门处。两道开关就能划定一段范围。',
    ],
  },
  'book-sample': {
    prompt: ['You ask only the swimmers which sport the whole school likes. Whose answer could you miss?', '你只问游泳队员全校最喜欢哪项运动。可能漏掉谁的看法？'],
    choices: [['Swimmers you asked', '刚问过的队员'], ['Children outside the team', '游泳队以外的孩子']],
    correct: 1,
    why: [
      'The people you chose affect the answer. Change who gets counted and the result can change too.',
      '选谁来回答会影响结论。下面换一批参与统计的样本，看看结果会怎样变。',
    ],
  },
  'book-branches': {
    prompt: ['One knob adds one point to each of two scores. If the final score adds both, how much does it gain?', '同一个旋钮让两张记分牌各多 1 分。总分是两张牌之和，一共加了几分？'],
    choices: [['2', '2 分'], ['1', '1 分']],
    correct: 0,
    why: [
      'Both routes carry the change to the total. Add their effects when you trace the influence of the shared knob.',
      '两条路都把变化带到了总分。要算共用旋钮的影响，得把两条路的贡献相加。',
    ],
  },
  'book-velocity': {
    prompt: ['A cart keeps half its speed each turn. It was moving at 6 and gets no new push. What speed remains?', '小车每轮保留上一轮一半的速度。上一轮速度是 6，这轮没人推，还剩多少？'],
    choices: [['0', '0'], ['3', '3']],
    correct: 1,
    why: [
      'Half of six is three. The next move can still include some of the last one even when the new push is zero.',
      '6 的一半是 3。这轮即使没有新推力，下一步里也能带着上一轮留下的速度。',
    ],
  },
  'book-pool': {
    prompt: ['Four cards show 1, 2, 3 and 5. You report only the biggest. Does swapping two cards change the report?', '四张牌写着 1、2、3、5。你只报告最大的数。交换两张牌的位置，报告会变吗？'],
    choices: [['No', '不会'], ['Yes', '会']],
    correct: 0,
    why: [
      'Five still wins. Taking the maximum keeps the strongest value and loses where it was in that group.',
      '最大值还是 5。只留下组里最大的数，就看不出它原来在哪一格了。',
    ],
  },
  'book-shrink': {
    prompt: ['A chalk line is 2 cm long. You erase up to 3 cm, stopping at zero. How long is it now?', '粉笔线长 2 厘米。最多擦掉 3 厘米，擦完就停。现在还剩多长？'],
    choices: [['1 cm', '1 厘米'], ['0 cm', '0 厘米']],
    correct: 1,
    why: [
      'The eraser stops as soon as the line is gone. A rule that shrinks a small number toward zero and stops there can remove it completely.',
      '线擦完了就停。下面的规则也让小数值朝零缩短，到零就停，有些数因此会彻底消失。',
    ],
  },
}
