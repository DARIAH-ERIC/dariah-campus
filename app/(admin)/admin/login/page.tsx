import { PageLoader } from "@acdh-oeaw/cms/admin/components";
import { createAdminPage } from "@acdh-oeaw/cms/next/admin";
import { connection } from "next/server";
import { type ReactNode, Suspense } from "react";

import { EntryEditor } from "#/lib/cms/entry-editor.tsx";
import { brand } from "#/lib/cms/navigation.ts";
import { cms } from "#/lib/cms/server.ts";

const CmsPage = createAdminPage(cms, { brand, EntryEditor });

type LoginPageProps = Pick<Parameters<typeof CmsPage>[0], "searchParams">;

/** The only page without the sidebar. */
export default function LoginPage(props: Readonly<LoginPageProps>): ReactNode {
	const { searchParams } = props;

	return (
		<main className="bg-muted px-4 py-8 min-block-dvh sm:px-6">
			<Suspense fallback={<PageLoader />}>
				<LoginPageContent searchParams={searchParams} />
			</Suspense>
		</main>
	);
}

async function LoginPageContent(props: Readonly<LoginPageProps>): Promise<ReactNode> {
	const { searchParams } = props;

	/** See `getAdminSession`. */
	await connection();

	return <CmsPage params={Promise.resolve({ path: ["login"] })} searchParams={searchParams} />;
}
