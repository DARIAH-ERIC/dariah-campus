import type { TableOfContents } from "#/lib/content/rich-text/types.ts";
import { createUniqueId } from "#/lib/content/utils/create-unique-id.ts";

interface ResolvedSectionIds {
	ids: Array<string>;
	/** Author-provided identifiers which had to be changed to be unique, with the identifier used instead. */
	conflicts: Array<{ id: string; resolved: string }>;
}

/**
 * Assigns a unique identifier to every section, e.g. to use as url fragment.
 *
 * Explicit identifiers are reserved before suffixes or positional identifiers are assigned. Sections without one
 * receive a generated `section-{n}`. Note that a generated identifier is positional, so it changes whenever a section
 * is inserted before it.
 */
export function resolveSectionIds(
	sections: ReadonlyArray<{ id?: string | null }>,
	reservedIds: Iterable<string> = [],
): ResolvedSectionIds {
	const claimedIds = new Set(reservedIds);
	const usedIds = new Set(claimedIds);
	for (const { id } of sections) {
		if (id != null && id.length > 0) {
			usedIds.add(id);
		}
	}
	const conflicts: ResolvedSectionIds["conflicts"] = [];

	const ids = sections.map((section) => {
		if (section.id == null || section.id.length === 0) {
			return null;
		}

		const id = claimedIds.has(section.id) ? createUniqueId(section.id, usedIds) : section.id;
		claimedIds.add(section.id);

		if (id !== section.id) {
			conflicts.push({ id: section.id, resolved: id });
		}

		usedIds.add(id);

		return id;
	});

	return {
		ids: ids.map((id, index) => {
			if (id != null) {
				return id;
			}

			const generated = createUniqueId(`section-${String(index + 1)}`, usedIds);

			usedIds.add(generated);

			return generated;
		}),
		conflicts,
	};
}

export function createCurriculumResourceAnchor(index: number): string {
	return `resource-${String(index + 1)}`;
}

export function resolveCurriculumSectionIds(
	sections: ReadonlyArray<{ id?: string | null; resources: ReadonlyArray<unknown> }>,
	tablesOfContents: ReadonlyArray<TableOfContents | undefined>,
): ResolvedSectionIds {
	const reservedIds = new Set(["curriculum-list"]);

	function reserveHeadingIds(headings: TableOfContents | undefined): void {
		for (const heading of headings ?? []) {
			if (heading.id != null && heading.id.length > 0) {
				reservedIds.add(heading.id);
			}
			reserveHeadingIds(heading.children);
		}
	}

	for (const headings of tablesOfContents) {
		reserveHeadingIds(headings);
	}

	const resourceCount = sections.reduce((count, section) => count + section.resources.length, 0);
	for (let index = 0; index < resourceCount; index++) {
		reservedIds.add(createCurriculumResourceAnchor(index));
	}

	return resolveSectionIds(sections, reservedIds);
}
