import { buildMonth, weekNumber, type CalendarDay, type CalendarMonth } from '../core/calendar'
import { eventNames, type CalendarEvent } from '../core/events'
import { monthYearName, weekdayNames, type WeekdayFormat } from '../core/locale'
import { isBoolean, oneOf, type Validators } from '../core/validation'
import {
	isHighlightedColumn,
	isHighlightedDay,
	WEEKEND_HIGHLIGHTS,
	type WeekendHighlight,
} from '../core/weekend'
import type { CalendarModel } from './common'

/**
 * The weekday formats a month grid's columns have room for: not `full`, except on a page of its
 * own (`monthly`, whose validator allows it). The field keeps the `WeekdayFormat` type, as
 * `weekdayFormat` has one type in every layout.
 */
export const MONTH_GRID_WEEKDAY_FORMATS = ['short', 'narrow'] as const satisfies WeekdayFormat[]

/** The options of a month drawn as a grid of weeks, shared by the layouts that draw one. */
export interface MonthGridOptions {
	/** How the weekday names above the columns are abbreviated, one of `MONTH_GRID_WEEKDAY_FORMATS`. */
	weekdayFormat: WeekdayFormat
	highlightWeekends: WeekendHighlight
	/** ISO week numbers in a column before each week. */
	showWeekNumbers: boolean
}

/** The default grid: one-letter weekdays, the month's own weekend days highlighted. */
export function monthGridDefaults(): MonthGridOptions {
	return {
		weekdayFormat: 'narrow',
		highlightWeekends: 'days',
		showWeekNumbers: false,
	}
}

export const MONTH_GRID_VALIDATORS: Validators<MonthGridOptions> = {
	weekdayFormat: oneOf(MONTH_GRID_WEEKDAY_FORMATS),
	highlightWeekends: oneOf(WEEKEND_HIGHLIGHTS),
	showWeekNumbers: isBoolean,
}

/** How large a mini month is drawn in its corner of a page, its box and its text together. */
export const MINI_MONTH_SIZES = ['small', 'medium', 'large', 'extraLarge'] as const
export type MiniMonthSize = (typeof MINI_MONTH_SIZES)[number]

/** How a mini month looks: its month grid, its title and its size. */
export interface MiniMonthStyle extends MonthGridOptions {
	/** Whether the title above the grid names the year after the month, or the month alone. */
	showYear: boolean
	size: MiniMonthSize
}

/** The default look: medium, titled with its month alone, with the default grid. */
export function miniMonthStyleDefaults(): MiniMonthStyle {
	return { showYear: false, size: 'medium', ...monthGridDefaults() }
}

export const MINI_MONTH_STYLE_VALIDATORS: Validators<MiniMonthStyle> = {
	showYear: isBoolean,
	size: oneOf(MINI_MONTH_SIZES),
	...MONTH_GRID_VALIDATORS,
}

/** A month drawn small beside a page's main content, for context; it can be left out. */
export interface MiniMonthOptions extends MiniMonthStyle {
	show: boolean
	/** Whether the days with an event are circled. */
	showEvents: boolean
}

/**
 * The default mini month: shown, medium, titled with its month alone, its days with an event
 * circled, with week numbers.
 */
export function miniMonthDefaults(): MiniMonthOptions {
	return {
		show: true,
		showYear: false,
		showEvents: true,
		size: 'medium',
		...monthGridDefaults(),
		showWeekNumbers: true,
	}
}

export const MINI_MONTH_VALIDATORS: Validators<MiniMonthOptions> = {
	show: isBoolean,
	showEvents: isBoolean,
	...MINI_MONTH_STYLE_VALIDATORS,
}

/** A day of a mini month, as drawn. */
export interface MiniMonthDay extends CalendarDay {
	/**
	 * In the weekend color: a weekend day, with `highlightWeekends` `columns`, or `days` for a day of
	 * the month (`isHighlightedDay`).
	 */
	highlighted: boolean
}

/** A row of a mini month, as drawn. */
export interface MiniMonthWeek {
	/**
	 * Its ISO week number (`weekNumber`); `null` for a trailing row with no day of the month, left
	 * blank.
	 */
	number: number | null
	days: MiniMonthDay[]
}

