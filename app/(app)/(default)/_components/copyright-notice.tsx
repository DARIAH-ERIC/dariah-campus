import { cacheLife } from "next/cache";
import type { ReactNode } from "react";

import { getMetadata } from "#/lib/i18n/metadata.ts";

/** Cached, because prerendered pages must not include values which change on every render. */
async function getCurrentYear(): Promise<number> {
	"use cache";

	cacheLife("build");

	return new Date().getUTCFullYear();
}

export async function CopyrightNotice(): Promise<ReactNode> {
	const meta = await getMetadata();
	const year = await getCurrentYear();

	return (
		<span>
			&copy; {year} {meta.creator}
		</span>
	);
}
