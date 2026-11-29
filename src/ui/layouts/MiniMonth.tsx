import { Fragment } from 'react'

import type { MiniMonthPlan } from '../../layouts/monthGrid'
import styles from './MiniMonth.module.css'
import { miniMonthSizeClass } from './miniMonthSize'

/**
 * A small month as a page plans it (`MiniMonthPlan`): with a `size`, it fills a corner of the page,
 * whose box its layout sizes by `miniMonthSizeClass`; without one, a full-size grid.
 */
export function MiniMonth({
	name,
	weekdays,
	weekendColumns,
	weeks,
	showWeekNumbers,
	markedDay,
	markedWeek,
	eventDays = [],
	size,
}: MiniMonthPlan) {
	return (
		<div
			className={`${styles.month} ${size === undefined ? '' : styles.sized} ${miniMonthSizeClass(size)}`}
		>
			<h2 className={styles.name}>{name}</h2>
			<div className={`${styles.days} ${showWeekNumbers ? styles.withWeekNumbers : ''}`}>
				{showWeekNumbers && <div className={`${styles.weekday} ${styles.weekNumber}`} />}
				{weekdays.map((weekday, index) => (
					<div
						// Narrow names repeat (T, T, S, S), so the column index is the key.
						key={index}
						className={`${styles.weekday} ${weekendColumns[index] ? styles.weekend : ''}`}
					>
						{weekday}
					</div>
				))}
				{weeks.map((week) => {
					const marked = week.days.some((day) => day.key === markedWeek)
					// Trailing rows made only of next-month days stay blank, without the rule.
					const empty = week.number === null
					return (
						<Fragment key={week.days[0].key}>
							{showWeekNumbers && (
								<div
									className={`${styles.weekNumber} ${empty ? styles.emptyWeek : ''}`}
								>
									{week.number}
								</div>
							)}
							{week.days.map((day) => (
								<div
									key={day.key}
									className={[
										styles.day,
										day.highlighted ? styles.weekend : '',
										day.inMonth && day.day === markedDay ? styles.marked : '',
										marked ? styles.markedWeek : '',
									].join(' ')}
								>
									{day.inMonth &&
										(eventDays.includes(day.day) ? (
											<span className={styles.event}>{day.day}</span>
										) : (
											day.day
										))}
								</div>
							))}
						</Fragment>
					)
				})}
			</div>
		</div>
	)
}
