import { createCollection } from "@acdh-oeaw/content-lib";
import type { MDXContent } from "mdx/types";
import { VFile } from "vfile";

import { reader } from "#/lib/content/keystatic/reader.ts";
import { type CompileOptions, compile } from "#/lib/content/mdx/compile.ts";
import {
	createContentSectionsPlugin,
	createCustomHeadingIdsPlugin,
	createHeadingIdsPlugin,
	createIframeTitlesPlugin,
	createImageSizesPlugin,
	createMermaidDiagramsPlugin,
	createSyntaxHighlighterPlugin,
	createTableOfContentsPlugin,
	createUnwrappedMdxFlowContentPlugin,
} from "#/lib/content/mdx/rehype-plugins.ts";
import {
	createDragTheWordsPlugin,
	createFillInTheBlankPlugin,
	createFootnotesPlugin,
	createGitHubMarkdownPlugin,
	createTypographicQuotesPlugin,
} from "#/lib/content/mdx/remark-plugins.ts";
import { createRemarkRehypeOptions } from "#/lib/content/mdx/remark-rehype-options.ts";
import { withImageComparisonSliderSizes } from "#/lib/content/mdx/with-image-comparison-slider-sizes.ts";
import { getImageDimensions } from "#/lib/content/utils/get-image-dimensions.ts";
import { defaultLocale, getIntlLanguage } from "#/lib/i18n/locales.ts";

const locale = defaultLocale;

const compileOptions: CompileOptions = {
	remarkPlugins: [
		createGitHubMarkdownPlugin(),
		createFootnotesPlugin(),
		createTypographicQuotesPlugin(getIntlLanguage(locale)),
		createFillInTheBlankPlugin(),
		createDragTheWordsPlugin(),
	],
	remarkRehypeOptions: createRemarkRehypeOptions(locale),
	rehypePlugins: [
		createCustomHeadingIdsPlugin(),
		createHeadingIdsPlugin(),
		createIframeTitlesPlugin(["Embed", "Video"]),
		/** Imported directly rather than via `rehype-plugins.ts`, which is part of the app bundle via the github client. */
		withImageComparisonSliderSizes,
		createImageSizesPlugin([
			"CarouselItem",
			"Figure",
			"ImageLayer",
			"QuizImageDropZones",
			"QuizImageHotspots",
			"VideoCard",
		]),
		createMermaidDiagramsPlugin(),
		createSyntaxHighlighterPlugin(),
		createContentSectionsPlugin(),
		createTableOfContentsPlugin(),
		createUnwrappedMdxFlowContentPlugin(["LinkButton"]),
	],
};

export const resourcesHosted = createCollection({
	name: "resources-hosted",
	directory: "./content/en/resources/hosted/",
	include: ["*/index.mdx"],
	read(item) {
		return reader.collections["en:resources-hosted"].readOrThrow(item.id, {
			resolveLinkedFiles: true,
		});
	},
	async transform(data, item, context) {
		const { content, ...metadata } = data;

		const input = new VFile({ path: item.absoluteFilePath, value: content });
		const output = await compile(input, compileOptions);
		const module = context.createJavaScriptImport<MDXContent>(String(output));
		const tableOfContents = output.data.tableOfContents;
		const sections = output.data.sections ?? [];
		const featuredImage =
			metadata["featured-image"] != null ? await getImageDimensions(metadata["featured-image"]) : null;

		return {
			id: item.id,
			content: module,
			metadata: {
				...metadata,
				"featured-image": featuredImage,
			},
			sections,
			tableOfContents,
		};
	},
});
