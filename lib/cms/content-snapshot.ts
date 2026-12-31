import { readFile } from "node:fs/promises";
import { join } from "node:path";

import type { GitHubClient } from "@acdh-oeaw/cms/storage/github";

/** Created by `pnpm run content:build`, and deployed with the site, see `outputFileTracingIncludes`. */
export const contentSnapshotFilePath = ".content/snapshot.json";

/** Everything is identified by its git sha, so it is never outdated, only incomplete. */
export interface ContentSnapshot {
	/** All files of the commit the site was built from, as returned by github. */
	tree?: {
		revision: string;
		data: { sha: string; truncated: false; tree: Array<{ path: string; type: string; sha: string }> };
	};
	/** The text of all entries, by sha. */
	blobs: Record<string, string>;
}

export async function readContentSnapshot(): Promise<ContentSnapshot | undefined> {
	try {
		return JSON.parse(await readFile(join(process.cwd(), contentSnapshotFilePath), "utf-8")) as ContentSnapshot;
	} catch (error) {
		/** Only slower without it. */
		// oxlint-disable-next-line no-console
		console.warn("Failed to read the content snapshot, requesting all content from github.", error);

		return undefined;
	}
}

/** Answers requests for content which was deployed with the site from the snapshot, and sends all others to github. */
export function withContentSnapshot(
	client: GitHubClient,
	read: () => Promise<ContentSnapshot | undefined> = readContentSnapshot,
): GitHubClient {
	let snapshot: Promise<ContentSnapshot | undefined> | undefined;

	/** Only when content is needed, because the proxy uses the client as well, to check permissions. */
	function getSnapshot() {
		return (snapshot ??= read());
	}

	function getBlob(snapshot: ContentSnapshot | undefined, sha: string): string | undefined {
		return snapshot != null && Object.hasOwn(snapshot.blobs, sha) ? snapshot.blobs[sha] : undefined;
	}

	return {
		...client,

		async request<T>(params: Parameters<GitHubClient["request"]>[0]): Promise<T | undefined> {
			const { method = "GET", path, raw = false } = params;

			if (method === "GET") {
				const revision = /^\/git\/trees\/(?<sha>[0-9a-f]+)\?recursive=1$/.exec(path)?.groups?.sha;

				if (revision != null) {
					const tree = (await getSnapshot())?.tree;

					if (tree?.revision === revision) {
						return tree.data as T;
					}
				}

				const sha = raw === true ? /^\/git\/blobs\/(?<sha>[0-9a-f]+)$/.exec(path)?.groups?.sha : undefined;

				if (sha != null) {
					const text = getBlob(await getSnapshot(), sha);

					if (text != null) {
						return text as T;
					}
				}
			}

			return client.request<T>(params);
		},

		async readBlobs(shas) {
			const snapshot = await getSnapshot();
			const blobs = new Map<string, string>();
			const missing: Array<string> = [];

			for (const sha of shas) {
				const text = getBlob(snapshot, sha);

				if (text != null) {
					blobs.set(sha, text);
				} else {
					missing.push(sha);
				}
			}

			if (missing.length > 0) {
				for (const [sha, text] of await client.readBlobs(missing)) {
					blobs.set(sha, text);
				}
			}

			return blobs;
		},
	};
}
