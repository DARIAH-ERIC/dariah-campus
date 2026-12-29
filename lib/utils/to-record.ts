/**
 * Builds a record from a known set of keys. `Object.fromEntries` would widen them back to `string`, losing the
 * guarantee that every key is present — which is what lets callers index the result without a null check.
 */
export function toRecord<Key extends string, Value>(
	keys: ReadonlyArray<Key>,
	getValue: (key: Key) => Value,
): Record<Key, Value> {
	const record = {} as Record<Key, Value>;

	for (const key of keys) {
		record[key] = getValue(key);
	}

	return record;
}
