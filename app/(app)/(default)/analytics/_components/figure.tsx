import type { ReactNode } from "react";

interface FigureProps {
	label: string;
	value: string;
	change?: string | null;
}

/** A headline figure: proportional digits, since it stands alone rather than in a column. */
export function Figure(props: Readonly<FigureProps>): ReactNode {
	const { label, value, change } = props;

	return (
		<div className="flex flex-col gap-y-1 rounded-lg bg-neutral-100 p-6">
			<dt className="text-sm text-neutral-600">{label}</dt>
			<dd className="order-first text-3xl font-extrabold">{value}</dd>
			{change != null ? <dd className="text-sm text-neutral-600">{change}</dd> : null}
		</div>
	);
}
