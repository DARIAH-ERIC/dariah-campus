import { glob, readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { log } from "@acdh-oeaw/lib";
import { deadOrAlive } from "dead-or-alive";
import getNetworkStatus from "is-online";
import createLimit from "p-limit";

import { collectUrls } from "#/scripts/content/collect-urls.ts";

/** Checks if external urls in content can still be reached, and do not redirect permanently. */

const limit = createLimit(10);

async function check(url: string): Promise<Array<string>> {
	if (!URL.canParse(url)) {
		return ["Invalid url"];
	}

	const result = await deadOrAlive(url, { findUrls: false });
	const messages = result.messages.map((message) => message.reason);

	if (result.permanent === true && result.status === "alive" && new URL(url).href !== result.url) {
		messages.push(`Redirects to ${result.url}`);
	}

	return messages;
}

async function lint(): Promise<void> {
	const { values } = parseArgs({
		options: { pattern: { type: "string", multiple: true, short: "p" } },
		allowPositionals: false,
	});

	if (values.pattern == null || values.pattern.length === 0) {
		log.error(
			"Please provide file paths as glob patterns via `--pattern` or `-p` arguments.\n",
			'Example: "content/en/documentation/**/index.json".',
		);
		return;
	}

	const isOnline = await getNetworkStatus();

	if (!isOnline) {
		log.warn("No internet connection, skipping linting.");
		return;
	}

	const pathsByUrl = new Map<string, Array<string>>();

	for await (const path of glob(values.pattern)) {
		const urls = collectUrls(JSON.parse(await readFile(path, { encoding: "utf-8" })));

		for (const url of new Set(urls.filter((url) => /^https?:/i.test(url)))) {
			pathsByUrl.set(url, [...(pathsByUrl.get(url) ?? []), path]);
		}
	}

	await Promise.all(
		Array.from(pathsByUrl, ([url, paths]) =>
			limit(async () => {
				const messages = await check(url);

				if (messages.length > 0) {
					log.error([url, ...messages, ...paths].join("\n  "));
				}
			}),
		),
	);
}

lint().catch((error: unknown) => {
	log.error("Failed to lint.\n", error);
	process.exitCode = 1;
});
