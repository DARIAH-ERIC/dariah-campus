import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { glob, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { log } from "@acdh-oeaw/lib";

import { type ContentSnapshot, contentSnapshotFilePath } from "#/lib/cms/content-snapshot.ts";

function git(...args: Array<string>): Promise<string> {
	return new Promise((resolve, reject) => {
		execFile("git", args, { maxBuffer: 64 * 1024 * 1024 }, (error, stdout) => {
			if (error != null) {
				reject(new Error(`Failed to run "git ${args.join(" ")}".`, { cause: error }));
			} else {
				resolve(stdout);
			}
		});
	});
}

/** The files of the commit which is being built, in the format of github's api. */
async function getTree(): Promise<ContentSnapshot["tree"]> {
	try {
		const [revision, sha, files] = await Promise.all([
			git("rev-parse", "HEAD"),
			git("rev-parse", "HEAD^{tree}"),
			/** Without sizes, which git would have to download in partial clones. */
			git("ls-tree", "-r", "-z", "HEAD"),
		]);

		const tree = files
			.split("\0")
			.filter((line) => line !== "")
			.map((line) => {
				const [info, path] = line.split("\t") as [string, string];
				const [, type, sha] = info.split(" ") as [string, string, string];

				return { path, type, sha };
			});

		return { revision: revision.trim(), data: { sha: sha.trim(), truncated: false, tree } };
	} catch (error) {
		log.warn("Failed to read the git tree, so the cms has to request it from github.\n", error);

		return undefined;
	}
}

async function getBlobs(): Promise<ContentSnapshot["blobs"]> {
	const blobs: ContentSnapshot["blobs"] = {};

	for await (const path of glob("content/**/index.json")) {
		const content = await readFile(path);
		const sha = createHash("sha1")
			.update(`blob ${String(content.byteLength)}\0`)
			.update(content)
			.digest("hex");

		blobs[sha] = content.toString("utf-8");
	}

	return blobs;
}

/**
 * Saves the content the site is built with, so that the cms only needs to request from github what has changed since,
 * instead of all entries whenever a server is started. See `lib/cms/content-snapshot.ts`.
 */
export async function createContentSnapshot(): Promise<void> {
	const [tree, blobs] = await Promise.all([getTree(), getBlobs()]);

	await writeFile(
		join(process.cwd(), contentSnapshotFilePath),
		JSON.stringify({ tree, blobs } satisfies ContentSnapshot),
	);
}
