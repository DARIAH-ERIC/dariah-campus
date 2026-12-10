"use client";

import { type UseObjectUrlParams, useObjectUrl } from "@acdh-oeaw/keystatic-lib/preview";
import { NotEditable } from "@keystatic/core";
import cn from "clsx/lite";
import { GripVerticalIcon } from "lucide-react";
import { type ReactNode, useCallback, useState } from "react";

import { getImageComparisonSliderStyle, useImageSize } from "#/components/content/get-image-comparison-slider-style.ts";

interface ImageComparisonSliderPreviewProps {
	children?: ReactNode;
	left: UseObjectUrlParams | null;
	leftAlt?: string;
	/** @default "horizontal" */
	orientation?: "horizontal" | "vertical";
	right: UseObjectUrlParams | null;
	rightAlt?: string;
}

export function ImageComparisonSliderPreview(props: Readonly<ImageComparisonSliderPreviewProps>): ReactNode {
	const { children, left: _left, leftAlt = "", orientation = "horizontal", right: _right, rightAlt = "" } = props;

	const left = useObjectUrl(_left) ?? undefined;
	const right = useObjectUrl(_right) ?? undefined;

	const [isDragging, setIsDragging] = useState(false);
	const [position, setPosition] = useState(0);

	/** Images in the cms are measured once loaded, so the editor can see how the slider will be laid out. */
	const { ref: imageRef, size: imageSize } = useImageSize(undefined, undefined);

	const init = useCallback(
		(element: HTMLElement | null) => {
			if (element == null) {
				return;
			}

			function getSize(element: HTMLElement) {
				const dimensions = element.getBoundingClientRect();
				return orientation === "vertical" ? dimensions.height : dimensions.width;
			}

			let size = getSize(element);
			setPosition(size * 0.5);

			/** The slider changes size when the image has loaded, or with the viewport. */
			const observer = new ResizeObserver(() => {
				const previousSize = size;
				const nextSize = getSize(element);
				size = nextSize;
				setPosition((position) => (previousSize === 0 ? nextSize * 0.5 : (position / previousSize) * nextSize));
			});

			observer.observe(element);

			return () => {
				observer.disconnect();
			};
		},
		[orientation],
	);

	return (
		<figure className="flex flex-col">
			<NotEditable
				ref={init}
				className={cn(
					"group not-prose relative touch-none self-center rounded-sm ring-1 ring-neutral-200",
					isDragging ? (orientation === "vertical" ? "cursor-row-resize" : "cursor-col-resize") : "cursor-pointer",
				)}
				data-dragging={isDragging}
				data-orientation={orientation}
				onPointerDown={(event) => {
					setIsDragging(true);
					const dimensions = event.currentTarget.getBoundingClientRect();
					const position =
						orientation === "vertical"
							? Math.min(Math.max(event.clientY - dimensions.top, 0), dimensions.height)
							: Math.min(Math.max(event.clientX - dimensions.left, 0), dimensions.width);
					setPosition(position);
					event.currentTarget.setPointerCapture(event.pointerId);
				}}
				onPointerMove={(event) => {
					if (!isDragging) {
						return;
					}
					const dimensions = event.currentTarget.getBoundingClientRect();
					const position =
						orientation === "vertical"
							? Math.min(Math.max(event.clientY - dimensions.top, 0), dimensions.height)
							: Math.min(Math.max(event.clientX - dimensions.left, 0), dimensions.width);
					setPosition(position);
				}}
				onPointerUp={(event) => {
					setIsDragging(false);
					event.currentTarget.releasePointerCapture(event.pointerId);
				}}
				style={{ ...getImageComparisonSliderStyle(imageSize), "--position": `${String(position)}px` }}
			>
				{/* oxlint-disable-next-line @next/next/no-img-element */}
				<img
					ref={imageRef}
					alt={leftAlt}
					className={cn(
						"absolute inset-0 object-contain select-none block-full! inline-full!",
						orientation === "vertical" ? "rounded-t" : "rounded-s",
					)}
					draggable={false}
					src={left}
					style={{
						clipPath:
							orientation === "vertical"
								? "inset(0 0 calc(100% - var(--position)) 0)"
								: "inset(0 calc(100% - var(--position)) 0 0)",
					}}
				/>
				{/* oxlint-disable-next-line @next/next/no-img-element */}
				<img
					alt={rightAlt}
					className={cn(
						"absolute inset-0 object-contain select-none block-full! inline-full!",
						orientation === "vertical" ? "rounded-b" : "rounded-e",
					)}
					draggable={false}
					src={right}
					style={{
						clipPath: orientation === "vertical" ? "inset(var(--position) 0 0 0)" : "inset(0 0 0 var(--position))",
					}}
				/>
				<div
					aria-label="Use arrow keys to move separator"
					className={cn(
						"absolute inset-s-0 inset-bs-0 grid place-items-center",
						orientation === "vertical"
							? "translate-y-[calc(var(--position)-50%)] cursor-row-resize inline-full"
							: "translate-x-[calc(var(--position)-50%)] cursor-col-resize block-full",
					)}
					onKeyDown={(event) => {
						if (orientation === "vertical") {
							switch (event.key) {
								case "ArrowUp": {
									const newPosition = Math.max(position - 10, 0);
									setPosition(newPosition);
									break;
								}

								case "ArrowDown": {
									const dimensions = event.currentTarget.parentElement!.getBoundingClientRect();
									const newPosition = Math.min(position + 10, dimensions.height);
									setPosition(newPosition);
									break;
								}
							}
						} else {
							switch (event.key) {
								case "ArrowLeft": {
									const newPosition = Math.max(position - 10, 0);
									setPosition(newPosition);
									break;
								}

								case "ArrowRight": {
									const dimensions = event.currentTarget.parentElement!.getBoundingClientRect();
									const newPosition = Math.min(position + 10, dimensions.width);
									setPosition(newPosition);
									break;
								}
							}
						}
					}}
					role="separator"
					tabIndex={0}
				>
					<div
						className={cn(
							"rounded-sm bg-white shadow-sm [grid-area:1/-1]",
							orientation === "vertical" ? "block-1 inline-full" : "block-full inline-1",
						)}
					/>
					<GripVerticalIcon
						className={cn(
							"rounded-sm bg-white shadow-sm [grid-area:1/-1] block-6 inline-3",
							orientation === "vertical" ? "rotate-90" : "",
						)}
					/>
				</div>
			</NotEditable>
			<figcaption>{children}</figcaption>
		</figure>
	);
}
