import { useEffect, useRef, useState } from 'react'

import { withSectionToggled, type SectionId, type Theme } from '../preferences/Preferences'
import { loadPreferences, savePreferences } from '../preferences/storage'
import type { PreviewZoom } from '../preferences/zoom'
import { usePorts } from './ports'

/** The viewer's preferences: loaded from and saved through their port, apart from the workspace. */
export function usePreferences() {
	const { preferences: kept } = usePorts()
	const [preferences, setPreferences] = useState(() => loadPreferences(kept))
	// Saved only after a change, so merely opening the app writes nothing.
	const saved = useRef(preferences)

	useEffect(() => {
		if (preferences === saved.current) return
		saved.current = preferences
		savePreferences(kept, preferences)
	}, [preferences, kept])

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
