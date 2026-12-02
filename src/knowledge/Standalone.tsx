import { useEffect, useState } from 'react'
import { useLanguage } from '../i18n/Language'
import {
  trailFromPath,
  visit,
  type Trail,
} from '../lessons/attention-paper/notebook'
import { concepts } from './library'
import Study from './Study'
import { studyPath } from './routes'
import { storedStudy, recordStudy } from './studyHistory'

function rootId() {
  return location.hash.slice(1).split('?')[0].split('/')[1] ?? ''
}
function read(): Trail {
  const id = rootId()
  if (!concepts.has(id)) return []
  const path = studyPath(location.hash)
  const saved = storedStudy('concept/' + id)
  if (
    saved?.trail.length &&
    saved.trail[0].id === id &&
    saved.trail.every((v) => concepts.has(v.id))
  )
    return saved.trail
  return path[0] === id
    ? trailFromPath('#transformer-paper/' + path.join('/'), concepts)
    : [visit(id)]
}
export default function Standalone() {
  const { t, locale } = useLanguage()
  const [trail, setTrail] = useState(read)
  useEffect(() => {
    const update = () => setTrail(read())
    window.addEventListener('popstate', update)
    window.addEventListener('hashchange', update)
    return () => {
      window.removeEventListener('popstate', update)
      window.removeEventListener('hashchange', update)
    }
  }, [])
  useEffect(() => {
    if (trail.length)
      document.title =
        concepts.get(trail.at(-1)!.id)!.title[locale === 'en' ? 0 : 1] +
        ' · ' +
        t('How It Runs', '原理现场')
  }, [trail, locale, t])
  if (!trail.length)
    return (
      <main className="loading">
        <h1>{t('Concept not found', '未找到这个知识点')}</h1>
        <a href="#knowledge-map">{t('Knowledge map', '知识图谱')}</a>
      </main>
    )
  return (
    <main className="knowledge-standalone">
      <a href={'#knowledge-map/concept/' + trail[0].id}>
        ← {t('Knowledge map', '知识图谱')}
      </a>
      <p className="standalone-kind">{t('Concept experiment', '知识点实验')}</p>
      <Study
        standalone
        trail={trail}
        change={(next, push = false) => {
          const origin = 'concept/' + trail[0].id
          recordStudy(
            origin,
            { version: 1, origin, trail: next },
            push ? 'pushState' : 'replaceState',
          )
          setTrail(next)
        }}
      />
    </main>
  )
}
