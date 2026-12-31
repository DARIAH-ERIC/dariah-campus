import { copyFile, link, mkdir, readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";

const sourceDirectory = join(process.cwd(), "content", "media");
const targetDirectory = join(process.cwd(), "public", "media");

async function getDirectories(directory: string): Promise<Array<string>> {
	const entries = await readdir(directory, { withFileTypes: true });

	return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

async function publishFile(source: string, target: string): Promise<void> {
	const [sourceStats, targetStats] = await Promise.all([stat(source), stat(target).catch(() => null)]);

	if (targetStats?.ino === sourceStats.ino && targetStats.dev === sourceStats.dev) {
		return;
	}

	await rm(target, { force: true });

	try {
		await link(source, target);
	} catch {
		/** Not supported by all file systems. */
		await copyFile(source, target);
	}
}

/**
 * Makes files in the media library available as static files, so that these don't have to be read from the repository
 * on request. Files which are uploaded after the site was built are served by `app/(api)/media/[...path]/route.ts`.
 *
 * Creates hard links, because the media library is large.
 */
export async function publishMediaFiles(): Promise<void> {
	await mkdir(targetDirectory, { recursive: true });

	const ids = new Set(await getDirectories(sourceDirectory));

	for (const id of await getDirectories(targetDirectory)) {
		if (!ids.has(id)) {
			await rm(join(targetDirectory, id), { recursive: true });
		}
	}

	for (const id of ids) {
		const files = (await readdir(join(sourceDirectory, id))).filter((name) => name !== "index.json");
		const directory = join(targetDirectory, id);

		await mkdir(directory, { recursive: true });

		for (const name of await readdir(directory)) {
			if (!files.includes(name)) {
				await rm(join(directory, name));
			}
		}

		for (const name of files) {
			await publishFile(join(sourceDirectory, id, name), join(directory, name));
		}
	}
}
