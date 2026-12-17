import { createCollection, createContentFieldOptions } from "@acdh-oeaw/keystatic-lib";
import { collection, fields } from "@keystatic/core";

import { createCallout } from "#/lib/content/keystatic/components/callout/index.tsx";
import { createCarousel } from "#/lib/content/keystatic/components/carousel/index.tsx";
// import { createDiagram } from "#/lib/content/keystatic/components/diagram/index.tsx";
import { createDisclosure } from "#/lib/content/keystatic/components/disclosure/index.tsx";
import { createEmbed } from "#/lib/content/keystatic/components/embed/index.tsx";
import { createFigure } from "#/lib/content/keystatic/components/figure/index.tsx";
import { createFootnote } from "#/lib/content/keystatic/components/footnote/index.tsx";
import { createGrid } from "#/lib/content/keystatic/components/grid/index.tsx";
import { createHeadingId } from "#/lib/content/keystatic/components/heading-id/index.tsx";
import { createImageLayers } from "#/lib/content/keystatic/components/image-layers/index.tsx";
import { createLinkButton } from "#/lib/content/keystatic/components/link-button/index.tsx";
import { createLink } from "#/lib/content/keystatic/components/link/index.tsx";
import { createQuiz } from "#/lib/content/keystatic/components/quiz/index.tsx";
import { createSplitPoint } from "#/lib/content/keystatic/components/split-point/index.tsx";
import { createTabs } from "#/lib/content/keystatic/components/tabs/index.tsx";
import { createVideo } from "#/lib/content/keystatic/components/video/index.tsx";
import { createWorksheet } from "#/lib/content/keystatic/components/worksheet/index.tsx";
import { createPreviewUrl } from "#/lib/content/keystatic/utils/create-preview-url.ts";

export const createDocumentation = createCollection("/documentation/", (paths, locale) =>
	collection({
		label: "Documentation",
		path: paths.contentPath,
		format: { contentField: "content" },
		slugField: "title",
		columns: ["title"],
		entryLayout: "content",
		previewUrl: createPreviewUrl("/documentation/{slug}"),
		schema: {
			title: fields.slug({
				name: {
					label: "Title",
					validation: { isRequired: true },
				},
			}),
			lead: fields.text({
				label: "Lead",
				validation: { isRequired: true },
				multiline: true,
			}),
			content: fields.mdx({
				label: "Content",
				options: {
					...createContentFieldOptions(paths),
					strikethrough: false,
					/**
					 * Prefer `<Link>` component over regular markdown links. Note that this also disables _parsing_ regular
					 * markdown links.
					 */
					// link: false,
				},
				components: {
					...createCallout(paths, locale),
					...createCarousel(paths, locale),
					// ...createDiagram(paths, locale),
					...createDisclosure(paths, locale),
					...createWorksheet(paths, locale),
					...createEmbed(paths, locale),
					...createFigure(paths, locale),
					...createFootnote(paths, locale),
					...createGrid(paths, locale),
					...createHeadingId(paths, locale),
					...createImageLayers(paths, locale),
					...createLink(paths, locale),
					...createLinkButton(paths, locale),
					...createQuiz(paths, locale),
					...createSplitPoint(paths, locale),
					...createTabs(paths, locale),
					...createVideo(paths, locale),
				},
			}),
		},
	}),
);
