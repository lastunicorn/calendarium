import { describe, expect, it } from 'vitest'

import { LAYOUT_IDS } from './layouts'

// The folders, from the bottom up. Each may import only itself and the folders below it:
// `core/` (generic: calendar, languages, paper) ← `ports/` (what the app needs from outside it) ←
// `layouts/` (each layout's options, rules and pages) ← `workspace/` (the saved settings) ←
// `preferences/` (the viewer's own) ← `ui/`. Only `ui/` may use React. A layout's UI, in
// `layouts/<layout-id>/ui/`, is in `ui/`. Above `ports/`, only the files above the layers
// (`main.tsx`, the composition root) may import a port's adapters; the others import its types only.
const LAYERS = ['core', 'ports', 'layouts', 'workspace', 'preferences', 'ui'] as const

// Each layout is one unit, like a plugin of the host (everything outside the layouts' folders):
// its files import only their own layout's files and the host's, and the host knows a layout only
// through its entry points, imported by the two registries alone.

/** The host files that list the layouts, each importing one kind of entry point. */
const REGISTRIES = ['layouts/index.ts', 'ui/layouts/registry.ts']

/**
 * A layout's entry points, as paths from `src/` without extension: its domain `index.ts`, and its
 * UI's, `ui/index.ts`.
 */
const ENTRY_POINTS = [/^layouts\/[^/]+\/index$/, /^layouts\/[^/]+\/ui\/index$/]

/** Every source file under `src/`, tests included, keyed by its path from here (`./core/paper.ts`). */
const SOURCES = import.meta.glob<string>('./**/*.{ts,tsx}', {
	query: '?raw',
	import: 'default',
	eager: true,
})

/** Every source file's path from `src/` (`core/paper.ts`). */
const FILES = Object.keys(SOURCES).map((key) => key.slice(2))

/** The layout whose folders hold a path from `src/` (`weekly`), or `null` for the host's. */
function layoutOf(path: string): string | null {
	return /^layouts\/([^/]+)\//.exec(path)?.[1] ?? null
}

/** The layer of a path from `src/` (`core/paper`), or -1 for the files above them (`App.tsx`). */
function layerOf(path: string): number {
	if (/^layouts\/[^/]+\/ui\//.test(path)) return LAYERS.indexOf('ui')
	return LAYERS.indexOf(path.split('/')[0] as (typeof LAYERS)[number])
}

/**
 * `specifier` imported from `file`, as a path from `src/`, a folder as its `index`
 * (`layouts/weekly/index`); `null` for a package.
 */
function resolve(file: string, specifier: string): string | null {
	if (!specifier.startsWith('.')) return null
	const parts = file.split('/').slice(0, -1)
	for (const part of specifier.split('/')) {
		if (part === '..') parts.pop()
		else if (part !== '.') parts.push(part)
	}
	const path = parts.join('/')
	return FILES.some((source) => source.startsWith(`${path}/`)) ? `${path}/index` : path
}

/**
 * An import of one file, with the path from `src/` it resolves to (`null` for a package), and
 * whether it imports types only.
 */
interface Import {
	file: string
	specifier: string
	target: string | null
	typeOnly: boolean
}

/** An import's specifier, in `from '…'` (an import or an export), `import '…'` or `import('…')`. */
const IMPORT = /\b(?:from|import\(?)\s*'([^']+)'/g

/** The specifiers `source` imports, in order. */
function specifiers(source: string): string[] {
	return [...source.matchAll(IMPORT)].map(([, specifier]) => specifier)
}

/**
 * An import or export statement from `'…'`: whether it says `type` before its names, the names
 * (`{ … }`, a default one, maybe followed by `{ … }`, or `*`), and the specifier.
 */
const STATEMENT =
	/\b(?:import|export)\s+(type\s+)?(\{[^}]*\}|[\w$]+(?:\s*,\s*\{[^}]*\})?|\*(?:\s+as\s+[\w$]+)?)\s*from\s*'([^']+)'/g

