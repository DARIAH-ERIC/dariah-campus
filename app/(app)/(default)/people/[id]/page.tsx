import { assert } from "@acdh-oeaw/lib";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { RichText } from "#/components/content/rich-text.tsx";
import { Image } from "#/components/image.tsx";
import { PageTitle } from "#/components/page-title.tsx";
import { ResourcesGrid } from "#/components/resources-grid.tsx";
import { SocialMediaLinks } from "#/components/social-media-links.tsx";
import { client } from "#/lib/content/client/index.ts";
import { createClient } from "#/lib/content/create-client.ts";

interface PersonPageProps extends PageProps<"/people/[id]"> {}

/**
 * The complete page must be prerendered. This also means that the server waits for pages it does not know, and responds
 * with status 404, instead of sending the app shell with status 200 first.
 */
export const ensureStatic = "navigation";

/** The app shell has no content. Links prefetch the complete page instead, see `components/link.tsx`. */
export const instant = false;

export async function generateStaticParams(): Promise<Array<Pick<Awaited<PersonPageProps["params"]>, "id">>> {
	const ids = await client.collections.people.ids();

	return ids.map((id) => {
		return { id };
	});
}

export async function generateMetadata(props: Readonly<PersonPageProps>): Promise<Metadata> {
	const { params } = props;

	const { id: _id } = await params;
	const id = decodeURIComponent(_id);

	const client = await createClient();

	const person = await client.collections.people.get(id);

	if (person == null) {
		notFound();
	}

	const { name } = person.metadata;

	const metadata: Metadata = {
		title: name,
	};

	return metadata;
}

export default async function PersonPage(props: Readonly<PersonPageProps>): Promise<ReactNode> {
	const { params } = props;

	const t = await getTranslations("PersonPage");

	const { id: _id } = await params;
	const id = decodeURIComponent(_id);

	const client = await createClient();

	const person = await client.collections.people.get(id);

	if (person == null) {
		notFound();
	}

	const { image, name, social } = person.metadata;

	const curricula = await Promise.all(
		person.curricula.map(async (id) => {
			const curriculum = await client.collections.curricula.get(id);
			assert(curriculum, `Missing curriculum "${id}".`);
			const { "content-type": contentType, editors, locale, summary, title } = curriculum.metadata;

			const people = await Promise.all(
				editors.map(async (id) => {
					const person = await client.collections.people.get(id);
					assert(person, `Missing person "${id}".`);
					const { image, name } = person.metadata;
					return { id, name, image };
				}),
			);

			return {
				id: curriculum.id,
				collection: "curricula",
				contentType,
				href: curriculum.href,
				locale,
				people,
				summary,
				title,
			} as const;
		}),
	);

	const items = await Promise.all(
		person.resources.map(async (id) => {
			const resource = await client.collections.resources.get(id);
			assert(resource, `Missing resource "${id}".`);
			const { authors, locale, summary, title } = resource.metadata;

			const people = await Promise.all(
				authors.map(async (id) => {
					const person = await client.collections.people.get(id);
					assert(person, `Missing person "${id}".`);
					const { image, name } = person.metadata;
					return { id, name, image };
				}),
			);

			const isDraft = "draft" in resource.metadata && resource.metadata.draft === true;

			const href = isDraft ? null : resource.href;

			return {
				id: resource.id,
				collection: `resources-${resource.kind}`,
				contentType: resource.metadata["content-type"],
				href,
				locale,
				people,
				summary,
				title,
			} as const;
		}),
	);

	return (
		<div className="mx-auto grid content-start gap-y-12 px-4 py-8 inline-full max-inline-7xl xs:px-8 xs:py-16 md:py-24">
			<header className="grid justify-items-center gap-y-6 text-center">
				<Image
					alt=""
					className="rounded-full border border-neutral-200 object-cover block-32 inline-32"
					height={128}
					src={image}
					width={128}
				/>
				<PageTitle>{name}</PageTitle>
				{social.length > 0 ? <SocialMediaLinks social={social} /> : null}
			</header>
			{person.hasContent ? (
				<div className="mx-auto inline-full max-inline-(--size-content)">
					<div className="prose">
						<RichText content={person.content} />
					</div>
				</div>
			) : null}
			{curricula.length > 0 ? (
				<section className="space-y-5">
					<h2 className="text-2xl font-bold">{t("curricula")}</h2>
					<ResourcesGrid peopleLabel={t("editors")} resources={curricula} />
				</section>
			) : null}
			<section className="space-y-5">
				<h2 className={curricula.length > 0 ? "text-2xl font-bold" : "sr-only"}>{t("resources")}</h2>
				<ResourcesGrid peopleLabel={t("authors")} resources={items} />
			</section>
		</div>
	);
}
