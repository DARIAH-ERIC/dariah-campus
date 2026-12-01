"use client";

import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button, Dialog, DialogTrigger, Modal, ModalOverlay } from "react-aria-components";

interface LightBoxProps {
	caption?: string;
	children: ReactNode;
	label?: string;
}

export function LightBox(props: Readonly<LightBoxProps>): ReactNode {
	const { caption, children, label = "Media lightbox" } = props;

	const closeLabel = "Close";

	return (
		<ModalOverlay>
			<Modal className="fixed inset-0 z-50 bg-neutral-800 p-4 text-white">
				<Dialog
					aria-label={label}
					className="grid grid-rows-[auto_minmax(0,1fr)_auto] gap-y-4 outline-none block-full inline-full"
				>
					<header className="flex justify-end">
						<Button
							autoFocus={true}
							className="rounded-full transition hover:bg-neutral-700 focus:outline-none focus-visible:ring focus-visible:ring-white"
							slot="close"
						>
							<XIcon aria-hidden={true} className="shrink-0 p-2 block-10 inline-10" />
							<span className="sr-only">{closeLabel}</span>
						</Button>
					</header>
					<div className="relative overflow-hidden block-full inline-full">{children}</div>
					{caption != null ? <footer>{caption}</footer> : null}
				</Dialog>
			</Modal>
		</ModalOverlay>
	);
}

export const LightBoxOverlay = DialogTrigger;

interface LightboxTriggerProps {
	children: ReactNode;
	className?: string;
}

export function LightboxTrigger(props: Readonly<LightboxTriggerProps>): ReactNode {
	const { children, className } = props;

	return <Button className={className}>{children}</Button>;
}
