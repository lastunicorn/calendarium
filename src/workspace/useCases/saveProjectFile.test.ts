import { describe, expect, it } from 'vitest'

import { defaultLayoutOptions } from '../../layouts'
import { TEST_ENV } from '../../test/environment'
import { testPorts } from '../../test/ports'
import { projectOf } from '../Project'
import { parseProjectDocument } from '../projectDocument'
import { saveProjectFile } from './saveProjectFile'

const ID = '00000000-0000-4000-8000-000000000001'

describe('saveProjectFile', () => {
	it('saves a project to a file named after it, which opens back as the same project', () => {
		const ports = testPorts()
		const options = defaultLayoutOptions('weekly', TEST_ENV)
		const project = projectOf({ id: ID, name: 'Work 2027', layout: 'weekly', options })
		saveProjectFile(ports, project)
		expect(ports.projectFiles.saved).toHaveLength(1)
		const [{ fileName, text }] = ports.projectFiles.saved
		expect(fileName).toBe('work-2027.json')
		// Pretty-printed, for a person to read.
		expect(text).toContain('\n\t')
		expect(parseProjectDocument(JSON.parse(text), TEST_ENV)).toMatchObject({
			ok: true,
			project,
		})
	})
})
