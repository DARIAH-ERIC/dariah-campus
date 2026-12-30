import "@acdh-oeaw/cms/admin/admin.css";
import "#/styles/admin.css";

import type { Metadata } from "next";
import { type ReactNode, Suspense } from "react";
import { LocalizedStringProvider } from "react-aria-components/i18n";

import { AdminMain } from "#/app/(admin)/admin/_components/admin-main.tsx";
import { AdminSidebar } from "#/app/(admin)/admin/_components/admin-sidebar.tsx";
import { getAdminSession } from "#/app/(admin)/admin/_lib/get-admin-session.ts";
import { brand, navigation } from "#/lib/cms/navigation.ts";

interface AdminLayoutProps {
	children: ReactNode;
}

const locale = "en-GB";

/** Not indexed, and with the styles of the cms only, which is why this is a root layout of its own. */
export const metadata: Metadata = {
	robots: { index: false, follow: false },
	icons: brand.icon,
};

export default function AdminLayout(props: Readonly<AdminLayoutProps>): ReactNode {
	const { children } = props;

	return (
		<html lang={locale}>
			<body>
				{/** Not included in client bundles, see `turbopack.rules` in `next.config.ts`. */}
				<LocalizedStringProvider locale={locale} />
				<Suspense>
					<AdminShell>{children}</AdminShell>
				</Suspense>
			</body>
		</html>
	);
}

async function AdminShell(props: Readonly<AdminLayoutProps>): Promise<ReactNode> {
	const { children } = props;

	const session = await getAdminSession();

	/** The sign-in page. */
	if (session == null) {
		return <main className="bg-muted px-4 py-8 min-block-dvh sm:px-6">{children}</main>;
	}

	return (
		<div className="flex flex-col min-block-dvh md:flex-row">
			<AdminSidebar brand={brand} sections={navigation} userName={session.identity.name} />
			<AdminMain>{children}</AdminMain>
		</div>
	);
}
