import { visibleWeeks, weekNumber, type CalendarDay } from '../../core/calendar'
import { eventNames } from '../../core/events'
import { monthYearName, weekdayNames } from '../../core/locale'
import { isFilledColumnHeading, isHighlightedColumn, isHighlightedDay } from '../../core/weekend'
import type { CalendarModel } from '../common'
import type { HeadingAlign } from '../heading'
import { miniMonthPlanner, monthAt, type MiniMonthPlan } from '../monthGrid'
import type { DayNumber, MonthlyOptions } from './options'

/** A day's cell in a month grid. */
export interface MonthGridDay extends CalendarDay {
	/**
	 * In the weekend color: a weekend day, with `highlightWeekends` `columns`, or `days` for a day of
	 * the month (`isHighlightedDay`).
	 */
	highlighted: boolean
	/** The names of its events, written in the cell; none for a day of another month. */
	events: string[]
}

/** A row of a month grid. */
export interface MonthGridWeek {
	/** Its ISO week number (`weekNumber`), in the column before it with `showWeekNumbers`. */
	number: number
	days: MonthGridDay[]
}

/** A month drawn as a page of large writing cells: the props of the `MonthGrid` that draws it. */
export interface MonthGridPlan {
	/** The rows holding a day of the month: 4–6, as on a wall calendar. */
	weeks: MonthGridWeek[]
	/** Weekday labels, ordered from the week start. */
	weekdays: string[]
	/**
	 * Whether each weekday label is in the weekend color, in the order of `weekdays`
	 * (`isHighlightedColumn`).
	 */
	weekendColumns: boolean[]
	/**
	 * Whether each weekday label has the weekend background too, heading its shaded column, in the
	 * order of `weekdays` (`isFilledColumnHeading`).
	 */
	filledHeadings: boolean[]
	showWeekNumbers: boolean
	/** Whether the days of the previous and next month show their numbers, or leave their cells blank. */
	showAdjacentMonthDays: boolean
	/** Whether the cells are ruled, or only their contents are drawn. */
	showGridLines: boolean
	/** The size of the weekday names, in pt. */
	weekdayFontSize: number
	/** Each day's number: its size, in pt, and where it sits across and down its cell. */
	dayNumber: DayNumber
}

/** One month's page. */
export interface MonthPage {
	/** The month, 0–11, unique per page. */
	key: number
	/** The title, or the month and year, e.g. "January 2026", when the title is empty. */
	heading: string
	/** The month and year below the title; empty when they are the heading. */
	subheading: string
	/** Where the heading sits above the grid. */
	headingAlign: HeadingAlign
	/** The heading's font size, in pt (the header's `fontSize`). */
	headingFontSize: number
	grid: MonthGridPlan
	/** The month before, drawn small at the top left; left out when hidden. */
	previousMonth?: MiniMonthPlan
	/** The month after, drawn small at the top right; left out when hidden. */
	nextMonth?: MiniMonthPlan
}

/**
 * Twelve pages, one per month, headed by the title, if any, above the month and year, between the
 * previous and the next month drawn small, each when the `miniMonth` options show it.
 */
export function planMonthPages(options: MonthlyOptions, model: CalendarModel): MonthPage[] {
	const { year, locale } = options.calendar
	const { header, miniMonth, content } = options
	const { highlightWeekends } = content
	const weekdays = weekdayNames(locale, model.weekStart, content.weekdayFormat)
	// Every row starts on the week start, so the year's first one has each column's weekday.
	const columns = model.months[0].weeks[0]
	const weekendColumns = columns.map((day) => isHighlightedColumn(day, highlightWeekends))
	const filledHeadings = columns.map((day) => isFilledColumnHeading(day, highlightWeekends))
	const planMiniMonth = miniMonthPlanner(miniMonth, locale, model)
	const title = header.title.trim()

	return model.months.map((month) => {
		const monthYear = monthYearName(locale, year, month.month)
		return {
			key: month.month,
			heading: title || monthYear,
			subheading: title ? monthYear : '',
			headingAlign: header.alignment,
			headingFontSize: header.fontSize,
			grid: {
				weeks: visibleWeeks(month).map((week) => ({
					number: weekNumber(week),
					days: week.map((day) => ({
						...day,
						highlighted: isHighlightedDay(day, highlightWeekends),
						events: day.inMonth ? eventNames(model.events, day) : [],
					})),
				})),
				weekdays,
				weekendColumns,
				filledHeadings,
				showWeekNumbers: content.showWeekNumbers,
				showAdjacentMonthDays: content.showAdjacentMonthDays,
				showGridLines: content.showGridLines,
				weekdayFontSize: content.weekdayFontSize,
				dayNumber: content.dayNumber,
			},
			previousMonth: miniMonth.showPreviousMonth
				? planMiniMonth(monthAt(model, month, -1))
				: undefined,
			nextMonth: miniMonth.showNextMonth
				? planMiniMonth(monthAt(model, month, 1))
				: undefined,
		}
	})
}
