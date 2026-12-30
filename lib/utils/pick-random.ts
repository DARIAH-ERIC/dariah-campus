import { cacheLife } from "next/cache";

/**
 * Cached, because prerendered pages must not include values which change on every render.
 *
 * @param _key - Only part of the cache key, so that different pages do not share a selection.
 */
async function pickRandomIndexes(_key: string, length: number, count: number): Promise<Array<number>> {
	"use cache";

	cacheLife("build");

	const shuffled = Array.from({ length }, (_, index) => index);

	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
	}

	return shuffled.slice(0, count);
}

/** The selection stays the same until the next build. */
export async function pickRandom<T>(key: string, values: Array<T>, count: number): Promise<Array<T>> {
	if (values.length <= count) {
		return values.slice();
	}

	const indexes = await pickRandomIndexes(key, values.length, count);

	return indexes.map((index) => values[index]!);
}
