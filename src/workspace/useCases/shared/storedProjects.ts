import type { Environment } from '../../../core/environment'
import { asObject } from '../../../core/validation'
import {
	hasDefaultOptions,
	LAYOUT_IDS,
	layoutSpec,
	type AnyLayoutOptions,
	type LayoutId,
} from '../../../layouts'
import { parseOptions } from '../../../layouts/LayoutSpec'
import type { IdAccess } from '../../../ports/IdAccess'
import type { SaveFailure, WorkspaceAccess } from '../../../ports/WorkspaceAccess'
import { legacyWorkspace } from '../../legacy'
import { isFromLaterVersion } from '../../migrations'
import { isProjectId, projectOf, type Project, type ProjectId } from '../../Project'
import { parseProjectDocument, serializeProject } from '../../projectDocument'
import { APP_VERSION, FORMAT_VERSION } from '../../version'
import { projectList, type Workspace } from '../../Workspace'

// The workspace as stored, the steps the use cases share to load and save it: what its records say
// and which to write, kept through `WorkspaceAccess`, which decides where. Each project is its own
// record, so two tabs editing different projects don't overwrite each other.

/** The JSON in `text`; `null` when there is none, or it isn't JSON. */
function parsedJson(text: string | null): unknown {
	if (text === null) return null
	try {
		return JSON.parse(text)
	} catch {
		return null
	}
}

/** A workspace of `projects`, opening `open` when it is one of them, else the first listed. */
function workspaceOf(projects: readonly Project[], open: unknown): Workspace {
	const workspace: Workspace = {
		projects: Object.fromEntries(projects.map((project) => [project.id, project])),
		open: null,
	}
	const known = isProjectId(open) && Object.hasOwn(workspace.projects, open)
	return { ...workspace, open: known ? open : (projectList(workspace)[0]?.id ?? null) }
}

/**
 * Every stored project, by the id it is stored as, whatever the one inside says, a field it lacks
 * taking its default in `env`. Those it can't read (broken JSON, a later version's layout) are
 * skipped and left as they are.
 */
function storedProjects(access: WorkspaceAccess, env: Environment): Project[] {
	const projects: Project[] = []
	for (const { id, text } of access.projects()) {
		if (!isProjectId(id)) continue
		const parsed = parseProjectDocument(parsedJson(text), env)
		if (parsed.ok) projects.push({ ...parsed.project, id })
	}
	return projects
}

/**
 * Writes `project`, backing up a record a later version wrote in its place first, and never
 * overwriting that record unless the backup was written: why not, or `null` once written.
 */
function writeProject(access: WorkspaceAccess, project: Project): SaveFailure | null {
	const stored = access.project(project.id)
	const previous = asObject(parsedJson(stored))
	if (stored !== null && previous !== null && isFromLaterVersion(previous)) {
		const failure = access.backUpProject(project.id, stored)
		if (failure !== null) return failure
	}
	return access.writeProject(project.id, serializeProject(project, { pretty: false }))
}

function writeWorkspaceRecord(access: WorkspaceAccess, open: ProjectId | null): SaveFailure | null {
	const record = { version: FORMAT_VERSION, app: APP_VERSION, open }
	return access.writeWorkspaceRecord(JSON.stringify(record))
}

/**
 * Whether `options` are `layout`'s defaults in `env`, its year aside: 5 stored all four layouts,
 * each with the year it was first saved in, which says nothing about whether it was used.
 */
function hasDefaultsBesidesYear(
	layout: LayoutId,
	options: AnyLayoutOptions,
	env: Environment,
): boolean {
	return hasDefaultOptions(layout, options, { ...env, year: options.calendar.year })
}

/**
 * The workspace the data of 3 to 5 becomes: an unnamed project of each layout whose options differ
 * from its defaults in `env`, the year aside, and always of the layout that was shown, which opens,
 * each given an id from `ids`; `null` when there is no such data. Written at once, the projects
 * first and the workspace record, the marker that the migration ran, last, and only once every
 * project is, so the ids stay the same from one load to the next and a later load (a reload,
 * another tab's, the error boundary's) loads them instead of migrating again. The data of 3 to 5
 * is left as it is.
 */
function migrateLegacy(access: WorkspaceAccess, env: Environment, ids: IdAccess): Workspace | null {
	const data = asObject(parsedJson(access.legacySettings()))
	const legacy = data === null ? null : legacyWorkspace(data)
	if (legacy === null) return null

	const projects: Project[] = []
	let open: ProjectId | null = null
	for (const layout of LAYOUT_IDS) {
		const shown = layout === legacy.shown
		if (!shown && !Object.hasOwn(legacy.layouts, layout)) continue
		const options = parseOptions(layoutSpec(layout), legacy.layouts[layout], env)
		if (!shown && hasDefaultsBesidesYear(layout, options, env)) continue
		const project = projectOf({ id: ids.newId(), name: '', layout, options })
		projects.push(project)
		if (shown) open = project.id
	}
	const workspace = workspaceOf(projects, open)
	// Storage may be full; the migrated projects still open, and migrate again next time.
	const refused = projects.some((project) => writeProject(access, project) !== null)
	if (!refused) writeWorkspaceRecord(access, workspace.open)
	return workspace
}

/**
 * Loads the stored workspace: every stored project, and the open one from the workspace record, else the
 * first listed, the fields a project lacks taking their defaults in `env`. The first time, when
 * there is no workspace record, the data of 3 to 5 is migrated (`migrateLegacy`), the one load
 * that writes, its projects' ids from `ids`. Storage that can't be read gives an empty workspace.
 */
export function loadStoredWorkspace(
	access: WorkspaceAccess,
	env: Environment,
	ids: IdAccess,
): Workspace {
	if (access.workspaceRecord() === null) {
		const migrated = migrateLegacy(access, env, ids)
		if (migrated !== null) return migrated
	}
	const record = asObject(parsedJson(access.workspaceRecord()))
	return workspaceOf(storedProjects(access, env), record?.open)
}

/** Whether a save was written, and why not when it wasn't. */
export type SaveOutcome = { saved: true } | { saved: false; reason: SaveFailure }

/** Writes what changed from `previous` to `next`, stopping at the first write refused: why. */
function saveChanges(
	access: WorkspaceAccess,
	previous: Workspace,
	next: Workspace,
): SaveFailure | null {
	for (const id of Object.keys(previous.projects)) {
		if (Object.hasOwn(next.projects, id)) continue
		const failure = access.removeProject(id)
		if (failure !== null) return failure
	}
	for (const project of Object.values(next.projects)) {
		if (previous.projects[project.id] === project) continue
		const failure = writeProject(access, project)
		if (failure !== null) return failure
	}
	return previous.open === next.open ? null : writeWorkspaceRecord(access, next.open)
}

/**
 * Saves what changed from `previous` to `next`: removes the deleted projects, writes each project
 * whose object is not the previous one (a record a later version wrote backed up first, since this
 * version would drop what it doesn't know), and the workspace record when the open project changed.
 * Unchanged projects are never written, so nothing a later version stored is lost by loading it. A
 * failed save may have written part of it; saving the same change again writes the rest, since each
 * write is whole.
 */
export function saveWorkspace(
	access: WorkspaceAccess,
	previous: Workspace,
	next: Workspace,
): SaveOutcome {
	const failure = saveChanges(access, previous, next)
	// The app still works without storage, but the user must be told the changes aren't kept.
	return failure === null ? { saved: true } : { saved: false, reason: failure }
}
