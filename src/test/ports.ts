import type { Environment } from '../core/environment'
import type { Ports } from '../ports'
import type { EnvironmentAccess } from '../ports/EnvironmentAccess'
import type { IdAccess } from '../ports/IdAccess'
import type { PreferencesAccess } from '../ports/PreferencesAccess'
import type { PrinterAccess } from '../ports/PrinterAccess'
import { BROWSER_PROJECT_FILES, type ProjectFileAccess } from '../ports/ProjectFileAccess'
import type { SaveFailure, WorkspaceAccess } from '../ports/WorkspaceAccess'
import { TEST_ENV } from './environment'

/** The user's data kept in memory, each record apart, as the browser keeps them. */
export interface MemoryWorkspace extends WorkspaceAccess {
	/** The serialized projects kept, by id; a test may seed it. */
	readonly kept: Map<string, string>
	/** The backups kept, by id. */
	readonly backups: Map<string, string>
	/** The workspace record kept, serialized; a test may set it. */
	record: string | null
	/** The settings of 3 to 5, serialized, which nothing writes; a test may set them. */
	legacy: string | null
	/** Refuses every write with `failure` from now on, or none again with `null`. */
	refuseWrites: (failure: SaveFailure | null) => void
}

/** The user's data kept in memory, none yet. */
export function memoryWorkspace(): MemoryWorkspace {
	let refusal: SaveFailure | null = null
	/** Does `write` unless writes are refused: why not, or `null`. */
	function unlessRefused(write: () => void): SaveFailure | null {
		if (refusal === null) write()
		return refusal
	}
	const access: MemoryWorkspace = {
		kept: new Map(),
		backups: new Map(),
		record: null,
		legacy: null,
		refuseWrites: (failure) => {
			refusal = failure
		},
		projects: () => Array.from(access.kept, ([id, text]) => ({ id, text })),
		project: (id) => access.kept.get(id) ?? null,
		writeProject: (id, text) => unlessRefused(() => access.kept.set(id, text)),
		backUpProject: (id, text) => unlessRefused(() => access.backups.set(id, text)),
		removeProject: (id) => unlessRefused(() => access.kept.delete(id)),
		workspaceRecord: () => access.record,
		writeWorkspaceRecord: (text) =>
			unlessRefused(() => {
				access.record = text
			}),
		legacySettings: () => access.legacy,
	}
	return access
}

/** Preferences kept in memory, as the browser keeps them: a copy, written whole. */
export interface MemoryPreferences extends PreferencesAccess {
	/** What was last written, or `stored` given; `null` when nothing was. */
	readonly stored: unknown
}

/** Preferences kept in memory, starting from `stored`, none unless given. */
export function memoryPreferences(stored: unknown = null): MemoryPreferences {
	let kept = structuredClone(stored)
	return {
		read: () => structuredClone(kept),
		write: (preferences) => {
			kept = structuredClone(preferences)
		},
		get stored() {
			return kept
		},
	}
}

/** An environment that stays `env`, `TEST_ENV` unless given. */
export function fixedEnvironment(env: Environment = TEST_ENV): EnvironmentAccess {
	return { current: () => env }
}

/**
 * Ids counting up from 1, each a lowercase v4 UUID (`00000000-0000-4000-8000-000000000001`, …), so
 * a test can name the ones it will be given.
 */
export function sequentialIds(): IdAccess {
	let made = 0
	return {
		newId: () => {
			made += 1
			return `00000000-0000-4000-8000-${String(made).padStart(12, '0')}`
		},
	}
}

/** A project file saved, as it would have been downloaded. */
export interface SavedFile {
	fileName: string
	text: string
}

/**
 * Project files that keep what they are asked to save, in place of the download, and read a chosen
 * file as the browser does, which reaches nothing but the file given.
 */
export interface RecordingProjectFiles extends ProjectFileAccess {
	readonly saved: readonly SavedFile[]
}

function recordingProjectFiles(): RecordingProjectFiles {
	const saved: SavedFile[] = []
	return {
		read: BROWSER_PROJECT_FILES.read,
		save: (fileName, text) => {
			saved.push({ fileName, text })
		},
		saved,
	}
}

/** A printer that counts what it is asked to print, in place of the print dialog. */
export interface CountingPrinter extends PrinterAccess {
	readonly prints: number
}

function countingPrinter(): CountingPrinter {
	let prints = 0
	return {
		print: () => {
			prints += 1
		},
		get prints() {
			return prints
		},
	}
}

/** The ports a test runs on: each records what it is asked, and reaches nothing outside the test. */
export interface TestPorts extends Ports {
	workspace: MemoryWorkspace
	preferences: MemoryPreferences
	environment: EnvironmentAccess
	ids: IdAccess
	projectFiles: RecordingProjectFiles
	printer: CountingPrinter
}

/**
 * Fresh test ports, for a test to give the app (`PortsContext`, and the use cases bound to them,
 * `appUseCases`, to `UseCasesContext`) and read back.
 */
export function testPorts(): TestPorts {
	return {
		workspace: memoryWorkspace(),
		preferences: memoryPreferences(),
		environment: fixedEnvironment(),
		ids: sequentialIds(),
		projectFiles: recordingProjectFiles(),
		printer: countingPrinter(),
	}
}
