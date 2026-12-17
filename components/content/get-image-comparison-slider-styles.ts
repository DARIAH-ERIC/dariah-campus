import type { CSSProperties } from "react";

import { getImageMaxInlineSize, maxImageBlockSize } from "#/components/content/get-image-max-inline-size.ts";

/**
 * The slider has to stay large enough to be dragged and to compare details, even for very narrow or very wide images.
 * Where these bounds conflict with the image's aspect ratio, the image is letterboxed, never cropped.
 */
const minInlineSize = "min(20rem, 100%)";
const minBlockSize = "16rem";

interface ImageComparisonSliderStyles {
	/** The slider, which shrink-wraps the left image. */
	container: CSSProperties;
	/** The left image, which is in flow and determines the size of the slider. The right image is laid on top. */
	image: CSSProperties;
}

/**
 * Lays out the slider at the aspect ratio of the left image, so images are shown in full: as large as the viewport
 * below the page header allows, but no wider than the content column, and never upscaled beyond the image's own size.
 *
 * The left image fills the slider. When the image size is known, the slider gets an explicit inline size, and the
 * image's `width` and `height` attributes provide the aspect ratio, so the space is reserved before the image has
 * loaded. The max block size is then expressed as a max inline size - see {@link getImageMaxInlineSize} for why.
 * Otherwise, e.g. in the cms preview, or for images served from a content branch, the slider shrink-wraps the image
 * once loaded: browsers transfer the image's max block size through its aspect ratio when doing so.
 */
export function getImageComparisonSliderStyles(
	width: number | undefined,
	height: number | undefined,
): ImageComparisonSliderStyles {
	const hasSize = width != null && height != null && width > 0 && height > 0;

	return {
		container: hasSize
			? { inlineSize: `max(${minInlineSize}, min(${getImageMaxInlineSize(width, height)}, ${String(width)}px))` }
			: { minInlineSize },
		image: { inlineSize: "100%", blockSize: "auto", maxBlockSize: maxImageBlockSize, minBlockSize },
	};
}
