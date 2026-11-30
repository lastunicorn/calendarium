import { describe, expect, it } from 'vitest'

import { memoryPreferences } from '../../test/ports'
import { defaultPreferences } from '../Preferences'
import { loadPreferences } from './loadPreferences'

describe('loadPreferences', () => {
	it('loads the defaults when nothing is stored, or not an object', () => {
		expect(loadPreferences({ preferences: memoryPreferences() })).toEqual(defaultPreferences())
		expect(loadPreferences({ preferences: memoryPreferences('wide') })).toEqual(
			defaultPreferences(),
		)
	})

	it('reads the stored fields one by one, the others at their defaults', () => {
		const access = memoryPreferences({ sidebarWidth: 400, theme: 'sepia' })
		expect(loadPreferences({ preferences: access })).toEqual({
			...defaultPreferences(),
			sidebarWidth: 400,
		})
	})

	it('reads the open section by its id where earlier builds stored its title', () => {
		expect(
			loadPreferences({ preferences: memoryPreferences({ openSection: 'Mini calendar' }) })
				.openSection,
		).toBe('miniMonth')
		// As builds before 4.6.0 kept it, which the port reads in today's shape.
		expect(
			loadPreferences({
				preferences: memoryPreferences({ sidebarWidth: 400, openSection: 'Calendar' }),
			}),
		).toEqual({ ...defaultPreferences(), sidebarWidth: 400, openSection: 'calendar' })
		expect(
			loadPreferences({ preferences: memoryPreferences({ openSection: 'Appearance' }) })
				.openSection,
		).toBe(null)
		expect(
			loadPreferences({ preferences: memoryPreferences({ openSection: 'constructor' }) })
				.openSection,
		).toBe(null)
	})
})
