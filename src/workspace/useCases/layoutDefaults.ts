import { defaultLayoutOptions, type LayoutId, type LayoutOptions } from '../../layouts'
import type { Ports } from '../../ports'

/**
 * `layout`'s default options in the environment now, which a section's reset restores; generic so
 * they keep their layout's type.
 */
export function layoutDefaults<K extends LayoutId>(
	{ environment }: Pick<Ports, 'environment'>,
	layout: K,
): LayoutOptions[K] {
	return defaultLayoutOptions(layout, environment.current())
}
