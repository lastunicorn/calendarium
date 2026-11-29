import { describe, expect, it } from 'vitest'

import { TEST_ENV } from '../test/environment'
import {
	defaultLayoutOptions,
	hasDefaultOptions,
	LAYOUT_IDS,
	layoutSpec,
	migrateLayoutOptions,
	showsSpreads,
} from './index'
import { parseOptions } from './LayoutSpec'

// What every layout's spec must do, whatever its options: a new layout is checked here as soon as
// it is listed. What each one's rules mean is tested in its own folder.
describe.each(LAYOUT_IDS)('the %s spec', (layout) => {
	const spec = layoutSpec(layout)

	it('gives defaults that pass its own validation', () => {
		const defaults = spec.defaults(TEST_ENV)
		const ignored: string[] = []
		expect(parseOptions(spec, defaults, TEST_ENV, ignored)).toEqual(defaults)
		expect(ignored).toEqual([])
	})

	it('gives a fresh copy of its defaults each time, nested objects included', () => {
		const first = spec.defaults(TEST_ENV)
		const second = spec.defaults(TEST_ENV)
		expect(second).toEqual(first)
		expect(second).not.toBe(first)
		for (const [field, value] of Object.entries(first)) {
			if (typeof value === 'object' && value !== null) {
				expect(second[field as keyof typeof second], field).not.toBe(value)
			}
		}
	})

	// Files are written in the defaults' key order, so they read in the sidebar's.
	it('gives its groups in sidebar order', () => {
		const SIDEBAR_ORDER = [
			'calendar',
			'events',
			'header',
			'miniMonth',
			'content',
			'footer',
			'page',
		]
		const groups = Object.keys(spec.defaults(TEST_ENV))
		expect(groups).toEqual(SIDEBAR_ORDER.filter((group) => groups.includes(group)))
		expect(groups.every((group) => SIDEBAR_ORDER.includes(group))).toBe(true)
	})

	it('validates every field of its defaults', () => {
		expect(Object.keys(spec.validators).toSorted()).toEqual(
			Object.keys(spec.defaults(TEST_ENV)).toSorted(),
		)
	})

	it('keeps its defaults as they are when normalizing', () => {
		const defaults = spec.defaults(TEST_ENV)
		expect(spec.normalize(defaults)).toBe(defaults)
	})

	it('normalizes to options that are already normal', () => {
		const defaults = spec.defaults(TEST_ENV)
		const margins = { top: 5, right: 10, bottom: 15, left: 20 }
		const normalized = spec.normalize({ ...defaults, page: { ...defaults.page, margins } })
		expect(normalized).not.toBe(defaults)
		expect(spec.normalize(normalized)).toBe(normalized)
	})

	it('tells its defaults from options with a field changed, nested ones included', () => {
		const defaults = spec.defaults(TEST_ENV)
		expect(hasDefaultOptions(layout, defaults, TEST_ENV)).toBe(true)
		const nextYear = structuredClone(defaults)
		nextYear.calendar.year += 1
		expect(hasDefaultOptions(layout, nextYear, TEST_ENV)).toBe(false)
		const margins = { ...defaults.page.margins, top: defaults.page.margins.top + 1 }
		expect(
			hasDefaultOptions(
				layout,
				{ ...defaults, page: { ...defaults.page, margins } },
				TEST_ENV,
			),
		).toBe(false)
	})

	it('keys its migrations by format version', () => {
		for (const version of Object.keys(spec.migrations)) {
			expect(Number.isInteger(Number(version)), version).toBe(true)
		}
	})
})

describe('LAYOUT_IDS', () => {
	it('names each layout once', () => {
		expect(new Set(LAYOUT_IDS).size).toBe(LAYOUT_IDS.length)
	})
})

describe('showsSpreads', () => {
	/** The layouts printing a sheet per page, and those that can print two facing pages each. */
	const SINGLE_PAGES = ['yearly', 'monthly'] as const
	const TWO_PAGES = ['weekly', 'daily'] as const

	it('is checked for every layout', () => {
		expect([...SINGLE_PAGES, ...TWO_PAGES].toSorted()).toEqual(LAYOUT_IDS.toSorted())
	})

	it.each(SINGLE_PAGES)('shows the pages of %s as sheets', (layout) => {
		const options = defaultLayoutOptions(layout, TEST_ENV)
		expect(showsSpreads(layout, options)).toBe(false)
		options.page.booklet = true
		expect(showsSpreads(layout, options)).toBe(false)
	})

	it.each(TWO_PAGES)('shows %s as spreads with two pages each, never in a booklet', (layout) => {
		const options = defaultLayoutOptions(layout, TEST_ENV)
		expect(showsSpreads(layout, options)).toBe(false)
		options.content.twoPages = true
		expect(showsSpreads(layout, options)).toBe(true)
		options.page.booklet = true
		expect(showsSpreads(layout, options)).toBe(false)
	})
})

describe('migrateLayoutOptions', () => {
	it('returns the options of an unknown layout, or of a version without a step, as they are', () => {
		const options = { year: 2030 }
		expect(migrateLayoutOptions('quarterly', 3, options)).toBe(options)
		expect(migrateLayoutOptions(undefined, 3, options)).toBe(options)
		for (const layout of LAYOUT_IDS) {
			expect(migrateLayoutOptions(layout, 999, options)).toBe(options)
		}
	})
})
