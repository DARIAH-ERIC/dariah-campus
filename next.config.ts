import { withCms } from "@acdh-oeaw/cms/next/config";
import type { NextConfig as Config } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * File extensions and import attributes are necessary for node.js native typescript resolution with
 * `--experimental-next-config-strip-types` next.js cli option.
 *
 * Relative paths instead of `#/` subpath imports, because `next typegen` does not support
 * `--experimental-next-config-strip-types`, and the transpiled config cannot resolve `#/` imports.
 */
// oxlint-disable-next-line no-restricted-imports
import _redirectsDownloads from "./public/redirects-downloads.json" with { type: "json" };
// oxlint-disable-next-line no-restricted-imports
import _redirectsIds from "./public/redirects-ids.json" with { type: "json" };
// oxlint-disable-next-line no-restricted-imports
import _redirects from "./public/redirects.json" with { type: "json" };

const reactAriaPackages = [
	"@react-stately",
	"@react-aria",
	"@react-spectrum",
	"@adobe/react-spectrum",
	"react-stately",
	"react-aria",
	"react-aria-components",
];

const reactAriaLocales = `**/{${reactAriaPackages.join(",")}}/**/??-??.{js,cjs,mjs,json}`;

const config: Config = {
	allowedDevOrigins: ["127.0.0.1"],
	cacheLife: {
		/** Until the next build, which is when published content changes. Keeps pages fully static. */
		build: { stale: 300, revalidate: Infinity, expire: Infinity },
	},
	experimental: {
		globalNotFound: true,
		turbopackRustReactCompiler: true,
	},
	headers() {
		const headers: Awaited<ReturnType<NonNullable<Config["headers"]>>> = [
			{
				/** Editors can upload svg images, which could contain scripts. */
				source: "/media/:id/:file(.*\\.svg)",
				headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; style-src 'unsafe-inline'; sandbox" }],
			},
		];

		return Promise.resolve(headers);
	},
	logging: {
		browserToTerminal: true,
		fetches: {
			hmrRefreshes: true,
			fullUrl: true,
		},
	},
	/** The cms reads content from the file system in local development only. */
	outputFileTracingExcludes: {
		"**/*": ["./content/**", "./public/media/**"],
	},
	outputFileTracingIncludes: {
		"**/*": ["./.content/snapshot.json", "./public/assets/fonts/*.ttf"],
	},
	partialPrefetching: true,
	reactCompiler: true,
	redirects() {
		const redirects: Awaited<ReturnType<NonNullable<Config["redirects"]>>> = [
			/** The previous cms. */
			{
				source: "/keystatic/:path*",
				destination: "/admin",
				permanent: false,
			},
			{
				source: "/api/metadata/:path*",
				destination: "/api/v1/metadata/:path*",
				permanent: false,
			},
			/** Locale-prefixed variants (`/en/...`) are handled by the generic redirect below. */
			..._redirects.redirects,
			..._redirectsIds.redirects,
			/** Files were moved to the media library. */
			..._redirectsDownloads.redirects,
			/**
			 * Url schemes of previous versions of the website, which are still linked to, and known to search engines.
			 * `/resource/:id` (without kind) is handled by `app/(app)/(default)/resource/[id]/page.tsx`, which needs to look
			 * up the kind of resource.
			 */
			{ source: "/resource", destination: "/resources", permanent: true },
			{
				source: "/resource/:kind(events|external|hosted|pathfinders)/:id",
				destination: "/resources/:kind/:id",
				permanent: true,
			},
			{ source: "/event/:id", destination: "/resources/events/:id", permanent: true },
			{ source: "/docs/:id", destination: "/documentation/:id", permanent: true },
			{ source: "/tag/:id/page/:page", destination: "/topics/:id", permanent: true },
			{ source: "/tag/:id", destination: "/topics/:id", permanent: true },
			{ source: "/author/:id/page/:page", destination: "/people/:id", permanent: true },
			{ source: "/author/:id", destination: "/people/:id", permanent: true },
			{ source: "/source/:id/page/:page", destination: "/sources/:id", permanent: true },
			{ source: "/source/:id", destination: "/sources/:id", permanent: true },
			{ source: "/:list(curricula|resources|sources)/page/:page", destination: "/:list", permanent: true },
			/** There is no list of all topics, but resources can be filtered by topic on the search page. */
			{ source: "/topics", destination: "/search", permanent: false },
			{ source: "/tags", destination: "/search", permanent: true },
			{ source: "/tags/page/:page", destination: "/search", permanent: true },
			/** The website no longer uses a locale prefix. */
			{ source: "/en", destination: "/", permanent: true },
			{ source: "/en/:path*", destination: "/:path*", permanent: true },
		];

		return Promise.resolve(redirects);
	},
	rewrites() {
		const rewrites: Awaited<ReturnType<NonNullable<Config["rewrites"]>>> = [
			{
				source: "/documentation",
				destination: "/documentation/about",
			},
		];

		return Promise.resolve(rewrites);
	},
	turbopack: {
		rules: {
			[reactAriaLocales]: {
				condition: { all: ["foreign", "browser"] },
				loaders: ["./configs/turbopack/empty-locale-module-loader.cjs"],
				as: "*.js",
			},
			"*.css": {
				loaders: ["@tailwindcss/turbopack"],
				as: "*.css",
			},
		},
	},
	typedRoutes: false,
	typescript: {
		ignoreBuildErrors: true,
	},
};

const plugins: Array<(config: Config) => Config> = [
	createNextIntlPlugin({
		experimental: {
			/** @see {@link https://next-intl.dev/docs/workflows/typescript#messages-arguments} */
			createMessagesDeclaration: ["./content/en/metadata/index.json", "./messages/en.json"],
		},
		requestConfig: "./lib/i18n/request.ts",
	}),
];

/** Enables cache components, and allows signing in to the cms without credentials in the local development server. */
export default withCms(plugins.reduce((config, plugin) => plugin(config), config));
