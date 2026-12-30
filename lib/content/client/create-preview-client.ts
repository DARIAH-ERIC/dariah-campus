import type { Draft } from "@acdh-oeaw/cms";
import { assert } from "@acdh-oeaw/lib";
import { cache } from "react";

import { cms } from "#/lib/cms/server.ts";
import { type ContentClient, createContentClient } from "#/lib/content/client/create-content-client.ts";
import { type Documents, publishedDocuments } from "#/lib/content/client/documents.ts";
import { type MediaFile, createEntryTransformer } from "#/lib/content/entries/create-entry-transformer.ts";
import { entryTransforms, singletonTransforms } from "#/lib/content/entries/transform-entry.ts";

function hasKey<T extends object>(object: T, key: PropertyKey): key is keyof T {
	return Object.hasOwn(object, key);
}

/**
 * Published content, with drafts instead of the published versions of their entries. Only entries which have a draft
 * are read from the repository, everything else is what the site was built with.
 *
 * Must never be cached, except for the current request.
 */
export const createPreviewClient = cache(async function createPreviewClient(): Promise<ContentClient> {
	const drafts = await cms.drafts.list();
	const reader = cms.createPreviewReader(drafts);

	const transformer = createEntryTransformer({
		async getMediaFile(id): Promise<MediaFile> {
			const file = await reader.entry("media", id);
			assert(file, `Missing file "${id}" in the media library.`);
			return file.data;
		},
	});

	/** A draft which cannot be displayed, e.g. because it is incomplete, should not break the preview of all others. */
	async function getDocument({ target }: Draft): Promise<[name: string, id: string, document: unknown] | null> {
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
					return entry != null ? [name, id, await entryTransforms[name](id, entry.data, transformer)] : null;
				}
			}
		} catch (error) {
			// oxlint-disable-next-line no-console
			console.error("Failed to create preview.", target, error);
		}

		return null;
	}

	const documents: Record<string, unknown> = { ...publishedDocuments };

	for (const draft of await Promise.all(drafts.map(getDocument))) {
		if (draft == null) {
			continue;
		}

		const [name, id, document] = draft;
		const published = documents[name];

		documents[name] = id !== "" ? new Map(published as ReadonlyMap<string, unknown>).set(id, document) : document;
	}

	return createContentClient(documents as Documents);
});
