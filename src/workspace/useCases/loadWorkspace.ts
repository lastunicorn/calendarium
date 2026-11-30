import type { Ports } from '../../ports'
import type { Workspace } from '../Workspace'
import { loadStoredWorkspace } from './shared/storedProjects'

/**
 * Loads the workspace kept in this browser as the app starts, for its store to hold: every stored
 * project, the fields one lacks taking their defaults in the environment now, and the open one;
 * the first time, the data of 3 to 5 migrated, its projects' ids from `ids` (`loadStoredWorkspace`).
 */
export function loadWorkspace({
	workspace,
	environment,
	ids,
}: Pick<Ports, 'workspace' | 'environment' | 'ids'>): Workspace {
	return loadStoredWorkspace(workspace, environment.current(), ids)
}
