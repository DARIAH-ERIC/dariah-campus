import type { MDXComponents } from "mdx/types";
import { type ComponentPropsWithoutRef, Fragment, type ReactElement, type ReactNode } from "react";

import { LinkButton } from "#/components/content/link-button.tsx";
import { Link as ContentLink } from "#/components/content/link.tsx";
import { Link } from "#/components/link.tsx";
import { type ContentSectionLink, resolveContentSectionHref } from "#/lib/content/utils/get-content-sections.ts";

export interface ContentSectionProps {
	children: ReactNode;
	id: string;
}

/**
 * Wraps one section of a document which was split up with `<SplitPoint>`.
 *
 * By default every section is rendered. Pages which display a single section at a time pass bound components via
 * `<Content components={createContentSectionComponents(id, headingSections)} />` instead.
 */
export function ContentSection(props: Readonly<ContentSectionProps>): ReactElement {
	const { children } = props;

	/** A fragment, because a section must not add markup which would change the spacing of the surrounding content. */
	// oxlint-disable-next-line react/jsx-no-useless-fragment
	return <Fragment>{children}</Fragment>;
}

/**
 * Creates a `<ContentSection>` which only renders the currently displayed section. Sections which are not displayed are
 * never rendered, so neither their markup nor their client components end up in the payload.
 */
export function createContentSection(
	currentSectionId: string,
): (props: Readonly<ContentSectionProps>) => ReactElement | null {
	return function CurrentContentSection(props: Readonly<ContentSectionProps>): ReactElement | null {
		const { children, id } = props;

		if (id !== currentSectionId) {
			return null;
		}

		// oxlint-disable-next-line react/jsx-no-useless-fragment -- See above.
		return <Fragment>{children}</Fragment>;
	};
}

type ContentLinkProps = Omit<Parameters<typeof ContentLink>[0], "resolveHref">;

/**
 * Creates the mdx components needed to display a single section: a `<ContentSection>` which only renders the current
 * section, and links which point in-page links (`#heading-id`) at the section containing the target heading, since
 * headings in other sections are not rendered on the current page.
 */
export function createContentSectionComponents(
	currentSectionId: string,
	headingSections: Record<string, ContentSectionLink>,
): MDXComponents {
	function resolveHref(href: string): string {
		return resolveContentSectionHref(href, headingSections, currentSectionId);
	}

	return {
		ContentSection: createContentSection(currentSectionId),
		/** Markdown links render as `<a href="...">`, so only `href` and `children` need to be forwarded. */
		a: function SectionAnchor(props: Readonly<ComponentPropsWithoutRef<"a">>): ReactElement {
			const { children, href } = props;

			return <Link href={href != null ? resolveHref(href) : href}>{children}</Link>;
		},
		Link: function SectionLink(props: Readonly<ContentLinkProps>): ReactElement {
			return <ContentLink {...props} resolveHref={resolveHref} />;
		},
		LinkButton: function SectionLinkButton(props: Readonly<ContentLinkProps>): ReactElement {
			return <LinkButton {...props} resolveHref={resolveHref} />;
		},
	};
}
