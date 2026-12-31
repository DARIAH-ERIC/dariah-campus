import "@acdh-oeaw/cms/admin/admin.css";
import "#/styles/admin.css";

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LocalizedStringProvider } from "react-aria-components/i18n";

import { brand } from "#/lib/cms/navigation.ts";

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
				{children}
			</body>
		</html>
	);
}
