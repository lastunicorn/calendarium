import { describe, expect, it } from 'vitest'

import type { WorkspaceAccess } from '../ports/WorkspaceAccess'

/**
 * What any `WorkspaceAccess` does, the browser's and the tests' alike, so the tests' can't drift
 * from the browser's: `make` gives one keeping nothing yet.
 */
export function describeWorkspaceAccess(name: string, make: () => WorkspaceAccess) {
	describe(`${name}, as any WorkspaceAccess`, () => {
		it('reads nothing before anything was written', () => {
			const access = make()
			expect(access.projects()).toEqual([])
			expect(access.project('a')).toBeNull()
			expect(access.workspaceRecord()).toBeNull()
			expect(access.legacySettings()).toBeNull()
		})

		it('keeps each project apart, by its id, the last one written', () => {
			const access = make()
			expect(access.writeProject('a', 'one')).toBeNull()
			expect(access.writeProject('b', 'two')).toBeNull()
			expect(access.writeProject('a', 'three')).toBeNull()
			expect(access.project('a')).toBe('three')
			expect(access.projects().toSorted((x, y) => x.id.localeCompare(y.id))).toEqual([
				{ id: 'a', text: 'three' },
				{ id: 'b', text: 'two' },
			])
		})

		it('removes a project', () => {
			const access = make()
			access.writeProject('a', 'one')
			expect(access.removeProject('a')).toBeNull()
			expect(access.project('a')).toBeNull()
			expect(access.projects()).toEqual([])
		})

		it('keeps a backup apart from the projects', () => {
			const access = make()
			access.writeProject('a', 'one')
			expect(access.backUpProject('a', 'older')).toBeNull()
			expect(access.project('a')).toBe('one')
			expect(access.projects()).toEqual([{ id: 'a', text: 'one' }])
		})

		it('keeps the workspace record', () => {
			const access = make()
			expect(access.writeWorkspaceRecord('{"open":null}')).toBeNull()
			expect(access.workspaceRecord()).toBe('{"open":null}')
		})
	})
}
