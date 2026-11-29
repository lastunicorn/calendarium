import type { UntrustedObject } from '../core/validation'
import { removeKey, storedText, storeText } from './browserStorage'

/**
 * The viewer's preferences kept in this browser: one object, apart from the user's data. Never
 * throws: preferences that can't be read read as none, and a write that fails is dropped, the
 * preferences then resetting on reload.
 */
export interface PreferencesAccess {
	/**
	 * The stored preferences, untrusted; when never saved, those builds before 4.6.0 kept, as
	 * `sidebarWidth` and `openSection` (a title); `null` when none.
	 */
	read: () => unknown
	/** Stores `preferences` whole, and drops what builds before 4.6.0 kept. */
	write: (preferences: object) => void
}

const PREFERENCES_KEY = 'calendarium-preferences'

/** Where builds before 4.6.0 kept each preference, read until the preferences are first saved. */
const LEGACY_WIDTH_KEY = 'calendarium-sidebar-width'
const LEGACY_SECTIONS_KEY = 'calendarium-open-sections'

/** The JSON in `text`; `null` when there is none, or it isn't JSON. */
function parsedJson(text: string | null): unknown {
	if (text === null) return null
	try {
		return JSON.parse(text)
	} catch {
		return null
	}
}

/**
 * The preferences as builds before 4.6.0 stored them, the width as a number and the open section
 * as a list of at most one title, in today's shape; `null` when they stored neither.
 */
function legacyPreferences(): UntrustedObject | null {
	const width = storedText(LEGACY_WIDTH_KEY)
	const sections = parsedJson(storedText(LEGACY_SECTIONS_KEY))
	if (width === null && !Array.isArray(sections)) return null
	const data: UntrustedObject = {}
	if (width !== null) data.sidebarWidth = Math.round(Number(width))
	if (Array.isArray(sections)) data.openSection = sections[0] ?? null
	return data
}

function readPreferences(): unknown {
	const stored = storedText(PREFERENCES_KEY)
	return stored === null ? legacyPreferences() : parsedJson(stored)
}

function writePreferences(preferences: object) {
	if (storeText(PREFERENCES_KEY, JSON.stringify(preferences)) !== null) return
	removeKey(LEGACY_WIDTH_KEY)
	removeKey(LEGACY_SECTIONS_KEY)
}

/** The browser's: one `localStorage` key, `calendarium-preferences`. */
export const BROWSER_PREFERENCES: PreferencesAccess = {
	read: readPreferences,
	write: writePreferences,
}
