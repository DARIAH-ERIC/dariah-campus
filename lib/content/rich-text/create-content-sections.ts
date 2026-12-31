import { getPlainText } from "#/lib/content/rich-text/get-plain-text.ts";
import type { HeadingNode, RichTextNode, RichTextNodes, RichTextSection } from "#/lib/content/rich-text/types.ts";
import { createUniqueId } from "#/lib/content/utils/create-unique-id.ts";

interface Part {
	nodes: RichTextNodes;
	section: RichTextSection | null;
}

interface ContentSections {
	parts: Array<Part>;
	/** Author-provided identifiers which had to be changed to be unique. */
	conflicts: Array<{ id: string; resolved: string }>;
}

function isBlank(node: RichTextNode): boolean {
	return node.type === "paragraph" && (node.content?.length ?? 0) === 0;
}

/**
 * Splits a document into sections at its split points, so pages can display one section at a time.
 *
 * Identifiers are optional, and any section without one - the content preceding the first split point, and any split
 * point the author left empty - receives a generated `section-{n}`. Note that a generated identifier is positional, so
 * it changes whenever a section is inserted before it.
 */
export function createContentSections(
	nodes: RichTextNodes,
	getHeadings: (nodes: RichTextNodes) => Array<HeadingNode>,
): ContentSections {
	const groups: Array<{ id: string | null; isLeading: boolean; nodes: RichTextNodes }> = [
		{ id: null, isLeading: true, nodes: [] },
	];

	for (const node of nodes) {
		if (node.type === "splitPoint") {
			groups.push({ id: node.attrs.id ?? null, isLeading: false, nodes: [] });
		} else {
			groups.at(-1)!.nodes.push(node);
		}
	}

	/** Nothing to do when the document does not contain any split point. */
	if (groups.length === 1) {
		return { conflicts: [], parts: [{ nodes, section: null }] };
	}

	/** Empty content before the first split point does not constitute a section. */
	if (groups[0]!.nodes.every(isBlank)) {
		groups.shift();
	}

	const usedIds = new Set<string>();
	const conflicts: ContentSections["conflicts"] = [];

	/** Author-provided identifiers are assigned first, so a generated one can never take an identifier they chose. */
	const ids = groups.map((group) => {
		if (group.id == null || group.id === "") {
			return null;
		}

		const id = createUniqueId(group.id, usedIds);

		if (id !== group.id) {
			conflicts.push({ id: group.id, resolved: id });
		}

		usedIds.add(id);

		return id;
	});

	const parts = groups.map((group, index) => {
		const id = ids[index] ?? createUniqueId(`section-${String(index + 1)}`, usedIds);
		usedIds.add(id);

		const headings = getHeadings(group.nodes);

		return {
			nodes: group.nodes,
			section: {
				id,
				label: headings[0] != null ? getPlainText(headings[0].content) : null,
				headingIds: headings.flatMap((heading) => (heading.attrs.id != null ? [heading.attrs.id] : [])),
			},
		};
	});

	return { conflicts, parts };
}
