import { createCollection } from "@acdh-oeaw/content-lib";
import { log } from "@acdh-oeaw/lib";
import type { MDXContent } from "mdx/types";
import { VFile } from "vfile";

import { reader } from "#/lib/content/keystatic/reader.ts";
import { type CompileOptions, compile } from "#/lib/content/mdx/compile.ts";
import {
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
import { getImageDimensions } from "#/lib/content/utils/get-image-dimensions.ts";
import { resolveCurriculumSectionIds } from "#/lib/content/utils/resolve-section-ids.ts";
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
		createTableOfContentsPlugin(),
		createUnwrappedMdxFlowContentPlugin(["LinkButton"]),
	],
};

export const curricula = createCollection({
	name: "curricula",
	directory: "./content/en/curricula/",
	include: ["*/index.mdx"],
	read(item) {
		return reader.collections["en:curricula"].readOrThrow(item.id, { resolveLinkedFiles: true });
	},
	async transform(data, item, context) {
		const { content, ...metadata } = data;

		const input = new VFile({ path: item.absoluteFilePath, value: content });
		const output = await compile(input, compileOptions);
		const module = context.createJavaScriptImport<MDXContent>(String(output));

		const supplementaryInput = new VFile({
			path: item.absoluteFilePath,
			value: metadata["supplementary-information"],
		});
		const supplementaryOutput = await compile(supplementaryInput, compileOptions);
		const supplementaryModule = context.createJavaScriptImport<MDXContent>(String(supplementaryOutput));

		const tableOfContents = output.data.tableOfContents;
		const contentTablesOfContents = [tableOfContents, supplementaryOutput.data.tableOfContents];
		const sections = [];

		// TODO: p-limit for concurrency
		for (const section of metadata.sections) {
			const input = new VFile({ path: item.absoluteFilePath, value: section.content });
			const output = await compile(input, compileOptions);
			const module = context.createJavaScriptImport<MDXContent>(String(output));

			contentTablesOfContents.push(output.data.tableOfContents);
			sections.push({ ...section, content: module });
		}

		const sectionIds = resolveCurriculumSectionIds(sections, contentTablesOfContents);
		sections.forEach((section, index) => {
			section.id = sectionIds.ids[index]!;
		});
		sectionIds.conflicts.forEach(({ id, resolved }) => {
			log.warn(
				`${item.absoluteFilePath}: Section identifier "${id}" conflicts with another page anchor, using "${resolved}" instead.`,
			);
		});

		const featuredImage =
			metadata["featured-image"] != null ? await getImageDimensions(metadata["featured-image"]) : null;

		return {
			id: item.id,
			content: module,
			metadata: {
				...metadata,
				"content-type": "curriculum" as const,
				"featured-image": featuredImage,
				sections,
				"supplementary-information": { content: supplementaryModule },
			},
			tableOfContents,
		};
	},
});
