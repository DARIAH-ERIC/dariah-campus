import { describe, expect, it } from "vitest";

import { getTargets } from "#/lib/cms/get-targets.ts";

describe("getTargets", () => {
	it("returns entries of collections, and singletons", () => {
		expect(
			getTargets(["content/en/resources/hosted/some-resource/index.json", "content/en/navigation/index.json"]),
		).toEqual([
			{ kind: "collection", collection: "resources-hosted", id: "some-resource" },
			{ kind: "singleton", singleton: "navigation" },
		]);
	});

	it("ignores other files", () => {
		expect(
			getTargets([
				"content/media/cat/cat.webp",
				"content/en/resources/hosted/index.json",
				"content/en/resources/hosted/some-resource/nested/index.json",
				"package.json",
			]),
		).toEqual([]);
	});
});
