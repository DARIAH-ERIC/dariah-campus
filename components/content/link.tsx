import type { ReactNode } from "react";

import { Link as Anchor } from "#/components/link.tsx";
import { type LinkSchema, getLinkProps } from "#/lib/content/utils/get-link-props.ts";

interface LinkProps {
	children: ReactNode;
	className?: string;
	link: LinkSchema;
	/** Rewrites the link target, e.g. to point in-page links at the section which contains the target heading. */
	resolveHref?: (href: string) => string;
}

export function Link(props: Readonly<LinkProps>): ReactNode {
	const { children, link, resolveHref, ...rest } = props;

	const linkProps = getLinkProps(link);
	const href = resolveHref != null ? resolveHref(linkProps.href) : linkProps.href;

	return (
		<Anchor {...rest} {...linkProps} href={href}>
			{children}
		</Anchor>
	);
}
