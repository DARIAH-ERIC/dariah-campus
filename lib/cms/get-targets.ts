import type { EntryTarget } from "@acdh-oeaw/cms";

import { config } from "#/lib/cms/config.ts";

const filename = "/index.json";

/** The entries and singletons which are stored in the files at `paths`. Ignores all other files, e.g. uploaded images. */
export function getTargets(paths: ReadonlyArray<string>): Array<EntryTarget> {
	const targets: Array<EntryTarget> = [];

	for (const path of paths) {
		if (!path.endsWith(filename)) {
			continue;
		}

		const directory = path.slice(0, -filename.length);

		for (const [singleton, { path }] of Object.entries(config.singletons)) {
			if (directory === path) {
				targets.push({ kind: "singleton", singleton });
			}
		}

		for (const [collection, { path }] of Object.entries(config.collections)) {
			const id = directory.startsWith(`${path}/`) ? directory.slice(path.length + 1) : "";

			if (id !== "" && !id.includes("/")) {
				targets.push({ kind: "collection", collection, id });
			}
		}
	}

	return targets;
}
