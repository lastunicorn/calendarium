import type { Ports } from '../../ports'
import type { Project } from '../Project'
import { loadWorkspace } from '../storage'
import { projectList } from '../Workspace'

/**
 * The projects stored in this browser, in the order Documents lists them, for an error page to
 * offer to save each: read again through the port, not taken from the store, which may be what
 * failed. None when even reading them fails.
 */
export function listStoredProjects({
	workspace,
	environment,
	ids,
}: Pick<Ports, 'workspace' | 'environment' | 'ids'>): Project[] {
	try {
		return projectList(loadWorkspace(workspace, environment.current(), ids))
	} catch {
		return []
	}
}
