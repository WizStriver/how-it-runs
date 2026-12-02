import { useLanguage } from '../i18n/Language'
import { traceTagCounts, type Point } from './encoder'
import { useLessonState } from './useLessonState'

const examples = ['rich', 'cocoa', 'berry', 'rich rich', 'rich cocoa', 'rich rich cocoa']
const point = (v: Point) => '[' + v.map(n => Number(n.toFixed(3))).join(', ') + ']'

export function TokenCountFigure() {
  const { t } = useLanguage()
  const [probe, setProbe] = useLessonState('encoder-count-probe', {
    text: 'rich', read: 1, reversed: false,
  })
  const { tokens, prefix, columns, vector } = traceTagCounts(probe.text, probe.read, probe.reversed)
  const finished = prefix.length === tokens.length
  const last = prefix.at(-1)
  const counts = '[' + columns.map(col => col.count).join(', ') + ']'
  const sum = columns.map(col => col.count + ' × ' + point(col.point)).join(' + ')
  const rounded = vector?.some(n => Number(n.toFixed(3)) !== n)

  return (
    <figure className="encoder-count">
      <div className="encoder-count-tools">
        <label>{t('Try counting', '试着数一数')}
          <select value={probe.text} onChange={event => {
            const text = event.target.value
            setProbe({ ...probe, text, read: text.split(' ').length })
          }}>
            {examples.map(text => <option key={text}>{text}</option>)}
          </select>
        </label>
        <button type="button" aria-pressed={probe.reversed}
          onClick={() => setProbe({ ...probe, reversed: !probe.reversed })}>
          {t('Reverse vocabulary order', '反转词表顺序')}
        </button>
      </div>

      <div className="encoder-count-strip">
        <span>{t('Input text', '输入文本')}</span>
        <ol aria-label={t('Input words in reading order', '按阅读顺序排列的输入词')}>
          {tokens.map((token, i) => <li key={i} data-read={i < prefix.length}
            aria-current={i === prefix.length - 1 ? 'step' : undefined}>{token}</li>)}
        </ol>
        <button type="button" onClick={() => setProbe({ ...probe, read: finished ? 0 : prefix.length + 1 })}>
          {finished ? t('Count again from zero', '从零重新数')
            : t('Count next word', '数下一个词') + ' · ' + tokens[prefix.length]}
        </button>
      </div>

      <table aria-label={t('Vocabulary slots, counts and starting coordinates', '词表每一格的词、次数与初始坐标')}>
        <thead><tr>
          <th scope="col">{t('Word in slot', '每格对应的词')}</th>
          {columns.map(col => <th scope="col" key={col.word} data-used={col.count > 0}>{col.word}</th>)}
        </tr></thead>
        <tbody>
          <tr className="encoder-tallies">
            <th scope="row">{t('Times seen', '出现次数')}</th>
            {columns.map(col => <td key={col.word} data-used={col.count > 0}>
              <strong key={col.count} className={last === col.word ? 'encoder-tally-hit' : undefined}>{col.count}</strong>
            </td>)}
          </tr>
          {finished && tokens.length > 1 && <tr>
            <th scope="row">{t('Share of words', '占总词数的份额')}</th>
            {columns.map(col => <td key={col.word} data-used={col.count > 0}>{col.count}/{tokens.length}</td>)}
          </tr>}
          <tr>
            <th scope="row">{t('Initial (x, y)', '初始坐标 (x, y)')}</th>
            {columns.map(col => <td key={col.word} data-used={col.count > 0}>{point(col.point)}</td>)}
          </tr>
        </tbody>
      </table>

      <div className="encoder-count-result" aria-live="polite" aria-atomic="true">
        <div><span>{t('Count vector', '计数向量')}</span><strong>{counts}</strong>
          <small>{t('Words read', '已读词数')} {prefix.length} / {tokens.length}</small></div>
        {vector && finished ? <>
          <p>{tokens.length === 1
            ? t('A single word puts a 1 in its own slot and 0 in every other slot. This is a one-hot vector. The 1 selects that word’s coordinate pair.',
              '输入只有一个词时，它对应的格子写 1，其余写 0，这叫独热编码。这个 1 会选中该词对应的那对坐标。')
            : t('Each occurrence adds its word’s coordinate pair once. Divide the sum by the number of words to get the average.',
              '一个词出现几次，就把它的坐标加几次，再除以总词数取平均。')}</p>
          <div className="encoder-equation"><span>{t('Encoder output', '编码器输出')}</span>
            <code>{tokens.length === 1 ? sum : '(' + sum + ') ÷ ' + tokens.length}
              <b>{rounded ? ' ≈ ' : ' = '}{point(vector)}</b></code>
          </div>
        </> : <p>{t('Read the next word and add one in the column with its name.', '读下一个词，在同名的那一列加 1。')}</p>}
      </div>
      <figcaption>
        {probe.reversed && t('The words and their coordinate pairs moved together, so the same text still produces the same point. ',
          '调换顺序时，每个词带着自己的坐标一起移动，同一段文本仍然得到同一个点。')}
        {t('We chose two coordinates per word and set their starting values by hand for this example. The x and y axes have no assigned flavor names. Frame 3 shows how training moves the points.',
          '为了方便手算，本例给每个词指定了两个初值。x 和 y 轴没有预设的风味含义。第 3 帧会演示训练怎样移动这些点。')}
      </figcaption>
    </figure>
  )
}
