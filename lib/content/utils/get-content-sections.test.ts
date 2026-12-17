import { describe, expect, it } from "vitest";

import type { ContentSection } from "#/lib/content/mdx/with-content-sections.ts";
import { getHeadingSections, resolveContentSectionHref } from "#/lib/content/utils/get-content-sections.ts";

const sections: Array<ContentSection> = [
	{ id: "section-1", label: "First", headingIds: ["first"] },
	{ id: "section-2", label: "Second", headingIds: ["second", "überblick"] },
	{ id: "last", label: "Last", headingIds: ["last-heading"] },
];

const headingSections = getHeadingSections("/resources/hosted/example", sections);

describe("resolveContentSectionHref", () => {
	it("keeps links to headings in the current section", () => {
		expect(resolveContentSectionHref("#second", headingSections, "section-2")).toBe("#second");
	});

	it("points links to headings in other sections at that section", () => {
		expect(resolveContentSectionHref("#last-heading", headingSections, "section-1")).toBe(
			"/resources/hosted/example/last#last-heading",
		);
		expect(resolveContentSectionHref("#second", headingSections, "last")).toBe(
			"/resources/hosted/example/section-2#second",
		);
	});

	it("points links to headings in the first section at the document url", () => {
		expect(resolveContentSectionHref("#first", headingSections, "last")).toBe("/resources/hosted/example#first");
	});

	it("matches percent-encoded heading identifiers", () => {
		expect(resolveContentSectionHref("#%C3%BCberblick", headingSections, "section-1")).toBe(
			"/resources/hosted/example/section-2#%C3%BCberblick",
		);
	});

	it("leaves unknown headings and other links alone", () => {
		expect(resolveContentSectionHref("#unknown", headingSections, "section-1")).toBe("#unknown");
		expect(resolveContentSectionHref("#", headingSections, "section-1")).toBe("#");
		expect(resolveContentSectionHref("/about#second", headingSections, "section-1")).toBe("/about#second");
		expect(resolveContentSectionHref("https://example.org", headingSections, "section-1")).toBe("https://example.org");
	});
});
