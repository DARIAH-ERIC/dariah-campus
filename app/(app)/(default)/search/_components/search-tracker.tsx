"use client";

import { useEffect, useRef } from "react";

import { useSearch } from "#/app/(app)/(default)/search/_components/search-provider.tsx";
import { type FacetAttribute, facetAttributes } from "#/app/(app)/(default)/search/_lib/search.ts";
import { trackEvent, trackSiteSearch } from "#/lib/analytics/matomo.ts";
import { type SearchState, getSearchCommands } from "#/lib/analytics/search.ts";

/** How long the page's state has to stay the same before it is tracked. */
const delay = 1500;

interface SearchTrackerProps {
	/** The values each facet knows, so that whatever a url says is not tracked as a filter. */
	knownValues: Record<FacetAttribute, Array<string>>;
}

/**
 * Tracks with Matomo how the search page is used - its query and filters, see `getSearchCommands` - neither of which is
 * a page view: `PageViewTracker` tracks one when the user arrives on the page, not when its search params change.
 *
 * A state is tracked once its results have loaded, with their number, and it has stayed the same for a moment, since
 * the search field updates the query with every keystroke: "d", "di" and "dig" are not searches. A state still pending
 * is tracked right away when the user leaves the page, e.g. following a result, which may well be quicker than the
 * delay.
 */
export function SearchTracker(props: Readonly<SearchTrackerProps>): null {
	const { knownValues } = props;

	const { error, hasData, isLoading, pagination, query, selectedFilters } = useSearch();

	/**
	 * `null` while results are loading, or failed to: the number of results is only known once they are in. The state is
	 * serialized, since the effect should only run when it says something new.
	 */
	const key =
		hasData && !isLoading && error == null
			? JSON.stringify({
					keyword: query.trim(),
					filters: Object.fromEntries(
						facetAttributes.map((attribute) => {
							const known = knownValues[attribute];
							return [attribute, selectedFilters[attribute].filter((value) => known.includes(value))];
						}),
					),
					count: pagination.total,
				} satisfies SearchState)
			: null;

	const trackedRef = useRef<SearchState | null>(null);
	const pendingRef = useRef<{ pathname: string; track: () => void } | null>(null);

	useEffect(() => {
		/** A state superseded by one still loading is never tracked. */
		if (key == null) {
			pendingRef.current = null;
			return;
		}

		const state = JSON.parse(key) as SearchState;
		const pending = {
			pathname: window.location.pathname,
			track: () => {
				if (pendingRef.current !== pending) {
					return;
				}
				pendingRef.current = null;

				for (const command of getSearchCommands("search", trackedRef.current, state)) {
					if (command.type === "site-search") {
						trackSiteSearch(command.keyword, command.category, command.count);
					} else {
						trackEvent(command.category, command.action, command.name, command.value);
					}
				}
				trackedRef.current = state;
			},
		};
		pendingRef.current = pending;

		const { track } = pending;
		const timeout = window.setTimeout(track, delay);
		window.addEventListener("pagehide", track);

		return () => {
			window.clearTimeout(timeout);
			window.removeEventListener("pagehide", track);
		};
	}, [key]);

	/**
	 * On unmount, a pending state is tracked if the user left the page - before the next page's view, as effects are
	 * cleaned up before new ones run. A state superseded by a new one is never tracked: `pendingRef` holds the new one by
	 * then.
	 */
	useEffect(
		() => () => {
			const pending = pendingRef.current;

			if (pending != null && pending.pathname !== window.location.pathname) {
				pending.track();
			}
		},
		[],
	);

	return null;
}
