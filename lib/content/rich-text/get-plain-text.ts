import type { RichTextContent, RichTextNodes } from "#/lib/content/rich-text/types.ts";

/** The text of a list of nodes, without widgets. */
export function getPlainText(nodes: RichTextNodes | undefined, separator = ""): string {
	return (nodes ?? [])
		.map((node) => {
			// oxlint-disable-next-line typescript/switch-exhaustiveness-check
			switch (node.type) {
				case "text": {
					return node.text;
				}

				case "hardBreak": {
					return " ";
				}

				case "language": {
					return node.attrs.text;
				}

				default: {
					return "content" in node ? getPlainText(node.content) : "";
				}
			}
		})
		.join(separator);
}

export function getContentText(content: RichTextContent): string {
	return content.parts
		.map((part) => getPlainText(part.nodes, "\n\n"))
		.join("\n\n")
		.trim();
}

export function hasContent(content: RichTextContent): boolean {
	return content.parts.some((part) =>
		part.nodes.some((node) => node.type !== "paragraph" || (node.content?.length ?? 0) > 0),
	);
}
