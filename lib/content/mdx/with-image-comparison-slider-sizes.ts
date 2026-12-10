import { readFileSync } from "node:fs";
import { join } from "node:path";

import { assert } from "@acdh-oeaw/lib";
import type { Root } from "hast";
import { imageSize } from "image-size";
import type { MdxJsxAttribute } from "mdast-util-mdx-jsx";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

export interface WithImageComparisonSliderSizesOptions {
	/** @default "./public" */
	publicPath?: string;
}

function createNumberAttribute(name: string, value: number): MdxJsxAttribute {
	return {
		type: "mdxJsxAttribute",
		name,
		value: {
			type: "mdxJsxAttributeValueExpression",
			value: String(value),
			data: {
				estree: {
					type: "Program",
					body: [
						{
							type: "ExpressionStatement",
							expression: { type: "Literal", value, raw: String(value) },
						},
					],
					sourceType: "module",
				},
			},
		},
	};
}

/**
 * Adds the intrinsic `width` and `height` of the left image to `ImageComparisonSlider` components, so the slider can be
 * laid out at the image's aspect ratio before the image has loaded.
 *
 * `withImageSizes` from `@acdh-oeaw/mdx-lib` only reads a `src` attribute, but the slider has `left` and `right`.
 */
export const withImageComparisonSliderSizes: Plugin<[WithImageComparisonSliderSizesOptions?], Root> =
	function withImageComparisonSliderSizes(options = {}) {
		const { publicPath = join(process.cwd(), "public") } = options;

		return function transformer(tree, vfile) {
			function getImagePath(src: unknown): string | null {
				if (typeof src !== "string") {
					return null;
				}

				if (src.startsWith("/")) {
					return join(publicPath, src);
				}

				if (src.startsWith("./") || src.startsWith("../")) {
					const basePath = vfile.dirname;
					assert(basePath);

					return join(basePath, src);
				}

				return null;
			}

			visit(tree, (node) => {
				if (node.type !== "mdxJsxFlowElement" || node.name !== "ImageComparisonSlider") {
					return;
				}

				const hasSize = node.attributes.some(
					(attribute) =>
						attribute.type === "mdxJsxAttribute" && (attribute.name === "width" || attribute.name === "height"),
				);

				if (hasSize) {
					return;
				}

				const left = node.attributes.find(
					(attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === "left",
				);

				const path = getImagePath(left?.value);

				if (path == null) {
					return;
				}

				const { height, width } = imageSize(readFileSync(path));

				node.attributes.push(createNumberAttribute("width", width), createNumberAttribute("height", height));
			});
		};
	};