/** A month grid drawn small, as a page plans it: the props of the `MiniMonth` that draws it. */
export interface MiniMonthPlan {
	/** The month drawn, its rows as `weeks`. */
	month: CalendarMonth
	/** The month's name, above the grid. */
	name: string
	/** Weekday labels, ordered from the week start. */
	weekdays: string[]
	/**
	 * Whether each weekday label is in the weekend color, in the order of `weekdays`
	 * (`isHighlightedColumn`).
	 */
	weekendColumns: boolean[]
	/** The month's 6 rows, so that months drawn side by side line up. */
	weeks: MiniMonthWeek[]
	showWeekNumbers: boolean
	/** The size of a mini month in a page's corner; left out for a month grid drawn full size. */
	size?: MiniMonthSize
	/** Day of the month to mark, e.g. the day a page is about. */
	markedDay?: number
	/** Key of any day of the week to mark as a row, e.g. the week a page is about. */
	markedWeek?: string
	/** Days of the month that have an event, each circled. */
	eventDays?: number[]
}

/** The days of `month` that have an event, for its `eventDays`; none of the days of other months. */
export function monthEventDays(events: readonly CalendarEvent[], month: CalendarMonth): number[] {
	return month.weeks
		.flat()
		.filter((day) => day.inMonth && eventNames(events, day).length > 0)
		.map((day) => day.day)
}

/** What a mini month marks for the page it is on: its day, its week, the days with an event. */
export type MiniMonthMarks = Pick<MiniMonthPlan, 'markedDay' | 'markedWeek' | 'eventDays'>

/** What a mini month's grid options decide: all of its plan but its title, its size and its marks. */
export type MiniMonthGrid = Pick<
	MiniMonthPlan,
	'month' | 'weekdays' | 'weekendColumns' | 'weeks' | 'showWeekNumbers'
>

/**
 * Plans the grids of months drawn as `MiniMonth`s in `grid`'s options, each a month given: its rows,
 * their week numbers, and the days and weekday labels in the weekend color. The weekday labels and
 * their colors are built once, every grid sharing them, and each month's rows once, every page
 * drawing that month sharing them.
 */
export function miniMonthGridPlanner(
	grid: MonthGridOptions,
	locale: string,
	model: CalendarModel,
): (month: CalendarMonth) => MiniMonthGrid {
	const { highlightWeekends, showWeekNumbers } = grid
	const weekdays = weekdayNames(locale, model.weekStart, grid.weekdayFormat)
	// Every row starts on the week start, so the year's first one has each column's weekday.
	const weekendColumns = model.months[0].weeks[0].map((day) =>
		isHighlightedColumn(day, highlightWeekends),
	)
	/** Each month's rows, by its year and month, planned the first time the month is drawn. */
	const monthWeeks = new Map<number, MiniMonthWeek[]>()

	function planWeeks(month: CalendarMonth): MiniMonthWeek[] {
		const key = month.year * 12 + month.month
		let weeks = monthWeeks.get(key)
		if (weeks === undefined) {
			weeks = month.weeks.map((week) => ({
				number: week.some((day) => day.inMonth) ? weekNumber(week) : null,
				days: week.map((day) => ({
					...day,
					highlighted: isHighlightedDay(day, highlightWeekends),
				})),
			}))
			monthWeeks.set(key, weeks)
		}
		return weeks
	}

	return (month) => ({
		month,
		weekdays,
		weekendColumns,
		weeks: planWeeks(month),
		showWeekNumbers,
	})
}

/**
 * Plans the mini months of a layout's pages in `style`: each a month given, its grid planned by
 * `miniMonthGridPlanner`, titled with its name, followed by its year with `showYear`, with the marks
 * given.
 */
export function miniMonthPlanner(
	style: MiniMonthStyle,
	locale: string,
	model: CalendarModel,
): (month: CalendarMonth, marks?: MiniMonthMarks) => MiniMonthPlan {
	const planGrid = miniMonthGridPlanner(style, locale, model)
	return (month, marks = {}) => ({
		...planGrid(month),
		name: style.showYear
			? monthYearName(locale, month.year, month.month)
			: model.monthNames[month.month],
		size: style.size,
		...marks,
	})
}

/**
 * The month `offset` months from `month`, maybe in another year: the model's own when it is of the
 * model's year, so a month the year already holds isn't built again.
 */
export function monthAt(model: CalendarModel, month: CalendarMonth, offset: number): CalendarMonth {
	const months = month.month + offset
	const year = month.year + Math.floor(months / 12)
	const index = ((months % 12) + 12) % 12
	const ofModel = model.months[index]
	return ofModel.year === year ? ofModel : buildMonth(year, index, model.weekStart)
}
