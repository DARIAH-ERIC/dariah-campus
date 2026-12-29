import { log } from "@acdh-oeaw/lib";

import { env } from "#/configs/env.config.ts";
import { createAdmin } from "#/scripts/search/create-admin.ts";

async function main() {
	const admin = createAdmin();

	(await admin.collections.resources.create()).unwrap();
	log.success(`Successfully created collection "${env.NEXT_PUBLIC_TYPESENSE_COLLECTION}".`);
}

main().catch((error: unknown) => {
	log.error("Failed to create collections.\n", error);
	process.exitCode = 1;
});
