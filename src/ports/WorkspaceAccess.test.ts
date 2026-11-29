import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { memoryStorage } from '../test/memoryStorage'
import { memoryWorkspace } from '../test/ports'
import { describeWorkspaceAccess } from '../test/workspaceContract'
import { BROWSER_WORKSPACE } from './WorkspaceAccess'

/** Every stored key and its text. */
function stored(): Record<string, string> {
	return Object.fromEntries(
		Array.from({ length: localStorage.length }, (_, i) => {
			const key = localStorage.key(i)!
			return [key, localStorage.getItem(key)!]
		}),
	)
}

beforeEach(() => {
	vi.stubGlobal('localStorage', memoryStorage())
})

afterEach(() => {
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
})

describeWorkspaceAccess('BROWSER_WORKSPACE', () => BROWSER_WORKSPACE)
describeWorkspaceAccess('memoryWorkspace', () => memoryWorkspace())

describe('BROWSER_WORKSPACE', () => {
	it('keeps each project under its key, its backup under another, and the record under one', () => {
		BROWSER_WORKSPACE.writeProject('a', 'one')
		BROWSER_WORKSPACE.backUpProject('a', 'older')
		BROWSER_WORKSPACE.writeWorkspaceRecord('{"open":"a"}')
		expect(stored()).toEqual({
			'calendarium-document:a': 'one',
			'calendarium-document-backup:a': 'older',
			'calendarium-workspace': '{"open":"a"}',
		})
		BROWSER_WORKSPACE.removeProject('a')
		expect(Object.keys(stored()).toSorted()).toEqual([
			'calendarium-document-backup:a',
			'calendarium-workspace',
		])
	})

	it('reads the settings of 3 to 5, and never writes them', () => {
		localStorage.setItem('calendarium-config', '{"version":5}')
		expect(BROWSER_WORKSPACE.legacySettings()).toBe('{"version":5}')
		BROWSER_WORKSPACE.writeProject('a', 'one')
		BROWSER_WORKSPACE.writeWorkspaceRecord('{}')
		expect(localStorage.getItem('calendarium-config')).toBe('{"version":5}')
	})

	it('lists only its projects: not their backups, nor what other apps keep on the origin', () => {
		localStorage.setItem('calendarium-document:a', 'one')
		localStorage.setItem('calendarium-document-backup:b', 'older')
		localStorage.setItem('other-app-project:c', 'theirs')
		localStorage.setItem('calendarium-preferences', '{}')
		expect(BROWSER_WORKSPACE.projects()).toEqual([{ id: 'a', text: 'one' }])
	})

	it('lists no project whose key is gone by the time it is read, as another tab may remove it', () => {
		const storage = memoryStorage()
		storage.setItem('calendarium-document:a', 'one')
		storage.setItem('calendarium-document:b', 'two')
		const getItem = storage.getItem
		vi.stubGlobal('localStorage', {
			...storage,
			getItem: (key: string) => (key === 'calendarium-document:a' ? null : getItem(key)),
		})
		expect(BROWSER_WORKSPACE.projects()).toEqual([{ id: 'b', text: 'two' }])
	})

	it('says why a write was refused', () => {
		vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Full', 'QuotaExceededError')
		})
		expect(BROWSER_WORKSPACE.writeProject('a', 'one')).toBe('quota')
		expect(BROWSER_WORKSPACE.writeWorkspaceRecord('{}')).toBe('quota')
	})

	it('reads nothing without storage', () => {
		vi.stubGlobal('localStorage', undefined)
		expect(BROWSER_WORKSPACE.projects()).toEqual([])
		expect(BROWSER_WORKSPACE.workspaceRecord()).toBeNull()
		expect(BROWSER_WORKSPACE.writeProject('a', 'one')).toBe('unavailable')
	})
})
