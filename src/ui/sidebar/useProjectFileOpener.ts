import { useState } from 'react'

import type { Project } from '../../workspace/Project'
import type { ChosenFile, OpenedProjectFileOutcome, PendingImport } from '../../workspace/useCases'
import { useUseCases } from '../useCases'
import { describeOpened, describeRejected } from './projectFileNotices'

/** A file waiting for the user to say whether it overwrites the project with its id. */
interface PendingOverwrite {
	fileName: string
	/** The project it would overwrite. */
	existing: Project
	pending: PendingImport
}

/** The opening of project files, and what the user is told or asked about the last one. */
export interface ProjectFileOpener {
	/** Why the last file chosen couldn't be opened; empty when it could. */
	error: string
	/** What there is to tell about the last file opened; empty when nothing. */
	notice: string
	/** The project the file chosen would overwrite, until the user says whether it does; `null` when none. */
	overwriting: Project | null
	/** Opens a project file, asking first if it would overwrite a kept project. */
	open: (file: ChosenFile) => Promise<void>
	/** Overwrites the project with the waiting file's. */
	confirmOverwrite: () => void
	/** Keeps the project the waiting file would have overwritten. */
	cancelOverwrite: () => void
	/** Forgets the last file's error or notice, once the user moves on. */
	dismiss: () => void
}

/**
 * Opens project files through the `openProjectFile` use case, and tells `onOpened` once one is:
 * a file that isn't a project is an error, one of a project already kept waits until the user
 * says whether it overwrites it, and one made by a newer version, or with invalid fields, is
 * opened with a notice.
 */
export function useProjectFileOpener(onOpened: () => void): ProjectFileOpener {
	const useCases = useUseCases().workspace
	const [error, setError] = useState('')
	const [notice, setNotice] = useState('')
	const [pendingOverwrite, setPendingOverwrite] = useState<PendingOverwrite | null>(null)

	/** Tells what there is to tell about a file opened, and that it was. */
	function tellOpened(fileName: string, opened: OpenedProjectFileOutcome) {
		setNotice(describeOpened(fileName, opened))
		onOpened()
	}

	async function open(file: ChosenFile) {
		const outcome = await useCases.openProjectFile(file)
		setError('')
		setNotice('')
		switch (outcome.kind) {
			case 'rejected':
				setError(describeRejected(file.name, outcome))
				return
			case 'overwrites':
				setPendingOverwrite({ fileName: file.name, ...outcome })
				return
			case 'opened':
				tellOpened(file.name, outcome)
		}
	}

	function confirmOverwrite() {
		if (pendingOverwrite === null) return
		setPendingOverwrite(null)
		tellOpened(pendingOverwrite.fileName, useCases.confirmOverwrite(pendingOverwrite.pending))
	}

	function cancelOverwrite() {
		setPendingOverwrite(null)
	}

	function dismiss() {
		setError('')
		setNotice('')
	}

	return {
		error,
		notice,
		overwriting: pendingOverwrite?.existing ?? null,
		open,
		confirmOverwrite,
		cancelOverwrite,
		dismiss,
	}
}
