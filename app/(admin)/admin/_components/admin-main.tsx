"use client";

import { usePathname, useRouter } from "next/navigation";
import { type MouseEvent, type ReactNode, Suspense, useEffect, useRef } from "react";

import { hasUnsavedChanges } from "#/app/(admin)/admin/_lib/has-unsaved-changes.ts";

interface AdminMainProps {
	children: ReactNode;
}

/** Returns where a click leads to, when that is another page of the cms, and it should open in the same tab. */
function getAdminHref(event: MouseEvent): string | null {
	if (event.defaultPrevented || event.button !== 0) {
		return null;
	}

	if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
		return null;
	}

	const link = event.target instanceof Element ? event.target.closest("a") : null;

	if (link == null || link.hasAttribute("download") || (link.target !== "" && link.target !== "_self")) {
		return null;
	}

	const url = new URL(link.href, window.location.href);

	if (url.origin !== window.location.origin || (url.pathname !== "/admin" && !url.pathname.startsWith("/admin/"))) {
		return null;
	}

	return `${url.pathname}${url.search}${url.hash}`;
}

/** Entries, singletons, and media files. */
function isEditor(pathname: string): boolean {
	return /^\/admin\/(?:collections\/[^/]+\/.+|media\/.+|singletons\/.+)$/.test(pathname);
}

/** Separate from `AdminMain`, because the path is not known when prerendering, and must not keep the page waiting. */
function HistoryNavigationHandler(): ReactNode {
	const pathname = usePathname();
	const router = useRouter();
	const isHistoryNavigationRef = useRef(false);

	useEffect(() => {
		function onPopState() {
			isHistoryNavigationRef.current = true;
		}

		/** Going back stays in the document, so the browser does not warn about unsaved changes. */
		function onNavigate(event: NavigateEvent) {
			if (event.navigationType !== "traverse" || !event.cancelable || !event.destination.sameDocument) {
				return;
			}

			if (hasUnsavedChanges() && !window.confirm("Leave this page? Changes you made may not be saved.")) {
				event.preventDefault();
			}
		}

		/** Not available in older browsers. */
		const navigation = "navigation" in window ? window.navigation : null;

		window.addEventListener("popstate", onPopState);
		navigation?.addEventListener("navigate", onNavigate);

		return () => {
			window.removeEventListener("popstate", onPopState);
			navigation?.removeEventListener("navigate", onNavigate);
		};
	}, []);

	/**
	 * When going back, the router shows the page as it was, e.g. without a draft which was saved in the meantime. Editors
	 * are not refreshed, because they may have unsaved changes.
	 */
	useEffect(() => {
		if (isHistoryNavigationRef.current && !isEditor(pathname)) {
			router.refresh();
		}

		isHistoryNavigationRef.current = false;
	}, [pathname, router]);

	return null;
}

/** The views of the cms use `<a>`, i.e. would reload the whole document, including the sidebar. */
export function AdminMain(props: Readonly<AdminMainProps>): ReactNode {
	const { children } = props;

	const router = useRouter();

	return (
		// oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
		<main
			className="flex-1 px-4 pbs-6 pbe-12 min-inline-0 sm:px-6 lg:px-10"
			onClick={(event) => {
				const href = getAdminHref(event);

				/** Without `preventDefault`, the browser leaves the document, and warns about unsaved changes. */
				if (href != null && !hasUnsavedChanges()) {
					event.preventDefault();
					router.push(href);
				}
			}}
		>
			<Suspense>
				<HistoryNavigationHandler />
			</Suspense>
			<div className="mx-auto max-inline-5xl">{children}</div>
		</main>
	);
}
