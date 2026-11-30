import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { defaultLayoutOptions } from '../../../layouts'
import type { IdAccess } from '../../../ports/IdAccess'
import { BROWSER_WORKSPACE } from '../../../ports/WorkspaceAccess'
import { TEST_ENV } from '../../../test/environment'
import { memoryWorkspace, sequentialIds, type MemoryWorkspace } from '../../../test/ports'
import type { Project } from '../../Project'
import { serializeProject } from '../../projectDocument'
import { APP_VERSION, FORMAT_VERSION } from '../../version'
import { defaultWorkspace, openProject, projectList, type Workspace } from '../../Workspace'
import { loadStoredWorkspace, saveWorkspace } from './storedProjects'

/** The `n`th test id, a valid project id that sorts by `n`. */
function id(n: number): string {
	return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
}

/** A monthly project with the `n`th test id, named `name`, of `year`. */
function monthly(n: number, name: string, year = 2031): Project {
	const defaults = defaultLayoutOptions('monthly', TEST_ENV)
	return {
		id: id(n),
		name,
		layout: 'monthly',
		options: { ...defaults, calendar: { ...defaults.calendar, year } },
	}
}

/** A workspace of `projects`, `open` open. */
function workspaceOf(projects: Project[], open: string | null): Workspace {
	return { projects: Object.fromEntries(projects.map((p) => [p.id, p])), open }
}

/** Spies on every write `access` is asked. */
function spyOnWrites(access: MemoryWorkspace) {
	return [
		vi.spyOn(access, 'writeProject'),
		vi.spyOn(access, 'backUpProject'),
		vi.spyOn(access, 'removeProject'),
		vi.spyOn(access, 'writeWorkspaceRecord'),
	]
}

/** The user's data a test keeps, in memory. */
let access: MemoryWorkspace

/** The ids the loads of a test give migrated projects, one sequence, so a second migration shows. */
let ids: IdAccess

beforeEach(() => {
	access = memoryWorkspace()
	ids = sequentialIds()
})

afterEach(() => {
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
})

describe('saveWorkspace and loadStoredWorkspace', () => {
	it('round-trip the workspace, each project apart and the open one in the workspace record', () => {
		const workspace = workspaceOf([monthly(1, 'Home'), monthly(2, 'Work')], id(2))
		saveWorkspace(access, defaultWorkspace(), workspace)
		expect([...access.kept.keys()].toSorted()).toEqual([id(1), id(2)])
		expect(access.kept.get(id(2))).toBe(
			serializeProject(workspace.projects[id(2)], { pretty: false }),
		)
		expect(JSON.parse(access.record!)).toEqual({
			version: FORMAT_VERSION,
			app: APP_VERSION,
			open: id(2),
		})
		expect(loadStoredWorkspace(access, TEST_ENV, ids)).toEqual(workspace)
	})

	it('write only the projects that changed, and the record only when the open one changed', () => {
		const home = monthly(1, 'Home')
		const work = monthly(2, 'Work')
		const before = workspaceOf([home, work], id(1))
		saveWorkspace(access, defaultWorkspace(), before)

		const [writeProject, , , writeRecord] = spyOnWrites(access)
		const renamed = { ...work, name: 'Office' }
		saveWorkspace(access, before, workspaceOf([home, renamed], id(1)))
		expect(writeProject.mock.calls.map(([projectId]) => projectId)).toEqual([id(2)])
		expect(writeRecord).not.toHaveBeenCalled()

		writeProject.mockClear()
		saveWorkspace(
			access,
			workspaceOf([home, renamed], id(1)),
			workspaceOf([home, renamed], id(2)),
		)
		expect(writeProject).not.toHaveBeenCalled()
		expect(writeRecord).toHaveBeenCalledOnce()
		expect(loadStoredWorkspace(access, TEST_ENV, ids)).toEqual(
			workspaceOf([home, renamed], id(2)),
		)
	})

	it('remove a deleted project', () => {
		const before = workspaceOf([monthly(1, 'Home'), monthly(2, 'Work')], id(1))
		saveWorkspace(access, defaultWorkspace(), before)
		saveWorkspace(access, before, workspaceOf([monthly(1, 'Home')], id(1)))
		expect(access.kept.has(id(2))).toBe(false)
		expect(projectList(loadStoredWorkspace(access, TEST_ENV, ids)).map((p) => p.id)).toEqual([
			id(1),
		])
	})

	it('back up a record a later version wrote before overwriting it', () => {
		const [major, minor] = APP_VERSION.split('.').map(Number)
		const current = JSON.parse(serializeProject(monthly(1, 'Home'), { pretty: false }))
		const later = [
			{ ...current, version: FORMAT_VERSION + 1, future: 1 },
			{ ...current, version: FORMAT_VERSION + 1, layout: 'quarterly' },
			{ ...current, app: `${major}.${minor + 1}.0` },
		]
		for (const record of later) {
			const text = JSON.stringify(record)
			access.kept.set(id(1), text)
			const project = monthly(1, 'Home', 2040)
			saveWorkspace(access, defaultWorkspace(), workspaceOf([project], id(1)))
			expect(access.backups.get(id(1))).toBe(text)
			expect(access.kept.get(id(1))).toBe(serializeProject(project, { pretty: false }))
		}
	})

	it('keep a record a later version wrote when its backup is refused', () => {
		const current = JSON.parse(serializeProject(monthly(1, 'Home'), { pretty: false }))
		const text = JSON.stringify({ ...current, version: FORMAT_VERSION + 1, future: 1 })
		access.kept.set(id(1), text)
		vi.spyOn(access, 'backUpProject').mockReturnValue('quota')
		const outcome = saveWorkspace(
			access,
			defaultWorkspace(),
			workspaceOf([monthly(1, 'Home', 2040)], id(1)),
		)
		expect(outcome).toEqual({ saved: false, reason: 'quota' })
		expect(access.kept.get(id(1))).toBe(text)
	})

	it('do not back up a record of this version', () => {
		const workspace = workspaceOf([monthly(1, 'Home')], id(1))
		saveWorkspace(access, defaultWorkspace(), workspace)
		saveWorkspace(access, workspaceOf([], null), workspace)
		expect(access.backups.size).toBe(0)
	})
})

