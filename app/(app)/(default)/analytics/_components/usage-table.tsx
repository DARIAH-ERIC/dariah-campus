import { useFormatter } from "next-intl";
import type { ReactNode } from "react";

import { Link } from "#/components/link.tsx";

export interface UsageTableRow {
	key: string;
	cells: ReadonlyArray<{ label: string; href?: string | undefined }>;
	value: number;
}

interface UsageTableProps {
	caption: string;
	/** The last is the count's, aligned to the end. */
	columns: ReadonlyArray<string>;
	empty: string;
	rows: ReadonlyArray<UsageTableRow>;
}

/** A ranked list, as a table under its caption, or a note saying there is nothing to list yet. */
export function UsageTable(props: Readonly<UsageTableProps>): ReactNode {
	const { caption, columns, empty, rows } = props;

	const format = useFormatter();

	return (
		<div className="overflow-x-auto">
			<table className="text-start inline-full">
				<caption className="pbe-3 text-start font-bold">{caption}</caption>
				<thead>
					<tr className="border-be-2 border-neutral-300">
						{columns.map((column, index) => (
							<th
								key={column}
								className={index === columns.length - 1 ? "py-3 ps-6 text-end" : "py-3 pe-6 text-start"}
								scope="col"
							>
								{column}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.length > 0 ? (
						rows.map((row) => (
							<tr key={row.key} className="border-be border-neutral-200">
								{row.cells.map((cell, index) => (
									<td key={columns[index]} className="py-3 pe-6 text-start wrap-anywhere">
										{cell.href != null ? (
											<Link className="underline hover:text-brand-700" href={cell.href} prefetch={false}>
												{cell.label}
											</Link>
										) : (
											cell.label
										)}
									</td>
								))}
								<td className="py-3 ps-6 text-end tabular-nums">{format.number(row.value)}</td>
							</tr>
						))
					) : (
						<tr>
							<td className="py-3 text-neutral-600" colSpan={columns.length}>
								{empty}
							</td>
						</tr>
					)}
				</tbody>
			</table>
		</div>
	);
}
