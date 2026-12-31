import { Badge, LinkButton } from "@acdh-oeaw/cms/admin/components";
import { PlusIcon } from "lucide-react";
import { type ReactNode, Suspense } from "react";

import { getDashboard } from "#/app/(admin)/admin/_lib/get-dashboard.ts";
import type { AdminNavigationItem, AdminNavigationSection } from "#/lib/cms/navigation.ts";

interface DashboardProps {
	sections: Array<AdminNavigationSection>;
}

const reviewLabels = {
	approved: { intent: "success", label: "Approved" },
	"changes-requested": { intent: "warning", label: "Changes requested" },
	requested: { intent: "info", label: "Ready for review" },
} as const;

function pluralize(count: number, singular: string, plural: string): string {
	return `${String(count)} ${count === 1 ? singular : plural}`;
}

/**
 * Headings and links are prerendered, and only what depends on the user, or the content, is loaded, see `CmsLayout`.
 * Placeholders have the same size as what replaces them, so that nothing moves.
 */
export function Dashboard(props: Readonly<DashboardProps>): ReactNode {
	const { sections } = props;

	return (
		<div className="flex flex-col gap-8">
			<h1 className="border-be border-border pbe-4 text-lg font-semibold">Dashboard</h1>

			<div className="flex items-center gap-4 min-block-12">
				<Suspense>
					<Greeting />
				</Suspense>
			</div>

			<DashboardSection
				action={
					<Suspense>
						<PreviewLink />
					</Suspense>
				}
				id="drafts"
				title="Unpublished drafts"
			>
				<Suspense
					fallback={
						<div className="flex items-center rounded-lg border border-border bg-card px-4 min-block-12">
							<Placeholder className="inline-48" />
							<span className="sr-only">Loading drafts…</span>
						</div>
					}
				>
					<DraftsList />
				</Suspense>
			</DashboardSection>

			{sections.map((section) => (
				<DashboardSection key={section.label} id={section.label.toLowerCase()} title={section.label}>
					<ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{section.items.map((item) => (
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
									{item.collection != null ? (
										<p className="flex items-center text-sm text-muted-fg min-block-5">
											<Suspense fallback={<Placeholder className="inline-16" />}>
												<EntryCount collection={item.collection} />
											</Suspense>
										</p>
									) : null}
								</div>
								<Suspense>
									<DraftCount href={item.href} />
								</Suspense>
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
						))}
					</ul>
				</DashboardSection>
			))}
		</div>
	);
}

async function Greeting(): Promise<ReactNode> {
	const { userName } = await getDashboard();

	return (
		<>
			<span
				aria-hidden={true}
				className="grid place-content-center rounded-full bg-primary-subtle text-lg font-semibold text-primary-subtle-fg uppercase block-12 inline-12"
			>
				{userName.slice(0, 1)}
			</span>
			<p className="text-xl font-semibold">Hello, {userName}!</p>
		</>
	);
}

async function PreviewLink(): Promise<ReactNode> {
	const { drafts, previewUrl } = await getDashboard();

	if (drafts.length === 0) {
		return null;
	}

	return (
		<LinkButton href={previewUrl} intent="outline" rel="noreferrer" size="sm" target="_blank">
			Preview site with drafts
		</LinkButton>
	);
}

async function DraftsList(): Promise<ReactNode> {
	const { drafts } = await getDashboard();

	if (drafts.length === 0) {
		return (
			<p className="flex items-center rounded-lg border border-border bg-card px-4 text-sm text-muted-fg min-block-12">
				There are no unpublished drafts.
			</p>
		);
	}

	return (
		<ul className="divide-y divide-border rounded-lg border border-border bg-card">
			{drafts.map((draft) => {
				const review = draft.review != null ? reviewLabels[draft.review.status] : null;

				return (
					<li key={draft.href}>
						<a
							className="flex items-center justify-between gap-4 px-4 py-3 text-sm -outline-offset-2 transition min-block-11.5 hover:bg-muted"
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
	);
}

interface EntryCountProps {
	collection: NonNullable<AdminNavigationItem["collection"]>;
}

async function EntryCount(props: Readonly<EntryCountProps>): Promise<ReactNode> {
	const { collection } = props;

	const { counts } = await getDashboard();
	const count = counts.get(collection) ?? 0;

	return collection === "media" ? pluralize(count, "file", "files") : pluralize(count, "entry", "entries");
}

interface DraftCountProps {
	href: string;
}

async function DraftCount(props: Readonly<DraftCountProps>): Promise<ReactNode> {
	const { href } = props;

	const { draftCounts } = await getDashboard();
	const count = draftCounts.get(href);

	return count != null ? <Badge intent="primary">{pluralize(count, "draft", "drafts")}</Badge> : null;
}

interface PlaceholderProps {
	className: string;
}

function Placeholder(props: Readonly<PlaceholderProps>): ReactNode {
	const { className } = props;

	return <span aria-hidden={true} className={`rounded-sm bg-accent block-3 ${className}`} />;
}

interface DashboardSectionProps {
	action?: ReactNode;
	children: ReactNode;
	id: string;
	title: string;
}

function DashboardSection(props: Readonly<DashboardSectionProps>): ReactNode {
	const { action, children, id, title } = props;

	return (
		<section aria-labelledby={`${id}-heading`} className="flex flex-col gap-3">
			<div className="flex items-center justify-between gap-4">
				<h2 className="text-xs font-bold tracking-wide text-muted-fg uppercase" id={`${id}-heading`}>
					{title}
				</h2>
				{action != null ? <div className="flex items-center min-block-8">{action}</div> : null}
			</div>
			{children}
		</section>
	);
}
