import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

interface EstimatedEffortProps {
	estimatedEffort: string;
}

export function EstimatedEffort(props: Readonly<EstimatedEffortProps>): ReactNode {
	const { estimatedEffort } = props;

	const t = useTranslations("EstimatedEffort");

	return (
		<div className="space-y-1.5">
			<dt className="text-xs font-bold tracking-wide text-neutral-600 uppercase">{t("label")}</dt>
			<dd>{estimatedEffort}</dd>
		</div>
	);
}
