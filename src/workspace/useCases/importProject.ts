import type { Ports } from '../../ports'
import type { Project, ProjectId } from '../Project'
import type { WorkspaceStore } from './shared/workspaceStore'

/**
 * Adds an opened file's project, or replaces the one kept with its id, and opens it; a project
 * without an id (a legacy file's) is given a new one from `ids`.
 */
export function importProject(
	{ store, ids }: { store: WorkspaceStore } & Pick<Ports, 'ids'>,
	project: Project<ProjectId | null>,
): void {
	const id = project.id ?? ids.newId()
	store.apply({ type: 'importProject', project: { ...project, id } })
}
