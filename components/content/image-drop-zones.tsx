import type { ReactNode } from "react";

import { getDropZoneItems } from "#/components/content/get-drop-zone-items.ts";
import { QuizImageDropZonesForm } from "#/components/content/image-drop-zones-form.tsx";
import type { ResolvedImage } from "#/lib/content/rich-text/resolve-fields.ts";

interface QuizImageDropZonesProps {
	/**
	 * Decoy items that join the bank but belong in no zone, so the exercise cannot be solved by elimination. Leaving them
	 * in the bank is part of the correct answer.
	 */
	distractors: Array<string>;
	image: ResolvedImage;
	/** Mark each item right or wrong as soon as it lands in a zone. */
	instantFeedback: boolean;
	question?: ReactNode;
	zones: Array<{
		/** Explains what belongs in this zone, and is held back until the exercise has been answered. */
		explanation?: ReactNode;
		items: Array<string>;
		label?: string;
		/** An ellipse is inscribed in the same box as a rectangle, and only takes drops inside its outline. */
		shape: "ellipse" | "rectangle";
		/** Percentages of the background image. */
		height: number;
		width: number;
		x: number;
		y: number;
	}>;
}

export function QuizImageDropZones(props: Readonly<QuizImageDropZonesProps>): ReactNode {
	const { distractors, image, instantFeedback, question, zones } = props;

	const items = getDropZoneItems(
		zones.map((zone) => zone.items),
		distractors,
	);

	/** An exercise nobody can solve is dropped. */
	if (items.length === 0) {
		return null;
	}

	return (
		<QuizImageDropZonesForm
			alt={image.alt}
			height={image.height}
			instantFeedback={instantFeedback}
			items={items}
			question={question}
			src={image.src}
			width={image.width}
			zones={zones.map((zone) => {
				const { explanation, height, label = "", shape, width, x, y } = zone;

				return { explanation, label, position: { height, width, x, y }, shape };
			})}
		/>
	);
}
