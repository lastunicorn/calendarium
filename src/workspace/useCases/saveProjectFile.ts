import type { Ports } from '../../ports'
import type { Project } from '../Project'
import { projectFile } from '../projectFile'

/** Saves `project` to a file, pretty-printed and named after it (`projectFile`), for the user to keep. */
export function saveProjectFile(
	{ projectFiles }: Pick<Ports, 'projectFiles'>,
	project: Project,
): void {
	const { fileName, text } = projectFile(project)
	projectFiles.save(fileName, text)
}
