import { asObject } from '../../core/validation'
import type { Ports } from '../../ports'
import type { Preferences } from '../Preferences'

/** Saves the viewer's preferences, keeping the fields a later version stored that this one doesn't know. */
export function savePreferences(
	{ preferences: access }: Pick<Ports, 'preferences'>,
	preferences: Preferences,
): void {
	access.write({ ...asObject(access.read()), ...preferences })
}
