import { useCallback, useEffect, useRef, useState } from 'react'
import Calendar from './components/Calendar'
import DayView from './components/DayView'
import EntryForm from './components/EntryForm'
import StatsView from './components/StatsView'
import { CalendarIcon, ChartIcon } from './components/icons'
import {
  exportAll,
  getContinuationCandidates,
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
  const [continuations, setContinuations] = useState<PainEntry[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingEntry, setEditingEntry] = useState<PainEntry | null>(null)
  const [continueFrom, setContinueFrom] = useState<PainEntry | null>(null)
  const [tab, setTab] = useState<'calendar' | 'stats'>('calendar')
  const importInputRef = useRef<HTMLInputElement>(null)

  const refresh = useCallback(async () => {
    const [marked, dayEntries] = await Promise.all([
      getDatesWithEntries(monthPrefix(year, month)),
      getEntriesForDate(selectedDate),
    ])
    setMarkedDates(marked)
    setEntries(dayEntries)
    setContinuations(await getContinuationCandidates(selectedDate, dayEntries))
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
      alert(`已還原 ${count} 筆記錄。`)
    } catch (err) {
      alert(`匯入失敗：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <img
          className="app-logo"
          src={`${import.meta.env.BASE_URL}icon-192.png`}
          alt="HealthLog"
        />
        <div className="header-actions">
          <button className="btn btn-small" onClick={handleExport}>
            備份
          </button>
          <button
            className="btn btn-small"
            onClick={() => importInputRef.current?.click()}
          >
            還原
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
          <button
            className="btn btn-small"
            onClick={() => location.reload()}
            aria-label="重新整理"
          >
            ↻
          </button>
        </div>
      </header>

      {tab === 'calendar' ? (
        <>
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
            continuations={continuations}
            onChanged={() => void refresh()}
            onAdd={() => setShowForm(true)}
            onEdit={(entry) => {
              setEditingEntry(entry)
              setShowForm(true)
            }}
            onContinue={(entry) => {
              setContinueFrom(entry)
              setShowForm(true)
            }}
          />

          {(selectedDate !== today ||
            year !== new Date().getFullYear() ||
            month !== new Date().getMonth()) && (
            <button
              className="btn-today-float"
              onClick={() => {
                const now = new Date()
                setSelectedDate(todayStr())
                setMonth({ year: now.getFullYear(), month: now.getMonth() })
              }}
            >
              今天
            </button>
          )}
        </>
      ) : (
        <StatsView />
      )}

      <nav className="tabbar">
        <button
          className={tab === 'calendar' ? 'is-active' : ''}
          onClick={() => setTab('calendar')}
          aria-label="日曆"
        >
          <CalendarIcon />
        </button>
        <button
          className={tab === 'stats' ? 'is-active' : ''}
          onClick={() => setTab('stats')}
          aria-label="統計"
        >
          <ChartIcon />
        </button>
      </nav>

      {showForm && (
        <EntryForm
          date={selectedDate}
          entry={editingEntry ?? undefined}
          continueFrom={continueFrom ?? undefined}
          onSaved={() => {
            setShowForm(false)
            setEditingEntry(null)
            setContinueFrom(null)
            void refresh()
          }}
          onCancel={() => {
            setShowForm(false)
            setEditingEntry(null)
            setContinueFrom(null)
          }}
        />
      )}
    </div>
  )
}
