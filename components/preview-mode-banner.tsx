import { getTranslations } from "next-intl/server";
import { draftMode } from "next/headers";
import type { ReactNode } from "react";

export async function PreviewModeBanner(): Promise<ReactNode> {
	const { isEnabled } = await draftMode();

	if (!isEnabled) {
		return null;
	}

	const t = await getTranslations("PreviewModeBanner");

	return (
		<aside className="fixed inset-x-0 inset-be-0 z-10 flex justify-between bg-amber-700 px-4 py-2 font-medium text-white">
			{t("enabled")}
			{/** Not a `Link`, which could be prefetched, and end the preview. */}
			{/* oxlint-disable-next-line @next/next/no-html-link-for-pages */}
			<a className="underline underline-offset-4 hover:no-underline" href="/api/cms/preview/exit">
				{t("disable")}
			</a>
		</aside>
	);
}
