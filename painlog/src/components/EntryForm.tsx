import { useEffect, useRef, useState } from 'react'
import { saveEntry, type PainEntry, type PhotoRecord, type Side } from '../db'

const BODY_PARTS = [
  'Head',
  'Neck',
  'Shoulder',
  'Arm',
  'Elbow',
  'Wrist',
  'Hand',
  'Chest',
  'Abdomen',
  'Upper back',
  'Lower back',
  'Hip',
  'Leg',
  'Knee',
  'Ankle',
  'Foot',
  'Other',
]

const SIDES: { value: Side; label: string }[] = [
  { value: '', label: 'N/A' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'both', label: 'Both' },
]

interface EntryFormProps {
  date: string
  onSaved: () => void
  onCancel: () => void
}

interface PendingPhoto {
  file: File
  url: string
}

export default function EntryForm({ date, onSaved, onCancel }: EntryFormProps) {
  const [bodyPart, setBodyPart] = useState(BODY_PARTS[0])
  const [customPart, setCustomPart] = useState('')
  const [side, setSide] = useState<Side>('')
  const [painLevel, setPainLevel] = useState(5)
  const [notes, setNotes] = useState('')
  const [photos, setPhotos] = useState<PendingPhoto[]>([])
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => photos.forEach((p) => URL.revokeObjectURL(p.url))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function addPhotos(files: FileList | null) {
    if (!files) return
    const added = Array.from(files).map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }))
    setPhotos((prev) => [...prev, ...added])
  }

  function removePhoto(index: number) {
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[index].url)
      return prev.filter((_, i) => i !== index)
    })
  }

  async function handleSave() {
    const part = bodyPart === 'Other' ? customPart.trim() : bodyPart
    if (!part) return
    setSaving(true)
    try {
      const photoRecords: PhotoRecord[] = photos.map((p) => ({
        id: crypto.randomUUID(),
        blob: p.file,
      }))
      const entry: PainEntry = {
        id: crypto.randomUUID(),
        date,
        createdAt: Date.now(),
        bodyPart: part,
        side,
        painLevel,
        notes: notes.trim(),
        photoIds: photoRecords.map((p) => p.id),
      }
      await saveEntry(entry, photoRecords)
      onSaved()
    } finally {
      setSaving(false)
    }
  }

  const partMissing = bodyPart === 'Other' && !customPart.trim()

  return (
    <div className="overlay" onClick={onCancel}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>Log pain</h2>

        <label className="field">
          <span>Where does it hurt?</span>
          <select value={bodyPart} onChange={(e) => setBodyPart(e.target.value)}>
            {BODY_PARTS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>

        {bodyPart === 'Other' && (
          <label className="field">
            <span>Describe the location</span>
            <input
              type="text"
              value={customPart}
              onChange={(e) => setCustomPart(e.target.value)}
              placeholder="e.g. Right jaw"
            />
          </label>
        )}

        <div className="field">
          <span>Side</span>
          <div className="segmented">
            {SIDES.map((s) => (
              <button
                key={s.value}
                type="button"
                className={side === s.value ? 'is-active' : ''}
                onClick={() => setSide(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>
            Pain level: <strong className={`pain-text pain-${painBucket(painLevel)}`}>{painLevel}/10</strong>
          </span>
          <input
            type="range"
            min={0}
            max={10}
            value={painLevel}
            onChange={(e) => setPainLevel(Number(e.target.value))}
          />
        </label>

        <label className="field">
          <span>Notes</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="What were you doing? How does it feel?"
          />
        </label>

        <div className="field">
          <span>Photos</span>
          <div className="photo-row">
            {photos.map((p, i) => (
              <div key={p.url} className="photo-thumb">
                <img src={p.url} alt={`New photo ${i + 1}`} />
                <button
                  type="button"
                  className="photo-remove"
                  onClick={() => removePhoto(i)}
                  aria-label="Remove photo"
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className="photo-add"
              onClick={() => fileInputRef.current?.click()}
            >
              + Add
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              addPhotos(e.target.files)
              e.target.value = ''
            }}
          />
        </div>

        <div className="sheet-actions">
          <button className="btn" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || partMissing}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function painBucket(level: number): 'low' | 'mid' | 'high' {
  if (level <= 3) return 'low'
  if (level <= 6) return 'mid'
  return 'high'
}
