import { BROWSER_ENVIRONMENT, type EnvironmentAccess } from './EnvironmentAccess'
import { BROWSER_IDS, type IdAccess } from './IdAccess'
import { BROWSER_PREFERENCES, type PreferencesAccess } from './PreferencesAccess'
import { BROWSER_PRINTER, type PrinterAccess } from './PrinterAccess'
import { BROWSER_PROJECT_FILES, type ProjectFileAccess } from './ProjectFileAccess'
import { BROWSER_WORKSPACE, type WorkspaceAccess } from './WorkspaceAccess'

/** Every external resource the app reaches, each through the port of what it needs. */
export interface Ports {
	workspace: WorkspaceAccess
	preferences: PreferencesAccess
	environment: EnvironmentAccess
	ids: IdAccess
	projectFiles: ProjectFileAccess
	printer: PrinterAccess
}

/** The browser's adapters: what the app runs on. */
export const BROWSER_PORTS: Ports = {
	workspace: BROWSER_WORKSPACE,
	preferences: BROWSER_PREFERENCES,
	environment: BROWSER_ENVIRONMENT,
	ids: BROWSER_IDS,
	projectFiles: BROWSER_PROJECT_FILES,
	printer: BROWSER_PRINTER,
}
