import { existsSync } from "node:fs";
import { glob, readFile } from "node:fs/promises";

import { log } from "@acdh-oeaw/lib";
import { compile } from "@mdx-js/mdx";
import type { Root as HastRoot } from "hast";
import type { Node } from "mdast";
import { remark } from "remark";
import withFrontmatter from "remark-frontmatter";
import withGfm from "remark-gfm";
import withMdx from "remark-mdx";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";
import { VFile } from "vfile";
import * as YAML from "yaml";

import { createCustomHeadingIdsPlugin, createHeadingIdsPlugin } from "#/lib/content/mdx/rehype-plugins.ts";
import {
	createDragTheWordsPlugin,
	createFillInTheBlankPlugin,
	createFootnotesPlugin,
	createGitHubMarkdownPlugin,
	createTypographicQuotesPlugin,
} from "#/lib/content/mdx/remark-plugins.ts";
import { createRemarkRehypeOptions } from "#/lib/content/mdx/remark-rehype-options.ts";
import { defaultLocale, getIntlLanguage } from "#/lib/i18n/locales.ts";

/**
 * Checks links in content for urls which cannot work on this site:
 *
 * - Relative paths (e.g. `../some-page/index.html`), which resolve against the current page url, and paths into a
 *   wordpress upload folder (`wp-content/`) without an origin, usually left over when content is copied from another
 *   website. Links to other resources should use internal links (or `#heading-id` for headings in the same document),
 *   and files should be uploaded as downloads.
 * - Urls in frontmatter without a scheme (e.g. `www.example.org`), which also resolve as relative paths.
 * - Paths to local assets and downloads (`/assets/...`) which do not exist.
 * - Cms links with a missing url.
 * - Links to a heading (`#heading-id`), in the same or another document, which does not exist. Heading ids are generated
 *   with the same plugins as when rendering content.
 * - Internal links to a document which does not exist.
 */

const contentDirectory = "content/en";
const patterns = [`${contentDirectory}/**/*.mdx`];

/** Directories of collections which internal cms links can point to, by link discriminant. */
const collections: Record<string, string> = {
	curricula: "curricula",
	documentation: "documentation",
	"resources-events": "resources/events",
	"resources-external": "resources/external",
	"resources-hosted": "resources/hosted",
	"resources-pathfinders": "resources/pathfinders",
};

/** Absolute urls with a scheme (`https:`, `mailto:`, ...), root-relative paths, and in-page links. */
const allowed = /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i;

function check(url: string): string | null {
	if (!allowed.test(url)) {
		return "relative url, use an internal link, a `#heading-id`, or an absolute url";
	}

	if (url.startsWith("/") && url.includes("/wp-content/")) {
		return "wordpress upload path, upload the file as a download, or use an absolute url";
	}

	return null;
}

const assetsPrefix = "/assets/";
const publicDirectory = "public";

/** Frontmatter fields which hold urls. Social media links are checked separately, since email addresses have no scheme. */
const frontmatterUrlFields = new Set(["doi", "href", "url"]);

/** Urls in frontmatter must be absolute, or root-relative paths. */
function checkFrontmatterUrl(url: string): string | null {
	if (!/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(url)) {
		return "url without scheme, use an absolute url, e.g. `https://...`";
	}

	return null;
}

const assets = new Map<string, boolean>();

