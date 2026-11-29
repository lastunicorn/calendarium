import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './index.css'

import App from './App.tsx'
import { appUseCases } from './appUseCases'
import { BROWSER_PORTS } from './ports'
import { AppErrorBoundary } from './ui/components/AppErrorBoundary'
import { PortsContext } from './ui/ports'
import { UseCasesContext } from './ui/useCases'

/**
 * The composition root: the app runs on the browser's ports, its use cases bound to them once,
 * here, outside rendering, so the workspace is loaded (and the data of 3 to 5 migrated) once, not
 * once per StrictMode render. New ids are made, and the clock read for a command, only in the use
 * cases, which event handlers run, never in a render or a state updater, which StrictMode runs
 * twice. The ports themselves are still given to what isn't a use case yet.
 */
const useCases = appUseCases(BROWSER_PORTS)

// oxlint-disable-next-line typescript/no-non-null-assertion -- index.html has the root element
createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<PortsContext value={BROWSER_PORTS}>
			<UseCasesContext value={useCases}>
				<AppErrorBoundary>
					<App />
				</AppErrorBoundary>
			</UseCasesContext>
		</PortsContext>
	</StrictMode>,
)
