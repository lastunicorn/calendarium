import { describe, expect, it } from 'vitest'

import { memoryPreferences } from '../test/ports'
import { defaultPreferences } from './Preferences'
import { loadPreferences, savePreferences } from './storage'

describe('preferences storage', () => {
	it('loads the defaults when nothing is stored, or not an object', () => {
		expect(loadPreferences(memoryPreferences())).toEqual(defaultPreferences())
		expect(loadPreferences(memoryPreferences('wide'))).toEqual(defaultPreferences())
	})

	it('round-trips the preferences', () => {
		const access = memoryPreferences()
		const preferences = {
			sidebarWidth: 512,
			openSection: 'events' as const,
			previewZoom: 'fit-width' as const,
			theme: 'dark' as const,
		}
		savePreferences(access, preferences)
		expect(loadPreferences(access)).toEqual(preferences)
	})

	it('reads the stored fields one by one, the others at their defaults', () => {
		const access = memoryPreferences({ sidebarWidth: 400, theme: 'sepia' })
		expect(loadPreferences(access)).toEqual({ ...defaultPreferences(), sidebarWidth: 400 })
	})

	it('reads the open section by its id where earlier builds stored its title', () => {
		expect(
			loadPreferences(memoryPreferences({ openSection: 'Mini calendar' })).openSection,
		).toBe('miniMonth')
		// As builds before 4.6.0 kept it, which the port reads in today's shape.
		expect(
			loadPreferences(memoryPreferences({ sidebarWidth: 400, openSection: 'Calendar' })),
		).toEqual({ ...defaultPreferences(), sidebarWidth: 400, openSection: 'calendar' })
		expect(loadPreferences(memoryPreferences({ openSection: 'Appearance' })).openSection).toBe(
			null,
		)
		expect(loadPreferences(memoryPreferences({ openSection: 'constructor' })).openSection).toBe(
			null,
		)
	})

	it('keeps the fields a later version stored when saving', () => {
		const access = memoryPreferences({ language: 'fr', sidebarWidth: 400 })
		savePreferences(access, { ...defaultPreferences(), sidebarWidth: 420 })
		expect(access.stored).toEqual({
			language: 'fr',
			sidebarWidth: 420,
			openSection: null,
			previewZoom: 100,
			theme: 'system',
		})
	})
})
