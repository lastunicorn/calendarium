import { createContext, useContext } from 'react'

import type { WorkspaceUseCases } from '../workspace/useCases'

/** What the app does, each context's use cases bound to the ports by the composition root. */
export interface AppUseCases {
	workspace: WorkspaceUseCases
}

/**
 * The app's use cases: `main.tsx` gives them, bound to the browser's ports (`appUseCases`), a test
 * its own. None by default, so a render without them fails at once rather than reaching the
 * browser.
 */
export const UseCasesContext = createContext<AppUseCases | null>(null)

/** The app's use cases, which a `UseCasesContext` around the app must give. */
export function useUseCases(): AppUseCases {
	const useCases = useContext(UseCasesContext)
	if (useCases === null) {
		throw new Error(
			'No use cases given: render the app inside a UseCasesContext, as main.tsx does',
		)
	}
	return useCases
}
