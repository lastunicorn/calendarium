import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'

import './index.css'

import App from './App.tsx'
import { appUseCases } from './appUseCases'
import { BROWSER_PORTS } from './ports'
import { AppErrorBoundary } from './ui/components/AppErrorBoundary'
import { UseCasesContext } from './ui/useCases'

/**
 * The composition root: the app runs on the browser's ports, its use cases bound to them once,
 * here, outside rendering, so the workspace is loaded (and the data of 3 to 5 migrated) once, not
 * once per StrictMode render. New ids are made, and the clock read for a command, only in the use
 * cases, which event handlers run, never in a render or a state updater, which StrictMode runs
 * twice. The UI never sees a port: it gets the use cases alone.
 *
 * Making them loads the workspace, outside the error boundary, which only a bug can make throw (the
 * ports never do): the app can't start then, and the boundary shows the error alone, offering to
 * reload, rather than a blank page.
 */
function startApp(): ReactNode {
	try {
		const useCases = appUseCases(BROWSER_PORTS)
		return (
			<UseCasesContext value={useCases}>
				<AppErrorBoundary>
					<App />
				</AppErrorBoundary>
			</UseCasesContext>
		)
	} catch (error) {
		console.error('Calendarium failed to start:', error)
		return <AppErrorBoundary error={error} />
	}
}

const app = startApp()

// oxlint-disable-next-line typescript/no-non-null-assertion -- index.html has the root element
createRoot(document.getElementById('root')!).render(<StrictMode>{app}</StrictMode>)