describe('saveWorkspace outcome', () => {
	const workspace = workspaceOf([monthly(1, 'Home')], id(1))

	it('says the save was written', () => {
		expect(saveWorkspace(access, defaultWorkspace(), workspace)).toEqual({ saved: true })
	})

	it('says why the save wasn’t written, whichever write was refused', () => {
		for (const reason of ['quota', 'unavailable'] as const) {
			access.refuseWrites(reason)
			expect(saveWorkspace(access, defaultWorkspace(), workspace)).toEqual({
				saved: false,
				reason,
			})
		}
		const removing = workspaceOf([], null)
		expect(saveWorkspace(access, workspace, removing)).toEqual({
			saved: false,
			reason: 'unavailable',
		})
	})

	it('writes the rest when the same change is saved again', () => {
		access.refuseWrites('quota')
		saveWorkspace(access, defaultWorkspace(), workspace)
		access.refuseWrites(null)
		expect(saveWorkspace(access, defaultWorkspace(), workspace)).toEqual({ saved: true })
		expect(loadStoredWorkspace(access, TEST_ENV, ids)).toEqual(workspace)
	})
})

describe('loadStoredWorkspace', () => {
	it('gives an empty workspace without any data, and writes nothing', () => {
		const writes = spyOnWrites(access)
		expect(loadStoredWorkspace(access, TEST_ENV, ids)).toEqual(defaultWorkspace())
		for (const write of writes) expect(write).not.toHaveBeenCalled()
	})

	it('gives an empty workspace when the browser’s storage can’t be read', () => {
		vi.stubGlobal('localStorage', undefined)
		expect(loadStoredWorkspace(BROWSER_WORKSPACE, TEST_ENV, ids)).toEqual(defaultWorkspace())
	})

	it('skips the records it can’t read, leaving them as they are', () => {
		saveWorkspace(access, defaultWorkspace(), workspaceOf([monthly(1, 'Home')], id(1)))
		const others = {
			[id(2)]: '{broken',
			[id(3)]: JSON.stringify({
				format: 'calendarium/document',
				version: FORMAT_VERSION + 1,
				id: id(3),
				layout: 'quarterly',
				options: {},
			}),
			'not-an-id': serializeProject(monthly(4, 'Lost'), { pretty: false }),
		}
		for (const [projectId, text] of Object.entries(others)) access.kept.set(projectId, text)

		const writes = spyOnWrites(access)
		expect(projectList(loadStoredWorkspace(access, TEST_ENV, ids)).map((p) => p.name)).toEqual([
			'Home',
		])
		for (const write of writes) expect(write).not.toHaveBeenCalled()
		for (const [projectId, text] of Object.entries(others)) {
			expect(access.kept.get(projectId)).toBe(text)
		}
	})

	it('takes a project’s id from the id it is stored as, whatever the record says', () => {
		const text = serializeProject(monthly(9, 'Home'), { pretty: false })
		access.kept.set(id(1), text)
		access.kept.set(id(2), text.replace(`"${id(9)}"`, 'null'))
		expect(projectList(loadStoredWorkspace(access, TEST_ENV, ids)).map((p) => p.id)).toEqual([
			id(1),
			id(2),
		])
	})

	it('opens the first listed project when the record names none of them, or is missing', () => {
		saveWorkspace(
			access,
			defaultWorkspace(),
			workspaceOf([monthly(1, 'b'), monthly(2, 'a')], id(1)),
		)
		for (const open of [id(9), null, 'toString']) {
			access.record = JSON.stringify({ version: 6, open })
			expect(loadStoredWorkspace(access, TEST_ENV, ids).open).toBe(id(2))
		}
		access.record = null
		expect(loadStoredWorkspace(access, TEST_ENV, ids).open).toBe(id(2))
	})
})

