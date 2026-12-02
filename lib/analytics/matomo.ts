declare global {
	interface Window {
		_paq?: Array<Array<unknown>>;
	}
}

/** Matomo reads a visit's campaign from these, so they are kept in the urls it is sent. */
const campaignParamPrefixes = ["matomo_", "mtm_", "pk_", "utm_"];

/**
 * The url a page view is reported with: the page's path, without its search params - other than a campaign's - so
 * Matomo lists a page once, rather than once for every combination of params. What the params say about how the search
 * page is used - its query and filters - is tracked separately, see `SearchTracker`.
 */
export function getPageViewUrl(url: URL): string {
	const result = new URL(url.pathname, url.origin);

	for (const [name, value] of url.searchParams) {
		if (campaignParamPrefixes.some((prefix) => name.toLowerCase().startsWith(prefix))) {
			result.searchParams.append(name, value);
		}
	}

	return result.href;
}

/** So each page view is reported with the url the user came from. */
let previousUrl: string | null = null;

/** Commands are queued in `window._paq` until `matomo.js` has loaded. */
function push(...commands: Array<Array<unknown>>): void {
	const _paq = window._paq ?? [];
	window._paq = _paq;

	_paq.push(...commands);
}

/** Searches and events which follow are reported with the page view's url. */
export function trackPageView(url: string, title = document.title): void {
	if (previousUrl != null) {
		push(["setReferrerUrl", previousUrl]);
	}
	push(["setCustomUrl", url], ["setDocumentTitle", title], ["trackPageView"], ["enableLinkTracking"]);

	previousUrl = url;
}

/** Not a page view in Matomo's reports. */
export function trackSiteSearch(keyword: string, category: string, count: number): void {
	push(["trackSiteSearch", keyword, category, count]);
}

export function trackEvent(category: string, action: string, name: string, value?: number): void {
	push(value != null ? ["trackEvent", category, action, name, value] : ["trackEvent", category, action, name]);
}
