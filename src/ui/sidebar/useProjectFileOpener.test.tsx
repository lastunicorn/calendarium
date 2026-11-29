import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { appUseCases } from '../../appUseCases'
import { defaultLayoutOptions } from '../../layouts'
import { TEST_ENV } from '../../test/environment'
import { testPorts } from '../../test/ports'
import { projectOf, type Project } from '../../workspace/Project'
import { serializeProject } from '../../workspace/projectDocument'
import { UseCasesContext } from '../useCases'
import { useProjectFileOpener } from './useProjectFileOpener'

// The flow's rules (what is imported, when the user is asked, the size limit) are the use case's,
// tested in `workspace/useCases/openProjectFile.test.ts`; this tests what the hook holds.

const ID = '00000000-0000-4000-8000-000000000001'

/** A monthly project named `name`, with the id `ID`. */
function monthly(name: string): Project {
	return projectOf({
		id: ID,
		name,
		layout: 'monthly',
		options: defaultLayoutOptions('monthly', TEST_ENV),
	})
}

/** A file named `fileName` holding `project`. */
function fileOf(project: Project, fileName = 'desk.json'): File {
	return new File([serializeProject(project, { pretty: true })], fileName)
}

/** The opener of files into a workspace keeping `projects`, and what it tells once one is opened. */
function renderOpener(projects: Project[] = []) {
	const onOpened = vi.fn()
	const ports = testPorts()
	for (const project of projects) {
		ports.workspace.kept.set(project.id, serializeProject(project, { pretty: false }))
	}
	const useCases = appUseCases(ports)
	function UseCases({ children }: { children: ReactNode }) {
		return <UseCasesContext value={useCases}>{children}</UseCasesContext>
	}
	const { result } = renderHook(() => useProjectFileOpener(onOpened), { wrapper: UseCases })
	return { opener: result, onOpened, workspace: () => useCases.workspace.current().workspace }
}

describe('useProjectFileOpener', () => {
	it('tells which settings an opened file’s project ignored, and that it was opened', async () => {
		const { opener, onOpened, workspace } = renderOpener()
		const saved = JSON.parse(serializeProject(monthly('Desk'), { pretty: false }))
		saved.options.calendar.year = 'next'

		await act(() => opener.current.open(new File([JSON.stringify(saved)], 'desk.json')))
		expect(opener.current.notice).toBe(
			'Opened desk.json; 1 setting was invalid and kept the default: calendar.year.',
		)
		expect(opener.current.error).toBe('')
		expect(opener.current.overwriting).toBeNull()
		expect(onOpened).toHaveBeenCalledOnce()
		expect(workspace().open).toBe(ID)
	})

	it('holds the project a file would overwrite until the user answers: cancelled, it keeps it; confirmed, it opens the file’s', async () => {
		const { opener, onOpened, workspace } = renderOpener([monthly('Desk')])

		await act(() => opener.current.open(fileOf(monthly('Office'))))
		expect(opener.current.overwriting).toEqual(monthly('Desk'))
		act(() => opener.current.cancelOverwrite())
		expect(opener.current.overwriting).toBeNull()
		expect(onOpened).not.toHaveBeenCalled()
		expect(workspace().projects[ID].name).toBe('Desk')

		await act(() => opener.current.open(fileOf(monthly('Office'))))
		act(() => opener.current.confirmOverwrite())
		expect(opener.current.overwriting).toBeNull()
		expect(onOpened).toHaveBeenCalledOnce()
		expect(workspace().projects[ID].name).toBe('Office')
	})

	it('says why a file isn’t a project, telling nothing opened, until dismissed', async () => {
		const { opener, onOpened } = renderOpener()

		await act(() => opener.current.open(new File(['{"year": 2030}'], 'other.json')))
		expect(opener.current.error).toBe('other.json is not a calendar document file.')
		expect(onOpened).not.toHaveBeenCalled()

		act(() => opener.current.dismiss())
		expect(opener.current.error).toBe('')
	})

	it('forgets the last file’s notice once another file is chosen', async () => {
		const { opener } = renderOpener()
		const saved = JSON.parse(serializeProject(monthly('Desk'), { pretty: false }))
		saved.options.calendar.year = 'next'
		await act(() => opener.current.open(new File([JSON.stringify(saved)], 'desk.json')))
		expect(opener.current.notice).not.toBe('')

		await act(() => opener.current.open(new File(['{}'], 'other.json')))
		expect(opener.current.notice).toBe('')
		expect(opener.current.error).toBe('other.json is not a calendar document file.')
	})
})
