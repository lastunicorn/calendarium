import { describe, expect, it } from 'vitest'

import { defaultLayoutOptions } from '../../layouts'
import { TEST_ENV } from '../../test/environment'
import { fixedEnvironment, testPorts } from '../../test/ports'
import { storeSavingAtOnce } from '../../test/workspaceStore'
import { projectOf } from '../Project'
import { resetOptions } from './resetOptions'

const ID = '00000000-0000-4000-8000-000000000001'

describe('resetOptions', () => {
	it('puts the open project’s options back to its defaults in the environment now, keeping its id and name', () => {
		const env = { ...TEST_ENV, year: 2044 }
		const ports = { ...testPorts(), environment: fixedEnvironment(env) }
		const defaults = defaultLayoutOptions('weekly', TEST_ENV)
		const changed = { ...defaults, calendar: { ...defaults.calendar, year: 2050 } }
		const project = projectOf({ id: ID, name: 'Work', layout: 'weekly', options: changed })
		const store = storeSavingAtOnce(ports.workspace, { projects: { [ID]: project }, open: ID })
		resetOptions({ store, ...ports })
		expect(store.current().workspace.projects[ID]).toEqual({
			id: ID,
			name: 'Work',
			layout: 'weekly',
			options: defaultLayoutOptions('weekly', env),
		})
		expect(JSON.parse(ports.workspace.kept.get(ID)!)).toMatchObject({
			options: { calendar: { year: 2044 } },
		})
	})

	it('changes nothing without an open project', () => {
		const ports = testPorts()
		const store = storeSavingAtOnce(ports.workspace)
		const before = store.current()
		resetOptions({ store, ...ports })
		expect(store.current()).toBe(before)
	})
})
