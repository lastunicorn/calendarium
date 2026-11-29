import { describe, expect, it, vi } from 'vitest'

import { defaultLayoutOptions } from '../../layouts'
import { TEST_ENV } from '../../test/environment'
import { fixedEnvironment, testPorts } from '../../test/ports'
import { storeSavingAtOnce } from '../../test/workspaceStore'
import { LEGACY_FILE_FORMAT } from '../legacy'
import { projectOf, type Project } from '../Project'
import { serializeProject } from '../projectDocument'
import { MAX_PROJECT_FILE_SIZE } from '../projectFile'
import { APP_VERSION } from '../version'
import type { Workspace } from '../Workspace'
import {
	confirmOverwrite,
	openProjectFile,
	type ChosenFile,
	type OpenProjectFileOutcome,
	type PendingImport,
} from './openProjectFile'

const DESK = '3f0c9a52-7d1e-4b8a-9c61-2e5f4a8b7d10'
const FIRST = '00000000-0000-4000-8000-000000000001'

/** A monthly project with the id `DESK`, named `name`, of `year`. */
function monthly(name: string, year = TEST_ENV.year): Project {
	const defaults = defaultLayoutOptions('monthly', TEST_ENV)
	const options = { ...defaults, calendar: { ...defaults.calendar, year } }
	return projectOf({ id: DESK, name, layout: 'monthly', options })
}

/** A chosen file named `fileName` holding `text`, of `size` bytes, its text's length unless given. */
function chosen(text: string, fileName = 'desk.json', size = text.length): ChosenFile {
	return { name: fileName, size, text: async () => text }
}

/** A file holding `project`, serialized. */
function fileOf(project: Project): ChosenFile {
	return chosen(serializeProject(project, { pretty: true }))
}

/** A workspace keeping `project`, open. */
function keeping(project: Project): Workspace {
	return { projects: { [project.id]: project }, open: project.id }
}

/** The use case's dependencies, on fresh test ports, its store holding `initial`, nothing unless given. */
function depsOf(initial?: Workspace) {
	const ports = testPorts()
	return { ...ports, store: storeSavingAtOnce(ports.workspace, initial) }
}

/** The waiting file `outcome` gives, which must be one. */
function pendingOf(outcome: OpenProjectFileOutcome): PendingImport {
	if (outcome.kind !== 'overwrites') throw new Error(`No file waiting: ${outcome.kind}`)
	return outcome.pending
}

