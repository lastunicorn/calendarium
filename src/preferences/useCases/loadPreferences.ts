import { asObject, isString, type UntrustedObject } from '../../core/validation'
import type { Ports } from '../../ports'
import { parsePreferences, type Preferences, type SectionId } from '../Preferences'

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
 * Loads the viewer's preferences, one object per browser, kept through their port: read field by
 * field, falling back to the defaults for what isn't stored or can't be read.
 */
export function loadPreferences({ preferences }: Pick<Ports, 'preferences'>): Preferences {
	const data = asObject(preferences.read())
	return parsePreferences(data === null ? null : withSectionId(data))
}
