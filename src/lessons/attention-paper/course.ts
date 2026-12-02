import { architectureNodes } from './architecture'
import { experimentNodes } from './experiments'
import { primitiveNodes } from './primitives'
import { phase } from './phase'
import { interpretation } from './interpretation'
import { traceJourney, sourcePhrases } from './journey-model'
import type { Pair, PaperNode } from './types'

const p = (en: string, zh: string): Pair => [en, zh]

export const translation: PaperNode = {
  id: 'translation', section: '§1–3 · Fig. 1',
  title: p('Where does the next translated word come from?', '译文里的下一个词从哪里来？'),
  intro: p('The French prefix is already “encre” (ink). Change one word in the English source and trace the next French word through the encoder and decoder.',
    '假设法语译文已经写出了 encre（墨水）。换掉英语原句中的一个词，沿着编码器和解码器，追踪下一个法语词从哪里来。'),
  control: p('English source', '英语原句'), options: [p('red ink','red ink（红墨水）'),p('blue ink','blue ink（蓝墨水）')],
  needs: [
    {id: 'architecture', ask: p('How does the next prediction use the word just written?', '下一次预测怎样用到刚写出的词？')},
    {id: 'lookup', ask: p('How does a word select one row of numbers?', '一个词怎样选中一行数字？')},
    {id: 'dot', ask: p('How can two rows be compared coordinate by coordinate?', '怎样逐个坐标比较两行数？')},
    {id: 'mix', ask: p('How does a head turn two input rows into a single answer?', '一个头怎样把输入的两行合成一个回答？')},
    {id: 'probability', ask: p('How do two raw scores become probabilities?', '两个原始分数怎样变成概率？')},
  ],
  run(choice) {
    const data = traceJourney(choice === 1 ? 1 : 0)
    const percent = (100 * data.chances[data.winner]).toFixed(1) + '%'
    const result = 'encre ' + data.word
    return { frames: [{ title: p('Append the winning word', '接上概率最大的词'),
      detail: p('The next decoder input includes the chosen word.', '下一步解码会读到这个词。'),
      rows: [{label:p('Next word','下一个词'),value:data.word}] }],
      question: p('For “' + sourcePhrases[choice] + '”, which prefix will this decoder read next?', '原句是「' + sourcePhrases[choice] + '」，下一轮解码器将读到哪段译文？'),
      answers: [p('encre rouge','encre rouge（红墨水）'),p('encre bleue','encre bleue（蓝墨水）')],
      correct: data.winner,
      reason: p('The prefix “encre” gave the same query in both runs. For this source the encoder memory gave “' + data.word + '” ' + percent + ' of the probability, so the next prefix is “' + result + '”.',
        '两次实验中，译文前缀 encre 发出的查询相同。当前原句的编码记忆让 ' + data.word + ' 得到 ' + percent + ' 的概率，因此下一轮的前缀是「' + result + '」。'),
    }
  },
}

export const chapters = [
  { id: 'translation', name: p('Translate one word', '追踪一个译词') },
  { id: 'architecture', name: p('Inside the model', '拆开模型') },
  { id: 'complexity', name: p('Compare information paths', '比较信息路径') },
  { id: 'training', name: p('Train the translator', '训练翻译器') },
  { id: 'evidence', name: p('Read the experiments', '读懂实验结果') },
  { id: 'interpretation', name: p('Interpret an attention map', '解读注意力图') },
]
export const allNodes = [translation, ...architectureNodes, ...experimentNodes, interpretation, phase, ...primitiveNodes]
export const nodes = new Map(allNodes.map(node => [node.id, node]))
export const paperPdf = 'https://arxiv.org/pdf/1706.03762'
export const proceedings = 'https://proceedings.neurips.cc/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf'

