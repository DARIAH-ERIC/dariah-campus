import { describe, expect, it } from "vitest";

import { resolveSectionIds } from "#/lib/content/utils/resolve-section-ids.ts";

describe("resolveSectionIds", () => {
	it("keeps author-provided identifiers", () => {
		expect(resolveSectionIds([{ id: "intro" }, { id: "advanced" }])).toEqual({
			ids: ["intro", "advanced"],
			duplicates: [],
		});
	});

	it("generates positional identifiers for sections without one", () => {
		expect(resolveSectionIds([{ id: "" }, { id: "advanced" }, {}])).toEqual({
			ids: ["section-1", "advanced", "section-3"],
			duplicates: [],
		});
	});

	it("suffixes duplicate author-provided identifiers", () => {
		expect(resolveSectionIds([{ id: "intro" }, { id: "intro" }])).toEqual({
			ids: ["intro", "intro-2"],
			duplicates: [{ id: "intro", resolved: "intro-2" }],
		});
	});

	it("does not let a generated identifier take an author-provided one", () => {
		expect(resolveSectionIds([{ id: "" }, { id: "section-1" }])).toEqual({
			ids: ["section-1-2", "section-1"],
			duplicates: [],
		});
	});
});
