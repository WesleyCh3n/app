import { useState } from 'react'
import { deleteEntry, type PainEntry } from '../db'
import { dayLabel } from '../dates'
import { painBucket } from './EntryForm'
import PhotoThumb from './PhotoThumb'

interface DayViewProps {
  date: string
  entries: PainEntry[]
  onChanged: () => void
  onAdd: () => void
}

function sideLabel(entry: PainEntry): string {
  if (!entry.side) return entry.bodyPart
  const side = entry.side === 'both' ? 'Both sides' : entry.side === 'left' ? 'Left' : 'Right'
  return `${side} ${entry.bodyPart.toLowerCase()}`
}

export default function DayView({ date, entries, onChanged, onAdd }: DayViewProps) {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  async function handleDelete(entry: PainEntry) {
    if (!confirm(`Delete this ${entry.bodyPart.toLowerCase()} entry?`)) return
    await deleteEntry(entry)
    onChanged()
  }

  return (
    <section className="day-view">
      <div className="day-header">
        <h2>{dayLabel(date)}</h2>
        <button className="btn btn-primary" onClick={onAdd}>
          + Log pain
        </button>
      </div>

      {entries.length === 0 ? (
        <p className="empty-state">No pain logged this day.</p>
      ) : (
        <ul className="entry-list">
          {entries.map((entry) => (
            <li key={entry.id} className="entry-card">
              <div className="entry-top">
                <span className={`pain-badge pain-${painBucket(entry.painLevel)}`}>
                  {entry.painLevel}
                </span>
                <div className="entry-title">
                  <strong>{sideLabel(entry)}</strong>
                  <span className="entry-time">
                    {new Date(entry.createdAt).toLocaleTimeString(undefined, {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <button
                  className="icon-btn entry-delete"
                  onClick={() => handleDelete(entry)}
                  aria-label="Delete entry"
                >
                  🗑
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
          <img src={lightboxUrl} alt="Pain photo (enlarged)" />
        </div>
      )}
    </section>
  )
}
