import { log } from "@acdh-oeaw/lib";

import { env } from "#/configs/env.config.ts";
import { createDocuments } from "#/lib/search/create-documents.ts";
import { createAdmin } from "#/scripts/search/create-admin.ts";

async function main() {
	const isProductionEnvironment = env.VERCEL_ENV === "production";
	const isMainBranch = env.VERCEL_GIT_COMMIT_REF === "main";

	if (!isProductionEnvironment || !isMainBranch) {
		log.info(`Skipped updating collection "${env.NEXT_PUBLIC_TYPESENSE_COLLECTION}".`);
		return;
	}

	const admin = createAdmin();
	const documents = await createDocuments();

	(await admin.collections.resources.replace(documents)).unwrap();

	log.success(`Successfully updated collection "${env.NEXT_PUBLIC_TYPESENSE_COLLECTION}".`);
}

main().catch((error: unknown) => {
	log.error("Failed to update collections.\n", error);
	process.exitCode = 1;
});
