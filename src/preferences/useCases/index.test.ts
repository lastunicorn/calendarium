import { describe, expect, it } from 'vitest'

import { memoryPreferences } from '../../test/ports'
import { defaultPreferences } from '../Preferences'
import { bindPreferencesUseCases } from './index'

describe('bindPreferencesUseCases', () => {
	it('loads and saves the preferences through their port, keeping what a later version stored', () => {
		const preferences = memoryPreferences({ sidebarWidth: 400, laterField: true })
		const useCases = bindPreferencesUseCases({ preferences })
		expect(useCases.loadPreferences()).toEqual({ ...defaultPreferences(), sidebarWidth: 400 })

		useCases.savePreferences({ ...defaultPreferences(), theme: 'dark' })
		expect(preferences.stored).toEqual({
			...defaultPreferences(),
			theme: 'dark',
			laterField: true,
		})
		expect(useCases.loadPreferences().theme).toBe('dark')
	})
})
