import { glob } from "node:fs/promises";
import { join } from "node:path";

import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";

import { env } from "#/configs/env.config.ts";
import { client } from "#/lib/content/client/index.ts";
import { getContentSectionHrefs } from "#/lib/content/utils/get-content-sections.ts";
import { createFullUrl } from "#/lib/navigation/create-full-url.ts";

const baseUrl = env.NEXT_PUBLIC_APP_PRODUCTION_BASE_URL;

const excludedRoutes = new Set(["/analytics"]);

/**
 * Google supports up to 50.000 entries per sitemap file. Apps which need more than that can use `generateSitemaps` to
 * generate multiple sitemap files.
 *
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap#generating-a-sitemap-using-code-js-ts
 * @see https://nextjs.org/docs/app/api-reference/functions/generate-sitemaps
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	"use cache";

	/** Must be generated when building the site, because the `app` folder is not available on the server. */
	cacheLife("build");

	const routes: Array<string> = [];

	for await (const path of glob("./**/page.tsx", {
		cwd: join(process.cwd(), "app", "(app)"),
	})) {
		const route = path.slice(0, -"/page.tsx".length);

		const segments = [];

		for (const segment of route.split("/")) {
			/** Dynamic routes. */
			if (segment.startsWith("[") && segment.endsWith("]")) {
				break;
			}

			/** Route groups. */
			if (segment.startsWith("(") && segment.endsWith(")")) {
				continue;
			}

			segments.push(segment);
		}

		const pathname = `/${segments.join("/")}`;

		/** Not meant to be found, see the analytics page. */
		if (excludedRoutes.has(pathname)) {
			continue;
		}

		routes.push(pathname);
	}

	(await client.collections.resources.all()).map((resource) => {
		routes.push(resource.href);

		if ("sections" in resource) {
			routes.push(...getContentSectionHrefs(resource.href, resource.sections));
		}
	});
	(await client.collections.curricula.all()).map((curriculum) => {
		routes.push(curriculum.href);
	});
	(await client.collections.sources.all()).map((source) => {
		routes.push(source.href);
	});
	(await client.collections.people.all()).map((person) => {
		routes.push(person.href);
	});
	(await client.collections.tags.all()).map((tag) => {
		routes.push(tag.href);
	});
	(await client.collections.documentation.all()).map((page) => {
		routes.push(page.href);
		routes.push(...getContentSectionHrefs(page.href, page.sections));
	});

	const entries = routes.map((pathname) => {
		return {
			url: String(createFullUrl({ baseUrl, pathname })),
			/** Only add `lastmod` when the publication date is actually known. Don't use the build date instead. */
			// lastModified: new Date(),
		};
	});

	return entries;
}
