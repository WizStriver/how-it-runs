import { useLanguage } from '../i18n/Language'

export function LoadStatus({ retry }: { retry?: () => void }) {
  const { t } = useLanguage()
  return retry ? <div role="alert" className="knowledge-load-error">
    <p>{t('This part of the experiment could not load.', '这部分实验未能载入。')}</p>
    <button type="button" onClick={retry}>{t('Try loading again', '重试加载')}</button>
    <button type="button" onClick={() => window.location.reload()}>{t('Reload page', '重新载入页面')}</button>
  </div> : <p role="status">{t('Loading the experiment…', '正在载入实验…')}</p>
}
