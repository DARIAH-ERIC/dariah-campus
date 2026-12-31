import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { RichText } from "#/components/content/rich-text.tsx";
import { PageTitle } from "#/components/page-title.tsx";
import { createClient } from "#/lib/content/create-client.ts";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("ImprintPage");

	const metadata: Metadata = {
		title: t("meta.title"),
	};

	return metadata;
}

export default async function ImprintPage(): Promise<ReactNode> {
	const t = await getTranslations("ImprintPage");

	const client = await createClient();

	const { content } = await client.singletons.legalNotice.get();

	return (
		<div className="mx-auto grid max-w-screen-lg content-start gap-y-24 px-4 py-8 inline-full xs:px-8 xs:py-16 md:py-24">
			<div className="grid gap-y-4">
				<PageTitle>{t("title")}</PageTitle>
			</div>
			<div className="prose">
				<RichText content={content} />
			</div>
		</div>
	);
}
