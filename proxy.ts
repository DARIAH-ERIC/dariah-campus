import { createProxy } from "@acdh-oeaw/cms/next/proxy";
import type { NextFetchEvent, NextRequest, NextResponse } from "next/server";

import { preloadRefs } from "#/lib/cms/preload-refs.ts";
import { cms } from "#/lib/cms/server.ts";

/** Checks sign-in for the cms, and starts and ends previews. */
const cmsProxy = createProxy(cms);

export function proxy(request: NextRequest, event: NextFetchEvent): Promise<NextResponse> {
	/** While the proxy checks permissions. Does not delay the response. */
	if (request.nextUrl.pathname.startsWith("/admin")) {
		event.waitUntil(preloadRefs(request.cookies));
	}

	return cmsProxy(request);
}

/**
 * All pages, but neither api routes nor files. Do not exclude any pages, because only the proxy ends previews for users
 * who are signed out.
 */
export const config = { matcher: ["/((?!api/|media/|_next/|.*\\..*).*)"] };
