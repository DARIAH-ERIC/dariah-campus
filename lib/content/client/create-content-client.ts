import { groupByToMap, keyByToMap, unique } from "@acdh-oeaw/lib";

import type { Documents } from "#/lib/content/client/documents.ts";
import { contentLanguages, contentLicenses, contentTypes } from "#/lib/content/options.ts";
import type { Client, CollectionClient, SingletonClient } from "#/lib/content/types.ts";
import { getTranslationOf } from "#/lib/content/utils/get-translation-of.ts";
import type { NavigationLink, NavigationSeparator } from "#/lib/navigation/navigation.ts";

type DocumentOf<TName extends keyof Documents> =
	Documents[TName] extends ReadonlyMap<string, infer TDocument> ? TDocument : never;

function createCollectionClient<T extends { id: string }>(all: Array<T>): CollectionClient<T> {
	const ids = all.map((item) => item.id);
	const byId = keyByToMap(all, (item) => item.id);

	return {
		ids() {
			return Promise.resolve(ids);
		},
		all() {
			return Promise.resolve(all);
		},
		byId() {
			return Promise.resolve(byId);
		},
		get(id) {
			return Promise.resolve(byId.get(id) ?? null);
		},
	};
}

function createSingletonClient<T>(item: T): SingletonClient<T> {
	return {
		get() {
			return Promise.resolve(item);
		},
	};
}

function createOptionsClient(options: ReadonlyArray<{ label: string; value: string }>) {
	return createCollectionClient(
		options.map((option) => {
			return { id: option.value, label: option.label };
		}),
	);
}

function byName(a: { metadata: { name: string } }, z: { metadata: { name: string } }): number {
	return a.metadata.name.localeCompare(z.metadata.name);
}

function byPublicationDate(
	a: { metadata: { "publication-date": string } },
	z: { metadata: { "publication-date": string } },
): number {
	return z.metadata["publication-date"].localeCompare(a.metadata["publication-date"]);
}

function getIds(items: ReadonlyArray<{ id: string }> | undefined): Array<string> {
	return items?.map((item) => item.id) ?? [];
}

/** Not every collection has all of these fields, e.g. events only have authors. */
function getPersonIds(item: {
	metadata: {
		authors?: ReadonlyArray<string>;
		contributors?: ReadonlyArray<string>;
		editors?: ReadonlyArray<string>;
		"is-translation": Parameters<typeof getTranslationOf>[0];
	};
}): Array<string> {
	const { authors = [], contributors = [], editors = [] } = item.metadata;
	const { translators } = getTranslationOf(item.metadata["is-translation"]);

	return unique([...authors, ...editors, ...contributors, ...translators]);
}

function getSourceIds(item: { metadata: { sources: Array<string> } }): Array<string> {
	return item.metadata.sources;
}

function getTagIds(item: { metadata: { tags: Array<string> } }): Array<string> {
	return item.metadata.tags;
}

interface ItemWithTags {
	id: string;
	metadata: { tags: Array<string> };
}

/** Everything which shares at least one tag. */
function createGetRelated(items: ReadonlyArray<ItemWithTags>): (item: ItemWithTags) => Set<string> {
	const itemsByTagId = groupByToMap(items, getTagIds);

	return function getRelated(item) {
		const related = new Set<string>();

		for (const tagId of getTagIds(item)) {
			for (const { id } of itemsByTagId.get(tagId) ?? []) {
				if (id !== item.id) {
					related.add(id);
				}
			}
		}

		return related;
	};
}

/**
 * Adds everything which is derived from other documents, e.g. which resources a person contributed to. Used for
 * published documents, and - with drafts in place of the published versions - for previews.
 */
