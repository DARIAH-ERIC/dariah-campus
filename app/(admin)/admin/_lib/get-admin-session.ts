import "server-nodejs-only";

import { getSession } from "@acdh-oeaw/cms/next";
import { cookies } from "next/headers";
import { connection } from "next/server";

import { preloadRefs } from "#/lib/cms/preload-refs.ts";
import { cms } from "#/lib/cms/server.ts";

/**
 * After navigating on the client, next.js also prerenders the page, and aborts all requests which are still running
 * when that is done. The cms shares requests to github between renders, so these would fail for others as well.
 * Therefore, prerendering has to stop before anything is requested.
 */
export async function getAdminSession(): ReturnType<typeof getSession> {
	await connection();

	void preloadRefs(await cookies());

	return getSession(cms);
}
