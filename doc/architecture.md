# Architecture

Calendarium is a browser app (Vite + React + TypeScript) that generates a calendar to print on paper. This file covers how its code is organized, and `core/` and `ports/`, the folders every other one builds on. The other folders each have their own file:

| Folder             | Bounded context                             | Described in                               |
| ------------------ | ------------------------------------------- | ------------------------------------------ |
| `src/core/`        | Calendar, languages, paper (generic)        | [below](#srccore)                          |
| `src/ports/`       | What the app needs from outside it          | [below](#srcports)                         |
| `src/layouts/`     | What each layout is and prints (core)       | [layouts.md](layouts.md)                   |
| `src/workspace/`   | The saved projects, storage, files, formats | [persistence.md](persistence.md)           |
| `src/preferences/` | The viewer's own settings                   | [ui.md](ui.md#preferences)                 |
| `src/ui/`          | React: sidebar, main area, dialogs          | [ui.md](ui.md), [printing.md](printing.md) |

The words used for each concept are in the [glossary](glossary.md); why the main decisions were made is in the [decision records](adr/README.md).

## Layers

Six folders, from the bottom up: `core` ← `ports` ← `layouts` ← `workspace` ← `preferences` ← `ui`, each one bounded context but `ports`, which holds what the app needs from outside it ([below](#srcports)). Each imports only the folders below it, and only `ui/` uses React (a layout's UI, in `layouts/<layout-id>/ui/`, is `ui/`). Above `ports/`, a port is imported for its types only, except by `main.tsx`, the composition root, which alone picks the adapters (`BROWSER_PORTS`); `ui/` imports nothing from `ports/`, reaching the ports only through the use cases ([below](#use-cases), [the layers test](#the-layers-test)).

The app follows a [general architecture](architecture-general/my-desired-architecture.md) (ports and adapters, one module per use case, a pure domain), adjusted where it doesn't pay here: [ADR 0016](adr/0016-use-cases-between-the-ui-and-the-domain.md) records each adjustment and why.

## Use cases

What the app does is in use cases, between the UI and the domain, in the context they act on (`workspace/useCases/`, `preferences/useCases/`), one module each, named after the action, what several share in `useCases/shared/`: a use case calls no other, and the shared steps call none ([the layers test](#the-layers-test)). See [ADR 0016](adr/0016-use-cases-between-the-ui-and-the-domain.md).

- A use case is a plain function taking what it needs, the store and the ports (`{ store } & Pick<Ports, …>`, `Ports` imported for its type), then its input: it does what needs a port or a decision outside the domain's rules (a new id, the environment now, the project chosen next), applies the command and gives its outcome (`createProject` the new id, `deleteProject` the project to choose next), naming the expected failures (`openProjectFile`'s `rejected`, worded by the UI). A query (`layoutDefaults`) gives data and changes nothing.
- A flow waiting for the user is split at the question: `openProjectFile` reads a file and imports its project, unless the store's workspace, once the file is read, keeps a project with its id; it then gives back that project and an opaque `PendingImport`, which the UI holds while it asks, and gives to `confirmOverwrite` once the user confirms. Both entry points share the opaque type, so they are one module.
- The workspace is held outside React by its store (`useCases/shared/workspaceStore.ts`: `current`, `subscribe`, `apply`), which applies `workspaceReducer`'s commands, the only way it changes, and saves what changed once an event's commands are applied ([persistence.md](persistence.md#storage)); `ui/useWorkspace` reads it through `useSyncExternalStore`. The commands that need nothing more (`openProject`, `renameProject`, `updateOptions`) are applied to the store as they are, with no module of their own.
- Each context's use cases have one entry point, which binds them to the store and the ports: `bindWorkspaceUseCases(store, ports)` (`workspace/useCases/index.ts`), whose return type is `WorkspaceUseCases`, and `bindPreferencesUseCases(ports)` (`preferences/useCases/index.ts`), `PreferencesUseCases`. The types the UI needs from a port are exported by the use cases under their own names (`SaveFailure`, `ChosenFile`).
- The composition root binds them once: `appUseCases(ports)` (`src/appUseCases.ts`, beside `main.tsx`) loads the workspace (`loadWorkspace`), makes its store with `queueMicrotask` as its `schedule`, and binds both contexts' use cases and `print`; `main.tsx` calls it once, outside rendering, so the workspace is loaded (and the data of 3 to 5 migrated) once, and gives it to `UseCasesContext` (`ui/useCases.ts`, typed `AppUseCases`, with no default), which components read with `useUseCases()`; when making them throws (a bug loading the workspace: the ports never throw), `main.tsx` draws the error page in the app's place ([printing.md](printing.md#overflow-and-errors)). New ids are made, and the clock read for a command, only in the use cases, which event handlers run, never in a render or a state updater.
- Printing is the UI's own output: the use cases' context carries `print`, bound to the printer by `appUseCases`, with no module of its own. The preferences stay in the UI's state, as the viewer's presentation state: `usePreferences` loads them once and saves them after each change, from its effect, through their use cases (`loadPreferences`, `savePreferences`).

## Layouts as plugins

Each layout is one unit, like a plugin of the host (everything outside the layouts' folders): its files import only its own files and the host's, never another layout's, and the host knows a layout only through its entry points, its domain `layouts/<layout-id>/index.ts` and its UI's `layouts/<layout-id>/ui/index.ts`, imported by the registries alone (`layouts/index.ts`, `ui/layouts/registry.ts`). See [ADR 0005](adr/0005-layouts-are-plugins-behind-two-entry-points.md).

## The layers test

`src/layers.test.ts` fails on any import that breaks these rules (`from '…'`, as an import or an export, `import '…'` or `import('…')`; one is of types only when it says `import type` or `export type`, or marks each of its names `type`), and on a layout folder not named after an id in `LAYOUT_IDS`. It lists the files with `import.meta.glob`, so `vite.config.ts` keeps Vitest from caching such a module (`freshGlobs`), which would otherwise miss files added since.

It keeps the use cases between the UI and the rest ([Use cases](#use-cases)), each rule first shown failing on an example import, then checked on every file, tests and their helpers in `src/test/` exempt:

| Imports from `ports/`           | Who                                                                                                         |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Anything, the adapters included | `ports/` itself, and the files above the layers (`main.tsx`, the composition root, `appUseCases.ts`)        |
| Types only                      | The use cases (`<context>/useCases/`, their shared steps included)                                          |
| Nothing                         | Everything else: `layouts/`, the rest of `workspace/` and `preferences/`, `ui/` (a layout's `ui/` included) |

- `ui/` imports no value of a use cases' folder, the use cases coming bound from its context, nor of what only they call: the file formats (`workspace/projectFile`, `projectDocument`, `legacy`, `migrations`) and `workspaceReducer`, whose value only the workspace store imports, as it alone applies the commands.
- A use case imports no other, its context's entry point included, but for its types; the shared steps (`useCases/shared/`) import no use case; the entry points (`useCases/index.ts`), which bind them, import them all.

It also fails on a read of the environment outside the files allowed to make it, looked for in code, not in comments or strings, tests and their helpers in `src/test/` exempt:

| Read                                                     | Only in                                                                                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `new Date(`                                              | `core/calendar.ts` (`utcDate`), `ports/EnvironmentAccess.ts`                                                                    |
| `navigator`                                              | `ports/EnvironmentAccess.ts`                                                                                                    |
| `localStorage`, `sessionStorage`                         | `ports/browserStorage.ts`                                                                                                       |
| `crypto.`                                                | `ports/IdAccess.ts`                                                                                                             |
| `window.print`, `print()`                                | `ports/PrinterAccess.ts`                                                                                                        |
| A file's `.text()`, `createObjectURL`, `revokeObjectURL` | `ports/ProjectFileAccess.ts`                                                                                                    |
| `window.`, `document.` (the page)                        | `ui/`, a layout's `ui/` folder, the files above the layers (`main.tsx`), `ports/PrinterAccess.ts`, `ports/ProjectFileAccess.ts` |

Import cycles are left to lint: oxlint's `import/no-cycle` (`npm run lint`) fails on a cycle of value imports of any length, inside a folder too; a cycle of type imports alone is erased by the build and allowed.

## `src/core/`

The generic subdomains: calendar, languages and paper, knowing nothing of layouts or settings.

### Calendar dates

- `buildMonth` always returns 6 weeks so every month has the same height.
- A date is a `PlainDate` (`{ year, month, day, weekday, key }`, `key` = `YYYY-MM-DD`, the React key, `weekday` a `Weekday`, 0 = Sunday … 6 as in `Date.getDay()`; a `CalendarDay` extends it, as does a `WeekDay`, seven of which make a `Week`), never a `Date`: `plainDate` builds one, a weekday's column from the week start is `weekdayColumn`, and `utcDate` (UTC midnight, `setUTCFullYear`, so no DST and years below 100 as written) is the only place a `Date` is built for a date, for `Intl` formatting (`dateFormatter` formats in UTC); the other is the clock's read, in `EnvironmentAccess`. See [ADR 0001](adr/0001-calendar-dates-as-plain-records.md).
- The Gregorian range (`MIN_YEAR`, `isYear`) is in `calendar.ts`.

### Environment

What the app reads from where it runs, today's year and the browser's language, is an `Environment` (`environment.ts`), a value the use cases take from the environment port (`EnvironmentAccess`, [below](#srcports)) and pass down: `commonDefaults(env)`, each spec's `defaults(env)`, `defaultLayoutOptions`, `hasDefaultOptions`, `parseOptions`, the parsing of a serialized project or a project file, and `loadWorkspace` require it, so nothing in the domain reads the clock, and tests pass a fixed one (`TEST_ENV`, `src/test/environment.ts`); `src/layers.test.ts` fails on a `new Date(` or `navigator` read anywhere but the port, outside tests ([the layers test](#the-layers-test)).

### Languages

- `locale.ts` lists the supported `LOCALES` and derives month/weekday names from `Intl.DateTimeFormat` (through the cached `dateFormatter`) and the default week start from `Intl.Locale` week data.
- Any other text printed on a page comes from the layout's own messages table (`layouts/<layout-id>/messages.ts`, like `DAY_PAGE_MESSAGES`), never a literal in a component, so a calendar is printed in one language; the app's own UI stays English. Each layout keeps its own table, even for text another layout prints too (the week and day layouts both have `week`), so layouts stay independent of one another. See [ADR 0006](adr/0006-printed-text-per-layout-per-locale.md) and [ADR 0007](adr/0007-english-only-editor.md).
- A new locale is one entry in `LOCALES`, its messages in each layout's table and its label in `LOCALE_OPTIONS` (`ui/sidebar/localeOptions.ts`, compile-enforced).

### Events

`events.ts` reads the event list (`CommonOptions.events`, its lines kept as typed, one `YYYY-MM-DD Name` each, year `0000` for every year; the textarea edits them as one text, `eventLines` splitting it back) into `CalendarEvent`s (`parseEvents`) and names a date's events (`eventNames`); `calendarModel` parses it once, and the month, week and day plans give each day of their month or year its `events`, and the year plan gives each month the `eventDays` its `MiniMonth` circles.

### Paper and validation

- The page setup (`PageSetup`, `Margins`, their `PAGE_VALIDATORS`) is in `paper.ts`; paper sizes are described in [printing.md](printing.md).
- The generic checks (`Validators`, `oneOf`, …) and `copyValid`, which applies a `Validators` table to untrusted data field by field, are in `validation.ts`.

## `src/ports/`

What the app needs from outside it: each external resource it reaches, behind a port named and shaped after the need, not after what fulfills it, so that two needs one resource meets are two ports. See [ADR 0015](adr/0015-external-resources-behind-ports.md).

- A port is an interface of functions in `ports/<Name>Access.ts`, beside its browser adapter, a `BROWSER_*` constant; a helper two adapters share has no `Access` suffix, as `browserStorage.ts`, the one file touching `localStorage`, which the storage ports' adapters share (`storedText`, `storeText`, `removeKey`, `keysStartingWith`, a refused write named `quota` or `unavailable`). `ports/index.ts` collects the ports in `Ports`, and the browser's adapters in `BROWSER_PORTS`.
- `main.tsx`, the composition root, binds the use cases to `BROWSER_PORTS` (`appUseCases`, [above](#use-cases)); the use cases get what they need from the ports, and give the domain what it needs as arguments; the UI never sees a port. Above `ports/`, a port is imported for its types only, `main.tsx` alone importing the adapters ([the layers test](#the-layers-test)).
- An adapter owns where things are kept (keys, the browser's names for its errors), the domain what they say (formats, versions, validation, which records to write). A port doesn't throw: its adapter names a failure, or drops it where the app needn't know.
- Tests give the app `testPorts()` (`src/test/ports.ts`), whose ports record what they are asked and reach nothing outside the test; each browser adapter is tested beside it.

| Port                | The need                                                                 | Browser adapter                                                                       |
| ------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `WorkspaceAccess`   | The user's data: the workspace's projects, each apart, and its record    | `BROWSER_WORKSPACE`: a `localStorage` key per project, and one for the record         |
| `PreferencesAccess` | The viewer's preferences, one object, apart from the user's data         | `BROWSER_PREFERENCES`: `calendarium-preferences`, and the keys of builds before 4.6.0 |
| `EnvironmentAccess` | What a new calendar starts from: this year, the user's language          | `BROWSER_ENVIRONMENT`: the system clock, `navigator.language`                         |
| `IdAccess`          | New project ids, unique across tabs, browsers and files                  | `BROWSER_IDS`: random v4 UUIDs, from `crypto.getRandomValues`                         |
| `ProjectFileAccess` | A project file the user chose, read unless too large; one saved for them | `BROWSER_PROJECT_FILES`: the file input's `File`, a download                          |
| `PrinterAccess`     | The pages printed, on paper or to a PDF                                  | `BROWSER_PRINTER`: `window.print()`                                                   |

Every external resource the app reaches is behind one of them, which [the layers test](#the-layers-test) keeps so.
