import type { EntryTarget } from "@acdh-oeaw/cms";
import { getSession } from "@acdh-oeaw/cms/next";
import { assert } from "@acdh-oeaw/lib";
import { cache } from "react";

import { getChangesSinceBuild } from "#/lib/cms/get-changes-since-build.ts";
import { getTargets } from "#/lib/cms/get-targets.ts";
import { cms } from "#/lib/cms/server.ts";
import { type ContentClient, createContentClient } from "#/lib/content/client/create-content-client.ts";
import { type Documents, publishedDocuments } from "#/lib/content/client/documents.ts";
import { client } from "#/lib/content/client/index.ts";
import { type MediaFile, createEntryTransformer } from "#/lib/content/entries/create-entry-transformer.ts";
import { entryTransforms, singletonTransforms } from "#/lib/content/entries/transform-entry.ts";

function hasKey<T extends object>(object: T, key: PropertyKey): key is keyof T {
	return Object.hasOwn(object, key);
}

/**
 * Published content, with drafts instead of the published versions of their entries. Only entries which have a draft,
 * or were published after the site was built, are read from the repository, everything else is what the site was built
 * with.
 *
 * Only for users who are signed in, and still have access. Everyone else sees published content only: that draft mode
 * is enabled does not say anything about the user, and this must not depend on the proxy, which ends it for them.
 *
 * Must never be cached, except for the current request.
 */
export const createPreviewClient = cache(async function createPreviewClient(): Promise<ContentClient> {
	if ((await getSession(cms)) == null) {
		return client;
	}

	const [drafts, changes] = await Promise.all([cms.drafts.list(), getChangesSinceBuild()]);
	const reader = cms.createPreviewReader(drafts);

	const transformer = createEntryTransformer({
		async getMediaFile(id): Promise<MediaFile> {
			const file = await reader.entry("media", id);
			assert(file, `Missing file "${id}" in the media library.`);
			return file.data;
		},
	});

	/**
	 * A draft which cannot be displayed, e.g. because it is incomplete, should not break the preview of all others. The
	 * document is `null` when the entry was deleted.
	 */
	async function getDocument(target: EntryTarget): Promise<[name: string, id: string, document: unknown] | null> {
		try {
			if (target.kind === "singleton") {
				const { singleton: name } = target;

				if (hasKey(singletonTransforms, name)) {
					const data = await reader.singleton(name);
					return data != null ? [name, "", await singletonTransforms[name](data, transformer)] : null;
				}
			} else {
				const { collection: name, id } = target;

				if (hasKey(entryTransforms, name)) {
					const entry = await reader.entry(name, id);
					return [name, id, entry != null ? await entryTransforms[name](id, entry.data, transformer) : null];
				}
			}
		} catch (error) {
			// oxlint-disable-next-line no-console
			console.error("Failed to create preview.", target, error);
		}

		return null;
	}

	const documents: Record<string, unknown> = { ...publishedDocuments };

	const targets = new Map(
		[...getTargets(changes), ...drafts.map((draft) => draft.target)].map((target) => [JSON.stringify(target), target]),
	);

	for (const entry of await Promise.all(Array.from(targets.values(), getDocument))) {
		if (entry == null) {
			continue;
		}

		const [name, id, document] = entry;

		if (id === "") {
			documents[name] = document;
			continue;
		}

		const collection = new Map(documents[name] as ReadonlyMap<string, unknown>);

		if (document != null) {
			collection.set(id, document);
		} else {
			collection.delete(id);
		}

		documents[name] = collection;
	}

	return createContentClient(documents as Documents);
});
