import { assert, isNonEmptyString } from "@acdh-oeaw/lib";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Citation } from "#/components/citation.tsx";
import { RichText } from "#/components/content/rich-text.tsx";
import { CurriculumResourcesList } from "#/components/curriculum-resources-list.tsx";
import { Curriculum } from "#/components/curriculum.tsx";
import { EstimatedEffort } from "#/components/estimated-effort.tsx";
import { PeopleList } from "#/components/people-list.tsx";
import { ReUseConditions } from "#/components/re-use-conditions.tsx";
import { RelatedCurriculaList } from "#/components/related-curricula-list.tsx";
import { Sources } from "#/components/sources.tsx";
import { TagsList } from "#/components/tags-list.tsx";
import { TranslationOf } from "#/components/translation-of.tsx";
import { TranslationsList } from "#/components/translations-list.tsx";
import { env } from "#/configs/env.config.ts";
import { client } from "#/lib/content/client/index.ts";
import { createClient } from "#/lib/content/create-client.ts";
import { getTranslationOf } from "#/lib/content/utils/get-translation-of.ts";
import { createCurriculumResourceAnchor } from "#/lib/content/utils/resolve-section-ids.ts";
import { createFullUrl } from "#/lib/navigation/create-full-url.ts";
import { pickRandom } from "#/lib/utils/pick-random.ts";

interface CurriculumPageProps extends PageProps<"/curricula/[id]"> {}

/**
 * The complete page must be prerendered. This also means that the server waits for pages it does not know, and responds
 * with status 404, instead of sending the app shell with status 200 first.
 */
export const ensureStatic = "navigation";

/** The app shell has no content. Links prefetch the complete page instead, see `components/link.tsx`. */
export const instant = false;

export async function generateStaticParams(): Promise<Array<Pick<Awaited<CurriculumPageProps["params"]>, "id">>> {
	const ids = await client.collections.curricula.ids();

	return ids.map((id) => {
		return { id };
	});
}

export async function generateMetadata(props: Readonly<CurriculumPageProps>): Promise<Metadata> {
	const { params } = props;

	const { id: _id } = await params;
	const id = decodeURIComponent(_id);

	const client = await createClient();

	const curriculum = await client.collections.curricula.get(id);

	if (curriculum == null) {
		notFound();
	}

	const { summary, title } = curriculum.metadata;

	const metadata: Metadata = {
		title,
		description: summary.content,
	};

	return metadata;
}

