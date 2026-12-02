import entries from './generated/graph.json'
import type { GraphEntry } from './graph'

// compileContent validates these records before the JSON is written.
export const graphEntries = entries as unknown as GraphEntry[]
