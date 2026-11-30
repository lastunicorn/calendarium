import type { Ports } from './ports'
import { bindPreferencesUseCases } from './preferences/useCases'
import type { AppUseCases } from './ui/useCases'
import { loadWorkspace } from './workspace/storage'
import { bindWorkspaceUseCases, workspaceStore } from './workspace/useCases'

/**
 * The app's use cases, bound to `ports`: the composition root's wiring. Loads the workspace once
 * (migrating the data of 3 to 5 the first time) and makes its store, which saves what changed in a
 * microtask, once an event's commands are applied; binds the preferences' use cases, and printing
 * to the printer.
 */
export function appUseCases(ports: Ports): AppUseCases {
	const { workspace: access, environment, ids } = ports
	const store = workspaceStore(
		access,
		loadWorkspace(access, environment.current(), ids),
		queueMicrotask,
	)
	return {
		workspace: bindWorkspaceUseCases(store, ports),
		preferences: bindPreferencesUseCases(ports),
		print: () => {
			ports.printer.print()
		},
	}
}
