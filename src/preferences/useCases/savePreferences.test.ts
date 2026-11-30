import { describe, expect, it } from 'vitest'

import { memoryPreferences } from '../../test/ports'
import { defaultPreferences } from '../Preferences'
import { loadPreferences } from './loadPreferences'
import { savePreferences } from './savePreferences'

describe('savePreferences', () => {
	it('round-trips the preferences', () => {
		const access = memoryPreferences()
		const preferences = {
			sidebarWidth: 512,
			openSection: 'events' as const,
			previewZoom: 'fit-width' as const,
			theme: 'dark' as const,
		}
		savePreferences({ preferences: access }, preferences)
		expect(loadPreferences({ preferences: access })).toEqual(preferences)
	})

	it('keeps the fields a later version stored', () => {
		const access = memoryPreferences({ language: 'fr', sidebarWidth: 400 })
		savePreferences({ preferences: access }, { ...defaultPreferences(), sidebarWidth: 420 })
		expect(access.stored).toEqual({
			language: 'fr',
			sidebarWidth: 420,
			openSection: null,
			previewZoom: 100,
			theme: 'system',
		})
	})
})