export default async function CurriculumPage(props: Readonly<CurriculumPageProps>): Promise<ReactNode> {
	const { params } = props;

	const t = await getTranslations("CurriculumPage");

	const { id: _id } = await params;
	const id = decodeURIComponent(_id);

	const client = await createClient();

	const curriculum = await client.collections.curricula.get(id);

	if (curriculum == null) {
		notFound();
	}

	const {
		doi,
		editors,
		"featured-image": featuredImage,
		"estimated-effort": estimatedEffort,
		"publication-date": publicationDate,
		sections: _sections,
		sources,
		tags,
		title,
		translations: _translations,
		"is-translation": isTranslation,
		version,
		"supplementary-information": supplementary,
	} = curriculum.metadata;

	const related = await pickRandom(curriculum.id, Array.from(curriculum.related), 4);

	async function getTranslationMetadata(id: string) {
		const curriculum = await client.collections.curricula.get(id);
		assert(curriculum, `Missing curriculum "${id}".`);
		return {
			id,
			href: curriculum.href,
			title: curriculum.metadata.title,
			locale: curriculum.metadata.locale,
		};
	}

	const { isTranslationOf: _isTranslationOf, translators: _translators } = getTranslationOf(isTranslation);
	const translations = await Promise.all(_translations.map((id) => getTranslationMetadata(id)));
	const isTranslationOf = _isTranslationOf != null ? await getTranslationMetadata(_isTranslationOf) : null;
	const translators = await Promise.all(
		_translators.map(async (id) => {
			const person = await client.collections.people.get(id);
			assert(person, `Missing person "${id}".`);
			const { image, name } = person.metadata;
			return { id, image, name };
		}),
	);
	const curriculumSources = await Promise.all(
		sources.map(async (id) => {
			const source = await client.collections.sources.get(id);
			assert(source, `Missing source "${id}".`);
			const { name } = source.metadata;
			return { id, name };
		}),
	);

	async function getResource(collection: (typeof _sections)[number]["resources"][number]["collection"], id: string) {
		switch (collection) {
			case "resources-events": {
				return client.collections.resourcesEvents.get(id);
			}
			case "resources-external": {
				return client.collections.resourcesExternal.get(id);
			}
			case "resources-hosted": {
				return client.collections.resourcesHosted.get(id);
			}
			case "resources-pathfinders": {
				return client.collections.resourcesPathfinders.get(id);
			}
		}
	}

	const sections = await Promise.all(
		_sections.map(async (section, sectionIndex) => {
			/** Resource anchors are numbered continuously across sections. */
			const offset = _sections.slice(0, sectionIndex).reduce((count, section) => count + section.resources.length, 0);

			const resources = await Promise.all(
				section.resources.map(async ({ collection, id }, index) => {
					const resource = await getResource(collection, id);
					assert(resource, `Missing resource "${id}".`);
					return {
						anchor: createCurriculumResourceAnchor(offset + index),
						authors: await Promise.all(
							resource.metadata.authors.map(async (id) => {
								const person = await client.collections.people.get(id);
								assert(person, `Missing person "${id}".`);
								const { image, name } = person.metadata;
								return { id, image, name };
							}),
						),
						kind: collection,
						contentType: resource.metadata["content-type"],
						id: resource.id,
						href: resource.href,
						locale: resource.metadata.locale,
						summary: resource.metadata.summary,
						title: resource.metadata.title,
						draft: "draft" in resource.metadata && resource.metadata.draft === true,
					};
				}),
			);

			return {
				id: section.id,
				title: section.title,
				content: <RichText content={section.content} />,
				resources,
			};
		}),
	);

	return (
		<div>
			<div className="mx-auto grid max-w-screen-lg gap-y-10 px-4 py-8 inline-full xs:px-8 xs:py-16 xl:grid-cols-(--content-layout) xl:gap-x-(--content-layout-gap) xl:gap-y-0 xl:max-inline-none">
				<aside
					className="sticky inset-bs-24 hidden gap-y-8 justify-self-end overflow-y-auto p-6 text-sm text-neutral-500 inline-full max-block-screen max-inline-(--size-sidebar) xl:flex xl:flex-col 2xl:p-8"
					style={{ maxHeight: "calc(100dvh - 12px - var(--page-header-height))" }}
				>
					<PeopleList
						label={t("editors")}
						people={await Promise.all(
							editors.map(async (id) => {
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
					<CurriculumResourcesList
						label={t("overview")}
						sections={sections.map((section) => {
							return {
								id: section.id,
								title: section.title,
								resources: section.resources.map((resource) => {
									const { anchor, id, summary, title } = resource;
									return { anchor, id, title: summary.title || title };
								}),
							};
						})}
					/>
					<dl className="flex flex-col gap-y-5">
						{isNonEmptyString(estimatedEffort) ? <EstimatedEffort estimatedEffort={estimatedEffort} /> : null}
						<Sources sources={curriculumSources} />
					</dl>
					<Citation
						authors={await Promise.all(
							editors.map(async (id) => {
								const person = await client.collections.people.get(id);
								assert(person, `Missing person "${id}".`);
								const { image, name } = person.metadata;
								return { id, image, name };
							}),
						)}
						contentType="curriculum"
						publicationDate={new Date(publicationDate)}
						title={title}
						url={
							doi ??
							String(
								createFullUrl({
									baseUrl: env.NEXT_PUBLIC_APP_PRODUCTION_BASE_URL,
									pathname: curriculum.href,
								}),
							)
						}
						version={version}
					/>
					<ReUseConditions />
				</aside>

				<div className="min-inline-0">
					<Curriculum
						editors={await Promise.all(
							editors.map(async (id) => {
								const person = await client.collections.people.get(id);
								assert(person, `Missing person "${id}".`);
								const { image, name } = person.metadata;
								return { id, image, name };
							}),
						)}
						featuredImage={featuredImage}
						isTranslationOf={isTranslationOf}
						translators={translators}
						sections={sections}
						sources={curriculumSources}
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
							<RichText content={curriculum.content} />
						</div>
					</Curriculum>
					<div className="mx-auto space-y-10 inline-full max-inline-(--size-content)">
						<div className="prose">
							<RichText content={supplementary} />
						</div>
					</div>
					<RelatedCurriculaList
						curricula={await Promise.all(
							related.map(async (id) => {
								const curriculum = await client.collections.curricula.get(id);
								assert(curriculum, `Missing curriculum "${id}".`);
								return { id, title: curriculum.metadata.title, href: curriculum.href };
							}),
						)}
					/>

					<div className="mx-auto mbs-12 flex flex-col gap-y-12 border-bs border-neutral-200 pbs-12 text-sm text-neutral-500 inline-full max-inline-(--size-content) xl:hidden">
						<Citation
							authors={await Promise.all(
								editors.map(async (id) => {
									const person = await client.collections.people.get(id);
									assert(person, `Missing person "${id}".`);
									const { image, name } = person.metadata;
									return { id, image, name };
								}),
							)}
							contentType="curriculum"
							publicationDate={new Date(publicationDate)}
							title={title}
							url={
								doi ??
								String(
									createFullUrl({
										baseUrl: env.NEXT_PUBLIC_APP_PRODUCTION_BASE_URL,
										pathname: curriculum.href,
									}),
								)
							}
							version={version}
						/>
						<ReUseConditions />
					</div>
				</div>
			</div>
		</div>
	);
}
