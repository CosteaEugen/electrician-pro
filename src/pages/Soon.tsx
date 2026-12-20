import { useI18n } from '../lib/i18n'
export default function Soon({ stage, title }: { stage: number; title: string }) {
  const { t } = useI18n()
  return (
    <div className="card">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-2 text-sm font-semibold text-volt-dark dark:text-volt">{t.soon}</p>
      <p className="mt-1 text-sm text-slate-500">{t.soonText(stage)}</p>
    </div>
  )
}