describe('openProjectFile', () => {
	it('imports the project of a file not kept, under its id, opens it and saves it, telling which settings it ignored', async () => {
		const deps = depsOf()
		const newId = vi.spyOn(deps.ids, 'newId')
		const saved = JSON.parse(serializeProject(monthly('Desk', 2030), { pretty: false }))
		saved.options.calendar.year = 'next'

		const outcome = await openProjectFile(deps, chosen(JSON.stringify(saved)))
		expect(outcome).toEqual({ kind: 'opened', ignored: ['calendar.year'], newer: false })
		const { workspace } = deps.store.current()
		expect(workspace.open).toBe(DESK)
		expect(workspace.projects[DESK]).toEqual(monthly('Desk'))
		expect(newId).not.toHaveBeenCalled()
		expect(deps.workspace.kept.has(DESK)).toBe(true)
	})

	it('gives a legacy file’s project a new id, names it after the file, and takes the defaults in the environment now', async () => {
		const deps = { ...depsOf(), environment: fixedEnvironment({ ...TEST_ENV, year: 2044 }) }
		const legacy = { format: LEGACY_FILE_FORMAT, version: 5, layout: 'week-per-page' }

		const outcome = await openProjectFile(deps, chosen(JSON.stringify(legacy), 'Work.json'))
		expect(outcome).toEqual({ kind: 'opened', ignored: [], newer: false })
		const { workspace } = deps.store.current()
		expect(workspace.open).toBe(FIRST)
		expect(workspace.projects[FIRST]).toMatchObject({
			id: FIRST,
			name: 'Work',
			layout: 'weekly',
		})
		expect(workspace.projects[FIRST].options.calendar.year).toBe(2044)
	})

	it('tells a file was made by a later version', async () => {
		const deps = depsOf()
		const saved = JSON.parse(serializeProject(monthly('Desk'), { pretty: false }))
		const [major, minor] = APP_VERSION.split('.').map(Number)
		saved.app = `${major}.${minor + 1}.0`

		const outcome = await openProjectFile(deps, chosen(JSON.stringify(saved)))
		expect(outcome).toEqual({ kind: 'opened', ignored: [], newer: true })
	})

	it('leaves a file of a kept project waiting, the project kept unless the overwrite is confirmed', async () => {
		const desk = monthly('Desk', 2030)
		const deps = depsOf(keeping(desk))
		const before = deps.store.current()

		const outcome = await openProjectFile(deps, fileOf(monthly('Office', 2040)))
		expect(outcome).toMatchObject({ kind: 'overwrites', existing: desk })
		// Cancelled, the waiting file is dropped: nothing changed.
		expect(deps.store.current()).toBe(before)
	})

	it('overwrites the kept project with the waiting file’s once confirmed, and opens it', async () => {
		const deps = depsOf(keeping(monthly('Desk', 2030)))
		const pending = pendingOf(await openProjectFile(deps, fileOf(monthly('Office', 2040))))

		expect(confirmOverwrite(deps, pending)).toEqual({
			kind: 'opened',
			ignored: [],
			newer: false,
		})
		const { workspace } = deps.store.current()
		expect(workspace.projects[DESK]).toEqual(monthly('Office', 2040))
		expect(workspace.open).toBe(DESK)
		expect(JSON.parse(deps.workspace.kept.get(DESK)!)).toMatchObject({ name: 'Office' })
	})

	it('checks the overwrite against the workspace once the file is read', async () => {
		const deps = depsOf()
		const text = serializeProject(monthly('Office'), { pretty: true })
		const file: ChosenFile = {
			name: 'office.json',
			size: text.length,
			// The project kept with the file's id arrives while the file is read.
			text: async () => {
				deps.store.apply({ type: 'importProject', project: monthly('Desk') })
				return text
			},
		}

		const outcome = await openProjectFile(deps, file)
		expect(outcome).toMatchObject({ kind: 'overwrites', existing: monthly('Desk') })
	})

	it('reads a file of up to MAX_PROJECT_FILE_SIZE bytes', async () => {
		const deps = depsOf()
		const text = serializeProject(monthly('Desk'), { pretty: true })
		const outcome = await openProjectFile(
			deps,
			chosen(text, 'desk.json', MAX_PROJECT_FILE_SIZE),
		)
		expect(outcome.kind).toBe('opened')
	})

	it('refuses a larger file unread, changing nothing', async () => {
		const deps = depsOf()
		const before = deps.store.current()
		const text = vi.fn(async () => '')
		const file = { name: 'video.json', size: MAX_PROJECT_FILE_SIZE + 1, text }

		const outcome = await openProjectFile(deps, file)
		expect(outcome).toEqual({ kind: 'rejected', reason: 'tooLarge' })
		expect(text).not.toHaveBeenCalled()
		expect(deps.store.current()).toBe(before)
	})

	it('rejects a file that isn’t a project, or of a layout this version doesn’t have, changing nothing', async () => {
		const deps = depsOf()
		const before = deps.store.current()
		const quarterly = serializeProject(monthly('Desk'), { pretty: true }).replace(
			'"monthly"',
			'"quarterly"',
		)

		for (const text of ['{"year": 2030}', 'not JSON']) {
			expect(await openProjectFile(deps, chosen(text))).toEqual({
				kind: 'rejected',
				reason: 'notProject',
			})
		}
		expect(await openProjectFile(deps, chosen(quarterly))).toEqual({
			kind: 'rejected',
			reason: 'unknownLayout',
		})
		expect(deps.store.current()).toBe(before)
	})
})
