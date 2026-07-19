import { monthLabel, monthPrefix, todayStr } from '../dates'

interface CalendarProps {
  year: number
  month: number // 0-11
  selectedDate: string
  markedDates: Set<string>
  onSelectDate: (date: string) => void
  onChangeMonth: (year: number, month: number) => void
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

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

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  function prevMonth() {
    onChangeMonth(month === 0 ? year - 1 : year, month === 0 ? 11 : month - 1)
  }
  function nextMonth() {
    onChangeMonth(month === 11 ? year + 1 : year, month === 11 ? 0 : month + 1)
  }

  return (
    <div className="calendar">
      <div className="calendar-header">
        <button className="icon-btn" onClick={prevMonth} aria-label="Previous month">
          ‹
        </button>
        <span className="calendar-title">{monthLabel(year, month)}</span>
        <button className="icon-btn" onClick={nextMonth} aria-label="Next month">
          ›
        </button>
      </div>
      <div className="calendar-grid">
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
