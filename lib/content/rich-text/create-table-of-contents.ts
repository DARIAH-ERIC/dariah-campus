import { getPlainText } from "#/lib/content/rich-text/get-plain-text.ts";
import type { Heading, HeadingNode, TableOfContents } from "#/lib/content/rich-text/types.ts";

/** Nests headings by their level. */
export function createTableOfContents(headings: ReadonlyArray<HeadingNode>): TableOfContents {
	const root: Heading = { depth: 0, value: "", children: [] };
	const parents: Array<Heading> = [root];

	for (const { attrs, content } of headings) {
		const heading: Heading = { depth: attrs.level, value: getPlainText(content) };

		if (attrs.id != null) {
			heading.id = attrs.id;
		}

		while (parents.length > 1 && parents.at(-1)!.depth >= heading.depth) {
			parents.pop();
		}

		const parent = parents.at(-1)!;
		parent.children ??= [];
		parent.children.push(heading);
		parents.push(heading);
	}

	return root.children!;
}
