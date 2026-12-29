import { log } from "@acdh-oeaw/lib";

import { createAdmin } from "#/scripts/search/create-admin.ts";

async function main() {
	const admin = createAdmin();

	const key = (await admin.apiKeys.create()).unwrap();

	if (process.argv.includes("--raw")) {
		// oxlint-disable-next-line no-console
		console.log(key);
		return;
	}

	log.success(`Successfully generated search API key: ${key}`);
}

main().catch((error: unknown) => {
	log.error("Failed to generate search API key.\n", error);
	process.exitCode = 1;
});
