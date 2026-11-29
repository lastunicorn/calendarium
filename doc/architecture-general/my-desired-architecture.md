# My Desired Architecture

This document describes the architecture I find most useful for an application, whatever its kind (browser, server, desktop, mobile, command line) and its language. It is a default: an application may adjust it, and documents each adjustment with its reason in its own decision records.

It combines three known ideas: ports and adapters (hexagonal architecture), one module per use case (clean architecture), and a pure domain (functional core, imperative shell).

## Goals

An application made of small parts, each with one reason to change, so that one can be refactored or replaced without breaking the others, rather than a mass of code where changing one thing breaks ten other behaviors:

- **A change touches few places.** A new storage technology changes an adapter, a new business rule the domain, a new screen the UI, a new user action adds a use case.
- **The rules are tested without the outside world.** No UI, network, storage, clock or randomness in the tests of the rules, so they are fast and never flaky.
- **The code says what the application does.** The list of use cases is the list of what its users, and the systems around it, can do with it.
- **A technology can be replaced** (a storage, a UI framework, a third-party service) without touching the rules.
- **The structure holds by itself.** Who may depend on whom is checked by a test or a tool, not kept by memory and reviews.

## The parts

```
 ┌──────────────────────────────────────────┐
 │ UI and other primary adapters            │  screens, HTTP API, CLI, scheduled jobs, tests
 └────────────────────┬─────────────────────┘
                      │ call
 ┌────────────────────▼─────────────────────┐
 │ Use cases and shared steps               │  each with its input and output DTOs
 └──────────┬──────────────────────┬────────┘
            │ use                  │ call through
 ┌──────────▼─────────┐  ┌─────────▼────────┐
 │ Domain             │  │ Ports            │  interfaces and their DTOs
 └────────────────────┘  └─────────▲────────┘
                                   │ implement
                         ┌─────────┴────────┐
                         │ Adapters         │  storage, network, files, clock, ids…
                         └──────────────────┘
```

