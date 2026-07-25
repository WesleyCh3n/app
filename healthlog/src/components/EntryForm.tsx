import { useEffect, useRef, useState } from 'react'
import {
  getPhoto,
  saveEntry,
  type PainEntry,
  type PhotoRecord,
  type Side,
} from '../db'
import {
  BODY_PARTS,
  bodyPartLabel,
  FINGER_BODY_PART,
  FINGERS,
  KNUCKLES,
  OTHER_BODY_PART,
} from '../i18n'
import { dayLabel } from '../dates'
import { newId } from '../id'
import { compressImage } from '../image'

const SIDES: { value: Side; label: string }[] = [
  { value: '', label: '不分' },
  { value: 'left', label: '左' },
  { value: 'right', label: '右' },
  { value: 'both', label: '兩側' },
]

interface EntryFormProps {
  date: string
  /** When set, the form edits this entry instead of creating a new one. */
  entry?: PainEntry
  /** When set, prefills from this earlier entry and links the save into its episode. */
  continueFrom?: PainEntry
  onSaved: () => void
  onCancel: () => void
}

interface PendingPhoto {
  id?: string // set for photos already stored in the DB
  blob: Blob
  url: string
}

/** Map a stored bodyPart string back onto the form controls. */
function parseStoredBodyPart(stored: string) {
  const label = bodyPartLabel(stored)
  const match = /^(.+)（(.+)）$/.exec(label)
  if (match && FINGERS.includes(match[1]) && KNUCKLES.includes(match[2])) {
    return { bodyPart: FINGER_BODY_PART, finger: match[1], knuckle: match[2], custom: '' }
  }
  if (label !== OTHER_BODY_PART && BODY_PARTS.includes(label)) {
    return { bodyPart: label, finger: FINGERS[2], knuckle: KNUCKLES[0], custom: '' }
  }
  return {
    bodyPart: OTHER_BODY_PART,
    finger: FINGERS[2],
    knuckle: KNUCKLES[0],
    custom: label,
  }
}

export default function EntryForm({
  date,
  entry,
  continueFrom,
  onSaved,
  onCancel,
}: EntryFormProps) {
  // continuing an ongoing pain prefills everything but the day-specific notes/photos
  const source = entry ?? continueFrom ?? null
  const initial = source ? parseStoredBodyPart(source.bodyPart) : null
  const [bodyPart, setBodyPart] = useState(initial?.bodyPart ?? BODY_PARTS[0])
  const [customPart, setCustomPart] = useState(initial?.custom ?? '')
  const [finger, setFinger] = useState(initial?.finger ?? FINGERS[2]) // 中指
  const [knuckle, setKnuckle] = useState(initial?.knuckle ?? KNUCKLES[0])
  // 手指 is the default body part, and fingers default to the right hand
  const [side, setSide] = useState<Side>(
    source ? source.side : BODY_PARTS[0] === FINGER_BODY_PART ? 'right' : '',
  )
  const [painLevel, setPainLevel] = useState(source?.painLevel ?? 5)
  const [swelling, setSwelling] = useState(source?.swelling ?? false)
  const [notes, setNotes] = useState(entry?.notes ?? '')
  const [photos, setPhotos] = useState<PendingPhoto[]>([])
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const photosRef = useRef<PendingPhoto[]>([])
  photosRef.current = photos
  useEffect(() => {
    return () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url))
  }, [])

  // When editing, load the entry's stored photos into the picker.
  useEffect(() => {
    if (!entry) return
    let cancelled = false
    void (async () => {
      for (const id of entry.photoIds) {
        const blob = await getPhoto(id)
        if (blob && !cancelled) {
          setPhotos((prev) => [...prev, { id, blob, url: URL.createObjectURL(blob) }])
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [entry])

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
        id: p.id ?? newId(),
        blob: p.blob,
      }))
      const removedPhotoIds = entry
        ? entry.photoIds.filter((id) => !photos.some((p) => p.id === id))
        : []
      const saved: PainEntry = {
        id: entry?.id ?? newId(),
        date: entry?.date ?? date,
        createdAt: entry?.createdAt ?? Date.now(),
        bodyPart: part,
        side,
        painLevel,
        swelling,
        episodeId: entry
          ? entry.episodeId
          : continueFrom
            ? (continueFrom.episodeId ?? continueFrom.id)
            : undefined,
        notes: notes.trim(),
        photoIds: photoRecords.map((p) => p.id),
      }
      await saveEntry(saved, photoRecords, removedPhotoIds)
      onSaved()
    } catch (err) {
      alert(`儲存失敗：${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const partMissing = bodyPart === OTHER_BODY_PART && !customPart.trim()

  return (
    <div className="overlay" onClick={onCancel}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        {continueFrom && !entry && (
          <p className="continue-hint">延續 {dayLabel(continueFrom.date)} 的疼痛記錄</p>
        )}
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

        <div className="field">
          <span>紅腫</span>
          <div className="segmented">
            {(
              [
                { value: false, label: '無' },
                { value: true, label: '有' },
              ] as const
            ).map((s) => (
              <button
                key={s.label}
                type="button"
                className={swelling === s.value ? 'is-active' : ''}
                onClick={() => setSwelling(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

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
                <img src={p.url} alt={`照片 ${i + 1}`} />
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
