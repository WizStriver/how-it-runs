export type Pair = readonly [string, string] // English, 简体中文
export type Reading = { label: Pair; value: string; magnitude?: number } // magnitude 0..1 for optional bar
export type Frame = { title: Pair; detail: Pair; rows: Reading[] }
export type Run = { frames: Frame[]; question: Pair; answers: Pair[]; correct: number; reason: Pair }
export type PaperNode = { id: string; title: Pair; section: string; intro: Pair; control: Pair; options: Pair[]; run: (choice: number) => Run; needs: { id: string; ask: Pair }[] }

