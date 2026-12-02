export function lessonRoute(hash: string) {
  const path = hash.replace(/^#/, '').split('?')[0]
  return path.split('/')[0] || 'vector-search'
}
export function studyPath(hash: string): string[] {
  const query = hash.split('?')[1]
  const path = new URLSearchParams(query).get('study')
  return path ? path.split('/').filter((id) => /^[a-z0-9-]+$/.test(id)) : []
}
