import { assert } from "@acdh-oeaw/lib";
import { AbortError, type CollectionSearch, createTypesenseSearchClient } from "@acdh-oeaw/typesense-lib";
import { Result } from "better-result";

import { env } from "#/configs/env.config.ts";
import { limit, maxFacetValues, typesenseUrl } from "#/configs/search.config.ts";
import { resourcesCollection } from "#/lib/search/collections/resources.ts";
import { SearchAbortedError, SearchError } from "#/lib/search/errors.ts";
import { toRecord } from "#/lib/utils/to-record.ts";

/** The subset of the collection's facetable fields exposed as filters, in display order. */
export const facetAttributes = [
	"locale",
	"tags",
	"content-type",
	"people",
	"sources",
] as const satisfies typeof resourcesCollection.facetFields;

export type FacetAttribute = (typeof facetAttributes)[number];

export interface SearchState {
	filters: Record<FacetAttribute, Array<string>>;
	query: string;
}

export type SearchData = Pick<Awaited<ReturnType<typeof searchResources>>, "facets" | "found" | "hits">;

type SearchParameterRecord = Record<string, Array<string> | string | undefined>;

export const emptyFilters: SearchState["filters"] = toRecord(facetAttributes, () => []);

export const emptySearchData: SearchData = {
	hits: [],
	found: 0,
	facets: toRecord(facetAttributes, () => []),
};

let resources: CollectionSearch<typeof resourcesCollection> | undefined;

function getResources(): CollectionSearch<typeof resourcesCollection> {
	if (resources != null) {
		return resources;
	}

	const apiKey = env.NEXT_PUBLIC_TYPESENSE_SEARCH_API_KEY;
	assert(apiKey, "Missing NEXT_PUBLIC_TYPESENSE_SEARCH_API_KEY environment variable.");

	const client = createTypesenseSearchClient({
		apiKey,
		url: typesenseUrl,
		/** Without it, a request that hangs uses up the whole timeout, and is never retried. */
		attemptTimeout: 3000,
		/**
		 * Preview deployments search the index of the live site, whose documents may not match a changed schema yet. Leave
		 * those out, rather than failing the search.
		 */
		onInvalidDocument({ collection, error, id }) {
			// oxlint-disable-next-line no-console
			console.error(`Invalid document "${String(id)}" in "${collection}".`, error);
		},
	});
	resources = client.collection(resourcesCollection);

	return resources;
}

export function createSearchState(searchParams: SearchParameterRecord): SearchState {
	return {
		query: getValues(searchParams.q).at(0) ?? "",
		filters: toRecord(facetAttributes, (attribute) => normalizeValues(getValues(searchParams[attribute]))),
	};
}

export function createSearchStateFromUrl(searchParams: URLSearchParams): SearchState {
	const parameters = Object.fromEntries(["q", ...facetAttributes].map((name) => [name, searchParams.getAll(name)]));

	return createSearchState(parameters);
}

export function createSearchParameters(state: SearchState): URLSearchParams {
	const searchParams = new URLSearchParams();
	const query = state.query.trim();

	if (query !== "") {
		searchParams.set("q", query);
	}
	for (const attribute of facetAttributes) {
		for (const value of state.filters[attribute]) {
			searchParams.append(attribute, value);
		}
	}

	return searchParams;
}

function searchResources(state: SearchState, signal?: AbortSignal) {
	return getResources().facetedSearch(
		{
			q: state.query.trim() || "*",
			queryBy: ["title", "summary", "tags"],
			/** Counts ignore the facet's own selection, so that sibling values stay visible after a value has been picked. */
			facets: toRecord(facetAttributes, (attribute) => {
				return { mode: "or" as const, selected: state.filters[attribute] };
			}),
			maxFacetValues,
			perPage: limit,
		},
		{ signal },
	);
}

export function search(
	state: SearchState,
	signal?: AbortSignal,
): Promise<Result<SearchData, SearchAbortedError | SearchError>> {
	return Result.tryPromise({
		try() {
			return searchResources(state, signal);
		},
		catch(cause) {
			return cause instanceof AbortError ? new SearchAbortedError({ cause }) : new SearchError({ cause });
		},
	});
}

function getValues(value: Array<string> | string | undefined): Array<string> {
	return Array.isArray(value) ? value : value == null ? [] : [value];
}

function normalizeValues(values: Array<string>): Array<string> {
	return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}
