import type { WorkspaceAccess } from '../ports/WorkspaceAccess'
import { workspaceStore, type WorkspaceStore } from '../workspace/useCases'
import { defaultWorkspace, type Workspace } from '../workspace/Workspace'

/** Runs a store's save at once, in place of the app's microtask. */
export function saveAtOnce(save: () => void) {
	save()
}

/**
 * A store holding `initial`, an empty workspace unless given, saving through `access` at once after
 * each change, so a test reads back what a command wrote as soon as it is applied.
 */
export function storeSavingAtOnce(
	access: WorkspaceAccess,
	initial: Workspace = defaultWorkspace(),
): WorkspaceStore {
	return workspaceStore(access, initial, saveAtOnce)
}
