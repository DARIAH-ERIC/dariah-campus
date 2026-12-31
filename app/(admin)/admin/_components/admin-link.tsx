"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { hasUnsavedChanges } from "#/app/(admin)/admin/_lib/has-unsaved-changes.ts";

interface AdminLinkProps extends Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> {
	href: string;
}

/**
 * Keeps the sidebar when navigating, unless there are unsaved changes, which the browser only warns about when leaving
 * the document.
 */
export function AdminLink(props: Readonly<AdminLinkProps>): ReactNode {
	const { href, ...rest } = props;

	return (
		<Link
			{...rest}
			href={href}
			onNavigate={(event) => {
				if (hasUnsavedChanges()) {
					event.preventDefault();
					window.location.assign(href);
				}
			}}
		/>
	);
}
