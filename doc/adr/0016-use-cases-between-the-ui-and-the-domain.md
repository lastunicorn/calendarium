# 0016. Use cases between the UI and the domain

- Status: Accepted
- Date: 2026-11-30

## Context

What the app does was carried out in React hooks and components (`useWorkspace`, `useProjectFileOpener`, `ProjectSection`, `AppErrorBoundary`): they took the ports from `PortsContext`, called the repositories and the domain, and decided some things themselves (a file's missing id, whether it overwrites a kept project, the project chosen once one is deleted). Reading `ui/` was the only way to find what the app does, and its flows were tested through jsdom. The [general architecture](../architecture-general/my-desired-architecture.md) this app follows puts them in use cases, which the UI calls without ever reaching a port; it leaves the shape of a client app's use cases to the application, and asks for each departure from it to be written down with its reason.

## Decision

- **The workspace in a store** (D1). A store outside React (`workspace/useCases/shared/workspaceStore.ts`: `current`, `subscribe`, `apply`) holds the workspace, applies `workspaceReducer`'s commands, still its only way to change, and saves what changed once an event's commands are applied (its `schedule`, a microtask in the app), keeping why a save failed; React reads it through `useSyncExternalStore`. A use case is a plain function taking the store and the ports it needs, then its input: it does what needs a port or a decision outside the reducer, applies the command and gives its outcome. Rather than functions giving commands for a hook to dispatch: one function then holds the whole action, tested without React, and the workspace is loaded once, outside rendering.
- **In each context** (D2): `workspace/useCases/` and `preferences/useCases/`, one module per use case, what several share in `useCases/shared/`; not a new layer, so the layer order stays.
- **The domain's records in the UI** (D3): the UI reads `Workspace`, `Project` and the options as they are (A1), not each use case's own names for them.
- **The use cases in the UI's context** (D4). Each context's use cases have one entry point binding them (`bindWorkspaceUseCases(store, ports)`); the composition root (`appUseCases`, beside `main.tsx`) loads the workspace, makes its store and binds them once, and gives them to `UseCasesContext` (`ui/useCases.ts`, no default), which components read with `useUseCases()`. Rather than the ports in the context, bound by a hook: the wiring is in one place, the UI never sees a port, and a test that forgets its provider fails instead of reaching the browser.
- **The repositories among the use cases** (D5): `workspace/storage.ts` and `preferences/storage.ts` move into their `useCases/` folders, which then list everything the app does.

Where the general architecture doesn't pay here:

- **A1. No output DTOs** for the projects and their options: they are immutable plain records, the options are the serialized project itself, renamed only by a major release, and the sidebar draws them one field to one control, so a DTO would copy the file format and add two places to each option.
- **A2. No feature folders for the host's UI**: the layouts are the features, each in one folder ([0005](0005-layouts-are-plugins-behind-two-entry-points.md)); the workspace's and the preferences' UI is interleaved in one sidebar and one main area.
- **A3. Printing is the UI's own device**: what prints is the page the UI draws; `PrinterAccess` lets tests count prints, and the use cases' context carries `print`, bound to it, with no module of its own.
- **A4. The booklet counts the pages actually drawn**, so it works for every layout without each one counting its pages.
- **A5. The preferences' transitions are presentation logic**, kept in `preferences/` only because they are stored, and tested there; only their loading and saving reach a port, as use cases.
- **A6. The workspace in a store** (D1), the preferences staying in React state, as presentation state (A5).

## Consequences

- An action is one module, tested with `testPorts()` and a store, without a DOM. Some are a few lines, and the commands that need nothing more (`openProject`, `renameProject`, `updateOptions`) are bound to the store as they are: they are there so the UI never reads a port.
- The store saves before the screen updates rather than after an effect, one save per event; a later `schedule` (`setTimeout`) is its only change should typing feel it. `current()` must give the same object until a change, or React renders in a loop.
- Supersedes in part [0015](0015-external-resources-behind-ports.md), whose UI took the ports from a context and passed them to the domain, and [0010](0010-no-classes-no-di.md), whose only reaction to a change was saving it in one effect: the store saves it.
- It lands one action at a time: until each is a use case, the UI takes the ports from `PortsContext` for the rest ([ui.md](../ui.md#use-cases-and-ports)), and the layers test checks the use cases' rules once they all are.
- Revisit the store's shape when another tab's change must arrive in this one (cross-tab sync): the store is where it would.
