import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Figure } from "#/app/(app)/(default)/analytics/_components/figure.tsx";
import { UsageTable } from "#/app/(app)/(default)/analytics/_components/usage-table.tsx";
import type { FacetAttribute } from "#/app/(app)/(default)/search/_lib/search.ts";
import {
	type PageSearchAnalytics,
	getSearchAnalytics,
	minKeywordVisits,
	searchAnalyticsDays,
} from "#/lib/analytics/data.ts";
import { client } from "#/lib/content/client/index.ts";

/**
 * How the search page was used over the last `searchAnalyticsDays` days: the number of searches and how many found
 * nothing, the most searched keywords, those which found nothing, and the filter values selected most often. Keywords
 * are listed only when searched in a few visits at least: they are free text, and the page is public.
 *
 * Filter values are ids in Matomo; they are shown with their names, falling back to the id for one no longer known.
 */
export async function SearchAnalytics(): Promise<ReactNode> {
	const [pages, t, tSearch, format, valueLabels] = await Promise.all([
		getSearchAnalytics(),
		getTranslations("AnalyticsPage"),
		getTranslations("SearchPage"),
		getFormatter(),
		getFilterValueLabels(),
	]);

	if (pages == null) {
		return null;
	}

	const filterLabels: Record<FacetAttribute, string> = {
		locale: tSearch("locale"),
		tags: tSearch("tags"),
		"content-type": tSearch("content-types"),
		people: tSearch("people"),
		sources: tSearch("sources"),
	};

	/** A filter tracked earlier may no longer be one of the search page's facets. */
	function isFacetAttribute(filter: string): filter is FacetAttribute {
		return Object.hasOwn(filterLabels, filter);
	}

	function getFilterLabel(filter: string): string {
		return isFacetAttribute(filter) ? filterLabels[filter] : filter;
	}

	function getValueLabel(filter: string, value: string): { label: string; href?: string | undefined } {
		return (isFacetAttribute(filter) ? valueLabels[filter].get(value) : undefined) ?? { label: value };
	}

	function renderPage(page: PageSearchAnalytics): ReactNode {
		return (
			<div key={page.page} className="grid gap-y-8">
				<dl className="grid gap-6 sm:grid-cols-2">
					<Figure label={t("searches")} value={format.number(page.searches)} />
					{page.searches > 0 ? (
						<Figure
							label={t("searches-without-results")}
							value={format.number(page.searchesWithoutResults / page.searches, {
								style: "percent",
								maximumFractionDigits: 0,
							})}
						/>
					) : null}
				</dl>

				<div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
					<UsageTable
						caption={t("most-searched-terms")}
						columns={[t("search-term"), t("searches")]}
						empty={t("no-terms", { visits: minKeywordVisits })}
						rows={page.keywords.map((keyword) => {
							return { key: keyword.keyword, cells: [{ label: keyword.keyword }], value: keyword.searches };
						})}
					/>
					<UsageTable
						caption={t("terms-without-results")}
						columns={[t("search-term"), t("searches")]}
						empty={t("no-terms-without-results", { visits: minKeywordVisits })}
						rows={page.keywordsWithoutResults.map((keyword) => {
							return { key: keyword.keyword, cells: [{ label: keyword.keyword }], value: keyword.searches };
						})}
					/>
					<UsageTable
						caption={t("most-used-filters")}
						columns={[t("filter"), t("value"), t("times-selected")]}
						empty={t("no-filters")}
						rows={page.filters.map((filter) => {
							return {
								key: `${filter.filter}:${filter.value}`,
								cells: [{ label: getFilterLabel(filter.filter) }, getValueLabel(filter.filter, filter.value)],
								value: filter.selections,
							};
						})}
					/>
				</div>
			</div>
		);
	}

	const pagesWithData = pages.filter((page) => page.searches > 0 || page.filters.length > 0);

	return (
		<section aria-labelledby="analytics-searches" className="grid gap-y-8">
			<h2 className="text-2xl font-bold" id="analytics-searches">
				{t("searches-and-filters")}
			</h2>
			<p>{t("search-description", { days: searchAnalyticsDays, visits: minKeywordVisits })}</p>
			{pagesWithData.length > 0 ? (
				pagesWithData.map((page) => renderPage(page))
			) : (
				<p className="text-neutral-600">{t("nothing-tracked")}</p>
			)}
		</section>
	);
}

/** The filter values' labels, as on the search page, with a link to a value's own page where there is one. */
async function getFilterValueLabels(): Promise<
	Record<FacetAttribute, Map<string, { label: string; href?: string | undefined }>>
> {
	const [languages, types, tags, people, sources] = await Promise.all([
		client.collections.contentLanguages.byId(),
		client.collections.contentTypes.byId(),
		client.collections.tags.all(),
		client.collections.people.all(),
		client.collections.sources.all(),
	]);

	return {
		locale: new Map(Array.from(languages, ([id, language]) => [id, { label: language.label }])),
		"content-type": new Map(Array.from(types, ([id, type]) => [id, { label: type.label }])),
		tags: new Map(tags.map((tag) => [tag.id, { label: tag.metadata.name, href: tag.href }])),
		people: new Map(people.map((person) => [person.id, { label: person.metadata.name, href: person.href }])),
		sources: new Map(sources.map((source) => [source.id, { label: source.metadata.name, href: source.href }])),
	};
}
