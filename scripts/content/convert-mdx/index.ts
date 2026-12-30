import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";

import { log } from "@acdh-oeaw/lib";

import {
	collections,
	convertEntry,
	jsonCollections,
	serializeEntry,
	validateEntry,
} from "#/scripts/content/convert-mdx/convert-entry.ts";
import { type GitTree, createGitTree, git } from "#/scripts/content/convert-mdx/git-tree.ts";
import { type MediaFiles, createMediaFiles } from "#/scripts/content/convert-mdx/media-files.ts";

/**
 * Converts what a branch from before the migration to `@acdh-oeaw/cms` changes in the content, i.e. mdx files, and
 * writes it to the working directory. See `readme.md`.
 *
 * Temporary: remove this folder once there are no more pull requests with mdx files.
 */

interface Entry {
	collection: string;
	id: string;
}

/** The last commit which had content as mdx, i.e. the one before all content was converted. */
function getLastMdxCommit(): string {
	const commit = git("log", "-1", "--diff-filter=D", "--format=%H", "--", "content/en/legal-notice/index.mdx")
		.toString()
		.trim();

	if (commit === "") {
		throw new Error("The current branch does not have the converted content.");
	}

	return git("rev-parse", `${commit}^`).toString().trim();
}

/** What the branch would look like if it had been merged before all content was converted. */
function mergeBranch(base: string, branch: string): string {
	try {
		return git("merge-tree", "--write-tree", "--no-messages", base, branch).toString().trim();
	} catch (error) {
		const output = String((error as { stdout?: Buffer }).stdout ?? "");

		throw new Error(`Failed to merge "${branch}" with the last commit which had mdx files.\n${output}`, {
			cause: error,
		});
	}
}

function getEntry(path: string): Entry | null {
	for (const [collection, { path: directory }] of Object.entries(collections)) {
		if (collection !== "media" && path.startsWith(`${directory}/`)) {
			const [name] = path.slice(directory.length + 1).split("/");
			return { collection, id: jsonCollections.includes(collection) ? name!.replace(/\.json$/, "") : name! };
		}
	}

	return null;
}

function hasEntry(tree: GitTree, { collection, id }: Entry): boolean {
	const path = `${collections[collection]!.path}/${id}`;
	return tree.has(jsonCollections.includes(collection) ? `${path}.json` : `${path}/index.mdx`);
}

/** Applies the changes of the branch to an entry which was changed since all content was converted. */
async function mergeEntry(
	path: string,
	base: string,
	converted: string,
): Promise<{ hasConflicts: boolean; text: string }> {
	const directory = await mkdtemp(join(tmpdir(), "convert-mdx-"));

	try {
		await writeFile(join(directory, "base"), base);
		await writeFile(join(directory, "branch"), converted);

		try {
			const text = git("merge-file", "-p", path, join(directory, "base"), join(directory, "branch")).toString();
			return { hasConflicts: false, text };
		} catch (error) {
			/** The exit code is the number of conflicts, or negative for errors. */
			const { status, stdout } = error as { status?: number; stdout?: Buffer };

			if (status == null || status > 127 || stdout == null) {
				throw error;
			}

			return { hasConflicts: true, text: stdout.toString() };
		}
	} finally {
		await rm(directory, { recursive: true });
	}
}

