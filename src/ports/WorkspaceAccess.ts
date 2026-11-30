import {
	keysStartingWith,
	removeKey,
	storedText,
	storeText,
	type StorageFailure,
} from './browserStorage'

/**
 * Why a change to the user's data wasn't kept: `quota` when storage is full, `unavailable` when it
 * refuses to be written at all (blocked, private mode, a security policy).
 */
export type SaveFailure = StorageFailure

/** A project as stored: the id the store keeps it by, unchecked, and its serialized text. */
export interface StoredProject {
	id: string
	text: string
}

/**
 * The user's data kept in this browser: the workspace's projects, serialized, and its record
 * (`{ version, app, open }`), as the workspace's use cases read and write them
 * (`workspace/useCases/shared/storedProjects.ts`); where and under which keys is the adapter's. Synchronous; never throws: what can't be read
 * reads as missing, and a write that fails says why.
 */
export interface WorkspaceAccess {
	/** Every stored project; none when storage can't be read. */
	projects: () => StoredProject[]
	/** The serialized project stored as `id`; `null` when none. */
	project: (id: string) => string | null
	/** Stores `text` as project `id`: `null` once written, else why not. */
	writeProject: (id: string, text: string) => SaveFailure | null
	/** Keeps `text`, project `id` as a later version wrote it, before this one overwrites it. */
	backUpProject: (id: string, text: string) => SaveFailure | null
	/** Removes project `id`. */
	removeProject: (id: string) => SaveFailure | null
	/** The workspace record, serialized; `null` when none. */
	workspaceRecord: () => string | null
	/** Stores the workspace record. */
	writeWorkspaceRecord: (text: string) => SaveFailure | null
	/** The settings builds 3 to 5 kept, serialized; `null` when none. Read only, for a rollback to 5. */
	legacySettings: () => string | null
}

// Where the browser keeps them, in `localStorage` (`browserStorage.ts`), one key per project, so two
// tabs editing different projects don't overwrite each other (ADR 0002):
//
// - `calendarium-workspace`: the workspace record, the open project's id, and the marker that the
//   5.x data was migrated;
// - `calendarium-document:<id>`: one serialized project;
// - `calendarium-document-backup:<id>`: that project as a later version wrote it, kept before this
//   one overwrites it;
// - `calendarium-config` (and `calendarium-config-backup`): the data of 3 to 5, read, never
//   written, so a rollback to 5 still finds it.

const WORKSPACE_KEY = 'calendarium-workspace'
const PROJECT_KEY_PREFIX = 'calendarium-document:'
const PROJECT_BACKUP_KEY_PREFIX = 'calendarium-document-backup:'
const LEGACY_KEY = 'calendarium-config'

function storedProjects(): StoredProject[] {
	const projects: StoredProject[] = []
	for (const key of keysStartingWith(PROJECT_KEY_PREFIX)) {
		const text = storedText(key)
		if (text !== null) projects.push({ id: key.slice(PROJECT_KEY_PREFIX.length), text })
	}
	return projects
}

/** The browser's: a `localStorage` key per project, and one for the workspace record. */
export const BROWSER_WORKSPACE: WorkspaceAccess = {
	projects: storedProjects,
	project: (id) => storedText(PROJECT_KEY_PREFIX + id),
	writeProject: (id, text) => storeText(PROJECT_KEY_PREFIX + id, text),
	backUpProject: (id, text) => storeText(PROJECT_BACKUP_KEY_PREFIX + id, text),
	removeProject: (id) => removeKey(PROJECT_KEY_PREFIX + id),
	workspaceRecord: () => storedText(WORKSPACE_KEY),
	writeWorkspaceRecord: (text) => storeText(WORKSPACE_KEY, text),
	legacySettings: () => storedText(LEGACY_KEY),
}
