import type { RegisteredLesson } from '../lessons/definition'
import type { ConceptNode } from './model'
import type { Bridge, LessonEdges, Pair } from './types'
import { buildGraph, type GraphEntry, type GraphEdge, type RelatedEdge } from './graph'

/** A pack owns its concepts. References elsewhere use globally stable concept IDs. */
export interface PackMetadata {
  group: Pair
  questions?: LessonEdges
  topics?: LessonEdges
  aliases?: Record<string, readonly string[]>
  related?: Record<string, readonly RelatedEdge[]>
  /** Lesson with its own nested notebook routes, such as #transformer-paper/translation. */
  notebook?: string
}

export type ContentPack = PackMetadata & { nodes: readonly ConceptNode[] }
export type ContentUnit = { key: string; pack: ContentPack; lessons: readonly RegisteredLesson[] }

const stableId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function bilingual(value: Pair, where: string) {
  if (value.length !== 2 || value.some(text => typeof text !== 'string' || !text.trim()))
    throw new Error('Missing bilingual text at ' + where)
}

/** Runs during development, builds and tests. Executable experiments never enter the map index. */
export function compileContent(units: readonly ContentUnit[]) {
  const owners = new Map<string, string>()
  const entries: GraphEntry[] = []
  const conceptEntries: GraphEntry[] = []
  const roots = new Set<string>()
  for (const { key, pack, lessons } of units) {
    bilingual(pack.group, key)
    const lessonIds = new Set(lessons.map(lesson => lesson.id))
    for (const id of [...Object.keys(pack.questions ?? {}), ...Object.keys(pack.topics ?? {}), ...(pack.notebook ? [pack.notebook] : [])])
      if (!lessonIds.has(id)) throw new Error('Unknown lesson in ' + key + ': ' + id)
    for (const lesson of lessons) {
      if (!stableId.test(lesson.id) || ['knowledge-map', 'concept'].includes(lesson.id))
        throw new Error('Invalid lesson route: ' + lesson.id)
      if (!Object.hasOwn(pack.questions ?? {}, lesson.id) && !Object.hasOwn(pack.topics ?? {}, lesson.id))
        throw new Error('Missing prerequisite audit: ' + lesson.id)
      const en = lesson.copy.en, zh = lesson.copy['zh-CN']
      const entry: GraphEntry = {
        id: 'lesson/' + lesson.id, kind: 'lesson', href: '#' + lesson.id,
        related: pack.related?.['lesson/' + lesson.id],
        title: [en.title, zh.title], summary: [en.summary, zh.summary],
        group: lesson.series ? [lesson.series.name.en, lesson.series.name['zh-CN']] : [en.category, zh.category],
        needs: [...edges(pack.questions?.[lesson.id]), ...edges(pack.topics?.[lesson.id], 'topic')],
      }
      entries.push(entry)
      roots.add(entry.id)
    }
    const local = new Set(pack.nodes.map(node => node.id))
    for (const id of Object.keys(pack.aliases ?? {}))
      if (!local.has(id)) throw new Error('Unknown local concept in ' + key + ': ' + id)
    const localEntries = new Set([...lessons.map(l => 'lesson/' + l.id), ...pack.nodes.map(n => 'concept/' + n.id)])
    for (const id of Object.keys(pack.related ?? {}))
      if (!localEntries.has(id)) throw new Error('Unknown related source in ' + key + ': ' + id)
    for (const node of pack.nodes) {
      if (!stableId.test(node.id)) throw new Error('Invalid concept ID: ' + node.id)
      if (owners.has(node.id)) throw new Error('Duplicate concept: ' + node.id + ' in ' + owners.get(node.id) + ' and ' + key)
      owners.set(node.id, key)
      conceptEntries.push({
        id: 'concept/' + node.id, kind: 'concept', title: node.title, summary: node.intro,
        group: pack.group, aliases: pack.aliases?.[node.id], href: '#' + (pack.notebook ?? 'concept') + '/' + node.id,
        needs: edges(node.needs), related: pack.related?.['concept/' + node.id],
      })
    }
  }
  entries.push(...conceptEntries)
  for (const entry of entries) {
    bilingual(entry.title, entry.id)
    bilingual(entry.summary, entry.id)
    bilingual(entry.group, entry.id)
    for (const edge of entry.needs) bilingual(edge.ask, entry.id + ' → ' + edge.id)
  }
  const graph = buildGraph(entries)
  const pending = [...roots]
  const reached = new Set<string>()
  while (pending.length) {
    const id = pending.pop()!
    if (reached.has(id)) continue
    reached.add(id)
    for (const edge of graph.byId.get(id)!.needs) pending.push(edge.id)
  }
  for (const entry of entries) if (!reached.has(entry.id)) throw new Error('No teaching path to ' + entry.id)
  return { entries, owners: Object.fromEntries(owners), graph }
}

function edges(list: readonly Bridge[] = [], relation?: GraphEdge['relation']): GraphEdge[] {
  return list.map(({ id, ask }) => ({ id: 'concept/' + id, ask, ...(relation && { relation }) }))
}