/** Whether the names a statement imports, `{ type A, type B }`, are each marked as a type. */
function typeNamesOnly(names: string): boolean {
	if (!names.startsWith('{')) return false
	const each = names
		.slice(1, -1)
		.split(',')
		.map((name) => name.trim())
		.filter((name) => name !== '')
	return each.length > 0 && each.every((name) => name.startsWith('type '))
}

/** The specifiers `source` imports types only from, in order. */
function typeOnlySpecifiers(source: string): string[] {
	return [...source.matchAll(STATEMENT)]
		.filter(([, type, names]) => type !== undefined || typeNamesOnly(names))
		.map(([, , , specifier]) => specifier)
}

/** The specifiers `source` imports, in order, each with whether it imports types only. */
function importsOf(source: string): { specifier: string; typeOnly: boolean }[] {
	const typeOnly = typeOnlySpecifiers(source)
	return specifiers(source).map((specifier) => {
		const index = typeOnly.indexOf(specifier)
		if (index !== -1) typeOnly.splice(index, 1)
		return { specifier, typeOnly: index !== -1 }
	})
}

/** Every import of every file under `src/`. */
function imports(): Import[] {
	return FILES.flatMap((file) =>
		importsOf(SOURCES[`./${file}`]).map(({ specifier, typeOnly }) => ({
			file,
			specifier,
			target: resolve(file, specifier),
			typeOnly,
		})),
	)
}

/** The imports breaking `rule`, as `file → specifier`. */
function violations(rule: (i: Import) => boolean): string[] {
	return imports()
		.filter(rule)
		.map(({ file, specifier }) => `${file} → ${specifier}`)
}

describe('layers', () => {
	it('reads the source files', () => {
		expect(FILES).toContain('core/calendar.ts')
	})

	it('reads every kind of import', () => {
		const source = [
			"import a, { type A } from './a'",
			"export { b } from './b'",
			"import './c.css'",
			"const d = await import(\n\t'./d'\n)",
		].join('\n')
		expect(specifiers(source)).toEqual(['./a', './b', './c.css', './d'])
	})

	it('reads which imports are types only', () => {
		const source = [
			"import type { A } from './a'",
			"import { type B, type C } from './b'",
			"import {\n\ttype D,\n\ttype E,\n} from './d'",
			"import { type F, f } from './f'",
			"import g, { type G } from './g'",
			"import * as h from './h'",
			"export type { I } from './i'",
			"export { j } from './j'",
			"export * from './k'",
			"import './l.css'",
			"const m = await import('./m')",
		].join('\n')
		expect(importsOf(source)).toEqual([
			{ specifier: './a', typeOnly: true },
			{ specifier: './b', typeOnly: true },
			{ specifier: './d', typeOnly: true },
			{ specifier: './f', typeOnly: false },
			{ specifier: './g', typeOnly: false },
			{ specifier: './h', typeOnly: false },
			{ specifier: './i', typeOnly: true },
			{ specifier: './j', typeOnly: false },
			{ specifier: './k', typeOnly: false },
			{ specifier: './l.css', typeOnly: false },
			{ specifier: './m', typeOnly: false },
		])
	})

	it('never imports a folder above its own, and uses React only in ui/', () => {
		const rule = ({ file, specifier, target }: Import) => {
			const layer = layerOf(file)
			if (layer === -1) return false
			const upward = target !== null && layerOf(target) > layer
			const react = target === null && /^react(-dom)?(\/|$)/.test(specifier)
			return upward || (react && LAYERS[layer] !== 'ui')
		}
		expect(violations(rule)).toEqual([])
	})

	it('imports a port only for its types above ports/, but in the files above the layers', () => {
		const rule = ({ file, target, typeOnly }: Import) => {
			if (isTest(file) || typeOnly || target === null || !target.startsWith('ports/')) {
				return false
			}
			return layerOf(file) > LAYERS.indexOf('ports')
		}
		expect(violations(rule)).toEqual([])
	})
})

