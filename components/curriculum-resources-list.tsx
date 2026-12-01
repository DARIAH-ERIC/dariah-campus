"use client";

import cn from "clsx/lite";
import type { ReactNode } from "react";

import { Link } from "#/components/link.tsx";
import { useTableOfContentsHighlight } from "#/lib/hooks/use-table-of-contents-highlight.ts";
import { createHref } from "#/lib/navigation/create-href.ts";

interface CurriculumResourcesListProps {
	label: ReactNode;
	sections: Array<{
		id: string;
		title: string;
		resources: Array<{ anchor: string; id: string; title: string }>;
	}>;
}

export function CurriculumResourcesList(props: Readonly<CurriculumResourcesListProps>): ReactNode {
	const { label, sections } = props;

	const highlightId = useTableOfContentsHighlight();

	if (sections.every((section) => section.resources.length === 0)) {
		return null;
	}

	const id = "curriculum-list";

	function renderResources(resources: CurriculumResourcesListProps["sections"][number]["resources"]) {
		return resources.map((resource) => {
			const { anchor, id, title } = resource;

			const isCurrent = highlightId === anchor;

			return (
				<li key={id}>
					<Link
						className={cn(
							"relative flex items-center gap-x-1.5 rounded-sm text-sm transition hover:text-brand-700 focus:outline-none focus-visible:ring focus-visible:ring-brand-700",
							isCurrent && "font-bold",
						)}
						href={createHref({ hash: anchor })}
					>
						{title}
					</Link>
				</li>
			);
		});
	}

	return (
		<nav aria-labelledby={id} className="space-y-2 inline-full">
			<h2 className="text-xs font-bold tracking-wide text-neutral-600 uppercase" id={id}>
				{label}
			</h2>
			<ol className="space-y-2">
				{sections.map((section) => {
					/** Resources in untitled sections are listed without a group label. */
					if (!section.title) {
						return renderResources(section.resources);
					}

					const isCurrent = highlightId === section.id;

					return (
						<li key={section.id} className="space-y-2">
							<Link
								className={cn(
									"relative flex items-center gap-x-1.5 rounded-sm text-sm font-medium text-neutral-700 transition hover:text-brand-700 focus:outline-none focus-visible:ring focus-visible:ring-brand-700",
									isCurrent && "font-bold",
								)}
								href={createHref({ hash: section.id })}
							>
								{section.title}
							</Link>
							<ol className="space-y-2 border-s border-neutral-200 ps-3">{renderResources(section.resources)}</ol>
						</li>
					);
				})}
			</ol>
		</nav>
	);
}
