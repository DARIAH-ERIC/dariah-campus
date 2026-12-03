/** What the search page shows: the results of a query, narrowed down by filters. */
export interface SearchState {
	/** Trimmed, empty without a query. */
	keyword: string;
	/** Selected values by facet, known values only. */
	filters: Readonly<Record<string, ReadonlyArray<string>>>;
	count: number;
}

export type SearchCommand =
	| { type: "site-search"; keyword: string; category: string; count: number }
	| { type: "event"; category: string; action: string; name: string; value: number };

/** The pages which track searches and filters, as they are named in Matomo. */
export const searchPages = ["search"] as const;

export type SearchPage = (typeof searchPages)[number];

/** Event categories. */
export const searchEventCategories = {
	filter: "Search filter",
	search: "Site search",
} as const;

/**
 * Event actions are `page: subject` - `search: keyword`, `search: tags` - and unique across categories, so the
 * analytics page can read them all from one Events report, with the event names as its subtable: Matomo groups events
 * by action across categories, and its segments select whole visits rather than events, so a category cannot be picked
 * out reliably.
 */
export function getSearchEventAction(page: SearchPage, subject: string): string {
	return `${page}: ${subject}`;
}

/** The subject for the keyword, which is no facet's name. */
export const searchEventSubjects = { keyword: "keyword" } as const;

/**
 * What to tell Matomo about a search page's state, given the state it was last told about - `null` when the user has
 * just arrived on the page:
 *
 * - A new keyword, as a site search, with the page as its category, and as an event, with the page in its action. Both
 *   with the number of results. The site search feeds Matomo's own Site search reports, the event the analytics page,
 *   which needs the number of results per keyword. The keyword is lowercased in the event, as Matomo does for site
 *   searches.
 * - An event for each newly selected filter value, with the number of results it leads to.
 *
 * None of these is a page view in Matomo's reports. A filter value deselected is not tracked, nor is the same keyword
 * with other filters: the filter events say how a search was narrowed down.
 */
export function getSearchCommands(
	page: SearchPage,
	previous: SearchState | null,
	next: SearchState,
): Array<SearchCommand> {
	const commands: Array<SearchCommand> = [];

	if (next.keyword.length > 0 && next.keyword !== previous?.keyword) {
		commands.push(
			{ type: "site-search", keyword: next.keyword, category: page, count: next.count },
			{
				type: "event",
				category: searchEventCategories.search,
				action: getSearchEventAction(page, searchEventSubjects.keyword),
				name: next.keyword.toLowerCase(),
				value: next.count,
			},
		);
	}

	for (const [filter, values] of Object.entries(next.filters)) {
		const previousValues = previous?.filters[filter] ?? [];

		for (const value of values) {
			if (!previousValues.includes(value)) {
				commands.push({
					type: "event",
					category: searchEventCategories.filter,
					action: getSearchEventAction(page, filter),
					name: value,
					value: next.count,
				});
			}
		}
	}

	return commands;
}
