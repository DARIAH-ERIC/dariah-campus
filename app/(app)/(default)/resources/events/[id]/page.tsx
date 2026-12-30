import { assert, createUrl } from "@acdh-oeaw/lib";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { jsonLdScriptProps } from "react-schemaorg";

import { AttachmentsList } from "#/components/attachments-list.tsx";
import { Citation } from "#/components/citation.tsx";
import { RichText } from "#/components/content/rich-text.tsx";
import { CurriculaList } from "#/components/curricula-list.tsx";
import { FloatingTableOfContents } from "#/components/floating-table-of-contents.tsx";
import { LinksList } from "#/components/links-list.tsx";
import { OrganisationsList } from "#/components/organisations-list.tsx";
import { PeopleList } from "#/components/people-list.tsx";
import { ReUseConditions } from "#/components/re-use-conditions.tsx";
import { RelatedResourcesList } from "#/components/related-resources-list.tsx";
import { ResourceDetails } from "#/components/resource-details.tsx";
import { Resource } from "#/components/resource.tsx";
import { Session } from "#/components/session.tsx";
import { SocialMediaList } from "#/components/social-media-list.tsx";
import { TableOfContents } from "#/components/table-of-contents.tsx";
import { TagsList } from "#/components/tags-list.tsx";
import { TranslationOf } from "#/components/translation-of.tsx";
import { TranslationsList } from "#/components/translations-list.tsx";
import { env } from "#/configs/env.config.ts";
import { client } from "#/lib/content/client/index.ts";
import { createClient } from "#/lib/content/create-client.ts";
import { createResourceMetadata } from "#/lib/content/utils/create-resource-metadata.ts";
import { getTranslationOf } from "#/lib/content/utils/get-translation-of.ts";
import { getMetadata } from "#/lib/i18n/metadata.ts";
import { createFullUrl } from "#/lib/navigation/create-full-url.ts";
import { pickRandom } from "#/lib/utils/pick-random.ts";

interface EventResourcePageProps extends PageProps<"/resources/events/[id]"> {}

/**
 * The complete page must be prerendered. This also means that the server waits for pages it does not know, and responds
 * with status 404, instead of sending the app shell with status 200 first.
 */
export const ensureStatic = "navigation";

/** The app shell has no content. Links prefetch the complete page instead, see `components/link.tsx`. */
export const instant = false;

export async function generateStaticParams(): Promise<Array<Pick<Awaited<EventResourcePageProps["params"]>, "id">>> {
	const ids = await client.collections.resourcesEvents.ids();

	return ids.map((id) => {
		return { id };
	});
}

export async function generateMetadata(props: Readonly<EventResourcePageProps>): Promise<Metadata> {
	const { params } = props;

	const meta = await getMetadata();

	const { id: _id } = await params;
	const id = decodeURIComponent(_id);

	const client = await createClient();

	const resource = await client.collections.resourcesEvents.get(id);

	if (resource == null) {
		notFound();
	}

	const {
		authors,
		license,
		locale: contentLocale,
		"publication-date": publicationDate,
		summary,
		tags,
		title,
	} = resource.metadata;

	// FIXME: don't overwrite parent metadata
	const metadata: Metadata = {
		title,
		description: summary.content,
		...createResourceMetadata({
			authors: await Promise.all(
				authors.map(async (id) => {
					const person = await client.collections.people.get(id);
					assert(person, `Missing person "${id}".`);
					const { name } = person.metadata;
					return name;
				}),
			),
			license: (await client.collections.contentLicenses.get(license))?.label ?? "Unknown",
			locale: contentLocale,
			publicationDate: new Date(publicationDate).toISOString(),
			siteTitle: meta.title,
			summary: summary.content,
			tags: await Promise.all(
				tags.map(async (id) => {
					const tag = await client.collections.tags.get(id);
					assert(tag, `Missing tag "${id}".`);
					const { name } = tag.metadata;
					return name;
				}),
			),
			title,
			url: String(
				createFullUrl({
					baseUrl: env.NEXT_PUBLIC_APP_PRODUCTION_BASE_URL,
					pathname: resource.href,
				}),
			),
		}),
	};

	return metadata;
}

