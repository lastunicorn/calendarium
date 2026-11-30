import { useEffect, useRef, useState } from 'react'

import { withSectionToggled, type SectionId, type Theme } from '../preferences/Preferences'
import type { PreviewZoom } from '../preferences/zoom'
import { useUseCases } from './useCases'

/**
 * The viewer's preferences, held here as presentation state: loaded and saved through their use
 * cases, apart from the workspace.
 */
export function usePreferences() {
	const { preferences: useCases } = useUseCases()
	const [preferences, setPreferences] = useState(useCases.loadPreferences)
	// Saved only after a change, so merely opening the app writes nothing.
	const saved = useRef(preferences)

	useEffect(() => {
		if (preferences === saved.current) return
		saved.current = preferences
		useCases.savePreferences(preferences)
	}, [preferences, useCases])

	function resizeSidebar(sidebarWidth: number) {
		setPreferences((current) => ({ ...current, sidebarWidth }))
	}

	function toggleSection(id: SectionId) {
		setPreferences((current) => withSectionToggled(current, id))
	}

	function zoomPreview(previewZoom: PreviewZoom) {
		setPreferences((current) => ({ ...current, previewZoom }))
	}

	function changeTheme(theme: Theme) {
		setPreferences((current) => ({ ...current, theme }))
	}

	return { preferences, resizeSidebar, toggleSection, zoomPreview, changeTheme }
}
