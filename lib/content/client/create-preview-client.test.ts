import { beforeEach, describe, expect, it, vi } from "vitest";

import { createPreviewClient } from "#/lib/content/client/create-preview-client.ts";

const mocks = vi.hoisted(() => {
	return { client: {}, getSession: vi.fn(), list: vi.fn(() => Promise.resolve([])) };
});

vi.mock("@acdh-oeaw/cms/next", () => {
	return { getSession: mocks.getSession };
});
vi.mock("#/lib/cms/get-changes-since-build.ts", () => {
	return { getChangesSinceBuild: () => Promise.resolve([]) };
});
vi.mock("#/lib/cms/server.ts", () => {
	return {
		cms: {
			createPreviewReader: () => {
				return {};
			},
			drafts: { list: mocks.list },
		},
	};
});
/** Generated content is not available in tests. */
vi.mock("#/lib/content/client/create-content-client.ts", () => {
	return {
		createContentClient: () => {
			return {};
		},
	};
});
vi.mock("#/lib/content/client/documents.ts", () => {
	return { publishedDocuments: {} };
});
vi.mock("#/lib/content/client/index.ts", () => {
	return { client: mocks.client };
});

describe("createPreviewClient", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("does not read drafts without a session", async () => {
		mocks.getSession.mockResolvedValue(undefined);

		expect(await createPreviewClient()).toBe(mocks.client);
		expect(mocks.list).not.toHaveBeenCalled();
	});

	it("reads drafts with a session", async () => {
		mocks.getSession.mockResolvedValue({ role: "contributor" });

		expect(await createPreviewClient()).not.toBe(mocks.client);
		expect(mocks.list).toHaveBeenCalledTimes(1);
	});
});
