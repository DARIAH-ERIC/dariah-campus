import { type ReactNode, Suspense } from "react";

import { AdminMain } from "#/app/(admin)/admin/_components/admin-main.tsx";
import { AdminSidebar } from "#/app/(admin)/admin/_components/admin-sidebar.tsx";
import { getAdminSession } from "#/app/(admin)/admin/_lib/get-admin-session.ts";
import { brand, navigation } from "#/lib/cms/navigation.ts";

interface CmsLayoutProps {
	children: ReactNode;
}

/**
 * Everything outside of suspense boundaries is prerendered, and **can be requested without signing in**, even though
 * the proxy redirects from the pages. Only what is public anyway may be rendered there, e.g. labels from the config.
 * Parts which show anything else have to check the session themselves.
 */
export default function CmsLayout(props: Readonly<CmsLayoutProps>): ReactNode {
	const { children } = props;

	return (
		<div className="flex flex-col min-block-dvh md:flex-row">
			<AdminSidebar
				brand={brand}
				sections={navigation}
				userName={
					<Suspense>
						<UserName />
					</Suspense>
				}
			/>
			<AdminMain>{children}</AdminMain>
		</div>
	);
}

async function UserName(): Promise<ReactNode> {
	const session = await getAdminSession();

	return session?.identity.name;
}