// The use cases (`<context>/useCases/`, ADR 0016) stand between the UI and the rest: only they reach
// the ports; the UI reaches them, bound, from its context, never a port, a use case's module, a file
// format or the reducer; and each use case is a unit of its own, what several share in
// `useCases/shared/`. Tests, and their helpers in `test/`, are exempt.

/**
 * The modules outside a use cases' folder that only the use cases call, as paths from `src/`
 * without extension: the file formats and the reducer.
 */
const USE_CASES_ONLY = [
	'workspace/projectFile',
	'workspace/projectDocument',
	'workspace/legacy',
	'workspace/migrations',
	'workspace/workspaceReducer',
]

/** The one module applying the reducer's commands: the workspace's store. */
const STORE = 'workspace/useCases/shared/workspaceStore.ts'

/** Whether a path from `src/` is in a use cases' folder (`workspace/useCases/createProject`). */
function inUseCases(path: string): boolean {
	return /^[^/]+\/useCases\//.test(path)
}

/** Whether a path from `src/` is a module the use cases share (`workspace/useCases/shared/…`). */
function isSharedStep(path: string): boolean {
	return /^[^/]+\/useCases\/shared\//.test(path)
}

/** Whether a path from `src/` is a use cases' folder's entry point, which binds them all. */
function isUseCasesEntryPoint(path: string): boolean {
	return /^[^/]+\/useCases\/index(\.ts)?$/.test(path)
}

/** `ui/` (a layout's `ui/` included) importing from `ports/`, even a type. */
function uiImportsPort({ file, target }: Import): boolean {
	return !isTest(file) && LAYERS[layerOf(file)] === 'ui' && target?.startsWith('ports/') === true
}

/** `ports/` imported by anything but itself, the use cases and the files above the layers. */
function portImportedOutsideUseCases({ file, target }: Import): boolean {
	if (isTest(file) || target === null || !target.startsWith('ports/')) return false
	return !(file.startsWith('ports/') || inUseCases(file) || layerOf(file) === -1)
}

/**
 * `ui/` importing a value of a use cases' folder, the use cases coming bound from its context, or
 * of what only they call: a file format's or the reducer's.
 */
function uiBypassesUseCases({ file, target, typeOnly }: Import): boolean {
	if (isTest(file) || typeOnly || target === null || LAYERS[layerOf(file)] !== 'ui') return false
	return inUseCases(target) || USE_CASES_ONLY.includes(target)
}

/** The reducer's value imported by anything but the store, which alone applies its commands. */
function reducerOutsideStore({ file, target, typeOnly }: Import): boolean {
	return !isTest(file) && !typeOnly && target === 'workspace/workspaceReducer' && file !== STORE
}

/**
 * A use case importing another (its context's entry point included), but for its types; or a
 * shared step importing a use case at all. The entry points bind them all, so may import them.
 */
function useCaseImportsUseCase({ file, target, typeOnly }: Import): boolean {
	if (isTest(file) || target === null || !inUseCases(file) || !inUseCases(target)) return false
	if (isUseCasesEntryPoint(file) || isSharedStep(target)) return false
	return isSharedStep(file) || !typeOnly
}

/** An import of `specifier` by `file`, as the rules see it, for their examples. */
function importOf(file: string, specifier: string, typeOnly = false): Import {
	return { file, specifier, target: resolve(file, specifier), typeOnly }
}

