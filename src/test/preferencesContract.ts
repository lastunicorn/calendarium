import { describe, expect, it } from 'vitest'

import type { PreferencesAccess } from '../ports/PreferencesAccess'

/**
 * What any `PreferencesAccess` does, the browser's and the tests' alike, so the tests' can't drift
 * from the browser's: `make` gives one keeping nothing yet.
 */
export function describePreferencesAccess(name: string, make: () => PreferencesAccess) {
	describe(`${name}, as any PreferencesAccess`, () => {
		it('reads nothing before anything was written', () => {
			expect(make().read()).toBeNull()
		})

		it('reads back what was written, as a copy', () => {
			const access = make()
			const preferences = { sidebarWidth: 400, openSection: 'page' }
			access.write(preferences)
			preferences.sidebarWidth = 500
			expect(access.read()).toEqual({ sidebarWidth: 400, openSection: 'page' })
		})

		it('replaces what was written whole', () => {
			const access = make()
			access.write({ sidebarWidth: 400, openSection: 'page' })
			access.write({ theme: 'dark' })
			expect(access.read()).toEqual({ theme: 'dark' })
		})
	})
}