// oxlint-disable-next-line @typescript-eslint/explicit-module-boundary-types
export function createContentClient(documents: Documents) {
	const allCurricula = Array.from(documents.curricula.values());
	const allResources = [
		...documents["resources-events"].values(),
		...documents["resources-external"].values(),
		...documents["resources-hosted"].values(),
		...documents["resources-pathfinders"].values(),
	];

	const curriculaByResourceId = groupByToMap(allCurricula, (curriculum) =>
		unique(curriculum.metadata.sections.flatMap((section) => section.resources.map((resource) => resource.id))),
	);

	const getRelatedCurricula = createGetRelated(allCurricula);
	const getRelatedResources = createGetRelated(allResources);

	function createResources<T extends DocumentOf<`resources-${"events" | "external" | "hosted" | "pathfinders"}`>>(
		items: ReadonlyMap<string, T>,
		segment: string,
		kind: string,
	) {
		return Array.from(items.values(), (item) => {
			return {
				...item,
				curricula: getIds(curriculaByResourceId.get(item.id)),
				href: `/resources/${segment}/${item.id}`,
				kind,
				related: getRelatedResources(item),
			};
		}).toSorted(byPublicationDate);
	}

	/** Which curricula and resources refer to a person, source, or tag. */
	function createReferencedBy<T extends { id: string }>(
		items: ReadonlyMap<string, T>,
		segment: string,
		getReferencedIds: (item: (typeof allCurricula)[number] | (typeof allResources)[number]) => Array<string>,
	) {
		const curriculaById = groupByToMap(allCurricula, getReferencedIds);
		const resourcesById = groupByToMap(allResources, getReferencedIds);

		return Array.from(items.values(), (item) => {
			return {
				...item,
				href: `/${segment}/${item.id}`,
				curricula: getIds(curriculaById.get(item.id)),
				resources: getIds(resourcesById.get(item.id)),
			};
		});
	}

	const events = createResources(documents["resources-events"], "events", "event");
	const external = createResources(documents["resources-external"], "external", "external");
	const hosted = createResources(documents["resources-hosted"], "hosted", "hosted");
	const pathfinders = createResources(documents["resources-pathfinders"], "pathfinders", "pathfinder");

	const curricula = allCurricula
		// oxlint-disable-next-line oxc/no-map-spread
		.map((item) => {
			return { ...item, href: `/curricula/${item.id}`, related: getRelatedCurricula(item) };
		})
		.toSorted(byPublicationDate);

	const documentationOrder = documents.navigation.documentation;
	const documentation = Array.from(documents.documentation.values(), (item) => {
		return { ...item, href: `/documentation/${item.id}` };
	}).toSorted((a, z) => documentationOrder.indexOf(a.id) - documentationOrder.indexOf(z.id));

	const people = createReferencedBy(documents.people, "people", getPersonIds).toSorted(byName);
	const sources = createReferencedBy(documents.sources, "sources", getSourceIds).toSorted(byName);
	const tags = createReferencedBy(documents.tags, "topics", getTagIds).toSorted(byName);

	const navigation = Object.fromEntries(
		documents.navigation.links.map((item, index): [string, NavigationLink | NavigationSeparator] => [
			`item-${String(index)}`,
			item.type === "link" ? { type: "link", ...item.data } : { type: "separator" },
		]),
	);

	return {
		collections: {
			contentLanguages: createOptionsClient(contentLanguages),
			contentLicenses: createOptionsClient(contentLicenses),
			contentTypes: createOptionsClient([
				...contentTypes,
				{ value: "event", label: "Event" },
				{ value: "pathfinder", label: "Pathfinder" },
				{ value: "curriculum", label: "Curriculum" },
			]),
			curricula: createCollectionClient(curricula),
			documentation: createCollectionClient(documentation),
			people: createCollectionClient(people),
			resources: createCollectionClient(
				[...events, ...external, ...hosted, ...pathfinders].toSorted(byPublicationDate),
			),
			resourcesEvents: createCollectionClient(events),
			resourcesExternal: createCollectionClient(external),
			resourcesHosted: createCollectionClient(hosted),
			resourcesPathfinders: createCollectionClient(pathfinders),
			sources: createCollectionClient(sources),
			tags: createCollectionClient(tags),
		},
		singletons: {
			indexPage: createSingletonClient(documents["index-page"]),
			legalNotice: createSingletonClient(documents["legal-notice"]),
			navigation: createSingletonClient(navigation),
		},
	} satisfies Client;
}

export type ContentClient = ReturnType<typeof createContentClient>;
