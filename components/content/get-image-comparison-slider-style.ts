import { type CSSProperties, type RefCallback, useCallback, useState } from "react";

import { maxImageBlockSize } from "#/components/content/get-image-max-inline-size.ts";

/**
 * The slider has to stay large enough to be dragged and to compare details, even for very narrow or very wide images.
 * Images whose aspect ratio does not fit within these bounds are letterboxed, never cropped.
 */
const minInlineSize = "min(20rem, 100%)";
const minBlockSize = "16rem";

interface ImageSize {
	width: number;
	height: number;
}

/**
 * Lays out the slider at the aspect ratio of its images, so they are shown in full: as large as the viewport below the
 * page header allows, but no wider than the content column, and never upscaled beyond the image's own width.
 */
export function getImageComparisonSliderStyle(size: ImageSize | null): CSSProperties {
	if (size == null) {
		return { aspectRatio: "3 / 2", inlineSize: "100%", minBlockSize, maxBlockSize: maxImageBlockSize };
	}

	const { width, height } = size;

	return {
		aspectRatio: `${String(width)} / ${String(height)}`,
		inlineSize: `clamp(${minInlineSize}, min(${maxImageBlockSize} * ${String(width / height)}, ${String(width)}px), 100%)`,
		minBlockSize,
		maxBlockSize: maxImageBlockSize,
	};
}

/**
 * Returns the intrinsic size of an image: from the `width` and `height` props when the mdx pipeline provided them,
 * otherwise measured once the image has loaded, e.g. in the cms preview, or for images served from a content branch.
 */
export function useImageSize(
	width: number | undefined,
	height: number | undefined,
): { ref: RefCallback<HTMLImageElement>; size: ImageSize | null } {
	const [measured, setMeasured] = useState<ImageSize | null>(null);

	const ref = useCallback((image: HTMLImageElement | null) => {
		if (image == null) {
			return;
		}

		function measure() {
			if (image == null || image.naturalWidth === 0 || image.naturalHeight === 0) {
				return;
			}

			setMeasured({ width: image.naturalWidth, height: image.naturalHeight });
		}

		/** The image may have loaded before hydration, in which case no `load` event will fire anymore. */
		if (image.complete) {
			measure();
		}

		image.addEventListener("load", measure);

		return () => {
			image.removeEventListener("load", measure);
		};
	}, []);

	const size = width != null && height != null && width > 0 && height > 0 ? { width, height } : measured;

	return { ref, size };
}
