import { client } from "#/lib/content/client/index.ts";
import { getContentSectionSegments } from "#/lib/content/utils/get-content-sections.ts";

/** Displays a section other than the first one, which is displayed by the parent route itself. */
export { default, generateMetadata } from "#/app/(app)/(default)/resources/pathfinders/[id]/page.tsx";

export const ensureStatic = "navigation";

export const instant = false;

export async function generateStaticParams(): Promise<
	Array<Awaited<PageProps<"/resources/pathfinders/[id]/[section]">["params"]>>
> {
	const items = await client.collections.resourcesPathfinders.all();

	const params = items.flatMap((item) =>
		getContentSectionSegments(item.sections).map((section) => {
			return { id: item.id, section };
		}),
	);

	/** Next.js requires at least one page. This one does not exist, i.e. responds with status 404. */
	return params.length > 0 ? params : [{ id: "_", section: "_" }];
}
