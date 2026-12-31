import { PageLoader } from "@acdh-oeaw/cms/admin/components";
import { createAdminPage } from "@acdh-oeaw/cms/next/admin";
import { connection } from "next/server";
import { type ReactNode, Suspense } from "react";

import { EntryEditor } from "#/lib/cms/entry-editor.tsx";
import { brand } from "#/lib/cms/navigation.ts";
import { cms } from "#/lib/cms/server.ts";

const CmsPage = createAdminPage(cms, { brand, EntryEditor });

type AdminPageProps = Parameters<typeof CmsPage>[0];

/** All pages of the cms, except the dashboard, and the sign-in page. */
export default function AdminPage(props: Readonly<AdminPageProps>): ReactNode {
	return (
		<Suspense fallback={<PageLoader />}>
			<AdminPageContent {...props} />
		</Suspense>
	);
}

async function AdminPageContent(props: Readonly<AdminPageProps>): Promise<ReactNode> {
	/** See `getAdminSession`. */
	await connection();

	return <CmsPage {...props} />;
}
