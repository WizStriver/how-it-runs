import { adamSteps, corpusBleu } from './experimental-math'

export function trainingRound(i: number) {
  const target = i === 0 ? 'cat' : 'dog'
  const slope = 0.5 - (1 - i)
  const delta = adamSteps([slope], 0.2)[0].delta
  const cat = 1 / (1 + Math.exp(-delta))
  const targetP = i === 0 ? cat : 1-cat
  return { target, slope, delta, cat, targetP }
}

export function batchRows(i: number) {
  const groups = i === 0 ? [[2,6],[3,7]] : [[2,3],[6,7]]
  const padding = groups.map(([a,b]) => Math.abs(a-b))
  return { groups, padding }
}

export function targetShares(i: number) {
  const epsilon = i*.1, target=[1-epsilon,epsilon/2,epsilon/2], prediction=[.98,.01,.01]
  const loss = -target.reduce((s,t,j)=>s+t*Math.log(prediction[j]),0)
  return { target, prediction, loss, epsilon }
}

export function bleuRound(i: number) {
  const reference='the black bird flies home'.split(' ')
  const candidate = [reference.slice(0,4).concat('flies'),reference.slice(0,4),reference][i]
  const {matches,totals,precisions,bp,score}=corpusBleu([{candidate,reference}])
  return { reference, candidate, matches, totals, precisions, bp, score }
}

export function letterPairs(i: number) {
  const occurrences = [1, 4][i]
  const words = [{word: 'low', count: 2}, {word: 'lower', count: 1}, {word: 'new', count: occurrences}]
  const counts = new Map<string, number>()
  for (const { word, count } of words) {
    for (let j = 1; j < word.length; j++) {
      const key = word.slice(j - 1, j + 1)
      counts.set(key, (counts.get(key) ?? 0) + count)
    }
  }
  // Stable sort preserves first encounter for ties.
  const ranked = [...counts].sort((a, b) => b[1] - a[1])
  const [winner, count] = ranked[0]
  const example = i === 0 ? 'lower' : 'newer'
  const pieces = [winner, ...example.slice(2)]
  return { occurrences, ranked, winner, count, example, pieces, words }
}

export function lengthScore(i: number) {
  const alpha = i === 0 ? 0 : .6
  const candidates = [{len:1, p:.30}, {len:5, p:.25}]
  const factors = candidates.map(({len}) => ((5+len)/6)**alpha)
  const scores = candidates.map(({p},j) => Math.log(p)/factors[j])
  return { candidates, alpha, scores, factors }
}

export function testScores(i:number) {
  const base = i === 0 ? 27.3 : 38.1
  const big = [28.4,41,41.8][i]
  return {base, big, difference:big-base}
}

export function variation(i:number) {
  const bleu = [24.9,25.1,26.2,24.6,25.3,25.7][i]
  const ppl = [5.29,5.16,4.75,5.77,4.67,4.92][i]
  return {bleu,ppl,delta:bleu-25.8}
}

export const gates = [[.5,.5],[.75,.25],[1,.25]]
export const winningSpaces = [9,4]
export const returnedCards = ['ABDE','AB','ABCD']
