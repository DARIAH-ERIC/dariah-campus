import { describe, expect, it } from "vitest";

import { getPageViewUrl } from "#/lib/analytics/matomo.ts";
import { type SearchState, getSearchCommands } from "#/lib/analytics/search.ts";

function url(path: string): string {
	return getPageViewUrl(new URL(path, "https://example.org"));
}

describe("getPageViewUrl", () => {
	it("drops search params", () => {
		expect(url("/search?q=digital&tags=a&tags=b")).toBe("https://example.org/search");
	});

	it("keeps campaign params", () => {
		expect(url("/search?utm_source=newsletter&q=x&mtm_campaign=autumn&PK_KWD=y")).toBe(
			"https://example.org/search?utm_source=newsletter&mtm_campaign=autumn&PK_KWD=y",
		);
	});

	it("drops the hash", () => {
		expect(url("/documentation/about#top")).toBe("https://example.org/documentation/about");
	});
});

describe("getSearchCommands", () => {
	const empty: SearchState = { keyword: "", filters: { tags: [] }, count: 100 };

	function state(value: Partial<SearchState>): SearchState {
		return { ...empty, ...value };
	}

	it("tracks nothing for the unfiltered search", () => {
		expect(getSearchCommands("search", null, empty)).toEqual([]);
		expect(getSearchCommands("search", empty, empty)).toEqual([]);
	});

	it("tracks a new keyword as a site search, and as a lowercased event, both with the number of results", () => {
		expect(getSearchCommands("search", empty, state({ keyword: "Digital", count: 3 }))).toEqual([
			{ type: "site-search", keyword: "Digital", category: "search", count: 3 },
			{ type: "event", category: "Site search", action: "search: keyword", name: "digital", value: 3 },
		]);
	});

	it("does not track the same keyword again with other filters", () => {
		const search = state({ keyword: "digital" });

		expect(getSearchCommands("search", search, state({ keyword: "digital", count: 5 }))).toEqual([]);
		expect(
			getSearchCommands("search", search, state({ keyword: "digital", filters: { tags: ["a"] }, count: 1 })),
		).toEqual([{ type: "event", category: "Search filter", action: "search: tags", name: "a", value: 1 }]);
	});

	it("tracks newly selected filter values only", () => {
		const previous = state({ filters: { tags: ["a"] } });

		expect(getSearchCommands("search", previous, state({ filters: { tags: ["a", "b"] }, count: 7 }))).toEqual([
			{ type: "event", category: "Search filter", action: "search: tags", name: "b", value: 7 },
		]);
		expect(getSearchCommands("search", previous, empty)).toEqual([]);
	});

	it("tracks a query and filters set on arrival", () => {
		expect(getSearchCommands("search", null, state({ keyword: "tei", filters: { locale: ["de"] }, count: 4 }))).toEqual(
			[
				{ type: "site-search", keyword: "tei", category: "search", count: 4 },
				{ type: "event", category: "Site search", action: "search: keyword", name: "tei", value: 4 },
				{ type: "event", category: "Search filter", action: "search: locale", name: "de", value: 4 },
			],
		);
	});
});
