import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getFormatter, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { type ReactNode, Suspense } from "react";

import { Figure } from "#/app/(app)/(default)/analytics/_components/figure.tsx";
import { SearchAnalytics } from "#/app/(app)/(default)/analytics/_components/search-analytics.tsx";
import { UsageTable } from "#/app/(app)/(default)/analytics/_components/usage-table.tsx";
import { VisitsChart } from "#/app/(app)/(default)/analytics/_components/visits-chart.tsx";
import { toDate } from "#/app/(app)/(default)/analytics/_lib/to-date.ts";
import { LoadingIndicator } from "#/components/loading-indicator.tsx";
import { PageTitle } from "#/components/page-title.tsx";
import {
	analyticsMonths,
	getMonthlyVisits,
	getTopPages,
	isAnalyticsConfigured,
	searchAnalyticsDays,
} from "#/lib/analytics/data.ts";
import { client } from "#/lib/content/client/index.ts";

/** Not linked from anywhere, nor indexed: a url to hand to stakeholders, who need no matomo account to look it up. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("AnalyticsPage");

	const metadata: Metadata = {
		title: t("meta.title"),
		robots: {
			index: false,
		},
	};

	return metadata;
}

export default function AnalyticsPage(): ReactNode {
	const t = useTranslations("AnalyticsPage");

	return (
		<div className="mx-auto grid max-w-screen-lg content-start gap-y-12 px-4 py-8 inline-full xs:px-8 xs:py-16 md:py-24">
			<div className="grid gap-y-4">
				<PageTitle>{t("title")}</PageTitle>
				<p className="text-center text-lg text-neutral-600">{t("lead", { count: analyticsMonths })}</p>
			</div>
			<Suspense
				fallback={
					<div className="grid place-content-center py-24">
						<LoadingIndicator />
					</div>
				}
			>
				<Analytics />
			</Suspense>
		</div>
	);
}

/** Read at request time, since the matomo token is a runtime secret: the numbers themselves are cached for an hour. */
async function Analytics(): Promise<ReactNode> {
	await connection();

	const t = await getTranslations("AnalyticsPage");

	if (!isAnalyticsConfigured()) {
		return <p className="text-center">{t("not-configured")}</p>;
	}

	const [format, months] = await Promise.all([getFormatter(), getMonthlyVisits()]);

	if (months == null) {
		return <p className="text-center">{t("not-configured")}</p>;
	}

	/** Months are formatted in utc, since they are calendar months, not instants. */
	function formatMonth(month: string): string {
		return format.dateTime(toDate(month), { month: "long", year: "numeric", timeZone: "UTC" });
	}

	const hasUniqueVisitors = months.some((month) => month.uniqueVisitors != null);
	const hasSearches = months.some((month) => month.searches != null);
	/** The last month is the current one, still in progress, so the figures are for the one before. */
	const current = months.at(-1);
	const latest = months.at(-2);
	const previous = months.at(-3);

	function formatChange(value: number | null | undefined, previousValue: number | null | undefined): string | null {
		if (value == null || previousValue == null || previousValue === 0 || previous == null) {
			return null;
		}

		return t("change", {
			change: format.number(value / previousValue - 1, {
				style: "percent",
				signDisplay: "exceptZero",
				maximumFractionDigits: 0,
			}),
			month: formatMonth(previous.month),
		});
	}

	return (
		<div className="grid gap-y-16">
			{latest != null ? (
				<dl className="grid gap-6 sm:grid-cols-3">
					<Figure
						change={formatChange(latest.visits, previous?.visits)}
						label={t("visits-in", { month: formatMonth(latest.month) })}
						value={format.number(latest.visits)}
					/>
					{latest.uniqueVisitors != null ? (
						<Figure
							change={formatChange(latest.uniqueVisitors, previous?.uniqueVisitors)}
							label={t("unique-visitors-in", { month: formatMonth(latest.month) })}
							value={format.number(latest.uniqueVisitors)}
						/>
					) : null}
					<Figure
						change={formatChange(latest.pageViews, previous?.pageViews)}
						label={t("page-views-in", { month: formatMonth(latest.month) })}
						value={format.number(latest.pageViews)}
					/>
				</dl>
			) : null}

			<section aria-labelledby="analytics-per-month" className="grid gap-y-8">
				<h2 className="text-2xl font-bold" id="analytics-per-month">
					{t("per-month")}
				</h2>
				<VisitsChart hasUniqueVisitors={hasUniqueVisitors} months={months} />
				<div className="overflow-x-auto">
					<table className="text-start inline-full">
						<caption className="caption-bottom pbs-3 text-start text-sm text-neutral-600">
							{current != null ? t("in-progress-caption", { month: formatMonth(current.month) }) : null}
						</caption>
						<thead>
							<tr className="border-be-2 border-neutral-300">
								<th className="py-3 pe-6 text-start" scope="col">
									{t("month")}
								</th>
								<th className="py-3 ps-6 text-end" scope="col">
									{t("visits")}
								</th>
								{hasUniqueVisitors ? (
									<th className="py-3 ps-6 text-end" scope="col">
										{t("unique-visitors")}
									</th>
								) : null}
								<th className="py-3 ps-6 text-end" scope="col">
									{t("page-views")}
								</th>
								{hasSearches ? (
									<th className="py-3 ps-6 text-end" scope="col">
										{t("searches")}
									</th>
								) : null}
							</tr>
						</thead>
						<tbody>
							{months.toReversed().map((month) => (
								<tr key={month.month} className="border-be border-neutral-200">
									<th className="py-3 pe-6 text-start font-normal" scope="row">
										{month === current
											? t("in-progress", { month: formatMonth(month.month) })
											: formatMonth(month.month)}
									</th>
									<td className="py-3 ps-6 text-end tabular-nums">{format.number(month.visits)}</td>
									{hasUniqueVisitors ? (
										<td className="py-3 ps-6 text-end tabular-nums">
											{month.uniqueVisitors != null ? format.number(month.uniqueVisitors) : t("not-available")}
										</td>
									) : null}
									<td className="py-3 ps-6 text-end tabular-nums">{format.number(month.pageViews)}</td>
									{hasSearches ? (
										<td className="py-3 ps-6 text-end tabular-nums">
											{month.searches != null ? format.number(month.searches) : t("not-available")}
										</td>
									) : null}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>

			{/* Read separately, so the visits do not wait for them. */}
			<Suspense fallback={<LoadingIndicator />}>
				<TopPages />
			</Suspense>

			<Suspense fallback={<LoadingIndicator />}>
				<SearchAnalytics />
			</Suspense>

			<section aria-labelledby="analytics-about" className="grid gap-y-4">
				<h2 className="text-xl font-bold" id="analytics-about">
					{t("about")}
				</h2>
				<p>{t("about-visits")}</p>
				<p>{t("about-searches")}</p>
				<p>{t("about-updates")}</p>
			</section>
		</div>
	);
}

/** The most viewed pages, with their titles where they are content the site knows. */
async function TopPages(): Promise<ReactNode> {
	const [pages, t, titles] = await Promise.all([getTopPages(), getTranslations("AnalyticsPage"), getPageTitles()]);

	if (pages == null) {
		return null;
	}

	return (
		<section aria-labelledby="analytics-pages" className="grid gap-y-8">
			<h2 className="text-2xl font-bold" id="analytics-pages">
				{t("top-pages")}
			</h2>
			<p>{t("top-pages-description", { days: searchAnalyticsDays })}</p>
			<UsageTable
				caption={t("top-pages-caption")}
				columns={[t("page"), t("page-views")]}
				empty={t("no-pages")}
				rows={pages.map((page) => {
					return {
						key: page.pathname,
						cells: [{ label: titles.get(page.pathname) ?? page.pathname, href: page.pathname }],
						value: page.pageViews,
					};
				})}
			/>
		</section>
	);
}

/** Content titles by path. */
async function getPageTitles(): Promise<Map<string, string>> {
	const [resources, curricula, sources, people, tags, documentation] = await Promise.all([
		client.collections.resources.all(),
		client.collections.curricula.all(),
		client.collections.sources.all(),
		client.collections.people.all(),
		client.collections.tags.all(),
		client.collections.documentation.all(),
	]);

	return new Map([
		...resources.map((resource) => [resource.href, resource.metadata.title] as const),
		...curricula.map((curriculum) => [curriculum.href, curriculum.metadata.title] as const),
		...sources.map((source) => [source.href, source.metadata.name] as const),
		...people.map((person) => [person.href, person.metadata.name] as const),
		...tags.map((tag) => [tag.href, tag.metadata.name] as const),
		...documentation.map((page) => [page.href, page.metadata.title] as const),
	]);
}
