import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { toDateStr } from './dates'

export type Side = '' | 'left' | 'right' | 'both'

export interface PainEntry {
  id: string
  date: string // YYYY-MM-DD
  createdAt: number
  bodyPart: string
  side: Side
  painLevel: number // 0-10
  swelling?: boolean // 紅腫：true = 有, absent/false = 無 (entries predate this field)
  episodeId?: string // links a multi-day pain to the id of its first entry
  notes: string
  photoIds: string[]
}

export interface PhotoRecord {
  id: string
  blob: Blob
}

interface HealthLogDB extends DBSchema {
  entries: {
    key: string
    value: PainEntry
    indexes: { 'by-date': string }
  }
  photos: {
    key: string
    value: PhotoRecord
  }
}

let dbPromise: Promise<IDBPDatabase<HealthLogDB>> | null = null

function getDB() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await openDB<HealthLogDB>('healthlog', 1, {
        upgrade(db) {
          const entries = db.createObjectStore('entries', { keyPath: 'id' })
          entries.createIndex('by-date', 'date')
          db.createObjectStore('photos', { keyPath: 'id' })
        },
      })
      await migrateLegacyDB(db)
      return db
    })()
  }
  return dbPromise
}

/**
 * One-time move from the old 'painlog' database (the app's pre-rename name).
 * Copies everything across (dropping sync-era tombstones/extra fields from
 * its brief v2 schema), then deletes the old database.
 */
async function migrateLegacyDB(db: IDBPDatabase<HealthLogDB>) {
  if (!('databases' in indexedDB)) return
  const existing = await indexedDB.databases()
  if (!existing.some((d) => d.name === 'painlog')) return

  const legacy = await openDB('painlog')
  try {
    if (legacy.objectStoreNames.contains('entries')) {
      const entries = (await legacy.getAll('entries')) as (PainEntry & {
        deleted?: boolean
      })[]
      const photos = legacy.objectStoreNames.contains('photos')
        ? ((await legacy.getAll('photos')) as PhotoRecord[])
        : []
      // Only copy into an empty target, so a previously interrupted
      // migration (or a retried delete) can never clobber newer data.
      if ((await db.count('entries')) === 0) {
        const tx = db.transaction(['entries', 'photos'], 'readwrite')
        for (const photo of photos) {
          void tx.objectStore('photos').put({ id: photo.id, blob: photo.blob })
        }
        for (const record of entries) {
          if (record.deleted) continue
          const { id, date, createdAt, bodyPart, side, painLevel, notes, photoIds } =
            record
          void tx
            .objectStore('entries')
            .put({ id, date, createdAt, bodyPart, side, painLevel, notes, photoIds })
        }
        await tx.done
      }
    }
  } finally {
    legacy.close()
  }
  // Fire-and-forget: if another tab still holds the old DB open this would
  // block; the copy above is idempotent so it just retries next launch.
  void deleteDB('painlog')
}

export async function saveEntry(
  entry: PainEntry,
  photos: PhotoRecord[],
  removedPhotoIds: string[] = [],
) {
  const db = await getDB()
  const tx = db.transaction(['entries', 'photos'], 'readwrite')
  for (const id of removedPhotoIds) {
    void tx.objectStore('photos').delete(id)
  }
  for (const photo of photos) {
    void tx.objectStore('photos').put(photo)
  }
  void tx.objectStore('entries').put(entry)
  await tx.done
}

export async function deleteEntry(entry: PainEntry) {
  const db = await getDB()
  const tx = db.transaction(['entries', 'photos'], 'readwrite')
  for (const photoId of entry.photoIds) {
    void tx.objectStore('photos').delete(photoId)
  }
  void tx.objectStore('entries').delete(entry.id)
  await tx.done
}

export async function getEntriesForDate(date: string): Promise<PainEntry[]> {
  const db = await getDB()
  const entries = await db.getAllFromIndex('entries', 'by-date', date)
  return entries.sort((a, b) => a.createdAt - b.createdAt)
}

