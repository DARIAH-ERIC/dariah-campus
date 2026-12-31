import { notFound, permanentRedirect } from "next/navigation";
import type { ReactNode } from "react";

import { client } from "#/lib/content/client/index.ts";

interface LegacyResourcePageProps extends PageProps<"/resource/[id]"> {}

export const ensureStatic = "navigation";

export const instant = false;

/** Prerendered, because the server can only respond with a redirect status before it starts to stream a page. */
export async function generateStaticParams(): Promise<Array<Awaited<LegacyResourcePageProps["params"]>>> {
	const ids = await client.collections.resources.ids();

	return ids.map((id) => {
		return { id };
	});
}

/**
 * Redirects resource urls of a previous version of the website, which did not include the kind of resource (e.g.
 * `/resource/controlled-vocabularies-and-skos`), and are still linked to and known to search engines.
 *
 * This is a page and not a list of redirects in `next.config.ts`, because the number of redirects is limited on some
 * hosting platforms.
 */
export default async function LegacyResourcePage(props: Readonly<LegacyResourcePageProps>): Promise<ReactNode> {
	const { params } = props;

	const { id: _id } = await params;
	const id = decodeURIComponent(_id);

	const collections = [
		["events", client.collections.resourcesEvents],
		["external", client.collections.resourcesExternal],
		["hosted", client.collections.resourcesHosted],
		["pathfinders", client.collections.resourcesPathfinders],
	] as const;

	for (const [kind, collection] of collections) {
		const ids: ReadonlyArray<string> = await collection.ids();

		if (ids.includes(id)) {
			permanentRedirect(`/resources/${kind}/${encodeURIComponent(id)}`);
		}
	}

	notFound();
}
