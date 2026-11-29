# My Desired Architecture 

This document describes the architecture of a software application as I find is most desirable.
For each application, small adjustments may be desirable, but the reason for those changes should be explained and documented.

## Ports

Also called secondary ports.

Each resource or functionality that is delegated to an external process should be accessed through a port (an interface) and its default implementation (the adapter).
These type of resources should be considered from the point of view of the application (the domain) not the actual external resource that is accessed. For example two different resources like application settings and application workspace in a web client-side application may both use the browser's local storage, but they should be modeled as two differnt ports. If, in the future, one of them has a reason to be implemented using another technology, this is a good enough reason to be implemented as a different port.

A Port contains an interface with methods and DTOs used for transfering data between the called and the Port. In this way the Port remain independent on any other component from the application.

An adapter should be a humble object.

## Use Cases
For each action a user may perform in the application, there should be an entity (depending of the programming language it may be a class like in C# or a module like in TypeScript) at the business level, that handles the logic of that action: steps to be executed, domain entities and ports to be used, response or errors to be returned.

Question
- May there be reasons (for simplicity maybe) to handle business logic directly in the UI, like the effects in React? (Claude, please provide your opinion)

For the data transfered between the caller and the Use Case, use DTOs provided by the Use Case (same module where the Use Case is implemented).

## Sub Use Cases

Logic that was initially part of a Use Case, but, to avoid duplication, it is extractes in a separate module, to be used by multiple Use Cases.

## Domain

Pure Entities that contain data and logic acting on that data, but does not need to access any port.
These entities are used by the Use Cases in their steps, but they should not be used to return data to the caller (UI). DTOs should be created for that. The UI should not have access to triger logic from the Entities.

## UI

Also called primary port.

The UI is the one interracting with the user (mouse, keyboard, monitor), calls the needed use cases whenever the user performs an action and display the results, success or error, (usually on the monitor).
