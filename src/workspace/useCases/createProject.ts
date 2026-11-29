import type { LayoutId } from '../../layouts'
import type { Ports } from '../../ports'
import type { ProjectId } from '../Project'
import type { WorkspaceStore } from './shared/workspaceStore'

/** A new project: its name, maybe `''`, its layout, and whether it opens. */
export interface CreateProjectInput {
	name: string
	layout: LayoutId
	/** Whether it opens; it opens anyway when no project is open. */
	open: boolean
}

/**
 * Adds a project with its layout's defaults in the environment now, and a new id from `ids`, and
 * opens it unless `open` is false while another one is open; gives its id.
 */
export function createProject(
	{ store, ids, environment }: { store: WorkspaceStore } & Pick<Ports, 'ids' | 'environment'>,
	{ name, layout, open }: CreateProjectInput,
): ProjectId {
	const id = ids.newId()
	store.apply({ type: 'createProject', id, name, layout, env: environment.current(), open })
	return id
}
