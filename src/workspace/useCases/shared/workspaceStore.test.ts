import { describe, expect, it, vi } from 'vitest'

import { defaultLayoutOptions } from '../../../layouts'
import { TEST_ENV } from '../../../test/environment'
import { memoryWorkspace } from '../../../test/ports'
import { projectOf, type ProjectId } from '../../Project'
import { defaultWorkspace, type Workspace } from '../../Workspace'
import type { WorkspaceAction } from '../../workspaceReducer'
import { workspaceStore } from './workspaceStore'

/** The `n`th test id, a valid project id that sorts by `n`. */
function id(n: number): ProjectId {
	return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
}

/** The command adding the `n`th project, named `name`, and opening it. */
function create(n: number, name: string): WorkspaceAction {
	return { type: 'createProject', id: id(n), name, layout: 'yearly', env: TEST_ENV, open: true }
}

/** The `n`th project, yearly, named `name`, with its defaults. */
function project(n: number, name: string) {
	return projectOf({
		id: id(n),
		name,
		layout: 'yearly',
		options: defaultLayoutOptions('yearly', TEST_ENV),
	})
}

/** A schedule a test runs by hand: the saves it was given, each run by `runSaves`. */
function heldSaves() {
	const saves: (() => void)[] = []
	return {
		saves,
		schedule: (save: () => void) => {
			saves.push(save)
		},
		runSaves: () => {
			for (const save of saves.splice(0)) save()
		},
	}
}

/** A store of `initial` on a fresh workspace in memory, its saves held for the test to run. */
function storeOf(initial: Workspace = defaultWorkspace()) {
	const access = memoryWorkspace()
	const held = heldSaves()
	const store = workspaceStore(access, initial, held.schedule)
	return { access, store, ...held }
}

describe('workspaceStore', () => {
	it('starts on the workspace it is given, without saving it', () => {
		const initial = defaultWorkspace()
		const { access, store, saves } = storeOf(initial)
		expect(store.current()).toEqual({ workspace: initial, saveFailure: null })
		expect(store.current().workspace).toBe(initial)
		expect(saves).toHaveLength(0)
		expect(access.record).toBeNull()
	})

	it('applies a command, telling its listeners, and saves the change', () => {
		const { access, store, saves, runSaves } = storeOf()
		const listener = vi.fn()
		store.subscribe(listener)
		store.apply(create(1, 'Home'))
		expect(store.current().workspace.open).toBe(id(1))
		expect(store.current().workspace.projects[id(1)].name).toBe('Home')
		expect(listener).toHaveBeenCalledOnce()
		expect(saves).toHaveLength(1)

		runSaves()
		expect([...access.kept.keys()]).toEqual([id(1)])
		expect(JSON.parse(access.record!)).toMatchObject({ open: id(1) })
		// A save written, as none failed before it, changes nothing to tell.
		expect(listener).toHaveBeenCalledOnce()
	})

	it('neither tells nor saves for a command that changes nothing', () => {
		const { access, store, saves } = storeOf()
		const writes = vi.spyOn(access, 'writeProject')
		const listener = vi.fn()
		store.subscribe(listener)
		const before = store.current()
		store.apply({ type: 'openProject', id: id(9) })
		store.apply({ type: 'renameProject', name: 'Home' })
		expect(store.current()).toBe(before)
		expect(listener).not.toHaveBeenCalled()
		expect(saves).toHaveLength(0)
		expect(writes).not.toHaveBeenCalled()
	})

	it('makes one save of the commands applied before it runs', () => {
		const { access, store, saves, runSaves } = storeOf()
		const writes = vi.spyOn(access, 'writeProject')
		store.apply(create(1, 'Home'))
		store.apply(create(2, 'Work'))
		store.apply({ type: 'renameProject', name: 'Desk' })
		expect(saves).toHaveLength(1)

		runSaves()
		// Each project once, as it is after the last command.
		expect(writes).toHaveBeenCalledTimes(2)
		expect(JSON.parse(access.kept.get(id(2))!)).toMatchObject({ name: 'Desk' })

		store.apply({ type: 'openProject', id: id(1) })
		expect(saves).toHaveLength(1)
	})

	it('writes only what changed since the workspace it was given, which counts as saved', () => {
		const home = project(1, 'Home')
		const work = project(2, 'Work')
		const initial: Workspace = { projects: { [home.id]: home, [work.id]: work }, open: home.id }
		const { access, store, runSaves } = storeOf(initial)
		const writes = vi.spyOn(access, 'writeProject')
		store.apply({ type: 'openProject', id: work.id })
		runSaves()
		expect(writes).not.toHaveBeenCalled()
		expect(JSON.parse(access.record!)).toMatchObject({ open: work.id })
	})

	it('keeps a refused save’s failure, until a save written clears it, writing the earlier changes too', () => {
		const { access, store, runSaves } = storeOf()
		const listener = vi.fn()
		store.subscribe(listener)
		access.refuseWrites('quota')
		store.apply(create(1, 'Home'))
		runSaves()
		expect(store.current().saveFailure).toBe('quota')
		expect(listener).toHaveBeenCalledTimes(2)
		expect(access.kept.size).toBe(0)

		// Still refused: the same failure, nothing more to tell.
		store.apply(create(2, 'Work'))
		runSaves()
		expect(store.current().saveFailure).toBe('quota')
		expect(listener).toHaveBeenCalledTimes(3)

		access.refuseWrites(null)
		store.apply({ type: 'renameProject', name: 'Desk' })
		runSaves()
		expect(store.current().saveFailure).toBeNull()
		expect(listener).toHaveBeenCalledTimes(5)
		expect([...access.kept.keys()].toSorted()).toEqual([id(1), id(2)])
		expect(JSON.parse(access.record!)).toMatchObject({ open: id(2) })
	})

	it('gives the same state until it changes', () => {
		const { store, runSaves } = storeOf()
		const first = store.current()
		expect(store.current()).toBe(first)
		store.apply(create(1, 'Home'))
		const changed = store.current()
		expect(changed).not.toBe(first)
		expect(store.current()).toBe(changed)
		runSaves()
		expect(store.current()).toBe(changed)
	})

	it('stops telling a listener once it unsubscribes', () => {
		const { store } = storeOf()
		const kept = vi.fn()
		const stopped = vi.fn()
		store.subscribe(kept)
		const unsubscribe = store.subscribe(stopped)
		unsubscribe()
		store.apply(create(1, 'Home'))
		expect(kept).toHaveBeenCalledOnce()
		expect(stopped).not.toHaveBeenCalled()
	})
})
