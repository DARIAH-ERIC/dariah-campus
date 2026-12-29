import { createTypesenseAdminClient, createTypesenseIndexClient, indexDocuments } from "@acdh-oeaw/typesense-lib";
import { Result } from "better-result";

import { type ResourceDocument, resourcesCollection } from "#/lib/search/collections/resources.ts";
import { SearchApiKeyError, SearchCollectionError, SearchImportError } from "#/lib/search/errors.ts";

export interface CreateSearchAdminServiceParams {
	apiKey: string;
	url: string;
}

// oxlint-disable-next-line @typescript-eslint/explicit-module-boundary-types
export function createSearchAdminService(params: CreateSearchAdminServiceParams) {
	const adminClient = createTypesenseAdminClient(params);
	const indexClient = createTypesenseIndexClient(params);

	const alias = resourcesCollection.name;

	/** Collections which the library did not create itself, i.e. the ones from before we used it, are kept by default. */
	const options = { client: indexClient, deletePreviousCollection: true };

	return {
		apiKeys: {
			create(): Promise<Result<string, SearchApiKeyError>> {
				return Result.tryPromise({
					async try() {
						const { value } = await adminClient.keys.create({
							description: "Search API key",
							actions: ["documents:export", "documents:get", "documents:search"],
							collections: [alias],
						});

						return value;
					},
					catch(cause) {
						return new SearchApiKeyError({ cause });
					},
				});
			},
		},

		collections: {
			resources: {
				/** Ensures the alias exists, pointing to an empty collection if there is nothing to point to yet. */
				create(): Promise<Result<void, SearchCollectionError>> {
					return Result.tryPromise({
						async try() {
							if ((await indexClient.aliases.retrieve(alias)) != null) {
								return;
							}

							await indexDocuments(resourcesCollection, [], { ...options, allowEmpty: true });
						},
						catch(cause) {
							return new SearchCollectionError({ cause });
						},
					});
				},

				/** Points the alias to a new, empty collection, and deletes previous ones. */
				reset(): Promise<Result<void, SearchCollectionError>> {
					return Result.tryPromise({
						async try() {
							await indexDocuments(resourcesCollection, [], { ...options, allowEmpty: true });
						},
						catch(cause) {
							return new SearchCollectionError({ cause });
						},
					});
				},

				/** Builds a new collection from `documents`, and swaps the alias only once ingestion has succeeded. */
				replace(documents: Array<ResourceDocument>): Promise<Result<void, SearchImportError>> {
					return Result.tryPromise({
						async try() {
							await indexDocuments(resourcesCollection, documents, options);
						},
						catch(cause) {
							return new SearchImportError({ cause });
						},
					});
				},
			},
		},
	};
}

export type SearchAdminService = ReturnType<typeof createSearchAdminService>;
