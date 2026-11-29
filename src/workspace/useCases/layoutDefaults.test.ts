import { describe, expect, it } from 'vitest'

import { defaultLayoutOptions } from '../../layouts'
import type { EnvironmentAccess } from '../../ports/EnvironmentAccess'
import { TEST_ENV } from '../../test/environment'
import { layoutDefaults } from './layoutDefaults'

describe('layoutDefaults', () => {
	it('gives a layout’s defaults in the environment now, read on each call', () => {
		let year = 2044
		const environment: EnvironmentAccess = { current: () => ({ ...TEST_ENV, year }) }
		const weekly = layoutDefaults({ environment }, 'weekly')
		expect(weekly).toEqual(defaultLayoutOptions('weekly', { ...TEST_ENV, year: 2044 }))
		// Of the layout's own type: a field only the weekly layout has.
		expect(weekly.content.schedule.firstHour).toBe(
			defaultLayoutOptions('weekly', TEST_ENV).content.schedule.firstHour,
		)

		year = 2045
		expect(layoutDefaults({ environment }, 'weekly').calendar.year).toBe(2045)
	})
})
