import type { GitHubClient } from "@acdh-oeaw/cms/storage/github";
import { describe, expect, it, vi } from "vitest";

import { type ContentSnapshot, withContentSnapshot } from "#/lib/cms/content-snapshot.ts";

const snapshot: ContentSnapshot = {
	tree: { revision: "a1", data: { sha: "b1", truncated: false, tree: [] } },
	blobs: { c1: "one" },
};

function createClient() {
	return {
		owner: "owner",
		repo: "repo",
		request: vi.fn(() => Promise.resolve("github")),
		requestConditional: vi.fn(),
		readBlobs: vi.fn((shas: ReadonlyArray<string>) => Promise.resolve(new Map(shas.map((sha) => [sha, "github"])))),
	};
}

function setup(value: ContentSnapshot | undefined = snapshot) {
	const client = createClient();

	return {
		client,
		wrapped: withContentSnapshot(client as unknown as GitHubClient, () => Promise.resolve(value)),
	};
}

describe("withContentSnapshot", () => {
	it("does not request what is in the snapshot", async () => {
		const { client, wrapped } = setup();

		expect(await wrapped.request({ path: "/git/trees/a1?recursive=1" })).toEqual(snapshot.tree?.data);
		expect(await wrapped.request({ path: "/git/blobs/c1", raw: true })).toBe("one");
		expect(await wrapped.readBlobs(["c1"])).toEqual(new Map([["c1", "one"]]));
		expect(client.request).not.toHaveBeenCalled();
		expect(client.readBlobs).not.toHaveBeenCalled();
	});

	it("requests everything else", async () => {
		const { client, wrapped } = setup();

		expect(await wrapped.request({ path: "/git/trees/a2?recursive=1" })).toBe("github");
		expect(await wrapped.request({ path: "/git/blobs/c2", raw: true })).toBe("github");
		expect(await wrapped.request({ path: "/git/blobs/c1", raw: "bytes" })).toBe("github");
		expect(await wrapped.request({ method: "POST", path: "/git/trees" })).toBe("github");
		expect(client.request).toHaveBeenCalledTimes(4);
	});

	it("only requests blobs which are missing", async () => {
		const { client, wrapped } = setup();

		expect(await wrapped.readBlobs(["c1", "c2"])).toEqual(
			new Map([
				["c1", "one"],
				["c2", "github"],
			]),
		);
		expect(client.readBlobs).toHaveBeenCalledExactlyOnceWith(["c2"]);
	});

	it("requests everything without a snapshot", async () => {
		const client = createClient();
		const wrapped = withContentSnapshot(client as unknown as GitHubClient, () => Promise.resolve(undefined));

		expect(await wrapped.request({ path: "/git/trees/a1?recursive=1" })).toBe("github");
		expect(await wrapped.readBlobs(["c1"])).toEqual(new Map([["c1", "github"]]));
	});
});
