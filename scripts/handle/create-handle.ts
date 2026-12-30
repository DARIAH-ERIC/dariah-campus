import { glob, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { log } from "@acdh-oeaw/lib";
import * as v from "valibot";

import { createHandle } from "#/lib/server/handle/create-handle.ts";
import { createResourceUrl } from "#/lib/server/handle/create-resource-url.ts";

/**
 * Mints a handle for every resource and curriculum without a `doi`. This only runs in the "Mint handles" github
 * workflow, which never runs concurrently with itself: minting must not be moved back into the build, because
 * concurrent builds mint duplicate handles.
 */

const ArgsInputSchema = v.object({
	/** Path to a file listing resources to skip, one per line. */
	exclude: v.optional(v.pipe(v.string(), v.nonEmpty())),
});

const patterns = ["content/*/curricula/*/index.json", "content/*/resources/*/*/index.json"];

async function createResourceHandle(path: string) {
	const absoluteFilePath = join(process.cwd(), path);
	const metadata = JSON.parse(await readFile(absoluteFilePath, { encoding: "utf-8" })) as { doi?: string };

	// oxlint-disable-next-line @typescript-eslint/strict-boolean-expressions
	if (metadata.doi) {
		return null;
	}

	const resourceUrl = createResourceUrl(path);
	const handle = await createHandle(resourceUrl);

	/** Same format as in the cms. */
	await writeFile(absoluteFilePath, `${JSON.stringify({ ...metadata, doi: String(handle) }, null, "\t")}\n`, {
		encoding: "utf-8",
	});

	return handle;
}

async function create() {
	const args = parseArgs({ options: { exclude: { type: "string", short: "e" } } });
	const { exclude } = v.parse(ArgsInputSchema, args.values);

	const excluded = new Set(exclude != null ? (await readFile(exclude, { encoding: "utf-8" })).split("\n") : []);

	for await (const path of glob(patterns)) {
		/** External resources are hosted elsewhere and must not be assigned a handle. */
		if (/[/\\]resources[/\\]external[/\\]/.test(path)) {
			continue;
		}

		if (excluded.has(path)) {
			log.info(`Skipping "${path}", a pull request with its handle is already open.`);
			continue;
		}

		const handle = await createResourceHandle(path);

		if (handle != null) {
			log.success(`Successfully created handle "${String(handle)}" for "${path}".`);
		}
	}
}

create().catch((error: unknown) => {
	log.error("Failed to create handles.\n", error);
	process.exitCode = 1;
});
