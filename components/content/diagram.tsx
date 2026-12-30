import type { ReactNode } from "react";

import { MermaidDiagram } from "#/components/content/mermaid-diagram.tsx";

interface DiagramProps {
	caption?: ReactNode;
	code: string;
	link: boolean;
}

export function Diagram(props: Readonly<DiagramProps>): ReactNode {
	const { caption, code, link } = props;

	return (
		<figure className="flex flex-col">
			<div className="rounded-lg border border-neutral-200 px-2">
				<MermaidDiagram diagram={code} link={link} />
			</div>
			{caption != null ? <figcaption>{caption}</figcaption> : null}
		</figure>
	);
}
