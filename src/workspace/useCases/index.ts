import type { Patch } from '../../core/data'
import type { LayoutId, LayoutOptions } from '../../layouts'
import type { Ports } from '../../ports'
import type { Project, ProjectId } from '../Project'
import type { WorkspaceAction } from '../workspaceReducer'
import { createProject, type CreateProjectInput } from './createProject'
import { deleteProject } from './deleteProject'
import { layoutDefaults } from './layoutDefaults'
import { listStoredProjects } from './listStoredProjects'
import {
	confirmOverwrite,
	openProjectFile,
	type ChosenFile,
	type PendingImport,
} from './openProjectFile'
import { resetOptions } from './resetOptions'
import { saveProjectFile } from './saveProjectFile'
import type { WorkspaceStore } from './shared/workspaceStore'

// The workspace's use cases, behind this one entry point: the composition root makes the store and
// binds them to it and the ports, and the UI calls them bound, never reaching a port.

export {
	workspaceStore,
	type SaveFailure,
	type WorkspaceState,
	type WorkspaceStore,
} from './shared/workspaceStore'
export type { CreateProjectInput } from './createProject'
export { loadWorkspace } from './loadWorkspace'
export type {
	ChosenFile,
	OpenedProjectFileOutcome,
	OpenProjectFileOutcome,
	PendingImport,
	RejectedProjectFileOutcome,
} from './openProjectFile'

/**
 * Changes some of one layout's options, nested objects field by field; ignored for another layout
 * than the open project's.
 */
export type UpdateLayoutOptions = <K extends LayoutId>(
	layout: K,
	patch: Patch<LayoutOptions[K]>,
) => void

/**
 * The workspace's use cases, each bound to `store` and the ports it needs, and the store's state,
 * read and subscribed to, for the UI to draw. The commands that need nothing more are applied to
 * the store as they are.
 */
export function bindWorkspaceUseCases(
	store: WorkspaceStore,
	ports: Pick<Ports, 'workspace' | 'environment' | 'ids' | 'projectFiles'>,
) {
	const deps = { store, ...ports }

	// The cast pairs `layout` with its patch, which TypeScript can't follow through a generic.
	const updateOptions: UpdateLayoutOptions = (layout, patch) => {
		store.apply({ type: 'updateOptions', layout, patch } as WorkspaceAction)
	}

	return {
		/** The workspace now, and why its last save wasn't written: the same object until it changes. */
		current: store.current,
		/** Calls `listener` after each change of the state; gives what stops it. */
		subscribe: store.subscribe,
		createProject: (input: CreateProjectInput) => createProject(deps, input),
		/** Opens another project; an unknown id changes nothing. */
		openProject: (id: ProjectId) => {
			store.apply({ type: 'openProject', id })
		},
		/** Renames the open project. */
		renameProject: (name: string) => {
			store.apply({ type: 'renameProject', name })
		},
		updateOptions,
		resetOptions: () => {
			resetOptions(deps)
		},
		deleteProject: (id: ProjectId) => deleteProject(deps, id),
		openProjectFile: (file: ChosenFile) => openProjectFile(deps, file),
		confirmOverwrite: (pending: PendingImport) => confirmOverwrite(deps, pending),
		layoutDefaults: <K extends LayoutId>(layout: K) => layoutDefaults(deps, layout),
		saveProjectFile: (project: Project) => {
			saveProjectFile(deps, project)
		},
		listStoredProjects: () => listStoredProjects(deps),
	}
}

/** The workspace's use cases, bound (`bindWorkspaceUseCases`). */
export type WorkspaceUseCases = ReturnType<typeof bindWorkspaceUseCases>
