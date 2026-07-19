import { useEffect, useState } from 'react'
import { getAllEntries, type PainEntry } from '../db'
import { bodyPartLabel } from '../i18n'

interface Stats {
  total: number
  daysSinceLast: number | null
  meanIntervalDays: number | null
  partCounts: { part: string; count: number }[]
}

function dateToLocal(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const DAY_MS = 24 * 60 * 60 * 1000

function computeStats(entries: PainEntry[]): Stats {
  const dates = [...new Set(entries.map((e) => e.date))].sort()

  let daysSinceLast: number | null = null
  let meanIntervalDays: number | null = null
  if (dates.length > 0) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const last = dateToLocal(dates[dates.length - 1])
    daysSinceLast = Math.max(0, Math.round((today.getTime() - last.getTime()) / DAY_MS))
  }
  if (dates.length > 1) {
    const first = dateToLocal(dates[0])
    const last = dateToLocal(dates[dates.length - 1])
    meanIntervalDays =
      (last.getTime() - first.getTime()) / DAY_MS / (dates.length - 1)
  }

  const counts = new Map<string, number>()
  for (const entry of entries) {
    const label = bodyPartLabel(entry.bodyPart)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  const partCounts = [...counts.entries()]
    .map(([part, count]) => ({ part, count }))
    .sort((a, b) => b.count - a.count || a.part.localeCompare(b.part, 'zh-TW'))

  return { total: entries.length, daysSinceLast, meanIntervalDays, partCounts }
}

export default function StatsView() {
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    getAllEntries().then((entries) => setStats(computeStats(entries)))
  }, [])

  if (!stats) return null
  if (stats.total === 0) {
    return <p className="empty-state">還沒有任何記錄。</p>
  }

  const maxCount = stats.partCounts[0]?.count ?? 1

  return (
    <section className="stats-view">
      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-label">總記錄數</span>
          <span className="stat-value">{stats.total}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">距上次記錄</span>
          <span className="stat-value">
            {stats.daysSinceLast === 0 ? '今天' : `${stats.daysSinceLast} 天`}
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">平均記錄間隔</span>
          <span className="stat-value">
            {stats.meanIntervalDays === null
              ? '—'
              : `${stats.meanIntervalDays.toFixed(1)} 天`}
          </span>
        </div>
      </div>

      <div className="chart-card">
        <h2 className="chart-title">各部位記錄次數</h2>
        <ul className="bar-list">
          {stats.partCounts.map(({ part, count }) => (
            <li key={part} className="bar-row">
              <div className="bar-row-head">
                <span className="bar-label">{part}</span>
                <span className="bar-value">{count}</span>
              </div>
              <div
                className="bar-mark"
                style={{ width: `${(count / maxCount) * 100}%` }}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
