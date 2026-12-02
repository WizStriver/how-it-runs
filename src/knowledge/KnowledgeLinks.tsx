import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/Language'
import { Icon } from '../ui/Icon'
import { descend, visit, type Trail } from '../lessons/attention-paper/notebook'
import {
  recordStudy,
  sameProblem,
  storedStudy,
  studyChanged,
  type StudyRecord,
} from './studyHistory'
import { studyPath } from './routes'
import { useConcepts } from './useConcepts'
import { LoadStatus } from './LoadStatus'
import type { LiveQuestion, Pair } from './types'
import './study.css'

const Study = lazy(() => import('./Study'))

export function KnowledgeLinks({
  origin,
  questions,
  locate,
}: {
  origin: string
  questions: LiveQuestion[]
  locate?: (id: string) => void
}) {
  const { locale, t } = useLanguage()
  const l = locale === 'en' ? 0 : 1
  const [entry, setEntry] = useState(() => storedStudy(origin))
  const [requested, setRequested] = useState(() => studyPath(location.hash))
  const attempted = useRef('')
  const panel = useRef<HTMLElement>(null)
  const focus = () => requestAnimationFrame(() => panel.current?.focus())
  const store = useCallback(
    (state: StudyRecord, push = true) => {
      recordStudy(origin, state, push ? 'pushState' : 'replaceState')
      setEntry(state)
      setRequested(state.trail.map((v) => v.id))
    },
    [origin],
  )
  useEffect(() => {
    function restore() {
      setEntry(storedStudy(origin))
      setRequested(studyPath(location.hash))
    }
    window.addEventListener('hashchange', restore)
    window.addEventListener('popstate', restore)
    return () => {
      window.removeEventListener('hashchange', restore)
      window.removeEventListener('popstate', restore)
    }
  }, [origin])
  const linkedQuestion = !entry && questions.find(q => q.id === requested[0])
  const { nodes, ready, failed } = useConcepts(linkedQuestion ? requested : [])
  useEffect(() => {
    if (entry || !requested.length) {
      attempted.current = ''
      return
    }
    const q = linkedQuestion
    if (!q) {
      const key = requested.join('/')
      if (attempted.current !== key && locate) {
        attempted.current = key
        locate(requested[0])
      }
      return
    }
    if (!ready || !nodes.has(q.id)) return
    let rebuilt: Trail = [{ ...visit(q.id, q.ask), choice: q.choice ?? 0 }]
    for (const id of requested.slice(1)) {
      const parent = rebuilt.at(-1)!
      const edge = nodes.get(parent.id)?.needs.find(e => e.id === id)
      if (!edge || !nodes.has(id) || rebuilt.some(v => v.id === id)) break
      parent.frame = edge.fromFrame ?? 0
      rebuilt = descend(rebuilt, id, edge.ask, edge.apply?.(parent.choice), edge.choiceFor?.(parent.choice))
    }
    store({ version: 1, origin, question: q, trail: rebuilt }, false)
    focus()
  }, [entry, requested, linkedQuestion, nodes, ready, locate, origin, store])
  const original = entry?.question
  const question = original && questions.find((q) => sameProblem(q, original))
  const trail = entry?.trail
  const active = !!question && !!trail?.length
  const receipt = question && entry?.proof
  function start(q: LiveQuestion) {
    const page = { ...visit(q.id, q.ask), choice: q.choice ?? 0 }
    store({ version: 1, origin, question: q, trail: [page] })
    focus()
  }
  function clear() {
    store({ version: 1, origin, trail: [] })
    focus()
  }
  function finish(claim: Pair) {
    if (entry && question)
      store({ ...entry, trail: [], proof: { claim, answer: null } })
    focus()
  }
  function updateTrail(next: Trail, navigate = false) {
    if (entry) store({ ...entry, trail: next, proof: undefined }, navigate)
  }
  // A parent control remains editable. Its old evidence belongs to the old input.
  useEffect(() => {
    if (!original || question) return
    const clean: StudyRecord = { version: 1, origin, trail: [] }
    store(clean, false)
    window.dispatchEvent(new Event(studyChanged))
  }, [original, question, origin, store])
  return (
    <section
      ref={panel}
      tabIndex={-1}
      className="knowledge-links"
      aria-label={t('Explore the prerequisites', '追问知识点')}
    >
      <div className="knowledge-links-head">
        <h3>
          <Icon name="route" size={17} />
          {t('Questions behind this step', '这一步还可以追问什么？')}
        </h3>
        <a href={'#knowledge-map/lesson/' + origin}>
          {t('Knowledge map', '知识图谱')} ↗
        </a>
      </div>
      {active && entry ? (
        <Suspense
          fallback={
            <p role="status">{t('Loading the experiment…', '正在载入实验…')}</p>
          }
        >
          <Study
            trail={entry.trail}
            change={updateTrail}
            finish={finish}
            leave={clear}
          />
        </Suspense>
      ) : (
        <>
          {receipt && (
            <section
              className="knowledge-return"
              aria-label={t(
                'Apply the result to the original experiment',
                '回到原实验作答',
              )}
            >
              <h4>{t('Back to your original experiment', '回到你的原实验')}</h4>
              <p>
                <strong>{question.ask[l]}</strong>
              </p>
              <p>{receipt.claim[l]}</p>
              <p className="knowledge-return-question">
                {question.check.question[l]}
              </p>
              <div className="knowledge-options">
                {question.check.answers.map((answer, i) => (
                  <button
                    key={i}
                    aria-pressed={receipt.answer === i}
                    onClick={() =>
                      store(
                        { ...entry!, proof: { ...receipt, answer: i } },
                        false,
                      )
                    }
                  >
                    {answer[l]}
                  </button>
                ))}
              </div>
              <p aria-live="polite">
                {receipt.answer !== null &&
                  (receipt.answer === question.check.correct
                    ? question.check.reason[l]
                    : t(
                        'Try again using the original input and the result you brought back.',
                        '再看一眼原输入，用刚带回的结果重新判断。',
                      ))}
              </p>
            </section>
          )}
          {linkedQuestion && !ready && <LoadStatus failed={failed}/>}
          {!entry && ready && requested.length > 0 && (
            <p className="knowledge-reopen">
              {t(
                'This link points to a concept. To use your current input, choose a question below.',
                '这个链接指向一个知识点。想用当前输入验证，可以选择下方的问题。',
              )}{' '}
              <a href={'#concept/' + requested.at(-1)}>
                {t('Open that concept', '直接打开该知识点')} →
              </a>{' '}
              <button onClick={clear}>{t('Resume lesson', '回到课程')}</button>
            </p>
          )}
          <ul className="knowledge-questions">
            {questions.map((q) => (
              <li key={q.id + q.ask[0]}>
                <button onClick={() => start(q)}>
                  <span>{q.ask[l]}</span>
                  <span aria-hidden="true">→</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
