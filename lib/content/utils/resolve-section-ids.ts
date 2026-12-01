import { createUniqueId } from "#/lib/content/utils/create-unique-id.ts";

interface ResolvedSectionIds {
	ids: Array<string>;
	/** Author-provided identifiers which had to be changed to be unique, with the identifier used instead. */
	duplicates: Array<{ id: string; resolved: string }>;
}

/**
 * Assigns a unique identifier to every section, e.g. to use as url fragment.
 *
 * Author-provided identifiers are assigned first, so a generated one can never take an identifier they chose. Sections
 * without one receive a generated `section-{n}`. Note that a generated identifier is positional, so it changes whenever
 * a section is inserted before it.
 */
export function resolveSectionIds(sections: ReadonlyArray<{ id?: string | null }>): ResolvedSectionIds {
	const usedIds = new Set<string>();
	const duplicates: ResolvedSectionIds["duplicates"] = [];

	const ids = sections.map((section) => {
		if (section.id == null || section.id.length === 0) {
			return null;
		}

		const id = createUniqueId(section.id, usedIds);

		if (id !== section.id) {
			duplicates.push({ id: section.id, resolved: id });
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
		duplicates,
	};
}
