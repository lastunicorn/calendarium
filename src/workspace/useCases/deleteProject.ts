import type { ProjectId } from '../Project'
import { neighborOf } from '../Workspace'
import type { WorkspaceStore } from './shared/workspaceStore'

/**
 * Deletes project `id`, its neighbor opening if it was the open one, and gives the project taking
 * its place in the list, to choose next (`neighborOf`: the next one, or the previous for the last
 * listed); `null` when it was the only one, or for an id not kept.
 */
export function deleteProject(
	{ store }: { store: WorkspaceStore },
	id: ProjectId,
): ProjectId | null {
	const { workspace } = store.current()
	if (!Object.hasOwn(workspace.projects, id)) return null
	const next = neighborOf(workspace, id)
	store.apply({ type: 'deleteProject', id })
	return next
}
