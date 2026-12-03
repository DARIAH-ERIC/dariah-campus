import "server-only";

import { unstable_cache as cache } from "next/cache";
import * as v from "valibot";

import { env } from "#/configs/env.config.ts";
import { type SearchPage, getSearchEventAction, searchEventSubjects, searchPages } from "#/lib/analytics/search.ts";
import { request } from "#/lib/request/index.ts";

/** How many months the analytics page shows, up to and including the current one. */
export const analyticsMonths = 12;

/** How many days, up to and including today, the analytics page reports searches and filters for. */
export const searchAnalyticsDays = 90;

/**
 * Keywords are only listed when searched in at least this many visits: they are free text, which may say who searched
 * for them, and the analytics page is public.
 */
export const minKeywordVisits = 3;

/** How many keywords, and filter values, the analytics page lists per page at most. */
const maxRows = 15;

/**
 * Matomo archives the current period's reports periodically - by default at most every 15 minutes, or on its cron job's
 * schedule - so an hour's cache leaves the numbers about an hour behind at most.
 */
const revalidate = 60 * 60;

export interface MonthlyVisits {
	/** `YYYY-MM`, in the time zone of the site in matomo. */
	month: string;
	visits: number;
	/**
	 * `null` when matomo does not process unique visitors for months - see `enable_processing_unique_visitors_month` in
	 * its `config.ini.php`.
	 */
	uniqueVisitors: number | null;
	pageViews: number;
	/** Searches on the search page. `null` for months before the first with any, taken to be before they were tracked. */
	searches: number | null;
}

/** Matomo answers a failed api call with a `200`, and the error in the body. */
const ErrorResponseSchema = v.object({ result: v.literal("error"), message: v.string() });

const MonthSchema = v.union([
	v.object({ nb_visits: v.number(), nb_uniq_visitors: v.nullish(v.number()) }),
	/** A month without visits, including those before the site was added to matomo. */
	v.pipe(
		v.tuple([]),
		v.transform(() => {
			return { nb_visits: 0, nb_uniq_visitors: 0 };
		}),
	),
]);

const MonthKeySchema = v.pipe(v.string(), v.regex(/^\d{4}-\d{2}$/));

/** Keyed by `YYYY-MM`. */
const MonthsResponseSchema = v.record(MonthKeySchema, MonthSchema);

const ActionsMonthSchema = v.union([
	v.object({ nb_pageviews: v.optional(v.number(), 0), nb_searches: v.optional(v.number(), 0) }),
	/** A month without actions. */
	v.pipe(
		v.tuple([]),
		v.transform(() => {
			return { nb_pageviews: 0, nb_searches: 0 };
		}),
	),
]);

/** Keyed by `YYYY-MM`. */
const ActionsMonthsResponseSchema = v.record(MonthKeySchema, ActionsMonthSchema);

const EventRowSchema = v.object({
	label: v.string(),
	nb_events: v.number(),
	nb_visits: v.number(),
	/** `null` for events tracked without a value, e.g. those of other trackers on the site. */
	max_event_value: v.nullish(v.number()),
});

/** Events by action, each with its events by name as a subtable - asked for with `expanded`. */
const EventsResponseSchema = v.array(
	v.object({ ...EventRowSchema.entries, subtable: v.optional(v.array(EventRowSchema), []) }),
);

const PageUrlRowSchema = v.object({
	label: v.string(),
	nb_hits: v.number(),
	/** Present on leaf rows, i.e. actual pages rather than path segments. */
	url: v.optional(v.string()),
});

const PageUrlsResponseSchema = v.array(PageUrlRowSchema);

/** Whether the token and site id are set, without which the analytics page has nothing to show. */
export function isAnalyticsConfigured(): boolean {
	return env.MATOMO_API_TOKEN != null && env.NEXT_PUBLIC_MATOMO_ID != null && env.NEXT_PUBLIC_MATOMO_BASE_URL != null;
}

/**
 * Calls a method of Matomo's reporting api for the site. `null` when matomo is not configured, see
 * `isAnalyticsConfigured`.
 *
 * The token is sent in the request body, never in the url, where it would end up in access logs.
 */
async function callMatomo(method: string, params: Record<string, string>): Promise<unknown> {
	const token = env.MATOMO_API_TOKEN;
	const siteId = env.NEXT_PUBLIC_MATOMO_ID;
	const baseUrl = env.NEXT_PUBLIC_MATOMO_BASE_URL;

	if (token == null || siteId == null || baseUrl == null) {
		return null;
	}

	const url = new URL("./index.php", baseUrl);
	url.search = new URLSearchParams({
		module: "API",
		method,
		idSite: String(siteId),
		format: "JSON",
		...params,
	}).toString();

	const result = await request(url, {
		method: "post",
		body: new URLSearchParams({ token_auth: token }),
		responseType: "json",
		/** Cached with `unstable_cache` instead, which also caches the parsing. */
		cache: "no-store",
	});

	const { data } = result.unwrap();

	const error = v.safeParse(ErrorResponseSchema, data);
	if (error.success) {
		throw new Error(`Matomo api error: ${error.output.message}`);
	}

	return data;
}

/**
 * Visits, unique visitors, page views and searches per month, oldest first, ending with the current month, which is
 * still in progress. `null` when matomo is not configured.
 */
