import { useEffect } from 'react'
import { useLanguage } from '../i18n/Language'
import { trailFromPath, visit } from '../lessons/attention-paper/notebook'
import Study from './Study'
import { studyPath } from './routes'
import { storedStudy, recordStudy } from './studyHistory'
import { idsForTrail, useConcepts } from './useConcepts'
import { useReaderLocation } from './useReaderLocation'
import { LoadStatus } from './LoadStatus'

function readRoute() {
  const id = location.hash.slice(1).split('?')[0].split('/')[1] ?? ''
  const requested = studyPath(location.hash)
  const path = requested[0] === id ? requested : [id]
  const saved = storedStudy('concept/' + id)?.trail
  const matches = saved?.length === path.length && saved.every((v, i) => v.id === path[i])
  return { id, path, saved: matches ? saved : undefined }
}

export default function Standalone() {
  const { t, locale } = useLanguage()
  const [route, refresh] = useReaderLocation(readRoute)
  const { nodes, ready, failed } = useConcepts([...route.path, ...idsForTrail(route.saved)])
  let trail = route.saved ?? [visit(route.id)]
  if (ready) {
    const fromUrl = trailFromPath('#transformer-paper/' + route.path.join('/'), nodes)
    if (!route.saved || fromUrl.length !== route.saved.length) trail = fromUrl
  }
  const current = nodes.get(trail.at(-1)!.id)
  useEffect(() => {
    if (current) document.title = current.title[locale === 'en' ? 0 : 1] + ' · ' + t('How It Runs', '原理现场')
  }, [current, locale, t])
  if (!ready) return <main className="loading"><LoadStatus failed={failed}/></main>
  if (!nodes.has(route.id)) return <main className="loading">
    <h1>{t('Concept not found', '未找到这个知识点')}</h1>
    <a href="#knowledge-map">{t('Knowledge map', '知识图谱')}</a>
  </main>
  return <main className="knowledge-standalone">
    <a href={'#knowledge-map/concept/' + route.id}>← {t('Knowledge map', '知识图谱')}</a>
    <p className="standalone-kind">{t('Concept experiment', '知识点实验')}</p>
    <Study standalone trail={trail} change={(next, push = false) => {
      const origin = 'concept/' + route.id
      recordStudy(origin, { version: 1, origin, trail: next }, push ? 'pushState' : 'replaceState')
      refresh()
    }}/>
  </main>
}
