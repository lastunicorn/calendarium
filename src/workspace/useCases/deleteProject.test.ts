import { describe, expect, it } from 'vitest'

import { defaultLayoutOptions } from '../../layouts'
import { TEST_ENV } from '../../test/environment'
import { testPorts } from '../../test/ports'
import { storeSavingAtOnce } from '../../test/workspaceStore'
import { projectOf, type Project, type ProjectId } from '../Project'
import type { Workspace } from '../Workspace'
import { deleteProject } from './deleteProject'

const DESK = '00000000-0000-4000-8000-000000000001'
const HOME = '00000000-0000-4000-8000-000000000002'
const WORK = '00000000-0000-4000-8000-000000000003'

/** A yearly project named `name`, with its defaults. */
function project(id: ProjectId, name: string): Project {
	return projectOf({
		id,
		name,
		layout: 'yearly',
		options: defaultLayoutOptions('yearly', TEST_ENV),
	})
}

/** A workspace of `projects`, `open` open. */
function workspaceOf(projects: Project[], open: ProjectId): Workspace {
	return { projects: Object.fromEntries(projects.map((p) => [p.id, p])), open }
}

/** A store of Desk, Home (open) and Work, listed in that order, saving to a workspace in memory. */
function threeProjects() {
	const ports = testPorts()
	const projects = [project(DESK, 'Desk'), project(HOME, 'Home'), project(WORK, 'Work')]
	const store = storeSavingAtOnce(ports.workspace, workspaceOf(projects, HOME))
	return { ports, store }
}

describe('deleteProject', () => {
	it('deletes a project, giving the next one in the list, the open one staying open', () => {
		const { ports, store } = threeProjects()
		ports.workspace.kept.set(DESK, '{}')
		expect(deleteProject({ store }, DESK)).toBe(HOME)
		expect(Object.keys(store.current().workspace.projects)).toEqual([HOME, WORK])
		expect(store.current().workspace.open).toBe(HOME)
		expect(ports.workspace.kept.has(DESK)).toBe(false)
	})

	it('gives the previous one for the last listed', () => {
		const { store } = threeProjects()
		expect(deleteProject({ store }, WORK)).toBe(HOME)
	})

	it('gives the open project’s neighbor, which opens', () => {
		const { store } = threeProjects()
		expect(deleteProject({ store }, HOME)).toBe(WORK)
		expect(store.current().workspace.open).toBe(WORK)
	})

	it('gives none once the only project is deleted', () => {
		const ports = testPorts()
		const store = storeSavingAtOnce(ports.workspace, workspaceOf([project(HOME, 'Home')], HOME))
		expect(deleteProject({ store }, HOME)).toBeNull()
		expect(store.current().workspace).toEqual({ projects: {}, open: null })
	})

	it('gives none for an id not kept, changing nothing', () => {
		const { store } = threeProjects()
		const before = store.current()
		for (const unknown of ['00000000-0000-4000-8000-000000000009', 'toString']) {
			expect(deleteProject({ store }, unknown)).toBeNull()
		}
		expect(store.current()).toBe(before)
	})
})
