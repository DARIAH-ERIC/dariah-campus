import type { RichTextContent, RichTextSection } from "#/lib/content/rich-text/types.ts";

/** Empty when a document has no split points. */
export function getSections(content: RichTextContent): Array<RichTextSection> {
	return content.parts.flatMap((part) => (part.section != null ? [part.section] : []));
}
