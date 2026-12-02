import type { Frame, Pair, PaperNode } from './types'
const p = (en: string, zh: string): Pair => [en, zh]
const read = (angle: number) => '[' + Math.sin(angle).toFixed(3) + ', ' + Math.cos(angle).toFixed(3) + ']'

export const phase: PaperNode = {
  id: 'phase', section: '§3.5',
  title: p('How can two clock hands mark word order?', '两个转速不同的指针怎样记录词序？'),
  intro: p('A point sits on the rim of a circle. Its height is called sine and its horizontal position cosine. The paper stores these two readings in that order.', '在圆周上放一个点。它的高度叫正弦，横向位置叫余弦。论文按这个顺序把两次读数存成一对。'),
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
          p('At position zero both point right, with height 0 and horizontal position 1. Angles are measured in radians. One full turn is about 6.283 radians.', '位置为零时两针都朝右，高度是 0，横向位置是 1。角度用弧度计量，转一圈约为 6.283 弧度。')),
        dialFrame(pos + 1, p('Move one word forward', '向前移动一个词'),
          p('In this four-coordinate example each word advances the first hand by 1 radian and the second by 0.01. The paper sets the angle of pair i to position / 10000^(2i / model width).', '这个四维例子中，每走一个词，快针转 1 弧度，慢针转 0.01 弧度。论文中第 i 对的角度是「位置 ÷ 10000 的 (2i / 模型宽度) 次方」。')),
        dialFrame(pos + 1, p('Compare the turn with the change of position', '把转角和词距对应起来'),
          p('Every one-word move rotates each hand by its own fixed angle, wherever it starts. A rotation mixes the old sine and cosine by fixed coefficients. This gives the model a way to use relative offsets; learning to use them is a separate question.', '从任意位置向前走一个词，每根针都会转过各自固定的角度。旋转后的正余弦可由原来两项按固定系数组合得到。这为模型提供了表示相对间距的方法，具体怎样使用要经过训练。')),
      ],
      question: p('At position ' + (pos+1) + ', which pair belongs to the fast hand?', '到位置 ' + (pos+1) + ' 时，哪一对是快针的读数？'),
      answers: [0,1,2].map(i => p(read(i+1),read(i+1))), correct: pos,
      reason: p('Moving from ' + pos + ' to ' + (pos+1) + ' turns the fast hand by one radian, taking its pair from ' + read(pos) + ' to ' + read(pos+1) + '.',
        '从位置 ' + pos + ' 走到 ' + (pos+1) + '，快针转过 1 弧度，读数从 ' + read(pos) + ' 变成 ' + read(pos+1) + '。'),
    }
  },
}

