import cn from "clsx/lite";
import { MaximizeIcon } from "lucide-react";
import type { ReactNode } from "react";

import { LightBox, LightBoxOverlay, LightboxTrigger } from "#/components/content/lightbox.tsx";
import { Image } from "#/components/image.tsx";
import type { FigureAlignment } from "#/lib/content/options.ts";

interface FigureProps {
	/** @default "stretch" */
	alignment?: FigureAlignment;
	alt?: string;
	children: ReactNode;
	/** @default false */
	disableLightbox?: boolean;
	/** Maybe added by `with-image-sizes` mdx plugin. */
	height?: number;
	src: string;
	/** Maybe added by `with-image-sizes` mdx plugin. */
	width?: number;
}

export function Figure(props: Readonly<FigureProps>): ReactNode {
	const { alignment = "stretch", alt = "", children, disableLightbox = false, height, src, width } = props;
	const figureStyles: Record<FigureAlignment, string | undefined> = {
		center: undefined,
		"left-one-fourth": "inline-block sm:float-left sm:my-0 sm:me-4 sm:w-1/4",
		"left-one-third": "inline-block sm:float-left sm:my-0 sm:me-4 sm:w-1/3",
		"left-one-half": "inline-block sm:float-left sm:my-0 sm:me-4 sm:w-1/2",
		"left-two-thirds": "inline-block sm:float-left sm:my-0 sm:me-4 sm:w-2/3",
		"right-one-fourth": "inline-block sm:float-right sm:my-0 sm:ms-4 sm:w-1/4",
		"right-one-third": "inline-block sm:float-right sm:my-0 sm:ms-4 sm:w-1/3",
		"right-one-half": "inline-block sm:float-right sm:my-0 sm:ms-4 sm:w-1/2",
		"right-two-thirds": "inline-block sm:float-right sm:my-0 sm:ms-4 sm:w-2/3",
		stretch: undefined,
	};
	const isFloating = alignment.startsWith("left") || alignment.startsWith("right");

	return (
		<figure
			className={cn("flex flex-col", alignment === "center" ? "justify-center" : undefined, figureStyles[alignment])}
		>
			{disableLightbox ? (
				<Image alt={alt} height={height} src={src} width={width} />
			) : (
				<LightBoxOverlay>
					<LightboxTrigger className="relative block cursor-zoom-in text-start focus-visible:ring focus-visible:ring-brand-700">
						<span className="sr-only">Enlarge image</span>
						<Image alt={alt} height={height} src={src} width={width} />
						<span className="absolute inset-e-2 inset-be-2 rounded-full bg-neutral-950/75 p-2 text-white">
							<MaximizeIcon aria-hidden={true} className="block-4 inline-4" />
						</span>
					</LightboxTrigger>
					<LightBox label="Enlarged image">
						<Image
							alt={alt}
							className="absolute inset-0 object-contain block-full inline-full"
							fill={true}
							sizes="100vw"
							src={src}
						/>
					</LightBox>
				</LightBoxOverlay>
			)}
			<figcaption className={isFloating ? "sm:contain-inline-size" : undefined}>{children}</figcaption>
		</figure>
	);
}