describe('loadStoredWorkspace of 5.x data', () => {
	const defaults = (layout: 'yearly' | 'monthly' | 'weekly' | 'daily') =>
		defaultLayoutOptions(layout, TEST_ENV)

	/** 5.x data showing `layout`, holding every layout's flat options, `changes` applied. */
	function legacyData(layout: string, changes: Record<string, object> = {}) {
		const untouched = { year: 2024, locale: defaults('yearly').calendar.locale }
		return {
			version: 5,
			app: '5.0.0',
			layout,
			layouts: {
				'year-per-page': { ...untouched, ...changes['year-per-page'] },
				'month-per-page': { ...untouched, ...changes['month-per-page'] },
				'week-per-page': { ...untouched, ...changes['week-per-page'] },
				'day-per-page': { ...untouched, ...changes['day-per-page'] },
			},
		}
	}

	it('makes a project of each changed layout, the year aside, and of the shown one, which opens', () => {
		const data = legacyData('week-per-page', {
			'month-per-page': { title: 'Office' },
			'day-per-page': { dayPageLines: 'ruled', year: 2030 },
		})
		access.legacy = JSON.stringify(data)
		const workspace = loadStoredWorkspace(access, TEST_ENV, ids)
		const projects = projectList(workspace)
		expect(projects.map((p) => p.layout).toSorted()).toEqual(['daily', 'monthly', 'weekly'])
		for (const project of projects) expect(project.name).toBe('')
		expect(openProject(workspace)?.layout).toBe('weekly')
		const byLayout = Object.fromEntries(projects.map((p) => [p.layout, p.options]))
		expect(byLayout.monthly).toMatchObject({ header: { title: 'Office' } })
		expect(byLayout.daily).toMatchObject({
			calendar: { year: 2030 },
			content: { fill: 'ruled' },
		})
		// Its stored year kept, untouched as it was.
		expect(byLayout.weekly).toMatchObject({ calendar: { year: 2024 } })
	})

	it('writes the projects and the workspace record, leaving the 5.x data as it is', () => {
		const text = JSON.stringify(
			legacyData('year-per-page', { 'day-per-page': { firstHour: 5 } }),
		)
		access.legacy = text
		const workspace = loadStoredWorkspace(access, TEST_ENV, ids)
		expect(access.legacy).toBe(text)
		expect(JSON.parse(access.record!)).toMatchObject({ open: workspace.open })
		for (const project of Object.values(workspace.projects)) {
			expect(access.kept.get(project.id)).toBe(serializeProject(project, { pretty: false }))
		}
	})

	it('runs once: a second load gives the same projects and writes nothing', () => {
		access.legacy = JSON.stringify(
			legacyData('day-per-page', { 'year-per-page': { title: 'Wall' } }),
		)
		const first = loadStoredWorkspace(access, TEST_ENV, ids)
		expect(Object.keys(first.projects)).toHaveLength(2)
		const writes = spyOnWrites(access)
		expect(loadStoredWorkspace(access, TEST_ENV, ids)).toEqual(first)
		for (const write of writes) expect(write).not.toHaveBeenCalled()
	})

	it('makes a project of the shown layout even when it stored no options', () => {
		access.legacy = JSON.stringify({ version: 4, layout: 'month-per-page', layouts: {} })
		const workspace = loadStoredWorkspace(access, TEST_ENV, ids)
		expect(openProject(workspace)?.options).toEqual(defaults('monthly'))
		expect(projectList(workspace)).toHaveLength(1)
	})

	it('ignores data that is not 5.x data, writing nothing', () => {
		for (const text of [
			'{broken',
			JSON.stringify({ version: 2, layout: 'yearly', layouts: {} }),
			JSON.stringify({ version: 6, open: null, projects: [] }),
		]) {
			access.legacy = text
			const writes = spyOnWrites(access)
			expect(loadStoredWorkspace(access, TEST_ENV, ids)).toEqual(defaultWorkspace())
			for (const write of writes) expect(write).not.toHaveBeenCalled()
			vi.restoreAllMocks()
		}
	})

	it('is not migrated once the workspace record exists', () => {
		access.legacy = JSON.stringify(legacyData('year-per-page'))
		access.record = JSON.stringify({ version: 6, open: null })
		expect(loadStoredWorkspace(access, TEST_ENV, ids)).toEqual(defaultWorkspace())
	})
})
