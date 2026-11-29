import { asObject, isString, type UntrustedObject } from '../core/validation'
import type { PreferencesAccess } from '../ports/PreferencesAccess'
import { parsePreferences, type Preferences, type SectionId } from './Preferences'

/**
 * The open section's id by the title builds up to 6.0.0 stored in its place. Only 6.0.0's titles:
 * an earlier build's others (like "Appearance") already opened no section in 6.0.0.
 */
const LEGACY_SECTION_IDS: Readonly<Record<string, SectionId>> = {
	Calendar: 'calendar',
	Events: 'events',
	Header: 'header',
	'Mini calendar': 'miniMonth',
	Content: 'content',
	Footer: 'footer',
	Page: 'page',
}

/** The stored preferences, the open section by its id where an earlier build stored its title. */
function withSectionId(data: UntrustedObject): UntrustedObject {
	const title = data.openSection
	if (!isString(title) || !Object.hasOwn(LEGACY_SECTION_IDS, title)) return data
	return { ...data, openSection: LEGACY_SECTION_IDS[title] }
}

/**
 * The `Preferences` repository: one object per browser, kept by `access`. Loads it, read field by
 * field, falling back to the defaults for what isn't stored or can't be read.
 */
export function loadPreferences(access: PreferencesAccess): Preferences {
	const data = asObject(access.read())
	return parsePreferences(data === null ? null : withSectionId(data))
}

/** Saves the preferences, keeping the fields a later version stored that this one doesn't know. */
export function savePreferences(access: PreferencesAccess, preferences: Preferences): void {
	access.write({ ...asObject(access.read()), ...preferences })
}
