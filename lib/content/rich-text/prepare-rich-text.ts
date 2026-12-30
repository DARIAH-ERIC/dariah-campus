import type { Block, RichTextDocument } from "@acdh-oeaw/cms/schema";
import GithubSlugger from "github-slugger";

import { createContentSections } from "#/lib/content/rich-text/create-content-sections.ts";
import { createTableOfContents } from "#/lib/content/rich-text/create-table-of-contents.ts";
import { createTypographicQuotes } from "#/lib/content/rich-text/create-typographic-quotes.ts";
import { getPlainText } from "#/lib/content/rich-text/get-plain-text.ts";
import { highlightCode } from "#/lib/content/rich-text/highlight-code.ts";
import { type ResolvedImage, resolveFields } from "#/lib/content/rich-text/resolve-fields.ts";
import type {
	Footnote,
	HeadingNode,
	RichTextContent,
	RichTextMark,
	RichTextNode,
	RichTextNodes,
	TextNode,
} from "#/lib/content/rich-text/types.ts";

export interface RichTextContext {
	/** The url of a file in the media library. */
	file: (id: string) => Promise<string>;
	image: (id: string, alt: string | undefined) => Promise<ResolvedImage>;
	/** The url of a link to an entry, which is stored as `entry:<collection>/<id>#<hash>`. */
	link: (href: string) => Promise<{ href: string; download?: boolean }>;
	/** All widgets, by name. */
	widgets: Readonly<Record<string, Block>>;
	warn?: (message: string) => void;
}

/** A document as stored, whose nodes are only known to be valid after they are resolved. */
interface StoredNode {
	type: string;
	attrs?: Record<string, unknown>;
	content?: Array<StoredNode>;
	marks?: Array<RichTextMark>;
	text?: string;
}

/**
 * Prepares rich text to be rendered with the `RichText` component, i.e. does everything which needs other entries, or
 * the whole document: resolves links and images, assigns heading identifiers, numbers footnotes, creates the table of
 * contents, splits sections, highlights code, and applies typographic quotes.
 *
 * Used for published content when the site is built, and for previews on request.
 */
export async function prepareRichText(document: RichTextDocument, context: RichTextContext): Promise<RichTextContent> {
	const nodes = await resolveNodes(document.content as Array<StoredNode>, context);

	createTypographicQuotes(getLines(nodes));

	const headings = getHeadings(nodes);
	createHeadingIds(headings);

	const { conflicts, parts } = createContentSections(nodes, getHeadings);

	conflicts.forEach(({ id, resolved }) => {
		context.warn?.(`Duplicate split point identifier "${id}", using "${resolved}" instead.`);
	});

	return {
		// oxlint-disable-next-line oxc/no-map-spread
		parts: parts.map((part) => {
			return { ...part, footnotes: createFootnotes(part.nodes) };
		}),
		tableOfContents: createTableOfContents(headings),
	};
}

async function resolveNodes(nodes: Array<StoredNode>, context: RichTextContext): Promise<RichTextNodes> {
	const result: Array<StoredNode> = [];

	for (const node of nodes) {
		result.push(await resolveNode(node, context));
	}

	return result as RichTextNodes;
}

async function resolveNode(node: StoredNode, context: RichTextContext): Promise<StoredNode> {
	if (node.type === "text") {
		const marks = [];

		for (const mark of node.marks ?? []) {
			marks.push(
				mark.type === "link" && mark.attrs?.href.startsWith("entry:") === true
					? { type: mark.type, attrs: await context.link(mark.attrs.href) }
					: mark,
			);
		}

		return { type: "text", text: node.text!, ...(marks.length > 0 ? { marks } : {}) };
	}

	if (node.type === "codeBlock") {
		const language = node.attrs?.language as string | null | undefined;
		const code = node.content?.map((child) => child.text).join("") ?? "";

		return { type: "codeBlock", attrs: { language, highlighted: await highlightCode(code, language) } };
	}

	const widget = Object.hasOwn(context.widgets, node.type) ? context.widgets[node.type] : undefined;

	if (widget != null) {
		return {
			type: node.type,
			attrs: await resolveFields(widget.fields, node.attrs, {
				file: context.file,
				image: context.image,
				richText: (value) => resolveNodes(getVisibleNodes(value), context),
			}),
		};
	}

	if (node.content != null) {
		return { ...node, content: await resolveNodes(node.content, context) };
	}

	return { ...node };
}

/** The editor keeps an empty paragraph after a trailing block. */
function getVisibleNodes(document: RichTextDocument): Array<StoredNode> {
	return (document.content as Array<StoredNode>).filter(
		(node) => node.type !== "paragraph" || (node.content?.length ?? 0) > 0,
	);
}

/** Calls `visitor` for all nodes in reading order, including the ones in the rich text of widgets. */
function visit(value: unknown, visitor: (node: RichTextNode) => void): void {
	if (Array.isArray(value)) {
		value.forEach((entry) => {
			visit(entry, visitor);
		});
		return;
	}

	if (value == null || typeof value !== "object") {
		return;
	}

	/** Items of `blocks` fields have a type as well, but `data` instead of `attrs`, or `content`. */
	if ("type" in value && !("data" in value)) {
		visitor(value as RichTextNode);
	}

	Object.values(value).forEach((entry) => {
		visit(entry, visitor);
	});
}

function getLines(nodes: RichTextNodes): Array<Array<TextNode>> {
	const lines: Array<Array<TextNode>> = [];

	visit(nodes, (node) => {
		if (node.type === "paragraph" || node.type === "heading") {
			lines.push((node.content ?? []).filter((child) => child.type === "text"));
		}
	});

	return lines;
}

function getHeadings(nodes: RichTextNodes): Array<HeadingNode> {
	const headings: Array<HeadingNode> = [];

	visit(nodes, (node) => {
		if (node.type === "heading") {
			headings.push(node);
		}
	});

	return headings;
}

/** Authors can set an identifier, otherwise it is derived from the text of the heading. */
function createHeadingIds(headings: Array<HeadingNode>): void {
	const slugger = new GithubSlugger();

	for (const heading of headings) {
		const custom = heading.content?.find((node) => node.type === "headingId");

		if (custom != null) {
			heading.attrs = { ...heading.attrs, id: custom.attrs.id };
			heading.content = heading.content?.filter((node) => node.type !== "headingId");
		} else {
			heading.attrs = { ...heading.attrs, id: slugger.slug(getPlainText(heading.content)) };
		}
	}
}

/** Numbers footnotes, and the gaps in the text of a quiz question, in reading order. */
function createFootnotes(nodes: RichTextNodes): Array<Footnote> {
	const footnotes: Array<Footnote> = [];

	visit(nodes, (node) => {
		if (node.type === "footnote") {
			footnotes.push({ number: footnotes.length + 1, content: node.attrs.text });
			/** The text is displayed in the list of footnotes only. */
			node.attrs = { number: footnotes.length, text: [] };
		} else if (node.type === "quiz") {
			for (const question of node.attrs.questions) {
				if (question.type === "fillInTheBlank" || question.type === "dragTheWords") {
					let index = 0;

					visit(question.data.text, (node) => {
						if (node.type === "blank" || node.type === "word") {
							node.attrs.index = index++;
						}
					});
				}
			}
		}
	});

	return footnotes;
}