export default async function EventResourcePage(props: Readonly<EventResourcePageProps>): Promise<ReactNode> {
	const { params } = props;

	const t = await getTranslations("EventResourcePage");
	const format = await getFormatter();
	const meta = await getMetadata();

	const { id: _id } = await params;
	const id = decodeURIComponent(_id);

	const client = await createClient();

	const resource = await client.collections.resourcesEvents.get(id);

	if (resource == null) {
		notFound();
	}

	const {
		authors,
		doi,
		"featured-image": featuredImage,
		license,
		locale: contentLocale,
		"estimated-effort": estimatedEffort,
		"publication-date": publicationDate,
		sources,
		summary,
		tags,
		title,
		version,
		sessions,
		attachments,
		links,
		social,
		"end-date": endDate,
		"start-date": startDate,
		location,
		organisations,
		translations: _translations,
		"is-translation": isTranslation,
	} = resource.metadata;
	const related = await pickRandom(resource.id, Array.from(resource.related), 4);
	const tableOfContents = sessions.map((session, index) => {
		return {
			value: session.title,
			depth: 0,
			id: `session-${String(index + 1)}`,
		};
	});

	async function getTranslationMetadata(id: string) {
		const resource = await client.collections.resources.get(id);
		assert(resource, `Missing resource "${id}".`);
		return {
			id,
			href: resource.href,
			title: resource.metadata.title,
			locale: resource.metadata.locale,
		};
	}

	const { isTranslationOf: _isTranslationOf, translators: _translators } = getTranslationOf(isTranslation);
	const translations = await Promise.all(_translations.map((v) => getTranslationMetadata(v)));
	const isTranslationOf = _isTranslationOf != null ? await getTranslationMetadata(_isTranslationOf) : null;
	const translators = await Promise.all(
		_translators.map(async (id) => {
			const person = await client.collections.people.get(id);
			assert(person, `Missing person "${id}".`);
			const { image, name } = person.metadata;
			return { id, image, name };
		}),
	);
	const [contentLicense, resourceSources] = await Promise.all([
		client.collections.contentLicenses.get(license),
		Promise.all(
			sources.map(async (id) => {
				const source = await client.collections.sources.get(id);
				assert(source, `Missing source "${id}".`);
				const { name } = source.metadata;
				return { id, name };
			}),
		),
	]);

	return (
		<div>
			{/* @see https://nextjs.org/docs/app/building-your-application/optimizing/metadata#json-ld */}
			<script
				{...jsonLdScriptProps({
					"@context": "https://schema.org",
					"@type": "LearningResource",
					url: String(
						createFullUrl({
							baseUrl: env.NEXT_PUBLIC_APP_PRODUCTION_BASE_URL,
							pathname: resource.href,
						}),
					),
					headline: title,
					name: title,
					datePublished: new Date(publicationDate).toISOString(),
					abstract: summary.content,
					description: summary.content,
					inLanguage: contentLocale,
					author: await Promise.all(
						authors.map(async (id) => {
							const person = await client.collections.people.get(id);
							assert(person, `Missing person "${id}".`);
							return {
								"@type": "Person" as const,
								name: person.metadata.name,
							};
						}),
					),
					version,
					license: (await client.collections.contentLicenses.get(license))?.label ?? "Unknown",
					image: typeof featuredImage === "string" ? featuredImage : (featuredImage?.src ?? undefined),
					publisher: {
						"@type": "Organization",
						name: meta.title,
						description: meta.description,
						url: meta.social.website,
						logo: String(
							createFullUrl({
								baseUrl: env.NEXT_PUBLIC_APP_PRODUCTION_BASE_URL,
								pathname: `/logo.svg`,
							}),
						),
						sameAs: String(createUrl({ baseUrl: "https://twitter.com", pathname: meta.social.twitter })),
					},
				})}
			/>

			<div className="mx-auto grid max-w-screen-lg gap-y-10 px-4 py-8 inline-full xs:px-8 xs:py-16 xl:grid-cols-(--content-layout) xl:gap-x-(--content-layout-gap) xl:gap-y-0 xl:max-inline-none">
				<aside
					className="sticky inset-bs-24 hidden gap-y-8 justify-self-end overflow-y-auto p-6 text-sm text-neutral-500 inline-full max-block-screen max-inline-(--size-sidebar) xl:flex xl:flex-col 2xl:p-8"
					style={{ maxHeight: "calc(100dvh - 12px - var(--page-header-height))" }}
				>
					<div className="flex flex-col gap-y-5">
						<div className="flex flex-col gap-y-2 text-sm text-neutral-500">
							<div className="text-xs font-bold tracking-wide text-neutral-600 uppercase">{t("location")}</div>
							<div>{location}</div>
						</div>
						<div className="flex flex-col gap-y-2 text-sm text-neutral-500">
							<div className="text-xs font-bold tracking-wide text-neutral-600 uppercase">{t("date")}</div>
							<div>
								{endDate != null
									? format.dateTimeRange(new Date(startDate), new Date(endDate), {
											dateStyle: "long",
										})
									: format.dateTime(new Date(startDate), { dateStyle: "long" })}
							</div>
						</div>
						<PeopleList
							label={t("authors")}
							people={await Promise.all(
								authors.map(async (id) => {
									const person = await client.collections.people.get(id);
									assert(person, `Missing person "${id}".`);
									const { image, name } = person.metadata;
									return { id, image, name };
								}),
							)}
						/>
						<TagsList
							label={t("tags")}
							tags={await Promise.all(
								tags.map(async (id) => {
									const tag = await client.collections.tags.get(id);
									assert(tag, `Missing tag "${id}".`);
									const { name } = tag.metadata;
									return { id, name };
								}),
							)}
						/>
						<TranslationsList label={t("translations")} translations={translations} />
						<TranslationOf label={t("is-translation-of")} resource={isTranslationOf} />
						<PeopleList label={t("translators")} people={translators} />
						<AttachmentsList attachments={attachments} label={t("attachments")} />
						<LinksList label={t("links")} links={links} />
						<SocialMediaList label={t("social-media")} social={social} />
						<OrganisationsList label={t("organized-by")} organisations={organisations} />
						<CurriculaList
							curricula={await Promise.all(
								resource.curricula.map(async (id) => {
									const curriculum = await client.collections.curricula.get(id);
									assert(curriculum, `Missing curriculum "${id}".`);
									const { title } = curriculum.metadata;
									return { id, title, href: curriculum.href };
								}),
							)}
							label={t("contained-in-curricula", { count: resource.curricula.length })}
						/>
						<ResourceDetails
							estimatedEffort={estimatedEffort}
							license={contentLicense ?? { label: "Unknown" }}
							locale={contentLocale}
							publicationDate={new Date(publicationDate)}
							sources={resourceSources}
						/>
					</div>
					<Citation
						authors={await Promise.all(
							authors.map(async (id) => {
								const person = await client.collections.people.get(id);
								assert(person, `Missing person "${id}".`);
								const { image, name } = person.metadata;
								return { id, image, name };
							}),
						)}
						contentType={resource.metadata["content-type"]}
						publicationDate={new Date(publicationDate)}
						title={title}
						url={
							doi ??
							String(
								createFullUrl({
									baseUrl: env.NEXT_PUBLIC_APP_PRODUCTION_BASE_URL,
									pathname: resource.href,
								}),
							)
						}
						version={version}
					/>
					<ReUseConditions />
				</aside>

				<div className="min-inline-0">
					<Resource
						authors={await Promise.all(
							authors.map(async (id) => {
								const person = await client.collections.people.get(id);
								assert(person, `Missing person "${id}".`);
								const { image, name } = person.metadata;
								return { id, image, name };
							}),
						)}
						collection={`resources-${resource.kind}`}
						endDate={endDate != null ? new Date(endDate) : undefined}
						featuredImage={featuredImage}
						href={resource.href}
						id={resource.id}
						isTranslationOf={isTranslationOf}
						translators={translators}
						location={location}
						organisations={organisations}
						social={social}
						startDate={new Date(startDate)}
						tags={await Promise.all(
							tags.map(async (id) => {
								const tag = await client.collections.tags.get(id);
								assert(tag, `Missing tag "${id}".`);
								const { name } = tag.metadata;
								return { id, name };
							}),
						)}
						title={title}
						translations={translations}
					>
						<div className="prose">
							<RichText content={resource.content} />
						</div>

						<ol className="list-none divide-y divide-neutral-200">
							{await Promise.all(
								sessions.map(async (session, index) => {
									const speakers = await Promise.all(
										session.speakers.map(async (id) => {
											const person = await client.collections.people.get(id);
											assert(person, `Missing person "${id}".`);
											return {
												id,
												...person.metadata,
												description: person.content,
											};
										}),
									);

									return (
										<li key={index} id={`session-${String(index + 1)}`}>
											<Session
												attachments={session.attachments}
												index={index + 1}
												links={session.links}
												presentations={session.presentations}
												speakers={speakers}
												title={session.title}
											>
												<div className="prose">
													<RichText content={session.content} />
												</div>
											</Session>
										</li>
									);
								}),
							)}
						</ol>
					</Resource>
					<div className="mx-auto mbs-12 flex flex-col gap-y-12 border-bs border-neutral-200 pbs-12 text-sm text-neutral-500 inline-full max-inline-(--size-content) xl:hidden">
						<ResourceDetails
							estimatedEffort={estimatedEffort}
							license={contentLicense ?? { label: "Unknown" }}
							locale={contentLocale}
							publicationDate={new Date(publicationDate)}
							sources={resourceSources}
						/>
						<Citation
							authors={await Promise.all(
								authors.map(async (id) => {
									const person = await client.collections.people.get(id);
									assert(person, `Missing person "${id}".`);
									const { image, name } = person.metadata;
									return { id, image, name };
								}),
							)}
							contentType={resource.metadata["content-type"]}
							publicationDate={new Date(publicationDate)}
							title={title}
							url={
								doi ??
								String(
									createFullUrl({
										baseUrl: env.NEXT_PUBLIC_APP_PRODUCTION_BASE_URL,
										pathname: resource.href,
									}),
								)
							}
							version={version}
						/>
						<ReUseConditions />
					</div>
					<RelatedResourcesList
						resources={await Promise.all(
							related.map(async (id) => {
								const resource = await client.collections.resources.get(id);
								assert(resource, `Missing resource "${id}".`);

								return {
									href: resource.href,
									contentType: resource.metadata["content-type"],
									id: resource.id,
									title: resource.metadata.title,
								};
							}),
						)}
					/>
				</div>

				{tableOfContents.length > 0 ? (
					<Fragment>
						<aside
							className="sticky inset-bs-24 hidden overflow-y-auto p-6 text-sm text-neutral-500 inline-full max-block-screen max-inline-(--size-sidebar) xl:flex xl:flex-col 2xl:p-8"
							style={{
								maxHeight: "calc(100dvh - 12px - var(--page-header-height))",
							}}
						>
							<TableOfContents
								aria-labelledby="table-of-contents"
								className="space-y-2 inline-full"
								tableOfContents={tableOfContents}
								title={
									<h2
										key="table-of-contents"
										className="text-xs font-bold tracking-wide text-neutral-600 uppercase"
										id="table-of-contents"
									>
										{t("table-of-contents")}
									</h2>
								}
							/>
						</aside>
						<aside className="xl:hidden">
							<FloatingTableOfContents
								closeLabel={t("close")}
								label={t("table-of-contents")}
								tableOfContents={tableOfContents}
								toggleLabel={t("toggle-table-of-contents")}
							/>
						</aside>
					</Fragment>
				) : null}
			</div>
		</div>
	);
}
