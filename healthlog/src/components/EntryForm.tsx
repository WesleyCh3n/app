import { useEffect, useRef, useState } from 'react'
import { saveEntry, type PainEntry, type PhotoRecord, type Side } from '../db'
import { compressImage } from '../image'
import {
  BODY_PARTS,
  FINGER_BODY_PART,
  FINGERS,
  KNUCKLES,
  OTHER_BODY_PART,
} from '../i18n'

const SIDES: { value: Side; label: string }[] = [
  { value: '', label: '不分' },
  { value: 'left', label: '左' },
  { value: 'right', label: '右' },
  { value: 'both', label: '兩側' },
]

interface EntryFormProps {
  date: string
  onSaved: () => void
  onCancel: () => void
}

interface PendingPhoto {
  blob: Blob
  url: string
}

export default function EntryForm({ date, onSaved, onCancel }: EntryFormProps) {
  const [bodyPart, setBodyPart] = useState(BODY_PARTS[0])
  const [customPart, setCustomPart] = useState('')
  const [finger, setFinger] = useState(FINGERS[2]) // 中指
  const [knuckle, setKnuckle] = useState(KNUCKLES[0])
  // 手指 is the default body part, and fingers default to the right hand
  const [side, setSide] = useState<Side>(
    BODY_PARTS[0] === FINGER_BODY_PART ? 'right' : '',
  )
  const [painLevel, setPainLevel] = useState(5)
  const [notes, setNotes] = useState('')
  const [photos, setPhotos] = useState<PendingPhoto[]>([])
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => photos.forEach((p) => URL.revokeObjectURL(p.url))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function addPhotos(files: FileList | null) {
    if (!files) return
    for (const file of Array.from(files)) {
      const blob = await compressImage(file)
      setPhotos((prev) => [...prev, { blob, url: URL.createObjectURL(blob) }])
    }
  }

  function removePhoto(index: number) {
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[index].url)
      return prev.filter((_, i) => i !== index)
    })
  }

  async function handleSave() {
    const part =
      bodyPart === OTHER_BODY_PART
        ? customPart.trim()
        : bodyPart === FINGER_BODY_PART
          ? `${finger}（${knuckle}）`
          : bodyPart
    if (!part) return
    setSaving(true)
    try {
      const photoRecords: PhotoRecord[] = photos.map((p) => ({
        id: crypto.randomUUID(),
        blob: p.blob,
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

  const partMissing = bodyPart === OTHER_BODY_PART && !customPart.trim()

  return (
    <div className="overlay" onClick={onCancel}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <label className="field">
          <span>哪裡痛？</span>
          <select
            value={bodyPart}
            onChange={(e) => {
              const next = e.target.value
              // fingers default to 右; leaving 手指 clears that default
              if (next === FINGER_BODY_PART) setSide('right')
              else if (bodyPart === FINGER_BODY_PART) setSide('')
              setBodyPart(next)
            }}
          >
            {BODY_PARTS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>

        {bodyPart === FINGER_BODY_PART && (
          <>
            <div className="field">
              <span>哪一指？</span>
              <div className="segmented">
                {FINGERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={finger === f ? 'is-active' : ''}
                    onClick={() => setFinger(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span>哪個指節？</span>
              <div className="segmented">
                {KNUCKLES.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={knuckle === k ? 'is-active' : ''}
                    onClick={() => setKnuckle(k)}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {bodyPart === OTHER_BODY_PART && (
          <label className="field">
            <span>描述疼痛位置</span>
            <input
              type="text"
              value={customPart}
              onChange={(e) => setCustomPart(e.target.value)}
              placeholder="例如：右下巴"
            />
          </label>
        )}

        <div className="field">
          <span>側邊</span>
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
            疼痛程度：
            <strong className={`pain-text pain-${painBucket(painLevel)}`}>
              {painLevel}/10
            </strong>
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
          <span>備註</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="當時在做什麼？感覺如何？"
          />
        </label>

        <div className="field">
          <span>照片</span>
          <div className="photo-row">
            {photos.map((p, i) => (
              <div key={p.url} className="photo-thumb">
                <img src={p.url} alt={`新照片 ${i + 1}`} />
                <button
                  type="button"
                  className="photo-remove"
                  onClick={() => removePhoto(i)}
                  aria-label="移除照片"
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
              ＋新增
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              void addPhotos(e.target.files)
              e.target.value = ''
            }}
          />
        </div>

        <div className="sheet-actions">
          <button className="btn" onClick={onCancel} disabled={saving}>
            取消
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || partMissing}
          >
            {saving ? '儲存中…' : '儲存'}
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
