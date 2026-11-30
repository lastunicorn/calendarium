import type { SaveFailure, WorkspaceAccess } from '../../../ports/WorkspaceAccess'
import type { Workspace } from '../../Workspace'
import { workspaceReducer, type WorkspaceAction } from '../../workspaceReducer'
import { saveWorkspace } from './storedProjects'

/** Why a save of the workspace wasn't written: storage full (`quota`), or refused (`unavailable`). */
export type { SaveFailure }

/** The workspace kept in memory between actions, and why its last save wasn't written. */
export interface WorkspaceState {
	workspace: Workspace
	/** Why the last save wasn't written; `null` once one is. */
	saveFailure: SaveFailure | null
}

/** Holds the workspace for the use cases, and saves what changes. */
export interface WorkspaceStore {
	/** The state now: the same object until it changes, as `useSyncExternalStore` needs. */
	current: () => WorkspaceState
	/** Calls `listener` after each change of the state; gives what stops it. */
	subscribe: (listener: () => void) => () => void
	/** Applies a command (`workspaceReducer`); what changed is saved once the event's commands are. */
	apply: (action: WorkspaceAction) => void
}

/**
 * A store holding `initial`, saving through `access`, each save run by `schedule` (`queueMicrotask`
 * in the app, so an event's commands make one save; at once in tests). A command that changes
 * nothing does nothing more. A save writes what changed since the last save written
 * (`saveWorkspace`): `initial` counts as saved, being just loaded, and a refused save's changes are
 * written again with the next one, its failure kept in the state until a save is written.
 */
export function workspaceStore(
	access: WorkspaceAccess,
	initial: Workspace,
	schedule: (save: () => void) => void,
): WorkspaceStore {
	let state: WorkspaceState = { workspace: initial, saveFailure: null }
	let saved = initial
	let saveScheduled = false
	const listeners = new Set<() => void>()

	function change(next: WorkspaceState) {
		state = next
		for (const listener of listeners) listener()
	}

	function save() {
		saveScheduled = false
		const { workspace } = state
		const outcome = saveWorkspace(access, saved, workspace)
		if (outcome.saved) saved = workspace
		const saveFailure = outcome.saved ? null : outcome.reason
		if (saveFailure !== state.saveFailure) change({ workspace, saveFailure })
	}

	return {
		current: () => state,
		subscribe: (listener) => {
			listeners.add(listener)
			return () => {
				listeners.delete(listener)
			}
		},
		apply: (action) => {
			const workspace = workspaceReducer(state.workspace, action)
			if (workspace === state.workspace) return
			change({ ...state, workspace })
			if (saveScheduled) return
			saveScheduled = true
			schedule(save)
		},
	}
}