describe('use cases', () => {
	it('are what ui/ reaches, never a port, even for a type', () => {
		expect(uiImportsPort(importOf('ui/sidebar/ProjectToolbar.tsx', '../../ports', true))).toBe(
			true,
		)
		expect(
			uiImportsPort(importOf('layouts/daily/ui/DayPage.tsx', '../../../ports/IdAccess')),
		).toBe(true)
		expect(uiImportsPort(importOf('ui/sidebar/ProjectToolbar.tsx', '../useCases'))).toBe(false)
		expect(violations(uiImportsPort)).toEqual([])
	})

	it('and the files above the layers alone import from ports/', () => {
		const port = '../../ports/EnvironmentAccess'
		expect(portImportedOutsideUseCases(importOf('layouts/weekly/pages.ts', port, true))).toBe(
			true,
		)
		expect(
			portImportedOutsideUseCases(importOf('workspace/Workspace.ts', '../ports', true)),
		).toBe(true)
		// A repository outside a use cases' folder.
		expect(
			portImportedOutsideUseCases(
				importOf('workspace/storage.ts', '../ports/WorkspaceAccess'),
			),
		).toBe(true)
		const allowed = [
			importOf('workspace/useCases/createProject.ts', '../../ports', true),
			importOf(
				'workspace/useCases/shared/workspaceStore.ts',
				'../../../ports/WorkspaceAccess',
			),
			importOf('preferences/useCases/loadPreferences.ts', '../../ports', true),
			importOf('main.tsx', './ports'),
		]
		for (const i of allowed) expect(portImportedOutsideUseCases(i), i.file).toBe(false)
		expect(violations(portImportedOutsideUseCases)).toEqual([])
	})

	it('come bound to ui/, which imports no value of theirs, nor of the file formats and the reducer', () => {
		const ui = 'ui/components/AppErrorBoundary.tsx'
		const storedProjects = '../../workspace/useCases/shared/storedProjects'
		expect(uiBypassesUseCases(importOf(ui, storedProjects))).toBe(true)
		expect(uiBypassesUseCases(importOf(ui, '../../workspace/useCases'))).toBe(true)
		expect(uiBypassesUseCases(importOf(ui, '../../workspace/workspaceReducer'))).toBe(true)
		expect(uiBypassesUseCases(importOf(ui, '../../workspace/useCases', true))).toBe(false)
		expect(uiBypassesUseCases(importOf(ui, '../../workspace/projectFile', true))).toBe(false)
		expect(violations(uiBypassesUseCases)).toEqual([])
	})

	it('apply the reducer through the store alone', () => {
		const useCase = 'workspace/useCases/createProject.ts'
		expect(reducerOutsideStore(importOf(useCase, '../workspaceReducer'))).toBe(true)
		expect(reducerOutsideStore(importOf(useCase, '../workspaceReducer', true))).toBe(false)
		expect(reducerOutsideStore(importOf(STORE, '../../workspaceReducer'))).toBe(false)
		expect(violations(reducerOutsideStore)).toEqual([])
	})

	it('import no other use case but for its types, and the shared steps import none', () => {
		const useCase = 'workspace/useCases/createProject.ts'
		expect(useCaseImportsUseCase(importOf(useCase, './deleteProject'))).toBe(true)
		expect(useCaseImportsUseCase(importOf(useCase, './index'))).toBe(true)
		expect(useCaseImportsUseCase(importOf(useCase, '../../preferences/useCases'))).toBe(true)
		expect(useCaseImportsUseCase(importOf(STORE, '../createProject', true))).toBe(true)
		const allowed = [
			importOf(useCase, './deleteProject', true),
			importOf(useCase, './shared/workspaceStore'),
			importOf('workspace/useCases/index.ts', './createProject'),
		]
		for (const i of allowed) expect(useCaseImportsUseCase(i), i.specifier).toBe(false)
		expect(violations(useCaseImportsUseCase)).toEqual([])
	})
})

// What the app reads from where it runs is read in one place each, so the domain stays
// deterministic and DOM-free: storage by the ports' helper (`browserStorage.ts`); the clock and the
// browser's language (a `Date` built only there and by `utcDate`), the random numbers of new ids,
// the user's files and the printer by their ports; and the page (`window`, `document`) by `ui/`, the files above the
// layers (`main.tsx`) and the ports that need it. Tests, and their helpers in `test/`, are exempt.

