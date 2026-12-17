import { glob, readFile } from "node:fs/promises";

import { log } from "@acdh-oeaw/lib";
import type { Node } from "mdast";
import { remark } from "remark";
import withFrontmatter from "remark-frontmatter";
import withGfm from "remark-gfm";
import withMdx from "remark-mdx";
import { visit } from "unist-util-visit";

/**
 * Checks links in content for urls which cannot work on this site, usually left over when content is copied from
 * another website: relative paths (e.g. `../some-page/index.html`), which resolve against the current page url, and
 * paths into a wordpress upload folder (`wp-content/`) without an origin.
 *
 * Links to other resources should use internal links (or `#heading-id` for headings in the same document), and files
 * should be uploaded as downloads.
 */

const patterns = ["content/**/*.mdx"];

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

const processor = remark().use(withFrontmatter).use(withGfm).use(withMdx);

async function main() {
	let count = 0;

	for await (const path of glob(patterns)) {
		const tree = processor.parse(await readFile(path, { encoding: "utf-8" }));

		function report(node: Node, url: string, reason: string) {
			count++;
			const line = node.position?.start.line ?? 0;
			log.error(`${path}:${String(line)}: \`${url}\`: ${reason}.`);
		}

		visit(tree, (node) => {
			if (node.type === "link" || node.type === "image" || node.type === "definition") {
				const reason = check(node.url);

				if (reason != null) {
					report(node, node.url, reason);
				}

				return;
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

				let link: { discriminant?: unknown; value?: unknown };

				try {
					link = JSON.parse(attribute.value.value) as typeof link;
				} catch {
					return;
				}

				if (link.discriminant !== "external" && link.discriminant !== "download") {
					return;
				}

				if (typeof link.value !== "string" || link.value.trim() === "") {
					report(node, attribute.value.value, "missing url");
					return;
				}

				const reason = check(link.value);

				if (reason != null) {
					report(node, link.value, reason);
				}
			}
		});
	}

	if (count > 0) {
		log.error(`Found ${String(count)} invalid link(s).`);
		process.exitCode = 1;
	} else {
		log.success("No invalid links found.");
	}
}

main().catch((error: unknown) => {
	log.error("Failed to check links.\n", error);
	process.exitCode = 1;
});
