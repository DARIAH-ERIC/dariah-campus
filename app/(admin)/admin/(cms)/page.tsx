import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Dashboard } from "#/app/(admin)/admin/_components/dashboard.tsx";
import { brand, navigation } from "#/lib/cms/navigation.ts";

export const metadata: Metadata = {
	title: ["Dashboard", brand.name].join(" | "),
};

/** Replaces the default dashboard of the cms, to group content in the same way as in the sidebar. */
export default function DashboardPage(): ReactNode {
	return <Dashboard sections={navigation} />;
}