/** Each environment read, and the paths from `src/` allowed to make it. */
const ENVIRONMENT_READS: { read: RegExp; allowed: RegExp }[] = [
	{ read: /\bnew Date\(/, allowed: /^(core\/calendar|ports\/EnvironmentAccess)\.ts$/ },
	{ read: /\bnavigator\b/, allowed: /^ports\/EnvironmentAccess\.ts$/ },
	{ read: /\b(local|session)Storage\b/, allowed: /^ports\/browserStorage\.ts$/ },
	{ read: /\bcrypto\./, allowed: /^ports\/IdAccess\.ts$/ },
	// `window.print()`, or `print()` alone, but not a port's `printer.print()`.
	{
		read: /\b(window|globalThis)\.print\b|(?<![.\w])print\(/,
		allowed: /^ports\/PrinterAccess\.ts$/,
	},
	// A file's contents (`file.text()`), and the URL of what is downloaded.
	{
		read: /\.text\(\)|\b(create|revoke)ObjectURL\b/,
		allowed: /^ports\/ProjectFileAccess\.ts$/,
	},
	{
		read: /\b(window|document)\./,
		allowed:
			/^((ui|layouts\/[^/]+\/ui)\/|[^/]+$|ports\/(PrinterAccess|ProjectFileAccess)\.ts$)/,
	},
]

/** A comment, or a quoted string on one line, matched in one pass so neither hides the other. */
const COMMENT_OR_STRING = /\/\*[\s\S]*?\*\/|\/\/.*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g

/**
 * `source`'s code: its comments taken out and its quoted strings emptied, so a word in either
 * (`the window`, `'calendarium-document:'`) isn't taken for a read. Template literals stay, as
 * they hold code too.
 */
function codeOf(source: string): string {
	return source.replaceAll(COMMENT_OR_STRING, (match) => (match.startsWith('/') ? '' : "''"))
}

/** Whether a path from `src/` is a test or one of their helpers. */
function isTest(file: string): boolean {
	return /\.test\.tsx?$/.test(file) || file.startsWith('test/')
}

describe('environment', () => {
	it('is looked for in code, not in comments or strings', () => {
		const source =
			"// the window.\nconst key = 'document.' /* localStorage */ + `${window.name}`"
		expect(codeOf(source)).toBe("\nconst key = ''  + `${window.name}`")
	})

	it('is read only by the files allowed to', () => {
		const offending = ENVIRONMENT_READS.flatMap(({ read, allowed }) =>
			FILES.filter(
				(file) =>
					!isTest(file) && !allowed.test(file) && read.test(codeOf(SOURCES[`./${file}`])),
			).map((file) => `${file}: ${read.source}`),
		)
		expect(offending).toEqual([])
	})
})

describe('layouts', () => {
	it('have a folder each, named after its id', () => {
		const folders = new Set(FILES.map(layoutOf).filter((layout) => layout !== null))
		expect([...folders].toSorted()).toEqual(LAYOUT_IDS.toSorted())
		for (const layout of folders) {
			expect(SOURCES[`./layouts/${layout}/index.ts`], layout).toContain(
				`defineLayout('${layout}',`,
			)
		}
	})

	it('never import one another', () => {
		const rule = ({ file, target }: Import) => {
			const from = layoutOf(file)
			const to = target === null ? null : layoutOf(target)
			return from !== null && to !== null && from !== to
		}
		expect(violations(rule)).toEqual([])
	})

	it('are imported by the host only through their entry points, by the registries', () => {
		const rule = ({ file, target }: Import) => {
			if (layoutOf(file) !== null || target === null || layoutOf(target) === null)
				return false
			const entry = ENTRY_POINTS.some((pattern) => pattern.test(target))
			return !(entry && REGISTRIES.includes(file))
		}
		expect(violations(rule)).toEqual([])
	})
})
