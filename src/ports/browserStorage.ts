// The one place `localStorage` is touched, for the ports that keep something in this browser: not
// a port itself, but what their browser adapters share. Their keys share the `calendarium-`
// prefix, the GitHub Pages origin being shared with the user's other project pages. Each call
// reaches `localStorage` inside a `try`, its getter throwing when storage is blocked: storage that
// can't be read reads as empty, and a write that fails says why.

/** Why `localStorage` refused a write: full, or not writable at all (blocked, private mode, a policy). */
export type StorageFailure = 'quota' | 'unavailable'

/** Why `error`, thrown by a write, refused it: full (Firefox once named it apart), or anything else. */
function failureOf(error: unknown): StorageFailure {
	const full =
		error instanceof DOMException &&
		(error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
	return full ? 'quota' : 'unavailable'
}

/** The text stored under `key`; `null` when there is none, or storage can't be read. */
export function storedText(key: string): string | null {
	try {
		return localStorage.getItem(key)
	} catch {
		return null
	}
}

/** Every key stored that starts with `prefix`; none when storage can't be read. */
export function keysStartingWith(prefix: string): string[] {
	try {
		const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
		return keys.filter((key): key is string => key !== null && key.startsWith(prefix))
	} catch {
		return []
	}
}

/** Stores `text` under `key`: `null` once written, else why not. */
export function storeText(key: string, text: string): StorageFailure | null {
	try {
		localStorage.setItem(key, text)
		return null
	} catch (error) {
		return failureOf(error)
	}
}

/** Removes `key`: `null` once removed, else why not. */
export function removeKey(key: string): StorageFailure | null {
	try {
		localStorage.removeItem(key)
		return null
	} catch (error) {
		return failureOf(error)
	}
}
