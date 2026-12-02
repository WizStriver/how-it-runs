export function outcomeAt(chances: readonly number[], draw: number) {
  let end = 0
  for (let i = 0; i < chances.length; i++) {
    end += chances[i]
    if (draw < end) return i
  }
  return chances.length - 1
}
