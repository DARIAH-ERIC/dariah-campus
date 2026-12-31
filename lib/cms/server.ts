import "server-nodejs-only";

import { type CmsOptions, createCms } from "@acdh-oeaw/cms";
import {
	createAllowAllAuthorizer,
	createCachedAuthorizer,
	createGitHubRepositoryAuthorizer,
} from "@acdh-oeaw/cms/auth";
import { createDevelopmentAuthProvider } from "@acdh-oeaw/cms/auth/development";
import { createGitHubAuthProvider } from "@acdh-oeaw/cms/auth/github";
import { createSingleton } from "@acdh-oeaw/cms/next";
import { createFilesystemStorage } from "@acdh-oeaw/cms/storage/filesystem";
import {
	createAppTokenProvider,
	createGitHubClient,
	createGitHubStorage,
	createStaticTokenProvider,
} from "@acdh-oeaw/cms/storage/github";
import { createGitHubWebhook } from "@acdh-oeaw/cms/webhooks/github";
import { assert } from "@acdh-oeaw/lib";

import { env } from "#/configs/env.config.ts";
import { type Config, config } from "#/lib/cms/config.ts";
import { withContentSnapshot } from "#/lib/cms/content-snapshot.ts";
import { withCachedRefsList } from "#/lib/cms/with-cached-refs-list.ts";

type Layers = Pick<CmsOptions<Config>, "auth" | "storage" | "webhooks">;

/** Writes to the working directory. The sign-in is refused outside of the development server. */
function createLocalLayers(): Layers {
	return {
		storage: createFilesystemStorage({ root: process.cwd() }),
		auth() {
			return {
				provider: createDevelopmentAuthProvider(),
				authorizer: createAllowAllAuthorizer(),
				secret: "only-used-for-the-local-development-server",
			};
		},
	};
}

function createGitHubTokenProvider() {
	const {
		CMS_GITHUB_APP_ID: appId,
		CMS_GITHUB_APP_INSTALLATION_ID: installationId,
		CMS_GITHUB_APP_PRIVATE_KEY: privateKey,
		CMS_GITHUB_TOKEN: token,
	} = env;

	if (appId != null && installationId != null && privateKey != null) {
		return createAppTokenProvider({ appId, installationId, privateKey });
	}

	assert(token, "Missing credentials of a github app, or a github token, for the cms.");

	return createStaticTokenProvider(token);
}

function createGitHubLayers(): Layers {
	const { CMS_GITHUB_BRANCH: branch, CMS_GITHUB_REPOSITORY: repository, CMS_GITHUB_WEBHOOK_SECRET: secret } = env;

	assert(repository, "Missing github repository for the cms.");

	const client = createGitHubClient({
		repository,
		/** Only when needed, because credentials are not available when building the site. */
		auth: {
			getToken() {
				return getTokenProvider().getToken();
			},
		},
	});
	const storage = withCachedRefsList(createGitHubStorage({ client: withContentSnapshot(client), branch }));

	let tokenProvider: ReturnType<typeof createGitHubTokenProvider> | undefined;

	function getTokenProvider() {
		return (tokenProvider ??= createGitHubTokenProvider());
	}

	return {
		storage,
		auth() {
			assert(env.CMS_GITHUB_CLIENT_ID, "Missing github client id for the cms.");
			assert(env.CMS_GITHUB_CLIENT_SECRET, "Missing github client secret for the cms.");
			assert(env.CMS_SESSION_SECRET, "Missing session secret for the cms.");

			return {
				provider: createGitHubAuthProvider({
					clientId: env.CMS_GITHUB_CLIENT_ID,
					clientSecret: env.CMS_GITHUB_CLIENT_SECRET,
				}),
				/**
				 * Access is managed in the repository: with the `admin` or `maintain` role, users can publish. With the `write`
				 * role, they can save drafts, and ask for a review.
				 */
				authorizer: createCachedAuthorizer(createGitHubRepositoryAuthorizer(client), { ttl: 60_000 }),
				secret: env.CMS_SESSION_SECRET,
			};
		},
		webhooks: secret != null ? { github: createGitHubWebhook({ storage, secret }) } : undefined,
	};
}

/** Vercel rejects larger requests before they reach the cms, so editors would not be told why an upload failed. */
const maxUploadSizeOnVercel = 4_400_000;

export const cms = createSingleton("cms", () =>
	createCms({
		config,
		baseUrl: env.NEXT_PUBLIC_APP_BASE_URL,
		maxUploadSize: env.VERCEL_ENV != null ? maxUploadSizeOnVercel : undefined,
		...(env.CMS_STORAGE === "github" ? createGitHubLayers() : createLocalLayers()),
	}),
);
