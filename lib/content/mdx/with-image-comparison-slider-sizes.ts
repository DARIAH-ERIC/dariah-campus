import { join } from "node:path";

import { assert } from "@acdh-oeaw/lib";
import type { Root } from "hast";
import { imageSizeFromFile } from "image-size/fromFile";
import type { MdxJsxAttribute, MdxJsxFlowElementHast } from "mdast-util-mdx-jsx";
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
 *
 * Only use this in content collection configs, which run at build time. Do not add it to `rehype-plugins.ts`: that
 * module is part of the app bundle, and output file tracing would then add the whole public folder to every server
 * function.
 */
export const withImageComparisonSliderSizes: Plugin<[WithImageComparisonSliderSizesOptions?], Root> =
	function withImageComparisonSliderSizes(options = {}) {
		const { publicPath = join(process.cwd(), "public") } = options;

		return async function transformer(tree, vfile) {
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

			const sliders: Array<{ node: MdxJsxFlowElementHast; path: string }> = [];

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

				sliders.push({ node, path });
			});

			await Promise.all(
				sliders.map(async ({ node, path }) => {
					const { height, width } = await imageSizeFromFile(path);

					node.attributes.push(createNumberAttribute("width", width), createNumberAttribute("height", height));
				}),
			);
		};
	};
