import type { Ports } from '../../ports'
import type { Preferences } from '../Preferences'
import { loadPreferences, savePreferences } from '../storage'

// The preferences' use cases, behind this one entry point: loading them and saving them, bound to
// their port by the composition root. The preferences themselves stay in the UI's state, as the
// viewer's presentation state, their rules in `Preferences.ts` (ADR 0016, A5).

/** The preferences' use cases, each bound to the preferences' port. */
export function bindPreferencesUseCases({ preferences }: Pick<Ports, 'preferences'>) {
	return {
		/** The stored preferences, read field by field, the defaults for what isn't stored or can't be read. */
		loadPreferences: () => loadPreferences(preferences),
		/** Saves the preferences, keeping the fields a later version stored that this one doesn't know. */
		savePreferences: (next: Preferences) => {
			savePreferences(preferences, next)
		},
	}
}

/** The preferences' use cases, bound (`bindPreferencesUseCases`). */
export type PreferencesUseCases = ReturnType<typeof bindPreferencesUseCases>
