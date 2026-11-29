import { describe, expect, it, vi } from 'vitest'

import { defaultLayoutOptions } from '../../layouts'
import { TEST_ENV } from '../../test/environment'
import { testPorts } from '../../test/ports'
import { projectOf, type Project } from '../Project'
import { serializeProject } from '../projectDocument'
import { listStoredProjects } from './listStoredProjects'

/** A daily project with the `n`th test id, named `name`. */
function daily(n: number, name: string): Project {
	const id = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
	return projectOf({
		id,
		name,
		layout: 'daily',
		options: defaultLayoutOptions('daily', TEST_ENV),
	})
}

describe('listStoredProjects', () => {
	it('lists the stored projects in the order Documents lists them', () => {
		const ports = testPorts()
		for (const project of [daily(1, ''), daily(2, 'Work'), daily(3, 'Home')]) {
			ports.workspace.kept.set(project.id, serializeProject(project, { pretty: false }))
		}
		expect(listStoredProjects(ports).map((project) => project.name)).toEqual([
			'Home',
			'Work',
			'',
		])
	})

	it('lists none when none are stored', () => {
		expect(listStoredProjects(testPorts())).toEqual([])
	})

	it('lists none when even reading them fails', () => {
		const ports = testPorts()
		vi.spyOn(ports.workspace, 'projects').mockImplementation(() => {
			throw new Error('Storage broke')
		})
		expect(listStoredProjects(ports)).toEqual([])
	})
})
