import type { ConceptNode } from '../../knowledge/model'
import type { Snapshot } from '../../knowledge/book-primitives'
import { useLanguage } from '../../i18n/Language'
import { NumberStrip } from './NumberStrip'

export function bindStrip(node:ConceptNode) {
  return function ConceptStrip({choice,step}:{choice:number;step:number}) {
    const {t} = useLanguage()
    const frame = node.run(choice).frames[step]
    const snapshots = 'panels' in frame ? frame.panels as Snapshot[] : []
    return <NumberStrip panels={snapshots.map(({label,...p}) => ({...p,name:t(...label)}))} />
  }
}
