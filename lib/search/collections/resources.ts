import { type DocumentInputOf, defineCollection } from "@acdh-oeaw/typesense-lib";
import * as v from "valibot";

import { env } from "#/configs/env.config.ts";
import { contentTypes } from "#/lib/content/options.ts";

const contentTypeSchema = v.picklist([
	...contentTypes.map((contentType) => contentType.value),
	"curriculum",
	"event",
	"pathfinder",
]);

export const resourcesCollection = defineCollection({
	/** The name of an alias, which points to the collection that was indexed last. */
	name: env.NEXT_PUBLIC_TYPESENSE_COLLECTION,
	documentSchema: v.object({
		id: v.string(),
		title: v.string(),
		locale: v.string(),
		/**
		 * Piped, so that documents are typed with the known content types, while filters accept any string: a content type
		 * in a url may be unknown, and should match nothing.
		 */
		"content-type": v.pipe(v.string(), contentTypeSchema),
		"publication-timestamp": v.pipe(v.number(), v.integer()),
		people: v.array(v.string()),
		sources: v.array(v.string()),
		tags: v.array(v.string()),
		summary: v.string(),

		/** Stored, but not indexed. */
		collection: v.string(),
		href: v.string(),
		"publication-date": v.string(),
		authors: v.array(v.string()),
		editors: v.array(v.string()),
		contributors: v.array(v.string()),
		"summary-title": v.string(),
	}),
	fields: {
		title: { sort: true },
		locale: { facet: true },
		"content-type": { facet: true },
		"publication-timestamp": { facet: true },
		people: { facet: true },
		sources: { facet: true },
		tags: { facet: true },
		summary: {},
	},
	defaultSortingField: "publication-timestamp",
	metadata: {
		description: "DARIAH-Campus",
		owners: ["stefan.probst@oeaw.ac.at"],
		service_ids: [16225],
	},
});

export type ResourceDocument = DocumentInputOf<typeof resourcesCollection>;
