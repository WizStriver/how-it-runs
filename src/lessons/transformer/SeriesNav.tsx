// @Author: XieBaoBin

import { useLanguage } from '../../i18n/Language'
import { Icon } from '../../ui/Icon'
import {
  courseName,
  outline,
  paperReadings,
  routeFor,
  transformerSections,
  transformerSeriesCount,
} from './outline'
import './series.css'

export type SeriesNavValue = (typeof outline)[number]['slug'] | (typeof paperReadings)[number]['slug']

export function TransformerSeriesSelect({
  currentValue,
  className = '',
}: {
  currentValue: SeriesNavValue
  className?: string
}) {
  const { locale, t } = useLanguage()
  const selectClass = className ? `tf-series-select ${className}` : 'tf-series-select'
  return (
    <select
      aria-label={t('Choose a series chapter', '选择系列篇目')}
      className={selectClass}
      value={currentValue}
      onChange={(e) => {
        window.location.hash = 'transformer-' + e.target.value
      }}
    >
      <optgroup label={transformerSections.core.name[locale]}>
        {outline.map((entry, i) => (
          <option key={entry.slug} value={entry.slug}>
            {i + 1} / {transformerSeriesCount} · {entry.short[locale]}
          </option>
        ))}
      </optgroup>
      <optgroup label={transformerSections.paper.name[locale]}>
        {paperReadings.map((entry, i) => (
          <option key={entry.slug} value={entry.slug}>
            {outline.length + i + 1} / {transformerSeriesCount} · {entry.short[locale]}
          </option>
        ))}
      </optgroup>
    </select>
  )
}

export function TransformerMobileOutline({
  currentValue,
}: {
  currentValue: SeriesNavValue
}) {
  const { t } = useLanguage()
  return (
    <label className="tf-mobile-outline">
      {t('Series chapters', '系列篇目')}
      <TransformerSeriesSelect currentValue={currentValue} />
    </label>
  )
}

export function TransformerOutline({ currentId }: { currentId: string }) {
  const { locale, t } = useLanguage()
  return (
    <aside className="tf-outline">
      <span className="tf-side-title">
        <Icon name="book" />
        {courseName[locale]}
      </span>
      <nav aria-label={t('Series chapters', '系列篇目')}>
        <span className="tf-nav-section">
          {transformerSections.core.name[locale]}
        </span>
        {outline.map((entry, i) => {
          const id = routeFor(entry.slug)
          return (
            <a
              key={entry.slug}
              aria-current={id === currentId ? 'page' : undefined}
              href={'#' + id}
            >
              <small>{String(i + 1).padStart(2, '0')}</small>
              {entry.short[locale]}
            </a>
          )
        })}
        <span className="tf-nav-section">
          {transformerSections.paper.name[locale]}
        </span>
        {paperReadings.map((entry, i) => (
          <a
            key={entry.id}
            aria-current={entry.id === currentId ? 'page' : undefined}
            href={'#' + entry.id}
          >
            <small>{String(outline.length + i + 1).padStart(2, '0')}</small>
            {entry.short[locale]}
          </a>
        ))}
      </nav>
    </aside>
  )
}
