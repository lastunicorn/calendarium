import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { memoryStorage } from '../test/memoryStorage'
import { memoryPreferences } from '../test/ports'
import { describePreferencesAccess } from '../test/preferencesContract'
import { BROWSER_PREFERENCES } from './PreferencesAccess'

/** Every key stored. */
function storedKeys(): (string | null)[] {
	return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
}

beforeEach(() => {
	vi.stubGlobal('localStorage', memoryStorage())
})

afterEach(() => {
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
})

describePreferencesAccess('BROWSER_PREFERENCES', () => BROWSER_PREFERENCES)
describePreferencesAccess('memoryPreferences', () => memoryPreferences())

describe('BROWSER_PREFERENCES', () => {
	it('keeps the preferences as JSON under one key', () => {
		BROWSER_PREFERENCES.write({ sidebarWidth: 400 })
		expect(localStorage.getItem('calendarium-preferences')).toBe('{"sidebarWidth":400}')
	})

	it('reads stored text that is not JSON as none', () => {
		localStorage.setItem('calendarium-preferences', '{not json')
		expect(BROWSER_PREFERENCES.read()).toBeNull()
	})

	it('reads the keys of builds before 4.6.0 while the preferences were never saved', () => {
		localStorage.setItem('calendarium-sidebar-width', '400.4')
		localStorage.setItem('calendarium-open-sections', '["Calendar","Page"]')
		expect(BROWSER_PREFERENCES.read()).toEqual({ sidebarWidth: 400, openSection: 'Calendar' })

		localStorage.setItem('calendarium-open-sections', '[]')
		expect(BROWSER_PREFERENCES.read()).toEqual({ sidebarWidth: 400, openSection: null })

		localStorage.removeItem('calendarium-sidebar-width')
		localStorage.setItem('calendarium-open-sections', '["Page"]')
		expect(BROWSER_PREFERENCES.read()).toEqual({ openSection: 'Page' })

		localStorage.setItem('calendarium-preferences', '{"sidebarWidth":360}')
		expect(BROWSER_PREFERENCES.read()).toEqual({ sidebarWidth: 360 })
	})

	it('drops the keys of builds before 4.6.0 once the preferences are written', () => {
		localStorage.setItem('calendarium-sidebar-width', '400')
		localStorage.setItem('calendarium-open-sections', '["Calendar"]')
		BROWSER_PREFERENCES.write({ sidebarWidth: 400 })
		expect(storedKeys()).toEqual(['calendarium-preferences'])
	})

	it('drops a write storage refuses, keeping what builds before 4.6.0 kept', () => {
		localStorage.setItem('calendarium-sidebar-width', '400')
		vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Full', 'QuotaExceededError')
		})
		expect(() => BROWSER_PREFERENCES.write({ sidebarWidth: 420 })).not.toThrow()
		expect(BROWSER_PREFERENCES.read()).toEqual({ sidebarWidth: 400 })
	})

	it('reads nothing, and writes nothing, without storage', () => {
		vi.stubGlobal('localStorage', undefined)
		expect(BROWSER_PREFERENCES.read()).toBeNull()
		expect(() => BROWSER_PREFERENCES.write({ sidebarWidth: 420 })).not.toThrow()
	})
})
