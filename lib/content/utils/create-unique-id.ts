/** Appends a numeric suffix until the identifier is unique. */
export function createUniqueId(id: string, usedIds: Set<string>): string {
	if (!usedIds.has(id)) {
		return id;
	}

	let suffix = 2;

	while (usedIds.has(`${id}-${String(suffix)}`)) {
		suffix++;
	}

	return `${id}-${String(suffix)}`;
}
