import { PageLoader } from "@acdh-oeaw/cms/admin/components";
import { loadDashboard } from "@acdh-oeaw/cms/admin/pages";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";

import { Dashboard } from "#/app/(admin)/admin/_components/dashboard.tsx";
import { getAdminSession } from "#/app/(admin)/admin/_lib/get-admin-session.ts";
import { brand, navigation } from "#/lib/cms/navigation.ts";
import { cms } from "#/lib/cms/server.ts";

export const metadata: Metadata = {
	title: ["Dashboard", brand.name].join(" | "),
};

/** Replaces the default dashboard of the cms, to group content in the same way as in the sidebar. */
export default function DashboardPage(): ReactNode {
	return (
		<Suspense fallback={<PageLoader />}>
			<DashboardContent />
		</Suspense>
	);
}

async function DashboardContent(): Promise<ReactNode> {
	const session = await getAdminSession();
	const page = await loadDashboard(cms, session);

	if (page.type === "redirect") {
		redirect(page.location);
	}

	if (page.type !== "ok" || session == null) {
		return null;
	}

	return <Dashboard {...page.props} sections={navigation} userName={session.identity.name} />;
}
