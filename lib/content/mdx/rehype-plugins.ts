/* eslint-disable @typescript-eslint/explicit-module-boundary-types */

import {
	withCustomHeadingIds,
	withIframeTitles,
	withImageSizes,
	withTableOfContents,
	withUnwrappedMdxFlowContent,
} from "@acdh-oeaw/mdx-lib";
import withSyntaxHighlighter, { type RehypeShikiOptions } from "@shikijs/rehype";
import {
	transformerNotationDiff,
	transformerNotationHighlight,
	transformerNotationWordHighlight,
} from "@shikijs/transformers";
import withHeadingIds from "rehype-slug";
import type { Pluggable } from "unified";

import { withContentSections } from "#/lib/content/mdx/with-content-sections.ts";
import { withImageComparisonSliderSizes } from "#/lib/content/mdx/with-image-comparison-slider-sizes.ts";
import { withMermaidDiagrams } from "#/lib/content/mdx/with-mermaid-diagrams.ts";
import { withRemoteImageUrls } from "#/lib/content/mdx/with-remote-image-urls.ts";

const syntaxHighlighterConfig: RehypeShikiOptions = {
	defaultColor: "light",
	defaultLanguage: "text",
	/** Languages are lazy-loaded on demand. */
	langs: [],
	lazy: true,
	themes: {
		light: "github-light",
	},
	/** @see {@link https://shiki.style/packages/transformers} */
	transformers: [
		transformerNotationDiff({ matchAlgorithm: "v3" }),
		transformerNotationHighlight({ matchAlgorithm: "v3" }),
		transformerNotationWordHighlight({ matchAlgorithm: "v3" }),
	],
};

export function createContentSectionsPlugin() {
	return withContentSections satisfies Pluggable;
}

export function createCustomHeadingIdsPlugin() {
	return withCustomHeadingIds satisfies Pluggable;
}

export function createHeadingIdsPlugin() {
	return withHeadingIds satisfies Pluggable;
}

export function createIframeTitlesPlugin(components?: Array<string>) {
	return [withIframeTitles, { components }] satisfies Pluggable;
}

export function createImageSizesPlugin(components?: Array<string>) {
	return [withImageSizes, { components }] satisfies Pluggable;
}

export function createImageComparisonSliderSizesPlugin() {
	return [withImageComparisonSliderSizes] satisfies Pluggable;
}

export function createRemoteImageUrlsPlugin(baseUrl: string, components?: Array<string>) {
	return [withRemoteImageUrls, { baseUrl, components }] satisfies Pluggable;
}

export function createMermaidDiagramsPlugin() {
	return withMermaidDiagrams satisfies Pluggable;
}

export function createSyntaxHighlighterPlugin() {
	return [withSyntaxHighlighter, syntaxHighlighterConfig] satisfies Pluggable;
}

export function createTableOfContentsPlugin() {
	return withTableOfContents satisfies Pluggable;
}

export function createUnwrappedMdxFlowContentPlugin(components?: Array<string>) {
	return [withUnwrappedMdxFlowContent, { components }] satisfies Pluggable;
}
