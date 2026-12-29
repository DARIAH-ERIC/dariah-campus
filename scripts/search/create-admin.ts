import { assert } from "@acdh-oeaw/lib";

import { env } from "#/configs/env.config.ts";
import { typesenseUrl } from "#/configs/search.config.ts";
import { type SearchAdminService, createSearchAdminService } from "#/lib/search/admin.ts";

export function createAdmin(): SearchAdminService {
	assert(env.TYPESENSE_ADMIN_API_KEY, "Missing TYPESENSE_ADMIN_API_KEY environment variable.");

	return createSearchAdminService({ apiKey: env.TYPESENSE_ADMIN_API_KEY, url: typesenseUrl });
}
