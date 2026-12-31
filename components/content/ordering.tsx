import type { ReactNode } from "react";

import { getScrambledOrder } from "#/components/content/get-scrambled-order.ts";
import { QuizOrderingForm } from "#/components/content/ordering-form.tsx";

interface QuizOrderingProps {
	/** Mark each item as in or out of place as soon as it is moved. */
	instantFeedback: boolean;
	/** In the order they were authored, which is the solution. */
	items: Array<{
		/** Explains the item, and is held back until the exercise has been answered. */
		explanation?: ReactNode;
		label: string;
	}>;
	question?: ReactNode;
}

export function QuizOrdering(props: Readonly<QuizOrderingProps>): ReactNode {
	const { instantFeedback, items, question } = props;

	return (
		<QuizOrderingForm
			initialOrder={getScrambledOrder(items.map((item) => item.label))}
			instantFeedback={instantFeedback}
			// oxlint-disable-next-line oxc/no-map-spread
			items={items.map((item, index) => {
				return { ...item, id: `item-${String(index)}` };
			})}
			question={question}
		/>
	);
}
