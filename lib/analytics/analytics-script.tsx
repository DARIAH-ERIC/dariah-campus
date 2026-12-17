"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { Fragment, type ReactNode, useEffect } from "react";

import { getPageViewUrl, trackPageView } from "#/lib/analytics/matomo.ts";

interface AnalyticsProps {
	baseUrl: string | undefined;
	id: number | undefined;
}

export function AnalyticsScript(props: Readonly<AnalyticsProps>): ReactNode {
	const { baseUrl, id } = props;

	if (baseUrl == null || id == null) {
		return null;
	}

	return (
		<Fragment>
			<Script
				dangerouslySetInnerHTML={{
					__html: `(${String(createAnalyticsScript)})("${baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`}", "${String(id)}");`,
				}}
				id="analytics-script"
			/>
			<PageViewTracker />
		</Fragment>
	);
}

function createAnalyticsScript(baseUrl: string, id: number): void {
	const _paq = (window._paq = window._paq ?? []);
	_paq.push(["disableCookies"]);
	_paq.push(["enableHeartBeatTimer"]);
	const u = baseUrl;
	_paq.push(["setTrackerUrl", `${u}matomo.php`]);
	_paq.push(["setSiteId", id]);
	const d = document,
		g = d.createElement("script"),
		s = d.querySelectorAll("script")[0];
	g.async = true;
	g.src = `${u}matomo.js`;
	s?.parentNode?.insertBefore(g, s);
}

/**
 * A page view is tracked when the user arrives on a page, i.e. when the path changes. Search params changing on the
 * same page - the search page's query typed, a filter toggled - is not a new page view: the search page tracks those
 * itself, see `SearchTracker`. The params are read from `window.location`, which has been updated by the time the
 * effect runs, for the campaign params of the landing page.
 */
function PageViewTracker(): ReactNode {
	const pathname = usePathname();

	useEffect(() => {
		trackPageView(getPageViewUrl(new URL(`${pathname}${window.location.search}`, window.location.origin)));
	}, [pathname]);

	return null;
}
