import type { Frame, Pair, PaperNode } from './types'
const p = (en: string, zh: string): Pair => [en, zh]
const read = (angle: number) => '[' + Math.sin(angle).toFixed(3) + ', ' + Math.cos(angle).toFixed(3) + ']'

export const phase: PaperNode = {
  id: 'phase', section: '§3.5',
  title: p('How can two clock hands mark word order?', '两个转速不同的指针怎样记录词序？'),
  intro: p('Imagine “go go go”. Each “go” has the same word card. How can we tell the first from the third? Give each word a snapshot of two turning hands. Pick a word and try to predict which hand will move more at the next word.',
    '一句话里连说三次 go，三张词卡完全相同。怎么分清第一个和第三个？每走到一个词，就把两根指针的位置记下来。选个词，猜猜到下一个词时哪根针转得更多。'),
  control: p('Starting position in the sentence', '句中的起始位置'),
  options: [p('0 · first word','0 · 第一个词'),p('1 · second word','1 · 第二个词'),p('2 · third word','2 · 第三个词')],
  needs: [],
  run(pos) {
    const dialFrame = (step: number, title: Pair, detail: Pair): Frame => ({
      title, detail,
      dials: [{label:p('Fast hand','快指针'),radians:step},{label:p('Slow hand','慢指针'),radians:step/100}],
      rows: [{label:p('Height, horizontal · fast', '高度、横向位置 · 快'),value:read(step)},
        {label:p('Height, horizontal · slow','高度、横向位置 · 慢'),value:read(step/100)}],
    })
    return {
      frames: [
        dialFrame(pos, p('Place both hands at the chosen word', '在所选词的位置读指针'),
          p(`The first word is position 0. Start both hands pointing right on a circle of radius 1. Record the tip’s height first and its horizontal position second. Those are sine and cosine. At position 0 we get [0, 1]. Now read the fast hand at position ${pos}.`,
            `第一个词的位置记作 0。在半径为 1 的圆上，两根针起初都指向右。先记针尖的高度，再记横向位置，这两个数叫正弦和余弦。位置 0 的读数就是 [0, 1]。现在看位置 ${pos} 的快针。`)),
        dialFrame(pos + 1, p('Move one word forward', '向前移动一个词'),
          p('A full turn is about 6.28 radians. Each word turns the fast hand by 1 radian and the slow hand by a hundredth of that. Why 100? For four boxes the paper divides position by 10000^(2i/4). Pair 0 divides by 1 and pair 1 by √10000 = 100.',
            '转一圈约 6.28 弧度。每走一个词，快针转 1 弧度，慢针只转它的百分之一。100 从哪来？这里一共四格，论文的公式是位置 ÷ 10000^(2i/4)。第 0 对除以 1，第 1 对除以 √10000，也就是 100。')),
        dialFrame(pos + 1, p('Compare the turn with the change of position', '把转角和词距对应起来'),
          p(`From ${pos} to ${pos + 1}, the fast pair changes from ${read(pos)} to ${read(pos + 1)}. Pick a different start. Each hand still turns by its own fixed amount. The same rotation combines the old sine and cosine to give the new pair, a clue the model can learn to use for word spacing.`,
            `从位置 ${pos} 到 ${pos + 1}，快针从 ${read(pos)} 变成 ${read(pos + 1)}。换个起点，每根针还是各自转过固定的角度。用同一套旋转规则就能把旧的正弦、余弦组合成新读数。模型可以学着用这个线索判断相隔几个词。`)),
      ],
      question: p('At position ' + (pos+1) + ', which pair belongs to the fast hand?', '到位置 ' + (pos+1) + ' 时，哪一对是快针的读数？'),
      answers: [0,1,2].map(i => p(read(i+1),read(i+1))), correct: pos,
      reason: p('Moving from ' + pos + ' to ' + (pos+1) + ' turns the fast hand by one radian, taking its pair from ' + read(pos) + ' to ' + read(pos+1) + '.',
        '从位置 ' + pos + ' 走到 ' + (pos+1) + '，快针转过 1 弧度，读数从 ' + read(pos) + ' 变成 ' + read(pos+1) + '。'),
    }
  },
}

