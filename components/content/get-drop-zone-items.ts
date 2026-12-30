import { getSortKey } from "#/components/content/get-sort-key.ts";
import type { DropZoneItem } from "#/components/content/quiz-drop-zone-items.tsx";

/**
 * The bank of a drop zone exercise. Every zone contributes the items which belong in it, and the distractors belong in
 * none. They are ordered so the two are indistinguishable, and so the bank does not give away which zone an item was
 * authored for.
 */
export function getDropZoneItems(zoneItems: Array<Array<string>>, distractors: Array<string>): Array<DropZoneItem> {
	return [
		...zoneItems.flatMap((items, zoneIndex) =>
			items.map((label, index) => {
				return { id: `item-${String(zoneIndex)}-${String(index)}`, label, zoneIndex };
			}),
		),
		...distractors.map((label, index) => {
			return { id: `distractor-${String(index)}`, label, zoneIndex: null };
		}),
		// oxlint-disable-next-line unicorn/no-array-sort
	].sort((a, b) => getSortKey(a.label) - getSortKey(b.label));
}