Each arrow is a source dependency: the part at its tail imports the part at its head. Users and other systems drive the primary adapters; the adapters drive the external resources. The [composition root](#composition-root), outside the picture, creates the adapters and hands them to the use cases.

| Part             | Holds                                                           | May depend on                                | Tested by                                  |
| ---------------- | --------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------ |
| Domain           | The business's data and the rules on it                         | Nothing (the language, pure libraries)       | Unit tests: most of the tests              |
| Ports            | What the application needs from outside it: interfaces and DTOs | Nothing (at most the domain's simple values) | Nothing: a port is a contract              |
| Adapters         | A port implemented with a technology                            | Its port, the technology                     | Contract tests                             |
| Use cases        | Each thing the application does, step by step                   | Domain, ports, shared steps                  | Tests with fake ports                      |
| Shared steps     | Steps several use cases share                                   | Domain, ports                                | Through the use cases                      |
| UI               | The interaction with the user                                   | Use cases                                    | Few component tests, a few end-to-end ones |
| Composition root | The wiring: adapters into use cases, use cases into the UI      | Everything                                   | End-to-end tests                           |

### The dependency rule

Source dependencies point only inward, toward the rules: the domain knows nothing of the use cases, the use cases nothing of the UI or of any adapter, a port nothing of the adapters implementing it. So:

- the domain and the use cases compile, and their tests run, without any technology;
- replacing an adapter or the UI changes nothing inside;
- a change inside reaches outside only through a contract changed on purpose (a use case's DTOs, a port's interface).

## Domain

The domain holds the business's data and the rules on it: what the application would still know if it had no screen and no storage.

- **Entities** are things with an identity that lasts while their data changes (a document, an order, a customer).
- **Values** are data without identity, equal when their data is equal (a date, an amount of money, a paper size).
- **Rules** are the invariants an entity keeps (an order is never without lines), the calculations (the total with taxes) and the decisions (whether a reservation overlaps another). A rule spanning several entities is a domain function (a domain service) taking them all.

The domain is pure: the same input always gives the same output, and it reaches nothing outside its arguments. No I/O, no clock, no random numbers, no global state, no logging; what it needs from outside (today's date, a new id, the user's language) it takes as an argument, which the use case got through a port. That makes it the easiest part to test and the safest to change, which is why the rules belong there.

An entity cannot be built, nor changed, into a state its rules forbid: its constructor or factory checks or corrects its data, and it changes only through its own methods or functions.

Data and rules live together, in the way the language favors: a class with its methods (C#, Java), or a record type and the functions on it in one module (TypeScript, F#, Rust).

**Domain logic or application logic?** Ask whether the rule would still hold if the application were a command-line tool or a batch job instead of what it is. If it would, it is domain logic (a reservation cannot overlap another); if it is about how this application carries out an action (read the file, ask before overwriting, save, then notify), it is application logic, and belongs in a use case.

## Ports

A port is an interface the application owns, describing something it needs from outside it; an [adapter](#adapters) implements it. These are the driven (secondary) ports, the ones the application calls; the driving side is the [UI](#ui).

Outside is anything another process does, or that is not deterministic: storage, databases, the network and other services, files, the printer, the operating system, configuration and environment variables, the clock, random numbers and new ids, the user's language. The last three are the most often forgotten, and the most common cause of flaky tests.

**Named after the need, not the resource.** A port is shaped from the application's point of view, in its words, not after the technology that fulfills it. Two needs are two ports even when one technology meets both: in a browser app, the user's settings and the user's workspace may both be kept in local storage, but they are two ports (say `SettingsAccess` and `WorkspaceAccess`), not one `LocalStorageAccess`, because they hold different data, fail differently (a failed save of the user's work must be reported, one of a setting may be dropped) and may one day be kept apart (the workspace on a server, the settings in the browser). Code their adapters share (reading local storage) is a helper both use, not a port. Likewise, a port for new ids is `IdAccess`, not `RandomAccess`: what the application needs is ids, randomness being one way to make them.

**Small.** A port offers what its users need and no more; one that grows unrelated methods is two needs, to split.

**Self-contained.** A port's module holds its interface and the DTOs it carries, so it depends on no other part of the application (except, where simpler, the domain's simple values, like a date or an id, which need no mapping), and its adapters depend on nothing but it. Its DTOs are plain data, never the domain's entities: the use case maps an entity to the port's DTO and back, with pure functions it can test, so the adapter only maps the DTO to its technology, which keeps it [humble](#adapters), and a change to an entity never changes, unseen, what is stored or sent.

**Its contract is written down.** The interface's documentation says what it promises: synchronous or not, what missing data reads as, the order of what it returns, its failures. Failures are in the port's words (`notFound`, `quota`, `unavailable`), never the technology's exceptions, and an expected failure is a returned value, not an exception, so the application decides what each means.

**Who decides what.** The adapter owns how and where (which keys, tables or endpoints, the technology's error names); the application owns what and whether (the format and its versions, validation, which records to write and when).

## Adapters

An adapter implements one port with one technology: local storage, a database, an HTTP client, the system clock.

It is a humble object: the code that is hard to test, since it needs the real technology, is made so thin that there is little left to test, every decision moved to code that is easy to test. An adapter translates between its port's DTOs and the technology, and decides nothing: no business rules, no validation beyond what the technology requires, no choice of what to write.

Each port has at least two adapters: the real one, and a fake for tests (an in-memory store, a fixed clock, ids counting up) that records what it was asked. The tests of the rest of the application use the fakes, never mocks of the technology's library.

**Contract tests** keep the fake honest: one test suite describes what the port promises, and runs against both the real adapter (with the real technology, or a local instance of it) and the fake, so a fake drifting from the real adapter fails its suite.

A second real adapter needing more than the port gives (an asynchronous store, a file picker) is the time to revisit the port's shape, not a reason to let its technology leak through.

## Use cases

A use case is one thing the application does for an actor, from start to end. Each is its own unit at the application level, a module in a language with modules (TypeScript), a class in one with classes (C#), exporting it and its DTOs.

**One per intent.** An actor is a user, but also another system calling the application, a schedule (a nightly import) or the application itself (loading the workspace at startup): each thing any of them does is a use case. A use case is one intent, not one button or one field: several buttons may start the same use case, and a form of thirty fields edits through one _update settings_ use case taking a partial change, not thirty. A use case branching on a "mode" into unrelated things is two; one only wrapping a setter is probably part of another.

**It orchestrates.** Its steps: check the input, load what it needs through ports, let the domain apply its rules, keep the result through ports, return the outcome. It holds the application logic (the order of the steps, which ports to use, what to do on each failure), never a business rule, which it asks the domain for: a use case reads like the description of its action, the domain holding the hard parts. In an application with a database, the use case is also the transaction: everything it changes is kept, or nothing.

**Its input and output are its own.** The DTOs passed to it and returned by it are defined in its module ([Data across boundaries](#data-across-boundaries)). Its outcome names the expected failures, so the caller has to handle each: a union or result type, or, in a language where exceptions are idiomatic for this, specific exception types documented on the use case. An unexpected failure, a bug, stays an exception, caught and reported at the top.

**Named after the action**, a verb and a noun in the domain's words (`ImportDocumentFile`, `RenameDocument`), so the folder of use cases says what the application does.

**It calls no other use case.** Each use case is a unit with its own input, outcome and transaction; one calling another couples them, the outer one having to translate the inner one's outcome. What two use cases share is a [shared step](#shared-steps).

**Commands and queries.** A use case either changes state (a command, returning little more than its outcome) or returns data (a query, changing nothing), not both. A query returns a read model: the data one screen or one caller needs, shaped for it (a list's rows, a report). When the state is already in memory, as in a client app, a query is often a pure function from that state to its read model, which the UI calls while drawing; it needs no port, but it is still the application's, with its own output type.

**A flow waiting for the user** is split at the question. Opening a file whose document already exists asks before overwriting it: the first use case reads and checks the file, and returns either the outcome or the question, with an opaque value standing for the pending import (one the UI can hold and give back, but not look into); confirming is a second use case, taking that value. The UI holds the pending value while its dialog shows; every decision stays in the use cases.

**State in a long-lived client app.** On a server, a use case loads the state it needs, changes it and keeps it, on every request. In a client app (browser, desktop, mobile), the state stays in memory between actions, and a command is a transition from the current state and its input to the next state, its outcome and the effects to run (save what changed, send a request). The reducer of the Elm architecture or of Redux is one form of it: the transition pure, its effects run by a thin shell. Either shape works; an application picks one and documents it.

**No interface by default.** A use case's public function or class is already its entry point; an interface in front of it is worth having only when the UI's tests need a fake use case, or there are several implementations.

### Example

Importing a document from a file, in TypeScript. In C#, the same is a class `ImportDocumentFile` taking its ports in its constructor, whose `Execute(ImportDocumentFileInput)` returns an `ImportDocumentFileResult`.

```ts
// documents/useCases/importDocumentFile.ts

export interface ImportDocumentFileInput {
  file: ChosenFile
}

export type ImportDocumentFileResult =
  | { kind: 'imported'; document: DocumentSummary }
  | { kind: 'needsConfirmation'; overwrites: DocumentSummary; pending: PendingImport }
  | { kind: 'rejected'; reason: 'tooLarge' | 'notADocument' }

export async function importDocumentFile(
  ports: { files: DocumentFileAccess; documents: DocumentAccess },
  input: ImportDocumentFileInput,
): Promise<ImportDocumentFileResult> {
  const read = await ports.files.read(input.file, MAX_DOCUMENT_SIZE) // a port
  if (!read.ok) return { kind: 'rejected', reason: read.reason }
  const document = parseDocument(read.text) // the domain
  if (document === null) return { kind: 'rejected', reason: 'notADocument' }
  const existing = await loadDocument(ports.documents, document.id) // a shared step
  if (existing !== null) {
    const pending = pendingImport(document)
    return { kind: 'needsConfirmation', overwrites: summaryOf(existing), pending }
  }
  await saveDocument(ports.documents, document) // a shared step
  return { kind: 'imported', document: summaryOf(document) }
}
```

`confirmImport(ports, pending)` is the second use case. The tests of both give them fake ports, and check the outcome and what the fakes were asked; none needs a UI.

## Shared steps

A shared step (also: a sub use case) is a part of a use case extracted into its own module, so that several use cases can use it without repeating it: loading and checking a stored document, saving one with its backup. Only use cases call it: never the UI, and it calls no use case.

Before extracting one, check where the shared logic belongs:

- **A business rule goes to the domain**, not to a shared step; most logic repeated across use cases turns out to be one.
- **Extract only the same knowledge**: steps that change for the same reason. Two use cases whose code only looks alike today, and will change for different reasons, are better left with their own copy: a step shared by accident couples them, so a change for one breaks the other, the very problem this architecture is meant to avoid. Duplication is cheaper than the wrong abstraction; when unsure, wait for the third repetition.

## Data across boundaries

A DTO (data transfer object) is plain data, without behavior, carried across a boundary: between the UI and a use case, or a use case and a port. Its type belongs to the side defining the contract: a use case's DTOs to the use case, in its module (a shape several use cases return, like a document's summary, in a module beside them), a port's to the port.

- **A use case's input is always its own DTO.** It is cheap, and keeps the caller from building, or even knowing, the domain's entities.
- **A port's DTOs are always its own**, as [above](#ports).
- **A use case's output is its own type, never an entity the caller could change or call rules on.** The aim is that the caller changes nothing but through a use case, and that the domain can change without breaking its callers. That takes a separate DTO, and the mapping to it, when:
  - the entity is mutable or has behavior (most classes; an ORM's entities, which also bring their lazy loading and change tracking);
  - the caller needs another shape: a read model (a list's rows, a page's plan, a report);
  - the output crosses a process boundary (an HTTP API, a message, a file), the DTO then being a published contract, with its versions.
- **Otherwise, own the name and defer the copy.** When the domain's data is immutable and the caller needs it as is, a DTO copying it field by field doubles every change (the entity, the DTO, the mapping, the UI) without removing the coupling, and a mapping is one more place to forget a field. The use case then exports its own type for it, an alias of the domain's read-only type (`type DocumentView = Readonly<Document>`), and the caller imports that type, never the domain's. The day they need to differ, the alias becomes a DTO with its mapping, in one place, and the callers don't change. (In C#, whose entities usually carry behavior, the previous case mostly applies.)

## UI

The UI interacts with the user, through the mouse, the keyboard, touch and the screen: it turns what the user does into calls to use cases, and shows their outcomes, success or failure.

In ports-and-adapters terms, the UI is a primary (driving) adapter, and the use cases' entry points are the application's primary ports. It is one primary adapter among possibly several (an HTTP API, a command line, a scheduled job, and the tests, which drive the use cases as the UI does), all using the same use cases.

The UI holds what is about the screen alone, its presentation state and logic: which panel is open, the focus and the scroll, the zoom, a field's half-typed text, a dialog waiting for an answer, how a value is formatted for display, animations. Any of it beyond the trivial is kept in plain functions beside the components (presenters, view models), tested without drawing anything, the components only wiring them to the screen.

The UI never calls the domain itself, nor a port or an adapter: what it shows comes from queries, and what it changes goes through commands.

### Business logic in the UI

The UI never holds a business rule, a decision of what is allowed, what changes or what is kept: it is the part hardest to test (it needs rendering, events, timing) and the one most often rewritten, so a rule kept there is the least tested and the first lost.

- **A rule may be repeated as a hint**, for immediate feedback: a field's limits, a disabled button. The use case still applies it, and its outcome wins.
- **Effects** (React's `useEffect`, a component's lifecycle hooks, observers) keep the UI in step with what is outside it: a subscription, a timer, the page. An effect may _start_ a use case (save after a change, load once shown): the effect says when, the use case what. An effect computing state from other state, or carrying out an action's steps, is application logic in the wrong place; React's own guidance agrees, such state being derived while rendering, and an action's steps belonging in its event handler.
- **A flow waiting for the user** keeps the waiting in the UI and the decisions in the use cases ([above](#use-cases)).
- **Logic in the UI is fine** for a feature that is only presentation (a theme, an arrangement of panels), a prototype meant to be thrown away, or a screen with no rules. The test: if it deserves a test that draws nothing, it does not belong in a component.

## Composition root

One place, where the application starts (`main.ts`, `Program.cs`), creates the adapters, hands them to the use cases, and starts the UI with the use cases. It is the only code knowing which adapter implements each port, and the only one importing adapters. Tests have their own, with fakes.

In C#, it registers the ports, adapters and use cases in the dependency injection container. In TypeScript, no container is needed: it binds each use case to its ports (`(input) => importDocumentFile(ports, input)`) and gives them to the UI (as props, or through a context).

## Modules: features across, layers inside

The parts above are layers. In an application with several features, group by feature first and by layer inside each, so that a feature can be understood, changed, replaced or removed as one unit:

```
documents/   domain/  useCases/  ports/  adapters/  ui/
billing/     domain/  useCases/  ports/  adapters/  ui/
shared/      what several features use: generic values (dates, money), the clock's port…
```

The other features reach one only through its entry point (its public use cases and their DTOs), never its insides; what several share moves down into a shared module, which knows none of them. A small application may keep the layers alone, and split by feature once a layer holds several unrelated things.

## Errors

- An **expected failure** (not found, invalid input, a conflict, storage full) is part of the outcome of the port or use case where it happens, named in the application's words.
- An **adapter** turns the technology's errors into its port's failures, and throws for none it expected.
- A **use case** decides what each failure means for its action: retry, ignore, or return it.
- The **UI** turns an outcome's failure into a message: a use case returns no text meant for the user, so the wording, and its language, stay in the UI.
- An **unexpected failure** (a bug) is an exception, caught at the top (an error boundary, a global handler) and reported, the user offered a way out (reload, save their work).

## Keeping the rules

A rule nothing checks decays. An automated test or tool, run in CI, checks:

- the dependency rule (in TypeScript, a test over the imports, `dependency-cruiser` or `eslint-plugin-boundaries`; in C#, `NetArchTest` or `ArchUnitNET`, or one project per layer, whose references the compiler checks);
- that the outside world (storage, network, clock, randomness, the page) is reached from adapters only, by looking for its APIs in the code outside them;
- that there is no import cycle.

## Testing

| Part      | How                                                                           | How many                     |
| --------- | ----------------------------------------------------------------------------- | ---------------------------- |
| Domain    | Unit tests; property tests for calculations                                   | Most                         |
| Use cases | With fake ports: the outcome, and what the ports were asked                   | One per path of each         |
| Adapters  | Contract tests with the real technology, the same suite run against the fake  | One suite per port           |
| UI        | Its presentation logic as unit tests; its components for their structure only | Few                          |
| The whole | End-to-end, through the real UI and adapters                                  | A handful, on the main paths |

## When it pays, and when not

The parts cost files, types, and a hop between them to follow one action. The cost is small in a functional style (a function and a type) and larger in a class-based one (a class, an interface, a DTO, a registration), so:

- no interface with one implementation and no fake;
- no DTO identical to an entity, but at a process boundary;
- no layer a feature has nothing for (a feature without rules needs no domain module).

It pays most in an application whose rules outlive its technologies, with many integrations, several clients or a long life; least in a prototype, a script, or an application without rules of its own (a thin screen over a database whose rules are its schema). There, a lighter version is a documented adjustment, not a failure of the architecture.

## Terms

| Term              | Meaning                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| Port              | An interface the application owns: for something it needs (driven), or for what it offers (driving, its use cases) |
| Adapter           | A port implemented with a technology (driven), or a technology calling the use cases (driving: the UI, an API)     |
| Primary, driving  | The side calling the application: the UI, an API, the tests                                                        |
| Secondary, driven | The side the application calls: storage, the network, the clock                                                    |
| Use case          | One thing the application does for an actor, from start to end                                                     |
| Shared step       | A part of several use cases, in its own module                                                                     |
| Entity            | Domain data with a lasting identity                                                                                |
| Value             | Domain data without identity, equal when its data is                                                               |
| DTO               | Plain data carried across a boundary                                                                               |
| Read model        | The data one caller needs, shaped for it                                                                           |
| Humble object     | Code hard to test, made so thin there is little left to test                                                       |
| Fake              | A working adapter for tests, in memory                                                                             |
| Contract test     | One test suite run against every adapter of a port                                                                 |
| Composition root  | The one place picking the adapters and wiring the application                                                      |

## Further reading

- Alistair Cockburn, _Hexagonal Architecture_ (2005): ports and adapters, the driving and driven sides.
- Robert C. Martin, _Clean Architecture_ (2017): the dependency rule, use cases as interactors.
- Gary Bernhardt, _Functional Core, Imperative Shell_ and _Boundaries_ (2012): the pure domain.
- Gerard Meszaros, _xUnit Test Patterns_ (2007): the humble object.
- Sandi Metz, _The Wrong Abstraction_ (2016): when not to share code.
- Jimmy Bogard, _Vertical Slice Architecture_ (2018): grouping by feature.
- The React documentation, _You Might Not Need an Effect_: effects for synchronizing, not for logic.
