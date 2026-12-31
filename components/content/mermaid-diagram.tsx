"use client";

import { type ReactNode, useEffect, useId, useState } from "react";

interface MermaidDiagramProps {
	diagram: string;
	/** Whether to include a link to open the diagram in a separate tab. */
	link: boolean;
}

export function MermaidDiagram(props: Readonly<MermaidDiagramProps>): ReactNode {
	const { diagram, link } = props;

	const id = useId();
	const [svg, setSvg] = useState("");
	const [href, setHref] = useState<string | null>(null);

	useEffect(() => {
		let isCanceled = false;
		let url: string | null = null;

		async function render() {
			const { default: mermaid } = await import("mermaid");

			const result = await mermaid.render(id, diagram);
			if (isCanceled) {
				return;
			}
			setSvg(result.svg);

			const blob = new Blob([result.svg], { type: "image/svg+xml" });
			url = URL.createObjectURL(blob);
			setHref(url);
		}

		void render();

		return () => {
			isCanceled = true;

			if (url != null) {
				URL.revokeObjectURL(url);
			}
		};
	}, [id, diagram]);

	return (
		<div>
			<div dangerouslySetInnerHTML={{ __html: svg }} data-mermaid-diagram={true} />
			{link && href != null ? (
				<a
					className="text-xs font-normal italic underline decoration-dotted hover:no-underline"
					href={href}
					rel="noopener noreferrer"
					target="_blank"
				>
					{"View diagram in separate tab."}
				</a>
			) : null}
		</div>
	);
}
