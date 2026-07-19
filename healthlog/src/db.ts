import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

export type Side = '' | 'left' | 'right' | 'both'

export interface PainEntry {
  id: string
  date: string // YYYY-MM-DD
  createdAt: number
  bodyPart: string
  side: Side
  painLevel: number // 0-10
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
    // DB name stays 'painlog' (its original name): renaming would orphan
    // data already saved on devices — browser storage is keyed by this.
    dbPromise = openDB<HealthLogDB>('painlog', 3, {
      async upgrade(db, oldVersion, _newVersion, tx) {
        if (oldVersion < 1) {
          const entries = db.createObjectStore('entries', { keyPath: 'id' })
          entries.createIndex('by-date', 'date')
          db.createObjectStore('photos', { keyPath: 'id' })
        }
        if (oldVersion >= 1 && oldVersion < 3) {
          // v2 briefly had sync support: purge its tombstones and extra fields.
          let cursor = await tx.objectStore('entries').openCursor()
          while (cursor) {
            const record = cursor.value as PainEntry & { deleted?: boolean }
            if (record.deleted) {
              cursor.delete()
            } else {
              const { id, date, createdAt, bodyPart, side, painLevel, notes, photoIds } =
                record
              cursor.update({ id, date, createdAt, bodyPart, side, painLevel, notes, photoIds })
            }
            cursor = await cursor.continue()
          }
        }
      },
    })
  }
  return dbPromise
}

export async function saveEntry(entry: PainEntry, photos: PhotoRecord[]) {
  const db = await getDB()
  const tx = db.transaction(['entries', 'photos'], 'readwrite')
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
    throw new Error('Not a HealthLog backup file')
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
