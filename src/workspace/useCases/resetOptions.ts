import type { Ports } from '../../ports'
import type { WorkspaceStore } from './shared/workspaceStore'

/**
 * Puts the open project's options back to its layout's defaults in the environment now, keeping
 * its id and name.
 */
export function resetOptions({
	store,
	environment,
}: { store: WorkspaceStore } & Pick<Ports, 'environment'>): void {
	store.apply({ type: 'resetOptions', env: environment.current() })
}
