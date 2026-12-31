import "server-nodejs-only";

import { cms } from "#/lib/cms/server.ts";

/** Set by `@acdh-oeaw/cms`, which does not export the name. */
const sessionCookieName = "cms_session";

/**
 * Requests what almost all pages of the cms need, without waiting for the session, which includes a request to check
 * the user's permissions. The cms would send these requests one after the other. Nothing is returned, so nothing is
 * exposed to users without access.
 *
 * Only with a session cookie, so that visitors of the sign-in page do not cause any requests.
 */
export async function preloadRefs(cookies: { has: (name: string) => boolean }): Promise<void> {
	if (!cookies.has(sessionCookieName)) {
		return;
	}

	/** Errors are handled where the result is needed, where failed requests are sent again. */
	await Promise.allSettled([cms.storage.resolve(cms.storage.publishedRef), cms.drafts.list()]);
}
