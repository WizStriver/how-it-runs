import { architectureNodes } from './architecture'
import { experimentNodes } from './experiments'
import { primitiveNodes } from './primitives'
import { blueprint } from './blueprint'
import { measurementNodes } from './measurement'
import { phase } from './phase'
import { attentionProbeNode } from '../../knowledge/attention-probe'
import { normNodes } from './normalization'
import { interpretation } from './interpretation'
import { describe, journeyQuestions, steps } from './journey-scenes'
import { traceJourney, sourcePhrases } from './journey-model'
import type { Pair, PaperNode } from './types'
import { firstLooks } from '../../content/paper/firstLook'
import { withFirstLooks } from '../../knowledge/firstLook'

const p = (en: string, zh: string): Pair => [en, zh]

export const translation: PaperNode = {
  view: { steps, scene: () => import('./Journey').then(m => m.JourneyScene), questionsInScene: true },
  id: 'translation', section: '§1–3 · Fig. 1',
  title: p('Where does the next translated word come from?', '译文里的下一个词从哪里来？'),
  intro: p('Follow one clue through six steps. Watch when the English color first changes the French prediction.',
    '跟着颜色这条线索走六步，找出英语里的颜色从哪一步开始影响法语预测。'),
  control: p('English source', '英语原句'), options: [p('red ink','red ink（红墨水）'),p('blue ink','blue ink（蓝墨水）')],
  needs: journeyQuestions.map((question, fromFrame) => ({
    ...question, fromFrame,
    choiceFor: () => question.id === 'architecture' ? 1 : 0,
    apply: (choice: number) => describe(traceJourney(choice === 1 ? 1 : 0), en => en)[fromFrame].application,
  })),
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
// Some experiments finish with context from the paper after the reader has
// already seen the comparison needed for the question.
const evidenceFrame: Record<string, number> = {
  'self-attention': 1,
  'causal-attention': 1,
  'cross-attention': 1,
  'weight-tying': 0,
  'attention-mask-probe': 4,
  complexity: 1,
  batching: 1,
  smoothing: 0,
  evidence: 0,
  parsing: 1,
  interpretation: 1,
  phase: 1,
}

export const allNodes: PaperNode[] = withFirstLooks([translation, ...architectureNodes, ...experimentNodes, interpretation, blueprint, phase, ...measurementNodes, ...normNodes, attentionProbeNode, ...primitiveNodes], firstLooks)
  .map(node => ({
    ...node,
    reviewFrame: (choice: number) => node.id === 'architecture' && choice !== 2 ? 1 : evidenceFrame[node.id],
  }))
export const nodes = new Map(allNodes.map(node => [node.id, node]))
export const paperPdf = 'https://arxiv.org/pdf/1706.03762'
export const proceedings = 'https://proceedings.neurips.cc/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf'

