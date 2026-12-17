import { useFormatter, useTranslations } from "next-intl";
import type { StaticImageData } from "next/image";
import type { ReactNode } from "react";

import { AvatarsList } from "#/components/avatars-list.tsx";
import { Card, CardContent, CardFooter, CardTitle } from "#/components/card.tsx";
import { ContentTypeIcon } from "#/components/content-type-icon.tsx";
import { Image } from "#/components/image.tsx";
import { Link } from "#/components/link.tsx";
import { PageTitle } from "#/components/page-title.tsx";
import { People } from "#/components/people.tsx";
import { Sources } from "#/components/sources.tsx";
import { Tags } from "#/components/tags.tsx";
import { TranslationOf } from "#/components/translation-of.tsx";
import { Translations } from "#/components/translations.tsx";
import type { ContentType } from "#/lib/content/options.ts";

interface CurriculumProps {
	children: ReactNode;
	editors: Array<{
		id: string;
		image: StaticImageData | string;
		name: string;
	}>;
	// editUrl: string;
	featuredImage?: StaticImageData | string | null;
	isTranslationOf: { id: string; href: string; title: string; locale: string } | null;
	// lastUpdatedAt: Date;
	sections: Array<{
		id: string;
		title: string;
		content: ReactNode;
		resources: Array<{
			anchor: string;
			authors: Array<{
				id: string;
				image: StaticImageData | string;
				name: string;
			}>;
			kind: string;
			contentType: ContentType | "curriculum" | "event" | "pathfinder";
			draft?: boolean;
			id: string;
			href: string;
			locale: string;
			summary: { title: string; content: string };
			title: string;
		}>;
	}>;
	sources: Array<{ id: string; name: string }>;
	tags: Array<{ id: string; name: string }>;
	title: string;
	translations: Array<{ id: string; href: string; title: string; locale: string }>;
	translators?: Array<{
		id: string;
		image: StaticImageData | string;
		name: string;
	}>;
}

export function Curriculum(props: Readonly<CurriculumProps>): ReactNode {
	const {
		children,
		editors,
		featuredImage,
		isTranslationOf,
		sections,
		sources,
		tags,
		title,
		translations,
		translators = [],
	} = props;

	const t = useTranslations("Curriculum");
	const _format = useFormatter();

	return (
		<article className="mx-auto space-y-10 inline-full max-inline-(--size-content)">
			<header className="space-y-10">
				<PageTitle>{title}</PageTitle>
				<div className="space-y-6 border-y border-neutral-200 py-10 xl:hidden">
					<People label={t("editors")} people={editors} />
					<Tags label={t("tags")} tags={tags} />
					<Translations label={t("translations")} translations={translations} />
					<TranslationOf label={t("is-translation-of")} resource={isTranslationOf} />
					<People label={t("translators")} people={translators} />
					<dl>
						<Sources sources={sources} />
					</dl>
				</div>
			</header>
			<div>
				{featuredImage != null ? (
					<Image
						alt=""
						className="mbe-8 overflow-hidden rounded-lg border border-neutral-200 object-cover inline-full"
						preload={true}
						sizes="720px"
						src={featuredImage}
					/>
				) : null}
				{children}
			</div>
			<div className="flex flex-col gap-y-8">
				<h2 className="text-2xl font-bold">{t("resources")}</h2>
				{sections.map((section) => (
					<section
						key={section.id}
						aria-labelledby={section.title ? section.id : undefined}
						className="flex flex-col gap-y-4"
					>
						{section.title ? (
							<h3 className="text-xl font-bold" id={section.id}>
								{section.title}
							</h3>
						) : null}
						<div className="prose empty:hidden">{section.content}</div>
						<ol className="grid content-start gap-6">
							{section.resources.map((resource) => {
								const { anchor, authors, contentType, draft, id, locale, summary, title } = resource;

								const isDraft = draft === true;

								const href = isDraft ? null : resource.href;

								return (
									<li key={id} id={anchor}>
										<Card isDisabled={href == null}>
											<CardContent>
												<CardTitle level={section.title ? 4 : 3}>
													<Link
														className="rounded-sm transition after:absolute after:inset-0 hover:text-brand-700 focus:outline-none focus-visible:ring focus-visible:ring-brand-700"
														href={href ?? undefined}
													>
														<span className="me-2 inline-flex text-brand-700">
															<ContentTypeIcon className="shrink-0 block-5 inline-5" kind={contentType} />
														</span>
														<span>{summary.title || title}</span>
													</Link>
												</CardTitle>
												<div className="flex">
													<div className="rounded-sm bg-brand-700 px-2 py-1 text-xs font-medium text-white">
														{locale.toUpperCase()}
													</div>
												</div>
												<div className="leading-7 text-neutral-500">{summary.content}</div>
											</CardContent>
											<CardFooter>
												<AvatarsList avatars={authors} label={t("authors")} />
												{href == null ? <span className="text-sm text-neutral-500">{t("coming-soon")}</span> : null}
											</CardFooter>
										</Card>
									</li>
								);
							})}
						</ol>
					</section>
				))}
			</div>
			<footer className="pbs-2"></footer>
		</article>
	);
}
