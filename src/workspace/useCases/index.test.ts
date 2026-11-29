import { describe, expect, it, vi } from 'vitest'

import { defaultLayoutOptions } from '../../layouts'
import { TEST_ENV } from '../../test/environment'
import { testPorts } from '../../test/ports'
import { storeSavingAtOnce } from '../../test/workspaceStore'
import { serializeProject } from '../projectDocument'
import { openProject } from '../Workspace'
import { bindWorkspaceUseCases } from './index'

const FIRST = '00000000-0000-4000-8000-000000000001'
const SECOND = '00000000-0000-4000-8000-000000000002'

/** The workspace's use cases on fresh test ports, and the ports. */
function bound() {
	const ports = testPorts()
	const useCases = bindWorkspaceUseCases(storeSavingAtOnce(ports.workspace), ports)
	return { ports, useCases }
}

describe('bindWorkspaceUseCases', () => {
	it('gives the store’s state, and tells its subscribers of each change', () => {
		const { useCases } = bound()
		const listener = vi.fn()
		const unsubscribe = useCases.subscribe(listener)
		expect(useCases.current().workspace).toEqual({ projects: {}, open: null })
		useCases.createProject({ name: 'Home', layout: 'yearly', open: true })
		expect(listener).toHaveBeenCalledOnce()
		unsubscribe()
		useCases.renameProject('Desk')
		expect(listener).toHaveBeenCalledOnce()
	})

	it('binds each use case and command to the store and the ports', () => {
		const { ports, useCases } = bound()
		const current = () => useCases.current().workspace
		expect(useCases.createProject({ name: 'Home', layout: 'yearly', open: true })).toBe(FIRST)
		expect(useCases.createProject({ name: 'Work', layout: 'weekly', open: true })).toBe(SECOND)

		useCases.openProject(FIRST)
		expect(current().open).toBe(FIRST)
		useCases.renameProject('Desk')
		expect(openProject(current())?.name).toBe('Desk')

		useCases.updateOptions('yearly', { calendar: { year: 2050 } })
		expect(openProject(current())?.options.calendar.year).toBe(2050)
		// Another layout than the open project's: ignored.
		useCases.updateOptions('weekly', { calendar: { year: 2060 } })
		expect(current().projects[SECOND].options.calendar.year).toBe(TEST_ENV.year)
		useCases.resetOptions()
		expect(openProject(current())?.options).toEqual(defaultLayoutOptions('yearly', TEST_ENV))

		expect(useCases.deleteProject(FIRST)).toBe(SECOND)
		expect(current().open).toBe(SECOND)

		expect(useCases.layoutDefaults('daily')).toEqual(defaultLayoutOptions('daily', TEST_ENV))
		// Every change saved, the last one included.
		expect(JSON.parse(ports.workspace.record!)).toMatchObject({ open: current().open })
	})

	it('binds opening a file, and confirming its overwrite, to the store and the ports', async () => {
		const { useCases } = bound()
		const current = () => useCases.current().workspace
		useCases.createProject({ name: 'Home', layout: 'yearly', open: true })
		const text = serializeProject(
			{ ...current().projects[FIRST], name: 'Office' },
			{ pretty: true },
		)
		const file = { name: 'office.json', size: text.length, text: async () => text }

		const outcome = await useCases.openProjectFile(file)
		expect(outcome.kind).toBe('overwrites')
		if (outcome.kind !== 'overwrites') return
		expect(useCases.confirmOverwrite(outcome.pending).kind).toBe('opened')
		expect(openProject(current())?.name).toBe('Office')
	})

	it('binds saving a file, and listing the stored projects, to the ports', () => {
		const { ports, useCases } = bound()
		useCases.createProject({ name: 'Home', layout: 'yearly', open: true })
		const [home] = useCases.listStoredProjects()
		expect(home).toEqual(useCases.current().workspace.projects[FIRST])
		useCases.saveProjectFile(home)
		expect(ports.projectFiles.saved.map((file) => file.fileName)).toEqual(['home.json'])
	})
})
