import { describe, expect, it } from 'vitest'

import { WEEKEND_HIGHLIGHTS, type WeekendHighlight } from '../../core/weekend'
import { TEST_ENV } from '../../test/environment'
import { calendarModel } from '../common'
import { defaultLayoutOptions } from '../index'
import type { MonthlyContent, MonthlyHeader, MonthlyMiniMonth, MonthlyOptions } from './options'
import { planMonthPages, type MonthPage } from './pages'

/** The plan of the default month layout for `year`, in British English with Monday weeks. */
function plan(year: number, changes: Partial<MonthlyOptions> = {}) {
	const options: MonthlyOptions = {
		...defaultLayoutOptions('monthly', TEST_ENV),
		calendar: { year, locale: 'en-GB', weekStart: 1 },
		...changes,
	}
	return planMonthPages(options, calendarModel(options))
}

/** The default header with `changes`. */
function header(changes: Partial<MonthlyHeader>): MonthlyHeader {
	return { ...defaultLayoutOptions('monthly', TEST_ENV).header, ...changes }
}

/** The default mini months with `changes`. */
function miniMonth(changes: Partial<MonthlyMiniMonth>): MonthlyMiniMonth {
	return { ...defaultLayoutOptions('monthly', TEST_ENV).miniMonth, ...changes }
}

/** The default content with `changes`. */
function content(changes: Partial<MonthlyContent>): MonthlyContent {
	return { ...defaultLayoutOptions('monthly', TEST_ENV).content, ...changes }
}

/** The pages of `year` with the weekends highlighted as `highlightWeekends` says. */
function highlighting(year: number, highlightWeekends: WeekendHighlight): MonthPage[] {
	return plan(year, { content: content({ highlightWeekends }) })
}

/** The keys of `page`'s days in the weekend color, in order. */
function highlightedDays(page: MonthPage): string[] {
	return page.grid.weeks
		.flatMap((week) => week.days)
		.filter((day) => day.highlighted)
		.map((day) => day.key)
}

