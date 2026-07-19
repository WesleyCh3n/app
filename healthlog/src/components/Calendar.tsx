import { useRef, useState } from 'react'
import { monthLabel, monthPrefix, todayStr } from '../dates'

interface CalendarProps {
  year: number
  month: number // 0-11
  selectedDate: string
  markedDates: Set<string>
  onSelectDate: (date: string) => void
  onChangeMonth: (year: number, month: number) => void
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']
const SWIPE_MIN_X = 50 // px
const SWIPE_MAX_SLOPE = 1.5 // horizontal must dominate vertical

export default function Calendar({
  year,
  month,
  selectedDate,
  markedDates,
  onSelectDate,
  onChangeMonth,
}: CalendarProps) {
  const prefix = monthPrefix(year, month)
  const firstWeekday = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const today = todayStr()
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const [slide, setSlide] = useState<'next' | 'prev' | null>(null)

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  function go(dir: 'prev' | 'next') {
    setSlide(dir)
    if (dir === 'prev') {
      onChangeMonth(month === 0 ? year - 1 : year, month === 0 ? 11 : month - 1)
    } else {
      onChangeMonth(month === 11 ? year + 1 : year, month === 11 ? 0 : month + 1)
    }
  }

  function handleTouchStart(e: React.TouchEvent) {
    const t = e.touches[0]
    touchStart.current = { x: t.clientX, y: t.clientY }
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) >= SWIPE_MIN_X && Math.abs(dx) > SWIPE_MAX_SLOPE * Math.abs(dy)) {
      go(dx < 0 ? 'next' : 'prev')
    }
  }

  return (
    <div
      className="calendar"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="calendar-header">
        <button className="icon-btn" onClick={() => go('prev')} aria-label="上個月">
          ‹
        </button>
        <label className="calendar-title">
          {monthLabel(year, month)}
          <span className="calendar-title-chevron">▾</span>
          <input
            type="month"
            className="month-input"
            aria-label="選擇年月"
            value={prefix}
            onChange={(e) => {
              const [y, m] = e.target.value.split('-').map(Number)
              if (y && m) onChangeMonth(y, m - 1)
            }}
          />
        </label>
        <button className="icon-btn" onClick={() => go('next')} aria-label="下個月">
          ›
        </button>
      </div>
      <div
        key={prefix}
        className={`calendar-grid${slide ? ` slide-${slide}` : ''}`}
      >
        {WEEKDAYS.map((w) => (
          <span key={w} className="calendar-weekday">
            {w}
          </span>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <span key={`empty-${i}`} />
          const dateStr = `${prefix}-${String(day).padStart(2, '0')}`
          const classes = ['calendar-day']
          if (dateStr === today) classes.push('is-today')
          if (dateStr === selectedDate) classes.push('is-selected')
          return (
            <button
              key={dateStr}
              className={classes.join(' ')}
              onClick={() => onSelectDate(dateStr)}
            >
              {day}
              {markedDates.has(dateStr) && <span className="calendar-dot" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
