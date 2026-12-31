import type { RichTextDocument } from "@acdh-oeaw/cms/schema";
import { describe, expect, it, vi } from "vitest";

import { widgetBlocks } from "#/lib/cms/rich-text.ts";
import { prepareRichText } from "#/lib/content/rich-text/prepare-rich-text.ts";

function heading(text: string, level = 2) {
	return { type: "heading", attrs: { level }, content: [{ type: "text", text }] };
}

function paragraph(text: string) {
	return { type: "paragraph", content: [{ type: "text", text }] };
}

function splitPoint(id?: string) {
	return { type: "splitPoint", attrs: id != null ? { id } : {} };
}

const unexpected = () => Promise.reject(new Error("Unexpected reference."));

async function prepare(content: Array<unknown>) {
	const warn = vi.fn<(message: string) => void>();
	const result = await prepareRichText({ type: "doc", content } as unknown as RichTextDocument, {
		file: unexpected,
		image: unexpected,
		link: unexpected,
		warn,
		widgets: widgetBlocks,
	});

	return { ...result, sections: result.parts.map((part) => part.section), warn };
}

describe("prepareRichText", () => {
	it("leaves documents without split points alone", async () => {
		const { parts } = await prepare([heading("First"), paragraph("Hello.")]);

		expect(parts).toHaveLength(1);
		expect(parts[0]!.section).toBeNull();
	});

	it("splits at split points", async () => {
		const { parts, sections } = await prepare([
			heading("Intro"),
			splitPoint("middle"),
			heading("Middle"),
			splitPoint("end"),
			heading("End"),
		]);

		expect(sections.map((section) => section?.id)).toStrictEqual(["section-1", "middle", "end"]);
		expect(parts.flatMap((part) => part.nodes).map((node) => node.type)).toStrictEqual([
			"heading",
			"heading",
			"heading",
		]);
	});

	it("names the first section after the split point when the document starts with one", async () => {
		const { sections } = await prepare([splitPoint("intro"), heading("Intro"), splitPoint("end"), heading("End")]);

		expect(sections.map((section) => section?.id)).toStrictEqual(["intro", "end"]);
	});

	it("labels sections with their first heading, and records every heading in them", async () => {
		const { sections } = await prepare([
			heading("Intro"),
			heading("Details", 3),
			splitPoint("end"),
			heading("The End"),
		]);

		expect(sections).toStrictEqual([
			{ id: "section-1", label: "Intro", headingIds: ["intro", "details"] },
			{ id: "end", label: "The End", headingIds: ["the-end"] },
		]);
	});

	it("has no label for a section without headings", async () => {
		const { sections } = await prepare([paragraph("Hello."), splitPoint("end"), paragraph("Goodbye.")]);

		expect(sections.map((section) => section?.label)).toStrictEqual([null, null]);
	});

	it("deduplicates repeated section identifiers, and warns about them", async () => {
		const { sections, warn } = await prepare([splitPoint("one"), paragraph("a"), splitPoint("one"), paragraph("b")]);

		expect(sections.map((section) => section?.id)).toStrictEqual(["one", "one-2"]);
		expect(warn).toHaveBeenCalledOnce();
	});

	it("generates an identifier for split points with a missing, or empty one", async () => {
		const { sections } = await prepare([
			paragraph("a"),
			splitPoint(),
			paragraph("b"),
			splitPoint(""),
			paragraph("c"),
			splitPoint("end"),
			paragraph("d"),
		]);

		expect(sections.map((section) => section?.id)).toStrictEqual(["section-1", "section-2", "section-3", "end"]);
	});

	/** Otherwise inserting an unnamed section renames a section the author did name. */
	it("never takes an identifier an author chose for a generated one", async () => {
		const { sections } = await prepare([
			paragraph("a"),
			splitPoint(),
			paragraph("b"),
			splitPoint("section-2"),
			paragraph("c"),
		]);

		expect(sections.map((section) => section?.id)).toStrictEqual(["section-1", "section-2-2", "section-2"]);
	});

	it("creates unique heading identifiers, and a table of contents", async () => {
		const { tableOfContents } = await prepare([heading("One"), heading("Nested", 3), heading("One")]);

		expect(tableOfContents).toStrictEqual([
			{ depth: 2, id: "one", value: "One", children: [{ depth: 3, id: "nested", value: "Nested" }] },
			{ depth: 2, id: "one-1", value: "One" },
		]);
	});
});
