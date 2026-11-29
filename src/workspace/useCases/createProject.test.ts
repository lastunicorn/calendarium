import { describe, expect, it } from 'vitest'

import { defaultLayoutOptions } from '../../layouts'
import { TEST_ENV } from '../../test/environment'
import { fixedEnvironment, testPorts } from '../../test/ports'
import { storeSavingAtOnce } from '../../test/workspaceStore'
import { createProject } from './createProject'

const FIRST = '00000000-0000-4000-8000-000000000001'
const SECOND = '00000000-0000-4000-8000-000000000002'

describe('createProject', () => {
	it('adds a project with its layout’s defaults in the environment now and a new id, opens it and saves it', () => {
		const env = { ...TEST_ENV, year: 2044 }
		const ports = { ...testPorts(), environment: fixedEnvironment(env) }
		const store = storeSavingAtOnce(ports.workspace)
		const id = createProject(
			{ store, ...ports },
			{ name: 'Home', layout: 'monthly', open: true },
		)
		expect(id).toBe(FIRST)
		const { workspace } = store.current()
		expect(workspace.open).toBe(FIRST)
		expect(workspace.projects[FIRST]).toEqual({
			id: FIRST,
			name: 'Home',
			layout: 'monthly',
			options: defaultLayoutOptions('monthly', env),
		})
		expect(workspace.projects[FIRST].options.calendar.year).toBe(2044)
		expect(ports.workspace.kept.has(FIRST)).toBe(true)
	})

	it('gives each project its own id, opening it unless told not to while another one is open', () => {
		const ports = testPorts()
		const store = storeSavingAtOnce(ports.workspace)
		const deps = { store, ...ports }
		expect(createProject(deps, { name: 'Home', layout: 'yearly', open: false })).toBe(FIRST)
		// The first opens anyway, as none was open.
		expect(store.current().workspace.open).toBe(FIRST)
		expect(createProject(deps, { name: 'Work', layout: 'weekly', open: false })).toBe(SECOND)
		expect(store.current().workspace.open).toBe(FIRST)
		expect(Object.keys(store.current().workspace.projects)).toEqual([FIRST, SECOND])
	})
})