function checkAsset(url: string): string | null {
	if (!url.startsWith(assetsPrefix)) {
		return null;
	}

	const pathname = decode(url.replace(/[?#].*$/, ""));

	if (!assets.has(pathname)) {
		assets.set(pathname, existsSync(`${publicDirectory}${pathname}`));
	}

	return assets.get(pathname) === true ? null : "file does not exist";
}

/**
 * A document is everything displayed on one page: the `index.mdx` of a collection entry, and any additional mdx files
 * in its directory (e.g. event sessions).
 */
function getDocument(path: string): string {
	const match = new RegExp(`^(${contentDirectory}/(?:resources/[^/]+|[^/]+)/[^/]+)/`).exec(path);

	return match?.[1] ?? path;
}

function decode(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

interface Issue {
	path: string;
	line: number;
	url: string;
	reason: string;
}

interface AnchorReference {
	path: string;
	line: number;
	url: string;
	/** Document which should contain the anchor. */
	document: string;
	anchor: string;
}

const parser = remark().use(withFrontmatter).use(withGfm).use(withMdx);

const locale = defaultLocale;

function withIdCollector(ids: Set<string>): Plugin<[], HastRoot> {
	return function collectIds() {
		return function transformer(tree) {
			visit(tree, (node) => {
				if (node.type === "element" && typeof node.properties.id === "string") {
					ids.add(node.properties.id);
				}

				if (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") {
					for (const attribute of node.attributes) {
						if (
							attribute.type === "mdxJsxAttribute" &&
							attribute.name === "id" &&
							typeof attribute.value === "string"
						) {
							ids.add(attribute.value);
						}
					}
				}
			});
		};
	};
}

/** Collects element ids with the same remark plugins and heading id plugins used when rendering content. */
async function getIds(paths: Array<string>): Promise<Set<string>> {
	const ids = new Set<string>();

	for (const path of paths) {
		const value = await readFile(path, { encoding: "utf-8" });

		await compile(new VFile({ path, value }), {
			format: "mdx",
			remarkPlugins: [
				withFrontmatter,
				createGitHubMarkdownPlugin(),
				createFootnotesPlugin(),
				createTypographicQuotesPlugin(getIntlLanguage(locale)),
				createFillInTheBlankPlugin(),
				createDragTheWordsPlugin(),
			],
			remarkRehypeOptions: createRemarkRehypeOptions(locale),
			rehypePlugins: [createCustomHeadingIdsPlugin(), createHeadingIdsPlugin(), withIdCollector(ids)],
		});
	}

	return ids;
}

async function main() {
	const issues: Array<Issue> = [];
	const references: Array<AnchorReference> = [];
	const pathsByDocument = new Map<string, Array<string>>();

	for await (const path of glob(patterns)) {
		const document = getDocument(path);

		if (pathsByDocument.has(document)) {
			pathsByDocument.get(document)!.push(path);
		} else {
			pathsByDocument.set(document, [path]);
		}

		const text = await readFile(path, { encoding: "utf-8" });
		const tree = parser.parse(text);

		function report(node: Node, url: string, reason: string) {
			issues.push({ path, line: node.position?.start.line ?? 0, url, reason });
		}

		/** Yaml nodes do not track positions of values, so the line is the first one containing the value. */
		function reportFrontmatter(url: string, reason: string) {
			const index = text.indexOf(url);
			const line = index === -1 ? 1 : text.slice(0, index).split("\n").length;
			issues.push({ path, line, url, reason });
		}

		function checkFrontmatter(value: unknown, key?: string): void {
			if (Array.isArray(value)) {
				for (const item of value) {
					checkFrontmatter(item, key);
				}
				return;
			}

			if (value != null && typeof value === "object") {
				const discriminant = (value as { discriminant?: unknown }).discriminant;

				for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
					/** Social media links, e.g. `social: [{ discriminant: "website", value: "https://..." }]`. */
					if (key === "social" && k === "value" && typeof discriminant === "string" && typeof v === "string") {
						const reason = discriminant === "email" ? null : checkFrontmatterUrl(v);

						if (reason != null) {
							reportFrontmatter(v, reason);
						}

						continue;
					}

					checkFrontmatter(v, k);
				}
				return;
			}

			if (typeof value !== "string" || value === "") {
				return;
			}

			const reason =
				checkAsset(value) ?? (key != null && frontmatterUrlFields.has(key) ? checkFrontmatterUrl(value) : null);

			if (reason != null) {
				reportFrontmatter(value, reason);
			}
		}

		function addAnchor(node: Node, url: string, target: string, anchor: string) {
			if (anchor === "") {
				return;
			}

			references.push({ path, line: node.position?.start.line ?? 0, url, document: target, anchor: decode(anchor) });
		}

		visit(tree, (node) => {
			if (node.type === "yaml") {
				try {
					checkFrontmatter(YAML.parse(node.value));
				} catch {
					report(node, "", "invalid frontmatter");
				}

				return;
			}

			if (node.type === "link" || node.type === "image" || node.type === "definition") {
				const reason = check(node.url) ?? checkAsset(node.url);

				if (reason != null) {
					report(node, node.url, reason);
				} else if (node.url.startsWith("#")) {
					addAnchor(node, node.url, document, node.url.slice(1));
				}

				return;
			}

			/** String attributes of components, e.g. `<Figure src="/assets/...">`. */
			if (node.type === "mdxJsxTextElement" || node.type === "mdxJsxFlowElement") {
				for (const attribute of node.attributes) {
					if (attribute.type === "mdxJsxAttribute" && typeof attribute.value === "string") {
						const reason = checkAsset(attribute.value);

						if (reason != null) {
							report(node, attribute.value, reason);
						}
					}
				}
			}

			/** Links created with the cms link component, e.g. `<Link link={{"discriminant":"external","value":"..."}}>`. */
			if (
				(node.type === "mdxJsxTextElement" || node.type === "mdxJsxFlowElement") &&
				(node.name === "Link" || node.name === "LinkButton")
			) {
				const attribute = node.attributes.find(
					(attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === "link",
				);

				if (attribute?.value == null || typeof attribute.value !== "object") {
					return;
				}

				const source = attribute.value.value;

				let link: { discriminant?: unknown; value?: unknown };

				try {
					link = JSON.parse(source) as typeof link;
				} catch {
					return;
				}

				if (link.discriminant === "external" || link.discriminant === "download") {
					if (typeof link.value !== "string" || link.value.trim() === "") {
						report(node, source, "missing url");
						return;
					}

					const reason = check(link.value) ?? checkAsset(link.value);

					if (reason != null) {
						report(node, link.value, reason);
					}

					return;
				}

				if (link.discriminant === "hash") {
					if (typeof link.value !== "string" || link.value.trim() === "") {
						report(node, source, "missing url");
						return;
					}

					addAnchor(node, link.value, document, link.value.replace(/^#/, ""));

					return;
				}

				if (typeof link.discriminant === "string" && link.discriminant in collections) {
					const value = link.value as { id?: unknown; hash?: unknown } | undefined;

					if (typeof value?.id !== "string" || value.id === "") {
						report(node, source, "missing link target");
						return;
					}

					const target = `${contentDirectory}/${collections[link.discriminant]!}/${value.id}`;

					/** Reported after all documents have been found, see below. */
					references.push({
						path,
						line: node.position?.start.line ?? 0,
						url: source,
						document: target,
						anchor: typeof value.hash === "string" ? decode(value.hash.replace(/^#/, "")) : "",
					});
				}
			}
		});
	}

	/** Only documents which are actually linked to with an anchor need to be compiled. */
	const idsByDocument = new Map<string, Set<string>>();

	for (const reference of references) {
		const paths = pathsByDocument.get(reference.document);

		if (paths == null) {
			issues.push({ ...reference, reason: "link to a document which does not exist" });
			continue;
		}

		if (reference.anchor === "") {
			continue;
		}

		if (!idsByDocument.has(reference.document)) {
			idsByDocument.set(reference.document, await getIds(paths));
		}

		if (!idsByDocument.get(reference.document)!.has(reference.anchor)) {
			issues.push({ ...reference, reason: `link to a heading which does not exist: \`#${reference.anchor}\`` });
		}
	}

	issues.sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line);

	for (const issue of issues) {
		log.error(`${issue.path}:${String(issue.line)}: \`${issue.url}\`: ${issue.reason}.`);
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
