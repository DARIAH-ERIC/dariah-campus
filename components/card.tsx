import cn from "clsx/lite";
import type { ReactNode } from "react";

interface CardProps {
	children: ReactNode;
	isDisabled?: boolean;
}

export function Card(props: Readonly<CardProps>): ReactNode {
	const { children, isDisabled } = props;

	return (
		<article
			className={cn(
				"relative flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm hover:shadow-md",
				isDisabled === true && "pointer-events-none opacity-50",
			)}
		>
			{children}
		</article>
	);
}

interface CardContentProps {
	children: ReactNode;
}

export function CardContent(props: Readonly<CardContentProps>): ReactNode {
	const { children } = props;

	return <div className="flex flex-col gap-y-5 p-10">{children}</div>;
}

interface CardTitleProps {
	children: ReactNode;
	/** Heading level, which should follow the document outline the card is placed in. Defaults to `2`. */
	level?: 2 | 3 | 4;
}

export function CardTitle(props: Readonly<CardTitleProps>): ReactNode {
	const { children, level = 2 } = props;

	const Heading = `h${String(level)}` as "h2" | "h3" | "h4";

	return <Heading className="text-2xl font-bold">{children}</Heading>;
}

interface CardFooterProps {
	children: ReactNode;
}

export function CardFooter(props: Readonly<CardFooterProps>): ReactNode {
	const { children } = props;

	return (
		<footer className="flex items-center justify-between border-bs border-neutral-200 bg-neutral-100 px-10 py-5 block-20">
			{children}
		</footer>
	);
}
