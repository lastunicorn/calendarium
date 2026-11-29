import { useSyncExternalStore } from 'react'

import type { LayoutId } from '../layouts'
import type { ProjectId } from '../workspace/Project'
import { useUseCases } from './useCases'

/**
 * The app's workspace, from the store its use cases change and save: the workspace kept in this
 * browser, why the last save wasn't written (`null` when it was), and the actions on it.
 */
export function useWorkspace() {
	const { workspace: useCases } = useUseCases()
	const { workspace, saveFailure } = useSyncExternalStore(useCases.subscribe, useCases.current)

	/**
	 * Adds a project with its layout's defaults, and opens it unless `open` is false while another
	 * one is open; gives its id.
	 */
	function createProject(name: string, layout: LayoutId, open = true): ProjectId {
		return useCases.createProject({ name, layout, open })
	}

	return {
		workspace,
		saveFailure,
		createProject,
		openProject: useCases.openProject,
		renameProject: useCases.renameProject,
		updateOptions: useCases.updateOptions,
		resetOptions: useCases.resetOptions,
		/** Deletes a project, its neighbor opening if it was open; gives the project to choose next. */
		deleteProject: useCases.deleteProject,
		importProject: useCases.importProject,
	}
}
