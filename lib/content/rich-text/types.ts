import type { QuestionBlocks, WidgetBlocks } from "#/lib/cms/rich-text.ts";
import type { ResolvedFields } from "#/lib/content/rich-text/resolve-fields.ts";

export interface RichTextMark {
	type: "bold" | "code" | "italic" | "link" | "strike" | "subscript" | "superscript" | "underline";
	attrs?: { href: string; download?: boolean };
}

/** The data of widgets, by name, with images, links, and nested rich text resolved. */
export type WidgetProps = {
	[TName in keyof WidgetBlocks]: ResolvedFields<WidgetBlocks[TName]["fields"], RichTextNodes>;
};

/** The data of quiz questions, by type. */
export type QuestionProps = {
	[TName in keyof QuestionBlocks]: ResolvedFields<QuestionBlocks[TName]["fields"], RichTextNodes>;
};

/** Attributes which are added when content is prepared, see `createRichTextPreparer`. */
interface AddedWidgetProps {
	blank: { index: number };
	footnote: { number: number };
	word: { index: number };
}

type WidgetNode = {
	[TName in keyof WidgetProps]: {
		type: TName;
		attrs: TName extends keyof AddedWidgetProps ? AddedWidgetProps[TName] & WidgetProps[TName] : WidgetProps[TName];
	};
}[keyof WidgetProps];

interface ParentNode<TType extends string> {
	type: TType;
	content?: RichTextNodes;
}

export interface TextNode {
	type: "text";
	text: string;
	marks?: Array<RichTextMark>;
}

export interface HeadingNode extends ParentNode<"heading"> {
	attrs: { level: 1 | 2 | 3 | 4 | 5 | 6; id?: string };
}

export interface CodeBlockNode extends ParentNode<"codeBlock"> {
	/** The attributes, and content, of the highlighted `<pre>` element. */
	attrs?: { language?: string | null; highlighted?: { className: string; html: string; style: string } };
}

export interface OrderedListNode extends ParentNode<"orderedList"> {
	attrs?: { start?: number };
}

export type RichTextNode =
	| CodeBlockNode
	| HeadingNode
	| OrderedListNode
	| ParentNode<
			"blockquote" | "bulletList" | "listItem" | "paragraph" | "table" | "tableCell" | "tableHeader" | "tableRow"
	  >
	| TextNode
	| WidgetNode
	| { type: "hardBreak" }
	| { type: "horizontalRule" };

export type RichTextNodes = Array<RichTextNode>;

export interface Footnote {
	number: number;
	content: RichTextNodes;
}

/** Part of a document which is displayed on a page of its own. */
export interface RichTextSection {
	/** Identifier used as path segment in the section url, e.g. `/resources/hosted/[id]/[section]`. */
	id: string;
	/** Text content of the first heading in the section, used to label navigation controls. */
	label: string | null;
	/** Identifiers of all headings in the section, used to link table of contents entries across sections. */
	headingIds: Array<string>;
}

export interface Heading {
	depth: number;
	value: string;
	id?: string;
	children?: Array<Heading>;
}

export type TableOfContents = Array<Heading>;

/** Rich text which is ready to be rendered with the `RichText` component. */
export interface RichTextContent {
	/** Documents without split points have a single part, without section. */
	parts: Array<{ footnotes: Array<Footnote>; nodes: RichTextNodes; section: RichTextSection | null }>;
	tableOfContents: TableOfContents;
}
