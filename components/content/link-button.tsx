import type { ReactNode } from "react";

import { Link } from "#/components/link.tsx";

interface LinkButtonProps {
	children: ReactNode;
	download?: boolean;
	href: string;
}

export function LinkButton(props: Readonly<LinkButtonProps>): ReactNode {
	const { children, download, href } = props;

	return (
		<Link
			className="inline-flex rounded-full bg-brand-700 px-4 py-2 text-sm font-medium text-white no-underline transition select-none hover:bg-brand-900 focus-visible:ring focus-visible:ring-brand-700"
			download={download}
			href={href}
		>
			{children}
		</Link>
	);
}
