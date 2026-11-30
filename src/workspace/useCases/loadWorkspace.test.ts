import { describe, expect, it } from 'vitest'

import { defaultLayoutOptions } from '../../layouts'
import { TEST_ENV } from '../../test/environment'
import { fixedEnvironment, testPorts } from '../../test/ports'
import { projectOf } from '../Project'
import { serializeProject } from '../projectDocument'
import { loadWorkspace } from './loadWorkspace'

// What a load reads, and the 5.x migration, are `loadStoredWorkspace`'s, tested in
// `shared/storedProjects.test.ts`; this tests what the use case takes from the ports.

const HOME = '3f0c9a52-7d1e-4b8a-9c61-2e5f4a8b7d10'
const FIRST = '00000000-0000-4000-8000-000000000001'

describe('loadWorkspace', () => {
	it('loads the stored projects, a field one lacks taking its default in the environment now', () => {
		const ports = { ...testPorts(), environment: fixedEnvironment({ ...TEST_ENV, year: 2044 }) }
		const options = defaultLayoutOptions('weekly', TEST_ENV)
		const stored = JSON.parse(
			serializeProject(projectOf({ id: HOME, name: 'Home', layout: 'weekly', options }), {
				pretty: false,
			}),
		)
		delete stored.options.calendar.year
		ports.workspace.kept.set(HOME, JSON.stringify(stored))

		const workspace = loadWorkspace(ports)
		expect(workspace.open).toBe(HOME)
		expect(workspace.projects[HOME].options.calendar.year).toBe(2044)
	})

	it('migrates the data of 3 to 5 the first time, its projects’ ids from the port', () => {
		const ports = testPorts()
		ports.workspace.legacy = JSON.stringify({
			version: 5,
			app: '5.0.0',
			layout: 'month-per-page',
			layouts: { 'month-per-page': { year: 2024 } },
		})

		const workspace = loadWorkspace(ports)
		expect(workspace.open).toBe(FIRST)
		expect(workspace.projects[FIRST].layout).toBe('monthly')
		expect(ports.workspace.kept.has(FIRST)).toBe(true)
	})
})
