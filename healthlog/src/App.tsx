import { useCallback, useEffect, useRef, useState } from 'react'
import Calendar from './components/Calendar'
import DayView from './components/DayView'
import EntryForm from './components/EntryForm'
import {
  exportAll,
  getDatesWithEntries,
  getEntriesForDate,
  importAll,
  type PainEntry,
} from './db'
import { monthPrefix, todayStr } from './dates'

export default function App() {
  const today = todayStr()
  const [selectedDate, setSelectedDate] = useState(today)
  const [{ year, month }, setMonth] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const [markedDates, setMarkedDates] = useState<Set<string>>(new Set())
  const [entries, setEntries] = useState<PainEntry[]>([])
  const [showForm, setShowForm] = useState(false)
  const importInputRef = useRef<HTMLInputElement>(null)

  const refresh = useCallback(async () => {
    const [marked, dayEntries] = await Promise.all([
      getDatesWithEntries(monthPrefix(year, month)),
      getEntriesForDate(selectedDate),
    ])
    setMarkedDates(marked)
    setEntries(dayEntries)
  }, [year, month, selectedDate])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function handleExport() {
    const blob = await exportAll()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `healthlog-backup-${todayStr()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleImportFile(file: File | undefined) {
    if (!file) return
    try {
      const count = await importAll(await file.text())
      await refresh()
      alert(`Restored ${count} entries.`)
    } catch (err) {
      alert(`Import failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>HealthLog</h1>
        <div className="header-actions">
          <button className="btn btn-small" onClick={handleExport}>
            Backup
          </button>
          <button
            className="btn btn-small"
            onClick={() => importInputRef.current?.click()}
          >
            Restore
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              void handleImportFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
      </header>

      <Calendar
        year={year}
        month={month}
        selectedDate={selectedDate}
        markedDates={markedDates}
        onSelectDate={setSelectedDate}
        onChangeMonth={(y, m) => setMonth({ year: y, month: m })}
      />

      <DayView
        date={selectedDate}
        entries={entries}
        onChanged={() => void refresh()}
        onAdd={() => setShowForm(true)}
      />

      {showForm && (
        <EntryForm
          date={selectedDate}
          onSaved={() => {
            setShowForm(false)
            void refresh()
          }}
          onCancel={() => setShowForm(false)}
        />
      )}
    </div>
  )
}
