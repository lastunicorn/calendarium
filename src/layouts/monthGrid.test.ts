import { describe, expect, it } from 'vitest'

import { WEEKEND_HIGHLIGHTS } from '../core/weekend'
import { calendarModel } from './common'
import { defaultLayoutOptions } from './index'
import {
	miniMonthGridPlanner,
	miniMonthPlanner,
	miniMonthStyleDefaults,
	monthAt,
	monthGridDefaults,
	type MiniMonthGrid,
	type MiniMonthStyle,
	type MonthGridOptions,
} from './monthGrid'

/** The calendar model of 2026 in British English, its weeks from Monday. */
const MODEL = calendarModel(defaultLayoutOptions('monthly', { year: 2026, language: 'en-GB' }))

/** The calendar model of 2026 in British English, its weeks from Sunday. */
const SUNDAY_MODEL = calendarModel({
	...defaultLayoutOptions('monthly', { year: 2026, language: 'en-GB' }),
	calendar: { year: 2026, locale: 'en-GB', weekStart: 0 },
})

/** The year and month (0–11) of the month `offset` months from `month` of 2026. */
function at(month: number, offset: number): [number, number] {
	const shown = monthAt(MODEL, MODEL.months[month], offset)
	return [shown.year, shown.month]
}

describe('monthAt', () => {
	it('counts back and forth across the year’s ends', () => {
		expect(at(5, 1)).toEqual([2026, 6])
		expect(at(5, -1)).toEqual([2026, 4])
		expect(at(0, -1)).toEqual([2025, 11])
		expect(at(11, 1)).toEqual([2027, 0])
		expect(at(0, -13)).toEqual([2024, 11])
		expect(at(11, 13)).toEqual([2028, 0])
	})

	it('gives the model’s own month of its year, and builds the others', () => {
		expect(monthAt(MODEL, MODEL.months[3], 1)).toBe(MODEL.months[4])
		expect(monthAt(MODEL, MODEL.months[3], 0)).toBe(MODEL.months[3])
		const december = monthAt(MODEL, MODEL.months[0], -1)
		expect(december.weeks[0][0].key).toBe('2025-12-01')
		// Back in the model's year from another one.
		expect(monthAt(MODEL, december, 1)).toBe(MODEL.months[0])
	})
})

describe('miniMonthPlanner', () => {
	function planner(changes: Partial<MiniMonthStyle> = {}) {
		return miniMonthPlanner({ ...miniMonthStyleDefaults(), ...changes }, 'en-GB', MODEL)
	}

	it('titles a mini month with its month, followed by its year with `showYear`', () => {
		const january = MODEL.months[0]
		expect(planner()(january).name).toBe('January')
		expect(planner({ showYear: true })(january).name).toBe('January 2026')
		expect(planner({ showYear: true })(monthAt(MODEL, january, -1)).name).toBe('December 2025')
	})

	it('draws the month in its style, with the marks given, the weekday labels shared', () => {
		const plan = planner({
			size: 'small',
			highlightWeekends: 'columns',
			weekdayFormat: 'short',
		})
		const march = plan(MODEL.months[2], { markedDay: 9, eventDays: [1, 9] })
		expect(march).toEqual({
			month: MODEL.months[2],
			name: 'March',
			weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
			weekendColumns: [false, false, false, false, false, true, true],
			weeks: miniMonthGridPlanner(
				{ weekdayFormat: 'short', highlightWeekends: 'columns', showWeekNumbers: false },
				'en-GB',
				MODEL,
			)(MODEL.months[2]).weeks,
			showWeekNumbers: false,
			size: 'small',
			markedDay: 9,
			eventDays: [1, 9],
		})
		const april = plan(MODEL.months[3])
		expect(april).not.toHaveProperty('markedDay')
		expect(april.weekdays).toBe(march.weekdays)
		expect(april.weekendColumns).toBe(march.weekendColumns)
	})
})

describe('miniMonthGridPlanner', () => {
	function planner(changes: Partial<MonthGridOptions> = {}, model = MODEL) {
		return miniMonthGridPlanner({ ...monthGridDefaults(), ...changes }, 'en-GB', model)
	}

	/** The keys of `grid`'s days in the weekend color, in order. */
	function highlightedDays(grid: MiniMonthGrid): string[] {
		return grid.weeks
			.flatMap((week) => week.days)
			.filter((day) => day.highlighted)
			.map((day) => day.key)
	}

	it.each(WEEKEND_HIGHLIGHTS)('colors the weekday labels of the weekend with %s', (mode) => {
		const weekend = mode !== 'off'
		const plan = planner({ highlightWeekends: mode })
		// Monday weeks: Saturday and Sunday are the last two columns.
		expect(plan(MODEL.months[0]).weekendColumns).toEqual([
			false,
			false,
			false,
			false,
			false,
			weekend,
			weekend,
		])
		expect(plan(MODEL.months[5]).weekendColumns).toBe(plan(MODEL.months[0]).weekendColumns)
	})

	it('colors the weekend columns from the week start', () => {
		const plan = planner({ highlightWeekends: 'days' }, SUNDAY_MODEL)
		expect(plan(SUNDAY_MODEL.months[0]).weekendColumns).toEqual([
			true,
			false,
			false,
			false,
			false,
			false,
			true,
		])
	})

	it('colors the weekend days of the month, or of every day shown in whole columns', () => {
		// March 2026's rows run from Monday, February 23, to Sunday, April 5.
		const march = MODEL.months[2]
		const ofMarch = [
			'2026-03-01',
			'2026-03-07',
			'2026-03-08',
			'2026-03-14',
			'2026-03-15',
			'2026-03-21',
			'2026-03-22',
			'2026-03-28',
			'2026-03-29',
		]
		expect(highlightedDays(planner({ highlightWeekends: 'off' })(march))).toEqual([])
		expect(highlightedDays(planner({ highlightWeekends: 'days' })(march))).toEqual(ofMarch)
		expect(highlightedDays(planner({ highlightWeekends: 'columns' })(march))).toEqual([
			'2026-02-28',
			...ofMarch,
			'2026-04-04',
			'2026-04-05',
		])
	})

	it('numbers each row with its ISO week, across the turn of a year, an empty row with none', () => {
		const plan = planner({ showWeekNumbers: true })
		const numbers = (grid: MiniMonthGrid) => grid.weeks.map((week) => week.number)
		const december = MODEL.months[11]
		// December 2026 ends in week 53, which January 2027 starts in.
		expect(numbers(plan(december))).toEqual([49, 50, 51, 52, 53, null])
		expect(numbers(plan(monthAt(MODEL, december, 1)))).toEqual([53, 1, 2, 3, 4, null])
		// February 2026 fills five Monday weeks, so its sixth row holds only March days.
		expect(numbers(plan(MODEL.months[1]))).toEqual([5, 6, 7, 8, 9, null])
		expect(plan(MODEL.months[0]).weeks).toHaveLength(6)
	})

	it('plans each month’s rows once, every page drawing it sharing them', () => {
		const plan = planner()
		expect(plan(MODEL.months[2]).weeks).toBe(plan(MODEL.months[2]).weeks)
		// The months of another year are built again each time, and share their rows too.
		const january = monthAt(MODEL, MODEL.months[11], 1)
		expect(monthAt(MODEL, MODEL.months[11], 1)).not.toBe(january)
		expect(plan(monthAt(MODEL, MODEL.months[11], 1)).weeks).toBe(plan(january).weeks)
	})
})
