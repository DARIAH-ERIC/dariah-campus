import { Badge, LinkButton } from "@acdh-oeaw/cms/admin/components";
import type { DashboardProps as CmsDashboardProps } from "@acdh-oeaw/cms/admin/pages";
import { PlusIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { AdminNavigationSection } from "#/lib/cms/navigation.ts";

interface DashboardProps extends Pick<CmsDashboardProps, "collections" | "drafts" | "previewUrl"> {
	sections: Array<AdminNavigationSection>;
	userName: string;
}

const reviewLabels = {
	approved: { intent: "success", label: "Approved" },
	"changes-requested": { intent: "warning", label: "Changes requested" },
	requested: { intent: "info", label: "Ready for review" },
} as const;

function pluralize(count: number, singular: string, plural: string): string {
	return `${String(count)} ${count === 1 ? singular : plural}`;
}

export function Dashboard(props: Readonly<DashboardProps>): ReactNode {
	const { collections, drafts, previewUrl, sections, userName } = props;

	const counts = new Map(collections.map((collection) => [collection.name, collection.count]));

	const draftCounts = new Map<string, number>();
	for (const { target } of drafts) {
		const href =
			target.kind === "singleton"
				? `/admin/singletons/${target.singleton}`
				: target.collection === "media"
					? "/admin/media"
					: `/admin/collections/${target.collection}`;
		draftCounts.set(href, (draftCounts.get(href) ?? 0) + 1);
	}

	return (
		<div className="flex flex-col gap-8">
			<h1 className="border-be border-border pbe-4 text-lg font-semibold">Dashboard</h1>

			<div className="flex items-center gap-4">
				<span
					aria-hidden={true}
					className="grid place-content-center rounded-full bg-primary-subtle text-lg font-semibold text-primary-subtle-fg uppercase block-12 inline-12"
				>
					{userName.slice(0, 1)}
				</span>
				<p className="text-xl font-semibold">Hello, {userName}!</p>
			</div>

			<DashboardSection id="drafts" title="Unpublished drafts">
				{drafts.length === 0 ? (
					<p className="text-sm text-muted-fg">There are no unpublished drafts.</p>
				) : (
					<>
						<ul className="divide-y divide-border rounded-lg border border-border bg-card">
							{drafts.map((draft) => {
								const review = draft.review != null ? reviewLabels[draft.review.status] : null;

								return (
									<li key={draft.href}>
										<a
											className="flex items-center justify-between gap-4 px-4 py-3 text-sm -outline-offset-2 transition hover:bg-muted"
											href={draft.href}
										>
											<span className="truncate font-medium">{draft.label}</span>
											<span className="flex shrink-0 items-center gap-2">
												{review != null ? <Badge intent={review.intent}>{review.label}</Badge> : null}
												<span className="text-muted-fg">{draft.section ?? "Page"}</span>
											</span>
										</a>
									</li>
								);
							})}
						</ul>
						<div>
							<LinkButton href={previewUrl} intent="outline" rel="noreferrer" size="sm" target="_blank">
								Preview site with drafts
							</LinkButton>
						</div>
					</>
				)}
			</DashboardSection>

			{sections.map((section) => (
				<DashboardSection key={section.label} id={section.label.toLowerCase()} title={section.label}>
					<ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{section.items.map((item) => {
							const count = item.collection != null ? counts.get(item.collection) : undefined;
							const draftCount = draftCounts.get(item.href);

							return (
								<li
									key={item.href}
									className="relative flex items-center gap-3 rounded-lg border border-border bg-card p-4 transition min-block-20 focus-within:border-input hover:border-input hover:bg-muted"
								>
									<div className="flex flex-1 flex-col gap-1 min-inline-0">
										<h3 className="truncate text-sm font-semibold">
											<a className="after:absolute after:inset-0 after:rounded-lg" href={item.href}>
												{item.label}
											</a>
										</h3>
										{count != null ? (
											<p className="text-sm text-muted-fg">
												{item.collection === "media"
													? pluralize(count, "file", "files")
													: pluralize(count, "entry", "entries")}
											</p>
										) : null}
									</div>
									{draftCount != null ? (
										<Badge intent="primary">{pluralize(draftCount, "draft", "drafts")}</Badge>
									) : null}
									{/** Files are added to the media library by uploading them there. */}
									{item.collection != null && item.collection !== "media" ? (
										<a
											aria-label={`Add to ${item.label}`}
											className="relative z-10 grid shrink-0 place-content-center rounded-md border border-input bg-bg transition block-8 inline-8 hover:bg-accent"
											href={`${item.href}/new`}
											title="Add"
										>
											<PlusIcon aria-hidden={true} className="block-4 inline-4" />
										</a>
									) : null}
								</li>
							);
						})}
					</ul>
				</DashboardSection>
			))}
		</div>
	);
}

interface DashboardSectionProps {
	children: ReactNode;
	id: string;
	title: string;
}

function DashboardSection(props: Readonly<DashboardSectionProps>): ReactNode {
	const { children, id, title } = props;

	return (
		<section aria-labelledby={`${id}-heading`} className="flex flex-col gap-3">
			<h2 className="text-xs font-bold tracking-wide text-muted-fg uppercase" id={`${id}-heading`}>
				{title}
			</h2>
			{children}
		</section>
	);
}
