import { existsSync } from "node:fs";
import { glob, readFile } from "node:fs/promises";
import { basename, dirname } from "node:path";

import { log } from "@acdh-oeaw/lib";

import { config } from "#/lib/cms/config.ts";
import {
	type EntryTransformer,
	type MediaFile,
	createEntryTransformer,
} from "#/lib/content/entries/create-entry-transformer.ts";
import { entryTransforms } from "#/lib/content/entries/transform-entry.ts";
import { collectUrls } from "#/scripts/content/collect-urls.ts";

/**
 * Checks links in content for urls which cannot work on this site:
 *
 * - Relative paths (e.g. `../some-page/index.html`), which resolve against the current page url, and urls without a
 *   scheme (e.g. `www.example.org`), which do so too. Links to other resources should use internal links (or
 *   `#heading-id` for headings in the same document).
 * - Paths into a wordpress upload folder (`wp-content/`) without an origin, usually left over when content is copied from
 *   another website. Files should be uploaded to the media library.
 * - Paths to local assets (`/assets/...`) which do not exist.
 * - Links to a heading (`#heading-id`), in the same or another document, which does not exist.
 * - Internal links to a document which does not exist.
 *
 * References to entries which do not exist, e.g. to people or images, are reported by `lint:content:check`.
 */

type CollectionName = keyof typeof entryTransforms;

/** Links to other entries are stored as `entry:<collection>/<id>#<heading-id>`. */
const entryLinkPattern = /^entry:(?<collection>[^/]+)\/(?<id>[^/#]+)(?:#(?<anchor>.+))?$/;

/** Absolute urls with a scheme (`https:`, `mailto:`, ...), root-relative paths, and in-page links. */
const allowedPattern = /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i;

const assetsPrefix = "/assets/";
const publicDirectory = "public";

function check(url: string): string | null {
	if (!allowedPattern.test(url)) {
		return "relative url, use an internal link, a `#heading-id`, or an absolute url";
	}

	if (url.startsWith("/") && url.includes("/wp-content/")) {
		return "wordpress upload path, upload the file to the media library, or use an absolute url";
	}

	if (url.startsWith(assetsPrefix) && !existsSync(`${publicDirectory}${decode(url.replace(/[?#].*$/, ""))}`)) {
		return "file does not exist";
	}

	return null;
}

function decode(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

async function readJson(path: string): Promise<unknown> {
	return JSON.parse(await readFile(path, { encoding: "utf-8" })) as unknown;
}

const transformer: EntryTransformer = createEntryTransformer({
	async getMediaFile(id) {
		return (await readJson(`${config.collections.media.path}/${id}/index.json`)) as MediaFile;
	},
});

/** Collects element ids from the same data which is used when rendering content. */
function collectIds(value: unknown, ids = new Set<string>()): Set<string> {
	if (Array.isArray(value)) {
		for (const item of value) {
			collectIds(item, ids);
		}
	} else if (value != null && typeof value === "object") {
		for (const [key, item] of Object.entries(value)) {
			if (key === "id" && typeof item === "string") {
				ids.add(item);
			} else {
				collectIds(item, ids);
			}
		}
	}

	return ids;
}

interface Issue {
	path: string;
	url: string;
	reason: string;
}

interface AnchorReference {
	path: string;
	url: string;
	/** Path of the document which should contain the anchor. */
	target: string;
	anchor: string;
}

async function main(): Promise<void> {
	const issues: Array<Issue> = [];
	const references: Array<AnchorReference> = [];
	const documents = new Map<string, { id: string; name: CollectionName }>();
	const paths = [];

	for (const name of Object.keys(entryTransforms) as Array<CollectionName>) {
		for await (const path of glob(`${config.collections[name].path}/*/index.json`)) {
			documents.set(path, { id: basename(dirname(path)), name });
			paths.push(path);
		}
	}

	for (const { path } of Object.values(config.singletons)) {
		paths.push(`${path}/index.json`);
	}

	for (const path of paths) {
		for (const url of new Set(collectUrls(await readJson(path)))) {
			const match = entryLinkPattern.exec(url);

			if (match?.groups != null) {
				const { anchor = "", collection, id } = match.groups;

				if (Object.hasOwn(entryTransforms, collection!)) {
					const target = `${config.collections[collection as CollectionName].path}/${id!}/index.json`;
					references.push({ path, url, target, anchor: decode(anchor) });
				}

				continue;
			}

			const reason = check(url);

			if (reason != null) {
				issues.push({ path, url, reason });
			} else if (url.startsWith("#") && url.length > 1) {
				references.push({ path, url, target: path, anchor: decode(url.slice(1)) });
			}
		}
	}

	/** Only documents which are actually linked to with an anchor need to be transformed. */
	const idsByDocument = new Map<string, Set<string>>();

	for (const { anchor, path, target, url } of references) {
		const document = documents.get(target);

		if (document == null) {
			issues.push({ path, url, reason: "link to a document which does not exist" });
			continue;
		}

		if (anchor === "") {
			continue;
		}

		if (!idsByDocument.has(target)) {
			const { id, name } = document;
			idsByDocument.set(target, collectIds(await entryTransforms[name](id, await readJson(target), transformer)));
		}

		if (!idsByDocument.get(target)!.has(anchor)) {
			issues.push({ path, url, reason: `link to a heading which does not exist: \`#${anchor}\`` });
		}
	}

	issues.sort((a, b) => a.path.localeCompare(b.path));

	for (const issue of issues) {
		log.error(`${issue.path}: \`${issue.url}\`: ${issue.reason}.`);
	}

	if (issues.length > 0) {
		log.error(`Found ${String(issues.length)} invalid link(s).`);
		process.exitCode = 1;
	} else {
		log.success("No invalid links found.");
	}
}

main().catch((error: unknown) => {
	log.error("Failed to check links.\n", error);
	process.exitCode = 1;
});
