import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { memoryStorage } from '../test/memoryStorage'
import { keysStartingWith, removeKey, storedText, storeText } from './browserStorage'

/** A `localStorage` whose every write throws `error`. */
function failingWrites(error: unknown): Storage {
	const storage = memoryStorage()
	const fail = () => {
		throw error
	}
	return { ...storage, setItem: fail, removeItem: fail }
}

beforeEach(() => {
	vi.stubGlobal('localStorage', memoryStorage())
})

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('browserStorage', () => {
	it('stores, reads and removes text by key', () => {
		expect(storedText('calendarium-a')).toBeNull()
		expect(storeText('calendarium-a', 'one')).toBeNull()
		expect(storedText('calendarium-a')).toBe('one')
		expect(removeKey('calendarium-a')).toBeNull()
		expect(storedText('calendarium-a')).toBeNull()
	})

	it('lists the keys starting with a prefix, whoever stored the others', () => {
		storeText('calendarium-document:1', '')
		storeText('calendarium-workspace', '')
		storeText('other-app', '')
		storeText('calendarium-document:2', '')
		expect(keysStartingWith('calendarium-document:').toSorted()).toEqual([
			'calendarium-document:1',
			'calendarium-document:2',
		])
	})

	it('says storage is full, by either name a browser gives it', () => {
		for (const name of ['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED']) {
			vi.stubGlobal('localStorage', failingWrites(new DOMException('Full', name)))
			expect(storeText('calendarium-a', 'one'), name).toBe('quota')
			expect(removeKey('calendarium-a'), name).toBe('quota')
		}
	})

	it('says storage is unavailable on any other refusal', () => {
		vi.stubGlobal('localStorage', failingWrites(new DOMException('Denied', 'SecurityError')))
		expect(storeText('calendarium-a', 'one')).toBe('unavailable')
		expect(removeKey('calendarium-a')).toBe('unavailable')
	})

	it('reads blocked storage as empty, and says it is unavailable to a write', () => {
		const blocked = new Proxy(
			{},
			{
				get() {
					throw new DOMException('Denied', 'SecurityError')
				},
			},
		)
		vi.stubGlobal('localStorage', blocked)
		expect(storedText('calendarium-a')).toBeNull()
		expect(keysStartingWith('calendarium-')).toEqual([])
		expect(storeText('calendarium-a', 'one')).toBe('unavailable')
		expect(removeKey('calendarium-a')).toBe('unavailable')
	})
})
