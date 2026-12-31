import { draftMode } from "next/headers";
import { connection } from "next/server";

import type { ContentClient } from "#/lib/content/client/create-content-client.ts";
import { client } from "#/lib/content/client/index.ts";

/** Published content, or, in previews, content including all drafts. */
export async function createClient(): Promise<ContentClient> {
	const { isEnabled } = await draftMode();

	if (!isEnabled) {
		return client;
	}

	/** Prerendering aborts requests to github which are still running, and which the cms may share with other renders. */
	await connection();

	/** Loaded on demand, because the cms is not needed to render published content. */
	const { createPreviewClient } = await import("#/lib/content/client/create-preview-client.ts");

	return createPreviewClient();
}
