import { describe, expect, it, vi } from 'vitest'

import { defaultLayoutOptions } from '../../layouts'
import { TEST_ENV } from '../../test/environment'
import { testPorts } from '../../test/ports'
import { storeSavingAtOnce } from '../../test/workspaceStore'
import { projectOf, type ProjectId } from '../Project'
import { importProject } from './importProject'

const HOME = '3f0c9a52-7d1e-4b8a-9c61-2e5f4a8b7d10'

/** A monthly project named `name`, with its defaults and the id `id`, maybe none. */
function monthly<Id extends ProjectId | null>(id: Id, name: string) {
	return projectOf({
		id,
		name,
		layout: 'monthly',
		options: defaultLayoutOptions('monthly', TEST_ENV),
	})
}

describe('importProject', () => {
	it('keeps a project’s id, replacing the project kept with it, opens it and saves it', () => {
		const ports = testPorts()
		const newId = vi.spyOn(ports.ids, 'newId')
		const store = storeSavingAtOnce(ports.workspace, {
			projects: { [HOME]: monthly(HOME, 'Home') },
			open: HOME,
		})
		importProject({ store, ...ports }, monthly(HOME, 'Office'))
		expect(store.current().workspace.projects[HOME].name).toBe('Office')
		expect(store.current().workspace.open).toBe(HOME)
		expect(newId).not.toHaveBeenCalled()
		expect(JSON.parse(ports.workspace.kept.get(HOME)!)).toMatchObject({ name: 'Office' })
	})

	it('gives a project without an id a new one, and opens it', () => {
		const ports = testPorts()
		const store = storeSavingAtOnce(ports.workspace)
		importProject({ store, ...ports }, monthly(null, 'Legacy'))
		const id = '00000000-0000-4000-8000-000000000001'
		expect(store.current().workspace.open).toBe(id)
		expect(store.current().workspace.projects[id]).toEqual({ ...monthly(id, 'Legacy') })
	})
})
