import "server-nodejs-only";

import { type DashboardProps, loadDashboard } from "@acdh-oeaw/cms/admin/pages";
import { redirect } from "next/navigation";
import { cache } from "react";

import { getAdminSession } from "#/app/(admin)/admin/_lib/get-admin-session.ts";
import { cms } from "#/lib/cms/server.ts";

interface Dashboard extends Pick<DashboardProps, "drafts" | "previewUrl"> {
	/** Number of entries, by collection. */
	counts: Map<string, number>;
	/** Number of drafts, by the page which lists them. */
	draftCounts: Map<string, number>;
	userName: string;
}

/** Loads the data once for all parts of the dashboard. Redirects users who are not signed in. */
export const getDashboard = cache(async function getDashboard(): Promise<Dashboard> {
	const session = await getAdminSession();
	const page = await loadDashboard(cms, session);

	if (page.type !== "ok" || session == null) {
		redirect(page.type === "redirect" ? page.location : "/admin/login");
	}

	const { collections, drafts, previewUrl } = page.props;

	const draftCounts = new Map<string, number>();

	for (const { target } of drafts) {
		const href =
			target.kind === "singleton"
				? `/admin/singletons/${target.singleton}`
				: target.collection === "media"
					? "/admin/media"
					: `/admin/collections/${target.collection}`;

		draftCounts.set(href, (draftCounts.get(href) ?? 0) + 1);
	}

	return {
		counts: new Map(collections.map((collection) => [collection.name, collection.count])),
		draftCounts,
		drafts,
		previewUrl,
		userName: session.identity.name,
	};
});
