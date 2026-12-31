import type { ReactNode } from "react";

import { WorksheetForm, type WorksheetQuestionData } from "#/components/content/worksheet-form.tsx";

interface WorksheetProps {
	description?: ReactNode;
	sections: Array<{ description?: ReactNode; questions: Array<WorksheetQuestionData>; title?: string }>;
	title?: string;
}

export function Worksheet(props: Readonly<WorksheetProps>): ReactNode {
	const { description, sections, title } = props;

	return (
		<WorksheetForm
			description={description}
			hasDescription={description != null}
			// oxlint-disable-next-line oxc/no-map-spread
			sections={sections.map((section) => {
				return { ...section, description: section.description, hasDescription: section.description != null };
			})}
			title={title}
		/>
	);
}
