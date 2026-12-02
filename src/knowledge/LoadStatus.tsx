import { flushLessonInputs } from './useLessonState'
import { useLanguage } from '../i18n/Language'

export function LoadStatus({ failed = false }: { failed?: boolean }) {
  const { t } = useLanguage()
  function reloadExperiment() {
    // Failed ES module URLs can stay rejected for the lifetime of this document.
    // Reloading the current history entry also restores its notebook and input state.
    flushLessonInputs()
    window.location.reload()
  }
  return failed ? <div role="alert" className="knowledge-load-error">
    <p>{t('This part of the experiment could not load.', '这部分实验未能载入。')}</p>
    <button type="button" onClick={reloadExperiment}>{t('Try loading again', '重试加载')}</button>
  </div> : <p role="status">{t('Loading the experiment…', '正在载入实验…')}</p>
}
