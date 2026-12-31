import { keyByToMap } from "@acdh-oeaw/lib";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { SearchField } from "#/app/(app)/(default)/search/_components/search-field.tsx";
import { SearchFilterBar } from "#/app/(app)/(default)/search/_components/search-filter-bar.tsx";
import { SearchProvider } from "#/app/(app)/(default)/search/_components/search-provider.tsx";
import { SearchResults } from "#/app/(app)/(default)/search/_components/search-results.tsx";
import { SearchStats } from "#/app/(app)/(default)/search/_components/search-stats.tsx";
import { SearchTracker } from "#/app/(app)/(default)/search/_components/search-tracker.tsx";
import { type FacetAttribute, createSearchState } from "#/app/(app)/(default)/search/_lib/search.ts";
import { LoadingIndicator } from "#/components/loading-indicator.tsx";
import { PageTitle } from "#/components/page-title.tsx";
import { client } from "#/lib/content/client/index.ts";

/** Links to the search page should not render results for every reader who could follow them, see `components/link.tsx`. */
export const ensureStatic = "prefetch";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("SearchPage");

	const metadata: Metadata = {
		title: t("meta.title"),
	};

	return metadata;
}

interface SearchPageProps {
	searchParams: Promise<Record<string, Array<string> | string | undefined>>;
}

export default async function SearchPage(props: Readonly<SearchPageProps>): Promise<ReactNode> {
	const { searchParams } = props;

	const t = await getTranslations("SearchPage");

	return (
		<div className="mx-auto grid content-start gap-y-12 px-4 py-8 inline-full max-inline-7xl min-block-[calc(100dvh-100px)] xs:px-8 xs:py-16 md:py-24">
			<div className="grid gap-y-4">
				<PageTitle>{t("title")}</PageTitle>
			</div>

			{/** Search term, filters, and results all depend on the url. */}
			<Suspense
				fallback={
					<div className="grid place-content-center py-24">
						<LoadingIndicator />
					</div>
				}
			>
				<Search searchParams={searchParams} />
			</Suspense>
		</div>
	);
}

async function Search(props: Readonly<SearchPageProps>): Promise<ReactNode> {
	/** Not using github reader, because results returned from `typesense` will only include content from `main` branch. */
	// const client = await createClient()

	/**
	 * Ensure `content` fields, which are function components and cannot be passed through the server-client serialization
	 * boundary, are omitted.
	 */
	const [searchParams, t, people, sources, tags, contentLanguagesById, contentTypesById] = await Promise.all([
		props.searchParams,
		getTranslations("SearchPage"),
		client.collections.people.all(),
		client.collections.sources.all(),
		client.collections.tags.all(),
		client.collections.contentLanguages.byId(),
		client.collections.contentTypes.byId(),
	]);
	const peopleById = keyByToMap(
		people.map((person) => {
			const { image, name } = person.metadata;
			return { id: person.id, href: person.href, image, name };
		}),
		(person) => person.id,
	);
	const sourcesById = keyByToMap(
		sources.map((source) => {
			const { name } = source.metadata;
			return { id: source.id, href: source.href, name };
		}),
		(source) => source.id,
	);
	const tagsById = keyByToMap(
		tags.map((tag) => {
			const { description, name } = tag.metadata;
			return { id: tag.id, description, href: tag.href, name };
		}),
		(tag) => tag.id,
	);
	const knownValues = {
		locale: Array.from(contentLanguagesById.keys()),
		tags: Array.from(tagsById.keys()),
		"content-type": Array.from(contentTypesById.keys()),
		people: Array.from(peopleById.keys()),
		sources: Array.from(sourcesById.keys()),
	} satisfies Record<FacetAttribute, Array<string>>;

	return (
		<SearchProvider initialState={createSearchState(searchParams)}>
			<SearchTracker knownValues={knownValues} />
			<SearchField label={t("search")} />

			<div className="grid gap-y-6">
				<SearchFilterBar
					contentTypesById={contentTypesById}
					localesById={contentLanguagesById}
					peopleById={peopleById}
					sourcesById={sourcesById}
					tagsById={tagsById}
				/>

				<SearchStats />

				<section>
					<SearchResults peopleById={peopleById} peopleLabel={t("authors-editors-contributors")} />
				</section>
			</div>
		</SearchProvider>
	);
}
