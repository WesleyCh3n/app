import { useState } from 'react'
import { deleteEntry, type PainEntry } from '../db'
import { dayLabel } from '../dates'
import { bodyPartLabel, LOCALE } from '../i18n'
import { painBucket } from './EntryForm'
import { TrashIcon } from './icons'
import PhotoThumb from './PhotoThumb'

interface DayViewProps {
  date: string
  entries: PainEntry[]
  /** Recent entries offered as one-tap 延續 chips for pains that may still hurt. */
  continuations: PainEntry[]
  onChanged: () => void
  onAdd: () => void
  onEdit: (entry: PainEntry) => void
  onContinue: (entry: PainEntry) => void
}

function daysBeforeLabel(from: string, to: string): string {
  const diff = Math.round((Date.parse(to) - Date.parse(from)) / 86400000)
  return diff === 1 ? '昨天' : diff === 2 ? '前天' : `${diff} 天前`
}

function entryTitle(entry: PainEntry): string {
  const part = bodyPartLabel(entry.bodyPart)
  if (!entry.side) return part
  const side = entry.side === 'both' ? '兩側' : entry.side === 'left' ? '左' : '右'
  return `${side}${part}`
}

export default function DayView({
  date,
  entries,
  continuations,
  onChanged,
  onAdd,
  onEdit,
  onContinue,
}: DayViewProps) {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  async function handleDelete(entry: PainEntry) {
    if (!confirm(`要刪除這筆「${bodyPartLabel(entry.bodyPart)}」記錄嗎？`)) return
    await deleteEntry(entry)
    onChanged()
  }

  return (
    <section className="day-view">
      <div className="day-header">
        <h2>{dayLabel(date)}</h2>
        <button className="btn btn-primary" onClick={onAdd} aria-label="記錄疼痛">
          ＋
        </button>
      </div>

      {continuations.length > 0 && (
        <div className="continue-row">
          {continuations.map((c) => (
            <button key={c.id} className="continue-chip" onClick={() => onContinue(c)}>
              ↻ 延續{daysBeforeLabel(c.date, date)}：{entryTitle(c)}
            </button>
          ))}
        </div>
      )}

      {entries.length === 0 ? (
        <p className="empty-state">這一天沒有疼痛記錄。</p>
      ) : (
        <ul className="entry-list">
          {entries.map((entry) => (
            <li key={entry.id} className="entry-card" onClick={() => onEdit(entry)}>
              <div className="entry-top">
                <span className={`pain-badge pain-${painBucket(entry.painLevel)}`}>
                  {entry.painLevel}
                </span>
                <div className="entry-title">
                  <strong>
                    {entryTitle(entry)}
                    {entry.swelling && <span className="swelling-tag">紅腫</span>}
                  </strong>
                  <span className="entry-time">
                    {new Date(entry.createdAt).toLocaleTimeString(LOCALE, {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <button
                  className="icon-btn entry-delete"
                  onClick={(e) => {
                    e.stopPropagation()
                    void handleDelete(entry)
                  }}
                  aria-label="刪除記錄"
                >
                  <TrashIcon />
                </button>
              </div>
              {entry.notes && <p className="entry-notes">{entry.notes}</p>}
              {entry.photoIds.length > 0 && (
                <div className="photo-row">
                  {entry.photoIds.map((id) => (
                    <PhotoThumb key={id} photoId={id} onOpen={setLightboxUrl} />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {lightboxUrl && (
        <div className="overlay lightbox" onClick={() => setLightboxUrl(null)}>
          <img src={lightboxUrl} alt="疼痛照片（放大）" />
        </div>
      )}
    </section>
  )
}