/** Dates (YYYY-MM-DD) in a month that have at least one entry. monthPrefix: "YYYY-MM" */
export async function getDatesWithEntries(monthPrefix: string): Promise<Set<string>> {
  const db = await getDB()
  const range = IDBKeyRange.bound(monthPrefix + '-00', monthPrefix + '-99')
  const dates = new Set<string>()
  let cursor = await db.transaction('entries').store.index('by-date').openKeyCursor(range)
  while (cursor) {
    dates.add(cursor.key)
    cursor = await cursor.continue()
  }
  return dates
}

/** How many days back the 延續 quick action looks for an ongoing pain. */
const CONTINUATION_LOOKBACK_DAYS = 3

/**
 * Entries from the few days before `date` that look like an ongoing pain not
 * yet logged on `date` — offered as one-tap 延續 chips. One candidate per
 * body part + side (the most recent), skipping pains already recorded on
 * `date` (same part+side or same episode).
 */
export async function getContinuationCandidates(
  date: string,
  dayEntries: PainEntry[],
): Promise<PainEntry[]> {
  const db = await getDB()
  const [y, m, d] = date.split('-').map(Number)
  const from = toDateStr(new Date(y, m - 1, d - CONTINUATION_LOOKBACK_DAYS))
  const range = IDBKeyRange.bound(from, date, false, true)
  const recent = await db.getAllFromIndex('entries', 'by-date', range)

  const partKey = (e: PainEntry) => `${e.bodyPart}|${e.side}`
  const doneParts = new Set(dayEntries.map(partKey))
  const doneEpisodes = new Set(dayEntries.map((e) => e.episodeId ?? e.id))

  const byPart = new Map<string, PainEntry>()
  for (const e of recent) {
    if (doneParts.has(partKey(e)) || doneEpisodes.has(e.episodeId ?? e.id)) continue
    const prev = byPart.get(partKey(e))
    if (
      !prev ||
      e.date > prev.date ||
      (e.date === prev.date && e.createdAt > prev.createdAt)
    ) {
      byPart.set(partKey(e), e)
    }
  }
  return [...byPart.values()].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt,
  )
}

export async function getAllEntries(): Promise<PainEntry[]> {
  const db = await getDB()
  return db.getAll('entries')
}

export async function getPhoto(id: string): Promise<Blob | undefined> {
  const db = await getDB()
  const record = await db.get('photos', id)
  return record?.blob
}

// --- Backup / restore ---

interface ExportedPhoto {
  id: string
  type: string
  data: string // base64
}

interface ExportFile {
  app: 'healthlog' | 'painlog' // 'painlog' = backups from before the rename
  version: 1
  exportedAt: string
  entries: PainEntry[]
  photos: ExportedPhoto[]
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      resolve(dataUrl.slice(dataUrl.indexOf(',') + 1))
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function base64ToBlob(data: string, type: string): Promise<Blob> {
  const res = await fetch(`data:${type};base64,${data}`)
  return res.blob()
}

export async function exportAll(): Promise<Blob> {
  const db = await getDB()
  const entries = await db.getAll('entries')
  const photoRecords = await db.getAll('photos')
  const photos: ExportedPhoto[] = []
  for (const record of photoRecords) {
    photos.push({
      id: record.id,
      type: record.blob.type || 'image/jpeg',
      data: await blobToBase64(record.blob),
    })
  }
  const file: ExportFile = {
    app: 'healthlog',
    version: 1,
    exportedAt: new Date().toISOString(),
    entries,
    photos,
  }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

/** Merges the backup into the local database (existing ids are overwritten). Returns entry count. */
export async function importAll(json: string): Promise<number> {
  const file = JSON.parse(json) as ExportFile
  if ((file.app !== 'healthlog' && file.app !== 'painlog') || !Array.isArray(file.entries)) {
    throw new Error('這不是 HealthLog 的備份檔')
  }
  const photos: PhotoRecord[] = []
  for (const photo of file.photos ?? []) {
    photos.push({ id: photo.id, blob: await base64ToBlob(photo.data, photo.type) })
  }
  const db = await getDB()
  const tx = db.transaction(['entries', 'photos'], 'readwrite')
  for (const photo of photos) void tx.objectStore('photos').put(photo)
  for (const entry of file.entries) void tx.objectStore('entries').put(entry)
  await tx.done
  return file.entries.length
}
