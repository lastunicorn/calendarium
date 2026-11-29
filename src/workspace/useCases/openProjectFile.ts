import type { Ports } from '../../ports'
import type { ChosenFile } from '../../ports/ProjectFileAccess'
import type { Project } from '../Project'
import { MAX_PROJECT_FILE_SIZE, parseProjectFile } from '../projectFile'
import type { WorkspaceStore } from './shared/workspaceStore'

/** A file the user chose to open, as the page's file input gives it (a `File` is one). */
export type { ChosenFile }

/** A file's project, with its id, and what reading it found. */
interface OpenedProject {
	project: Project
	ignored: string[]
	newer: boolean
}

const PENDING = Symbol('pending import')

/**
 * A file's project waiting for the user to say whether it overwrites the one kept with its id:
 * the UI holds it and gives it back to `confirmOverwrite`, but can't read it.
 */
export interface PendingImport {
	readonly [PENDING]: OpenedProject
}

/**
 * A file whose project was imported, and opened: the settings it held invalid, which kept their
 * defaults, by path (`content.schedule.firstHour`), and whether a later version wrote it.
 */
export interface OpenedProjectFileOutcome {
	kind: 'opened'
	ignored: string[]
	newer: boolean
}

/** A file not read as a project: over the size limit, not a project file, or of a later layout. */
export interface RejectedProjectFileOutcome {
	kind: 'rejected'
	reason: 'tooLarge' | 'notProject' | 'unknownLayout'
}

/**
 * What opening a file gave: its project imported, the file rejected, or its project waiting for
 * the user, as it would overwrite `existing`, the project kept with its id.
 */
export type OpenProjectFileOutcome =
	| OpenedProjectFileOutcome
	| RejectedProjectFileOutcome
	| { kind: 'overwrites'; existing: Project; pending: PendingImport }

/** Imports `opened`'s project, replacing the one kept with its id, and opens it. */
function importOpened(store: WorkspaceStore, opened: OpenedProject): OpenedProjectFileOutcome {
	store.apply({ type: 'importProject', project: opened.project })
	return { kind: 'opened', ignored: opened.ignored, newer: opened.newer }
}

/**
 * Reads a chosen file as a project, unless it is over `MAX_PROJECT_FILE_SIZE`, the fields it lacks
 * taking their defaults in the environment now, and imports it, a project without an id (a legacy
 * file's) given a new one from `ids`; unless the store's workspace, once the file is read, keeps a
 * project with its id, which it would overwrite: the user is asked first, `confirmOverwrite`
 * importing it.
 */
export async function openProjectFile(
	{
		store,
		projectFiles,
		environment,
		ids,
	}: { store: WorkspaceStore } & Pick<Ports, 'projectFiles' | 'environment' | 'ids'>,
	file: ChosenFile,
): Promise<OpenProjectFileOutcome> {
	const read = await projectFiles.read(file, MAX_PROJECT_FILE_SIZE)
	const parsed = read.ok ? parseProjectFile(read.text, read.name, environment.current()) : read
	if (!parsed.ok) return { kind: 'rejected', reason: parsed.reason }
	const { project, ignored, newer } = parsed
	const { projects } = store.current().workspace
	if (project.id !== null && Object.hasOwn(projects, project.id)) {
		const pending = { [PENDING]: { project: { ...project, id: project.id }, ignored, newer } }
		return { kind: 'overwrites', existing: projects[project.id], pending }
	}
	return importOpened(store, {
		project: { ...project, id: project.id ?? ids.newId() },
		ignored,
		newer,
	})
}

/**
 * Imports the project of the file `openProjectFile` left waiting, once the user said it overwrites
 * the one kept with its id, and opens it. Cancelling needs nothing: the waiting file is dropped.
 */
export function confirmOverwrite(
	{ store }: { store: WorkspaceStore },
	pending: PendingImport,
): OpenedProjectFileOutcome {
	return importOpened(store, pending[PENDING])
}
