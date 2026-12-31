import type { EntryTransformer, ResolvedEntry } from "#/lib/content/entries/create-entry-transformer.ts";
import { getSections } from "#/lib/content/entries/get-sections.ts";
import { getContentText, hasContent } from "#/lib/content/rich-text/get-plain-text.ts";
import { resolveCurriculumSectionIds } from "#/lib/content/utils/resolve-section-ids.ts";

/**
 * The shape in which pages receive the entries of each collection. Optional fields which are part of all resources are
 * set to `null`, so that pages don't need to distinguish between missing and empty.
 */

function getMetadata<T extends Pick<ResolvedEntry<"curricula">, "featured-image" | "is-translation" | "summary">>(
	metadata: T,
) {
	return {
		...metadata,
		"featured-image": metadata["featured-image"] ?? null,
		"is-translation": metadata["is-translation"] ?? null,
		summary: { title: metadata.summary.title ?? "", content: metadata.summary.content },
	};
}

/* oxlint-disable typescript/explicit-module-boundary-types -- The shape is derived from the fields in the cms. */

export async function transformHostedResource(id: string, data: unknown, transformer: EntryTransformer) {
	const { content, ...metadata } = await transformer.resolve("resources-hosted", data);

	return {
		id,
		content,
		metadata: getMetadata(metadata),
		sections: getSections(content),
		tableOfContents: content.tableOfContents,
	};
}

export async function transformExternalResource(id: string, data: unknown, transformer: EntryTransformer) {
	const { content, ...metadata } = await transformer.resolve("resources-external", data);

	return { id, content, metadata: getMetadata(metadata), tableOfContents: content.tableOfContents };
}

export async function transformPathfinderResource(id: string, data: unknown, transformer: EntryTransformer) {
	const { content, ...metadata } = await transformer.resolve("resources-pathfinders", data);

	return {
		id,
		content,
		metadata: { ...getMetadata(metadata), "content-type": "pathfinder" as const },
		sections: getSections(content),
		tableOfContents: content.tableOfContents,
	};
}

export async function transformEventResource(id: string, data: unknown, transformer: EntryTransformer) {
	const { content, ...metadata } = await transformer.resolve("resources-events", data);

	return {
		id,
		content,
		metadata: {
			...getMetadata(metadata),
			"content-type": "event" as const,
			"end-date": metadata["end-date"] ?? null,
		},
		tableOfContents: content.tableOfContents,
	};
}

export async function transformCurriculum(id: string, data: unknown, transformer: EntryTransformer) {
	const { content, ...metadata } = await transformer.resolve("curricula", data);

	const { conflicts, ids } = resolveCurriculumSectionIds(metadata.sections, [
		content.tableOfContents,
		metadata["supplementary-information"].tableOfContents,
		...metadata.sections.map((section) => section.content.tableOfContents),
	]);

	conflicts.forEach(({ id: sectionId, resolved }) => {
		transformer.warn(
			`Curriculum "${id}": Section identifier "${sectionId}" conflicts with another page anchor, using "${resolved}" instead.`,
		);
	});

	return {
		id,
		content,
		metadata: {
			...getMetadata(metadata),
			"content-type": "curriculum" as const,
			sections: metadata.sections.map((section, index) => {
				return {
					id: ids[index]!,
					title: section.title ?? "",
					content: section.content,
					resources: section.resources.map((resource) => {
						return { collection: resource.type, id: resource.data.entry };
					}),
				};
			}),
		},
		tableOfContents: content.tableOfContents,
	};
}

export async function transformDocumentation(id: string, data: unknown, transformer: EntryTransformer) {
	const { content, ...metadata } = await transformer.resolve("documentation", data);

	return { id, content, metadata, sections: getSections(content), tableOfContents: content.tableOfContents };
}

export async function transformPerson(id: string, data: unknown, transformer: EntryTransformer) {
	const { content, ...metadata } = await transformer.resolve("people", data);

	/** Most people don't have a biography, so pages need to know whether to render the content at all. */
	return { id, content, hasContent: hasContent(content), metadata };
}

export async function transformSource(id: string, data: unknown, transformer: EntryTransformer) {
	const { content, ...metadata } = await transformer.resolve("sources", data);

	return { id, content, metadata };
}

export async function transformTag(id: string, data: unknown, transformer: EntryTransformer) {
	const { content, ...metadata } = await transformer.resolve("tags", data);

	return {
		id,
		content,
		metadata: {
			...metadata,
			/** The content as plain text, for contexts which cannot render it, e.g. a search facet listbox. */
			description: getContentText(content),
		},
	};
}

export async function transformIndexPage(data: unknown, transformer: EntryTransformer) {
	return transformer.resolve("index-page", data);
}

export async function transformNavigation(data: unknown, transformer: EntryTransformer) {
	return transformer.resolve("navigation", data);
}

/* oxlint-enable typescript/explicit-module-boundary-types */

/** By the names of collections, and singletons, in the cms. */
export const entryTransforms = {
	curricula: transformCurriculum,
	documentation: transformDocumentation,
	people: transformPerson,
	"resources-events": transformEventResource,
	"resources-external": transformExternalResource,
	"resources-hosted": transformHostedResource,
	"resources-pathfinders": transformPathfinderResource,
	sources: transformSource,
	tags: transformTag,
};

export const singletonTransforms = {
	"index-page": transformIndexPage,
	navigation: transformNavigation,
};
