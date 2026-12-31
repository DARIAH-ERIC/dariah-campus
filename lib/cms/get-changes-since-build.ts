import "server-nodejs-only";

import type { ContentStorage } from "@acdh-oeaw/cms";
import type { GitHubStorage } from "@acdh-oeaw/cms/storage/github";

import { env } from "#/configs/env.config.ts";
import { cms } from "#/lib/cms/server.ts";

function isGitHubStorage(storage: ContentStorage): storage is GitHubStorage {
	return "diff" in storage;
}

/** Paths of all files which were published after the site was built, i.e. which are not deployed yet. */
export async function getChangesSinceBuild(): Promise<Array<string>> {
	const { storage } = cms;
	const { VERCEL_GIT_COMMIT_REF: ref, VERCEL_GIT_COMMIT_SHA: buildRevision } = env;

	/** Deployments of other branches must not include what is published on this one. */
	if (!isGitHubStorage(storage) || buildRevision == null || ref !== storage.publishedRef) {
		return [];
	}

	const revision = await storage.resolve(storage.publishedRef);

	return revision != null && revision !== buildRevision ? storage.diff(buildRevision, revision) : [];
}
