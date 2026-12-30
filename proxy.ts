import { createProxy } from "@acdh-oeaw/cms/next/proxy";

import { cms } from "#/lib/cms/server.ts";

/** Checks sign-in for the cms, and starts and ends previews. */
export const proxy = createProxy(cms);

/**
 * All pages, but neither api routes nor files. Do not exclude any pages, because only the proxy ends previews for users
 * who are signed out.
 */
export const config = { matcher: ["/((?!api/|media/|_next/|.*\\..*).*)"] };
