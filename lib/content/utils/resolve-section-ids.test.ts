import { describe, expect, it } from "vitest";

import { resolveCurriculumSectionIds, resolveSectionIds } from "#/lib/content/utils/resolve-section-ids.ts";

describe("resolveSectionIds", () => {
	it("keeps author-provided identifiers", () => {
		expect(resolveSectionIds([{ id: "intro" }, { id: "advanced" }])).toEqual({
			ids: ["intro", "advanced"],
			conflicts: [],
		});
	});

	it("generates positional identifiers for sections without one", () => {
		expect(resolveSectionIds([{ id: "" }, { id: "advanced" }, {}])).toEqual({
			ids: ["section-1", "advanced", "section-3"],
			conflicts: [],
		});
	});

	it("suffixes duplicate author-provided identifiers", () => {
		expect(resolveSectionIds([{ id: "intro" }, { id: "intro" }])).toEqual({
			ids: ["intro", "intro-2"],
			conflicts: [{ id: "intro", resolved: "intro-2" }],
		});
	});

	it("reserves explicit identifiers before suffixing duplicates", () => {
		expect(resolveSectionIds([{ id: "intro" }, { id: "intro" }, { id: "intro-2" }])).toEqual({
			ids: ["intro", "intro-3", "intro-2"],
			conflicts: [{ id: "intro", resolved: "intro-3" }],
		});
	});

	it("does not let a generated identifier take an author-provided one", () => {
		expect(resolveSectionIds([{ id: "" }, { id: "section-1" }])).toEqual({
			ids: ["section-1-2", "section-1"],
			conflicts: [],
		});
	});
});

describe("resolveCurriculumSectionIds", () => {
	it("reserves resource anchors across sections and heading IDs from all content", () => {
		const sections = [
			{ id: "resource-2", resources: ["first"] },
			{ id: "details", resources: ["second"] },
			{ id: "", resources: [] },
			{ id: "summary", resources: [] },
		];

		expect(
			resolveCurriculumSectionIds(sections, [
				[{ depth: 2, id: "main", value: "Main", children: [{ depth: 3, id: "details", value: "Details" }] }],
				[{ depth: 2, id: "summary", value: "Summary" }],
				[{ depth: 2, id: "section-3", value: "Section 3" }],
			]),
		).toEqual({
			ids: ["resource-2-2", "details-2", "section-3-2", "summary-2"],
			conflicts: [
				{ id: "resource-2", resolved: "resource-2-2" },
				{ id: "details", resolved: "details-2" },
				{ id: "summary", resolved: "summary-2" },
			],
		});
	});
});