async function main(): Promise<void> {
	const { positionals, values } = parseArgs({
		allowPositionals: true,
		options: { "dry-run": { type: "boolean", default: false } },
	});
	const [branch] = positionals;
	const isDryRun = values["dry-run"];

	if (branch == null) {
		throw new Error("Usage: pnpm run content:convert-mdx <branch> [--dry-run]");
	}

	if (!isDryRun && git("status", "--porcelain", "--", "content", "public/assets").length > 0) {
		throw new Error("There are uncommitted changes to the content.");
	}

	const baseCommit = getLastMdxCommit();
	const mergedTree = mergeBranch(baseCommit, branch);

	const base = createGitTree(baseCommit);
	const tree = createGitTree(mergedTree);

	const media = createMediaFiles(tree, base);
	const baseMedia = createMediaFiles(base, base);

	const entries = new Map<string, Entry>();
	const files: Array<string> = [];
	const otherFiles: Array<string> = [];
	let errors = 0;

	function logError(message: string): void {
		errors++;
		log.error(message);
	}

	const changes = git("diff", "--name-only", "--no-renames", "-z", baseCommit, mergedTree).toString().split("\0");

	for (const path of changes.filter((path) => path !== "")) {
		const entry = getEntry(path);

		if (entry != null) {
			entries.set(`${entry.collection}/${entry.id}`, entry);
		} else if (path.startsWith("public/assets/content/")) {
			files.push(path);
		} else {
			otherFiles.push(path);
		}
	}

	function convertAll(tree: GitTree, media: MediaFiles, onIssue: (message: string) => void) {
		return new Map(
			Array.from(entries)
				.filter(([, entry]) => hasEntry(tree, entry))
				.map(([name, entry]) => [
					name,
					convertEntry({
						...entry,
						media,
						tree,
						onIssue(message) {
							onIssue(`${name}: ${message}`);
						},
					}),
				]),
		);
	}

	const converted = convertAll(tree, media, (message) => {
		if (message.includes(": note: ")) {
			log.warn(message);
		} else {
			logError(message);
		}
	});
	/** Issues are not reported, because the published version was converted already. */
	const published = convertAll(base, baseMedia, () => undefined);

	const alts = media.resolveAlts();
	baseMedia.resolveAlts();

	for (const [name, { collection, id }] of entries) {
		const directory = `${collections[collection]!.path}/${id}`;
		const path = `${directory}/index.json`;
		const data = converted.get(name);

		if (data == null) {
			log.info(`Deleted ${name}`);

			if (!isDryRun) {
				await rm(directory, { recursive: true, force: true });
			}

			continue;
		}

		for (const issue of validateEntry(collection, data)) {
			logError(`${name}: ${issue}`);
		}

		const publishedData = published.get(name);
		let text = serializeEntry(collection, data);

		if (existsSync(path)) {
			if (publishedData == null) {
				if ((await readFile(path, "utf-8")) === text) {
					log.info(`Unchanged ${name}`);
					continue;
				}

				logError(`${name}: was also added on the current branch, and is overwritten`);
			} else {
				const result = await mergeEntry(path, serializeEntry(collection, publishedData), text);
				text = result.text;

				if (result.hasConflicts) {
					logError(`${name}: has conflicts, which are marked in ${path}`);
				}
			}
		} else if (publishedData != null) {
			logError(`${name}: was deleted on the current branch, and is added again`);
		}

		log.info(`${publishedData == null ? "Added" : "Changed"} ${name}`);

		if (!isDryRun) {
			await mkdir(dirname(path), { recursive: true });
			await writeFile(path, text);
		}
	}

	if (!isDryRun) {
		await media.write(alts);
	}

	const unusedFiles = files.filter((path) => tree.has(path) && !media.isUsed(path));

	if (unusedFiles.length > 0) {
		log.warn(`Not added, because nothing uses these files:\n${unusedFiles.map((path) => `- ${path}`).join("\n")}`);
	}

	if (otherFiles.length > 0) {
		const list = otherFiles.slice(0, 20).map((path) => `- ${path}`);
		const count = otherFiles.length - list.length;

		logError(
			`These changes are not converted, and need to be made by hand:\n${list.join("\n")}${count > 0 ? `\n- and ${String(count)} more` : ""}`,
		);
	}

	if (errors > 0) {
		throw new Error(`Converted "${branch}" with ${String(errors)} errors.`);
	}

	log.success(`Converted "${branch}".`);
}

main().catch((error: unknown) => {
	log.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