export const getMonthlyVisits = cache(
	async function getMonthlyVisits(): Promise<Array<MonthlyVisits> | null> {
		const params = { period: "month", date: `last${String(analyticsMonths)}` };

		const [visits, actions] = await Promise.all([
			callMatomo("VisitsSummary.get", params),
			callMatomo("Actions.get", params),
		]);

		if (visits == null || actions == null) {
			return null;
		}

		const actionsByMonth = v.parse(ActionsMonthsResponseSchema, actions);
		let isSearchTracked = false;

		return Object.entries(v.parse(MonthsResponseSchema, visits))
			.toSorted(([a], [b]) => a.localeCompare(b))
			.map(([month, value]) => {
				const monthActions = actionsByMonth[month];
				const monthSearches = monthActions?.nb_searches ?? 0;
				isSearchTracked ||= monthSearches > 0;

				return {
					month,
					visits: value.nb_visits,
					uniqueVisitors: value.nb_uniq_visitors ?? null,
					pageViews: monthActions?.nb_pageviews ?? 0,
					searches: isSearchTracked ? monthSearches : null,
				};
			});
	},
	["analytics", "monthly-visits"],
	{ revalidate },
);

export interface PageUsage {
	/** The page's path, e.g. `/resources/hosted/some-resource`. */
	pathname: string;
	pageViews: number;
}

/**
 * The most viewed pages over the last `searchAnalyticsDays` days. Page views are tracked without search params, see
 * `getPageViewUrl`, so each page is listed once. `null` when matomo is not configured.
 */
export const getTopPages = cache(
	async function getTopPages(): Promise<Array<PageUsage> | null> {
		const data = await callMatomo("Actions.getPageUrls", {
			period: "range",
			date: `last${String(searchAnalyticsDays)}`,
			flat: "1",
			filter_sort_column: "nb_hits",
			filter_sort_order: "desc",
			filter_limit: String(maxRows),
		});

		if (data == null) {
			return null;
		}

		return v.parse(PageUrlsResponseSchema, data).map((row) => {
			const pathname = row.url != null ? new URL(row.url).pathname : `/${row.label.replace(/^\//, "")}`;

			return { pathname, pageViews: row.nb_hits };
		});
	},
	["analytics", "top-pages"],
	{ revalidate },
);

export interface KeywordUsage {
	keyword: string;
	searches: number;
}

export interface FilterUsage {
	/** The facet's name in the page's url, e.g. `tags`. */
	filter: string;
	value: string;
	/** How often the value was selected. */
	selections: number;
}

export interface PageSearchAnalytics {
	page: SearchPage;
	searches: number;
	/** Searches which found nothing. */
	searchesWithoutResults: number;
	/** The most searched keywords, lowercased, searched in at least `minKeywordVisits` visits. */
	keywords: Array<KeywordUsage>;
	/** The most searched keywords which found nothing, searched in at least `minKeywordVisits` visits. */
	keywordsWithoutResults: Array<KeywordUsage>;
	/** The filter values selected most often. */
	filters: Array<FilterUsage>;
}

function toKeywordUsage(row: v.InferOutput<typeof EventRowSchema>): KeywordUsage {
	return { keyword: row.label, searches: row.nb_events };
}

/**
 * Searches and filters per page over the last `searchAnalyticsDays` days, read from the events `SearchTracker` tracks -
 * see `getSearchCommands`. `null` when matomo is not configured.
 *
 * A keyword counts as without results when none of its searches found anything, which is close enough: the number of
 * results only changes as resources are added or removed.
 */
export const getSearchAnalytics = cache(
	async function getSearchAnalytics(): Promise<Array<PageSearchAnalytics> | null> {
		const data = await callMatomo("Events.getAction", {
			period: "range",
			date: `last${String(searchAnalyticsDays)}`,
			secondaryDimension: "eventName",
			expanded: "1",
			filter_limit: "-1",
		});

		if (data == null) {
			return null;
		}

		const actions = new Map(v.parse(EventsResponseSchema, data).map((row) => [row.label, row.subtable]));

		return searchPages.map((page) => {
			const keywords = actions.get(getSearchEventAction(page, searchEventSubjects.keyword)) ?? [];
			const prefix = getSearchEventAction(page, "");

			const filters: Array<FilterUsage> = [];
			for (const [action, names] of actions) {
				const filter = action.slice(prefix.length);

				if (!action.startsWith(prefix) || filter === searchEventSubjects.keyword) {
					continue;
				}

				for (const row of names) {
					filters.push({ filter, value: row.label, selections: row.nb_events });
				}
			}

			const listedKeywords = keywords
				.filter((row) => row.nb_visits >= minKeywordVisits)
				.toSorted((a, b) => b.nb_events - a.nb_events);

			return {
				page,
				searches: keywords.reduce((sum, row) => sum + row.nb_events, 0),
				searchesWithoutResults: keywords
					.filter((row) => row.max_event_value === 0)
					.reduce((sum, row) => sum + row.nb_events, 0),
				keywords: listedKeywords.slice(0, maxRows).map((row) => toKeywordUsage(row)),
				keywordsWithoutResults: listedKeywords
					.filter((row) => row.max_event_value === 0)
					.slice(0, maxRows)
					.map((row) => toKeywordUsage(row)),
				filters: filters.toSorted((a, b) => b.selections - a.selections).slice(0, maxRows),
			};
		});
	},
	["analytics", "search"],
	{ revalidate },
);
