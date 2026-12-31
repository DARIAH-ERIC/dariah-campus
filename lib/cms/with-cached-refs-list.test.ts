import type { ContentStorage } from "@acdh-oeaw/cms";
import { describe, expect, it, vi } from "vitest";

import { withCachedRefsList } from "#/lib/cms/with-cached-refs-list.ts";

function setup() {
	let time = 0;

	const listRefs = vi.fn<(prefix: string) => ReturnType<ContentStorage["listRefs"]>>(() => Promise.resolve([]));
	const deleteRef = vi.fn<ContentStorage["deleteRef"]>(() => Promise.resolve());
	const storage: ContentStorage = withCachedRefsList({ listRefs, deleteRef } as unknown as ContentStorage, {
		ttl: 5000,
		now: () => time,
	});

	return {
		deleteRef,
		listRefs,
		storage,
		wait: (duration: number) => {
			time += duration;
		},
	};
}

describe("withCachedRefsList", () => {
	it("reuses the list until it expires", async () => {
		const { listRefs, storage, wait } = setup();

		await Promise.all([storage.listRefs("drafts/"), storage.listRefs("drafts/")]);
		wait(4999);
		await storage.listRefs("drafts/");
		expect(listRefs).toHaveBeenCalledTimes(1);

		wait(1);
		await storage.listRefs("drafts/");
		expect(listRefs).toHaveBeenCalledTimes(2);
	});

	it("does not reuse lists from before, or right after a change", async () => {
		const { listRefs, storage, wait } = setup();

		await storage.listRefs("drafts/");
		await storage.deleteRef("drafts/a");
		await storage.listRefs("drafts/");
		await storage.listRefs("drafts/");
		expect(listRefs).toHaveBeenCalledTimes(3);

		wait(5000);
		await storage.listRefs("drafts/");
		await storage.listRefs("drafts/");
		expect(listRefs).toHaveBeenCalledTimes(4);
	});

	it("does not reuse lists when a change, or the request, has failed", async () => {
		const { deleteRef, listRefs, storage } = setup();

		listRefs.mockRejectedValueOnce(new Error("failed"));
		await expect(storage.listRefs("drafts/")).rejects.toThrow("failed");
		await storage.listRefs("drafts/");
		expect(listRefs).toHaveBeenCalledTimes(2);

		deleteRef.mockRejectedValueOnce(new Error("failed"));
		await expect(storage.deleteRef("drafts/a")).rejects.toThrow("failed");
		await storage.listRefs("drafts/");
		expect(listRefs).toHaveBeenCalledTimes(3);
	});
});
