import type { ReactNode } from "react";

import { getDropZoneItems } from "#/components/content/get-drop-zone-items.ts";
import { getScrambledOrder } from "#/components/content/get-scrambled-order.ts";
import { type MatchingZone, QuizMatchingForm } from "#/components/content/matching-form.tsx";

interface QuizMatchingProps {
	/**
	 * Decoy items that join the bank but belong in no zone, so the exercise cannot be solved by elimination. Leaving them
	 * in the bank is part of the correct answer.
	 */
	distractors: Array<string>;
	/** Mark each item right or wrong as soon as it lands in a zone. */
	instantFeedback: boolean;
	/**
	 * Present the zones out of order, and make putting them back into the authored order part of the correct answer - for
	 * an exercise which tests both what belongs together and what comes first.
	 */
	orderedZones: boolean;
	question?: ReactNode;
	/** In the order they were authored, which - when the order matters - is the solution. */
	zones: Array<{
		/** Explains what belongs in this zone, and is held back until the exercise has been answered. */
		explanation?: ReactNode;
		items: Array<string>;
		label?: string;
	}>;
}

export function QuizMatching(props: Readonly<QuizMatchingProps>): ReactNode {
	const { distractors, instantFeedback, orderedZones, question } = props;

	const zones = props.zones.map((zone): MatchingZone => {
		return { explanation: zone.explanation, label: zone.label ?? "" };
	});

	const items = getDropZoneItems(
		props.zones.map((zone) => zone.items),
		distractors,
	);

	/** An exercise nobody can solve is dropped. */
	if (items.length === 0) {
		return null;
	}

	/** One zone cannot be out of order, so the sequence is only part of the answer when there is something to sequence. */
	const isOrdered = orderedZones && zones.length > 1;

	return (
		<QuizMatchingForm
			initialZoneOrder={isOrdered ? getScrambledOrder(zones.map((zone) => zone.label)) : null}
			instantFeedback={instantFeedback}
			items={items}
			question={question}
			zones={zones}
		/>
	);
}
