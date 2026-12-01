import type { LessonInfo } from '../registry'
export default function VectorLesson({ lesson }: { lesson: LessonInfo }) {
  return <main><h1>{lesson.title}</h1><p>{lesson.summary}</p></main>
}