describe('planMonthPages', () => {
	it('plans a page per month, headed by the month and year', () => {
		const pages = plan(2026)
		expect(pages.map((page) => page.key)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
		expect(pages[0].heading).toBe('January 2026')
	})

	it('heads every page with the title, the month and year below it, when there is one', () => {
		const pages = plan(2026, { header: header({ title: ' Family ' }) })
		expect(pages[0].heading).toBe('Family')
		expect(pages[0].subheading).toBe('January 2026')
		expect(pages[11].heading).toBe('Family')
		expect(pages[11].subheading).toBe('December 2026')
		expect(plan(2026, { header: header({ title: '  ' }) })[0]).toMatchObject({
			heading: 'January 2026',
			subheading: '',
		})
	})

	it('centers the heading unless told where to set it', () => {
		expect(plan(2026)[0].headingAlign).toBe('center')
		expect(plan(2026, { header: header({ alignment: 'right' }) })[3].headingAlign).toBe('right')
	})

	it('sets the heading in 24 pt unless told another size', () => {
		expect(plan(2026)[0].headingFontSize).toBe(24)
		expect(plan(2026, { header: header({ fontSize: 36 }) })[5].headingFontSize).toBe(36)
	})

	it('draws only the rows holding a day of the month', () => {
		// February 2021 runs from Monday the 1st to Sunday the 28th; May 2021 spans six Monday weeks.
		const pages = plan(2021)
		expect(pages[1].grid.weeks).toHaveLength(4)
		expect(pages[4].grid.weeks).toHaveLength(6)
	})

	it('leaves out the days of the previous and next month unless told to show them', () => {
		expect(plan(2026)[0].grid.showAdjacentMonthDays).toBe(false)
		expect(
			plan(2026, { content: content({ showAdjacentMonthDays: true }) })[0].grid
				.showAdjacentMonthDays,
		).toBe(true)
	})

	it('rules the grid unless told not to', () => {
		expect(plan(2026)[0].grid.showGridLines).toBe(true)
		expect(
			plan(2026, { content: content({ showGridLines: false }) })[0].grid.showGridLines,
		).toBe(false)
	})

	it('writes the weekday names in 9 pt unless told another size', () => {
		expect(plan(2026)[0].grid.weekdayFontSize).toBe(9)
		expect(
			plan(2026, { content: content({ weekdayFontSize: 12 }) })[0].grid.weekdayFontSize,
		).toBe(12)
	})

	it('writes the day numbers in 14 pt unless told another size', () => {
		expect(plan(2026)[0].grid.dayNumber.fontSize).toBe(14)
		const dayNumber = { ...content({}).dayNumber, fontSize: 24 }
		expect(plan(2026, { content: content({ dayNumber }) })[0].grid.dayNumber.fontSize).toBe(24)
	})

	it('sets the day numbers top left unless told where', () => {
		expect(plan(2026)[0].grid.dayNumber).toMatchObject({
			horizontalAlignment: 'left',
			verticalAlignment: 'top',
		})
		const dayNumber = {
			...content({}).dayNumber,
			horizontalAlignment: 'right' as const,
			verticalAlignment: 'bottom' as const,
		}
		expect(plan(2026, { content: content({ dayNumber }) })[0].grid.dayNumber).toMatchObject({
			horizontalAlignment: 'right',
			verticalAlignment: 'bottom',
		})
	})

	it('writes the weekday names in full when asked', () => {
		expect(
			plan(2026, { content: content({ weekdayFormat: 'full' }) })[0].grid.weekdays[2],
		).toBe('Wednesday')
	})

	it('shares the weekday labels and the grid options between the pages', () => {
		const pages = plan(2026, {
			content: content({ weekdayFormat: 'narrow', showWeekNumbers: false }),
		})
		expect(pages[0].grid.weekdays).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S'])
		expect(pages[5].grid.weekdays).toBe(pages[0].grid.weekdays)
		expect(pages[0].grid.showWeekNumbers).toBe(false)
	})

	it.each(WEEKEND_HIGHLIGHTS)(
		'colors the weekday names of the weekend with %s, filling them for whole columns',
		(highlightWeekends) => {
			const pages = highlighting(2026, highlightWeekends)
			const weekend = highlightWeekends !== 'off'
			const filled = highlightWeekends === 'columns'
			// Monday weeks: Saturday and Sunday are the last two columns.
			expect(pages[0].grid.weekendColumns).toEqual([
				false,
				false,
				false,
				false,
				false,
				weekend,
				weekend,
			])
			expect(pages[0].grid.filledHeadings).toEqual([
				false,
				false,
				false,
				false,
				false,
				filled,
				filled,
			])
			expect(pages[7].grid.weekendColumns).toBe(pages[0].grid.weekendColumns)
			expect(pages[7].grid.filledHeadings).toBe(pages[0].grid.filledHeadings)
		},
	)

	it('colors the weekend columns from the week start', () => {
		const pages = plan(2026, {
			calendar: { year: 2026, locale: 'en-US', weekStart: 0 },
			content: content({ highlightWeekends: 'columns' }),
		})
		expect(pages[0].grid.weekendColumns).toEqual([
			true,
			false,
			false,
			false,
			false,
			false,
			true,
		])
		expect(pages[0].grid.filledHeadings).toEqual([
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
		// January 2026's rows run from Monday, December 29, to Sunday, February 1.
		const january = [
			'2026-01-03',
			'2026-01-04',
			'2026-01-10',
			'2026-01-11',
			'2026-01-17',
			'2026-01-18',
			'2026-01-24',
			'2026-01-25',
			'2026-01-31',
		]
		expect(highlightedDays(highlighting(2026, 'off')[0])).toEqual([])
		expect(highlightedDays(highlighting(2026, 'days')[0])).toEqual(january)
		expect(highlightedDays(highlighting(2026, 'columns')[0])).toEqual([
			...january,
			'2026-02-01',
		])
	})

	it('numbers each row with its ISO week, across the turn of a year', () => {
		const numbers = (page: MonthPage) => page.grid.weeks.map((week) => week.number)
		// January 2026 starts on a Thursday, in week 1; its December ends in week 53.
		expect(numbers(plan(2026)[0])).toEqual([1, 2, 3, 4, 5])
		expect(numbers(plan(2026)[11])).toEqual([49, 50, 51, 52, 53])
		// January 2027 starts on a Friday, in 2026's week 53.
		expect(numbers(plan(2027)[0])).toEqual([53, 1, 2, 3, 4])
	})

	it('writes the events in their days of the month, yearly ones every year', () => {
		const events = [
			'0000-01-01 New Year',
			'2026-01-01 Holiday',
			'2027-01-01 Later',
			'not an event',
		]
		const days = plan(2026, { events }).flatMap((page) =>
			page.grid.weeks.flatMap((week) => week.days),
		)
		const newYear = days.find((day) => day.key === '2026-01-01' && day.inMonth)!
		expect(newYear.events).toEqual(['New Year', 'Holiday'])
		// January 1 also shows in December's grid, as a day of another month, without events.
		expect(days.filter((day) => !day.inMonth).every((day) => day.events.length === 0)).toBe(
			true,
		)
		expect(days.find((day) => day.key === '2026-01-02')!.events).toEqual([])
	})

	it('draws the previous and the next month small, each named with its year', () => {
		const pages = plan(2026)
		expect(pages[5].previousMonth).toMatchObject({
			name: 'May 2026',
			month: { year: 2026, month: 4 },
		})
		expect(pages[5].nextMonth).toMatchObject({
			name: 'July 2026',
			month: { year: 2026, month: 6 },
		})
		expect(pages[0].previousMonth).toMatchObject({
			name: 'December 2025',
			month: { year: 2025, month: 11 },
		})
		expect(pages[11].nextMonth).toMatchObject({
			name: 'January 2027',
			month: { year: 2027, month: 0 },
		})
		expect(pages[0].previousMonth!.weekdays).toBe(pages[11].nextMonth!.weekdays)
	})

	it('leaves out the previous or the next month when hidden', () => {
		const noPrevious = plan(2026, { miniMonth: miniMonth({ showPreviousMonth: false }) })[3]
		expect(noPrevious.previousMonth).toBeUndefined()
		expect(noPrevious.nextMonth).toMatchObject({ name: 'May 2026' })
		const noNext = plan(2026, { miniMonth: miniMonth({ showNextMonth: false }) })[3]
		expect(noNext.previousMonth).toMatchObject({ name: 'March 2026' })
		expect(noNext.nextMonth).toBeUndefined()
	})

	it('names the adjacent months without their year when asked', () => {
		const page = plan(2026, { miniMonth: miniMonth({ showYear: false }) })[0]
		expect(page.previousMonth).toMatchObject({ name: 'December' })
		expect(page.nextMonth).toMatchObject({ name: 'February' })
	})

	it('draws the adjacent months at their size', () => {
		expect(plan(2026)[0].previousMonth).toMatchObject({ size: 'medium' })
		const page = plan(2026, { miniMonth: miniMonth({ size: 'extraLarge' }) })[0]
		expect(page.previousMonth).toMatchObject({ size: 'extraLarge' })
		expect(page.nextMonth).toMatchObject({ size: 'extraLarge' })
	})
})
