"use client";

import type { ReactNode } from "react";
import {
	Tab as AriaTab,
	TabList as AriaTabList,
	TabPanel as AriaTabPanel,
	Tabs as AriaTabs,
} from "react-aria-components";

interface TabsProps {
	tabs: Array<{ content: ReactNode; title: string }>;
}

export function Tabs(props: Readonly<TabsProps>): ReactNode {
	const { tabs } = props;

	return (
		<AriaTabs className="my-4">
			<AriaTabList className="my-4 flex flex-wrap items-center gap-x-4 border-be border-neutral-200">
				{tabs.map((tab, index) => {
					const { title } = tab;

					const id = String(index);

					return (
						<AriaTab
							key={id}
							className="-mbe-px cursor-default border-be-2 border-transparent py-3 transition selected:border-current selected:font-bold"
							id={id}
						>
							{title}
						</AriaTab>
					);
				})}
			</AriaTabList>

			{tabs.map((tab, index) => {
				const { content } = tab;

				const id = String(index);

				return (
					<AriaTabPanel key={id} id={id}>
						{content}
					</AriaTabPanel>
				);
			})}
		</AriaTabs>
	);
}
