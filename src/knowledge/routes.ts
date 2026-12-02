export function lessonRoute(hash: string) {
  const path = hash.replace(/^#/, '').split('?')[0]
  if (/^knowledge-map(?:\/|$)/.test(path)) return 'knowledge-map'
  if (/^concept(?:\/|$)/.test(path)) return 'concept'
  if (path.startsWith('transformer-paper/')) return 'transformer-paper'
  return path || 'vector-search'
}
export function studyPath(hash: string): string[] {
  const query = hash.split('?')[1]
  const path = new URLSearchParams(query).get('study')
  return path ? path.split('/').filter((id) => /^[a-z0-9-]+$/.test(id)) : []
}
