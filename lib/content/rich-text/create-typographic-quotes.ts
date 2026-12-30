import { typographyConfig } from "@acdh-oeaw/mdx-lib";
import type { Paragraph, Root, Text } from "mdast";
import withTypographicQuotes from "remark-smartypants";
import { unified } from "unified";

import type { TextNode } from "#/lib/content/rich-text/types.ts";
import { defaultLocale, getIntlLanguage } from "#/lib/i18n/locales.ts";

const processor = unified().use(withTypographicQuotes, typographyConfig[getIntlLanguage(defaultLocale)]).freeze();

/**
 * Replaces straight quotes, dashes, and ellipses with typographic ones. Lines are lists of adjacent text nodes, because
 * whether a quote is an opening or closing one depends on the text around it, regardless of formatting.
 */
export function createTypographicQuotes(lines: ReadonlyArray<ReadonlyArray<TextNode>>): void {
	const tree: Root = {
		type: "root",
		children: lines.map((line): Paragraph => {
			return {
				type: "paragraph",
				children: line.map((node) => {
					return { type: isCode(node) ? ("inlineCode" as const) : ("text" as const), value: node.text };
				}),
			};
		}),
	};

	processor.runSync(tree);

	lines.forEach((line, index) => {
		const { children } = tree.children[index] as Paragraph;

		line.forEach((node, index) => {
			if (!isCode(node)) {
				node.text = (children[index] as Text).value;
			}
		});
	});
}

function isCode(node: TextNode): boolean {
	return node.marks?.some((mark) => mark.type === "code") ?? false;
}
