import { block, fields, optional } from "@acdh-oeaw/cms/schema";
import * as v from "valibot";

import {
	file,
	imageDescription,
	notEmpty,
	optionalText,
	optionalUrlSegment,
	percentage,
	requiredText,
	videoId,
	videoProvider,
	videoStartTime,
} from "#/lib/cms/fields.ts";
import { calloutKinds, figureAlignments, gridAlignments, gridLayouts, inlineLanguages } from "#/lib/content/options.ts";

/**
 * Rich text, and the widgets which can be inserted. The data of a widget is structured, so it can be edited in a form,
 * and rendered without having to guess which part is which: see `components/content/rich-text.tsx`.
 *
 * This module is also part of the admin ui, so it must not import server-only code.
 */

const marks = ["bold", "italic", "strike", "code", "subscript", "superscript", "link"] as const;

const nodes = ["heading", "bulletList", "orderedList", "blockquote", "codeBlock", "horizontalRule", "table"] as const;

/**
 * The level 1 heading is the title of the page, but some resources have one in their content as well. The levels are
 * kept so that existing links to these headings, and the table of contents, keep working.
 */
const headingLevels = [1, 2, 3, 4, 5, 6] as const;

const linkCollections = [
	"resources-hosted",
	"resources-external",
	"resources-pathfinders",
	"resources-events",
	"curricula",
	"documentation",
	"media",
];

/* Inline widgets. */

/** The text of a footnote cannot have footnotes itself. */
const footnote = block({
	label: "Footnote",
	fields: { text: fields.richText({ label: "Text", marks, linkCollections }) },
});

const headingId = block({
	label: "Heading identifier",
	fields: {
		id: requiredText("ID", "A custom link target, e.g. “about” for “#about”. Only has an effect inside of a heading."),
	},
});

const inlineImage = block({
	label: "Inline image",
	fields: { image: fields.image({ label: "Image" }), alt: imageDescription() },
});

const language = block({
	label: "Text in another language",
	fields: {
		lang: fields.select({ label: "Language", options: inlineLanguages, defaultValue: "en" }),
		text: requiredText("Text"),
	},
});

const inlineWidgets = { footnote, headingId, inlineImage, language };

/** Text without headings, lists, or widgets, e.g. captions, or the answers in a quiz. */
function line(label: string, description?: string) {
	return fields.richText({
		label,
		description,
		marks,
		linkCollections,
		inlineBlocks: { footnote, inlineImage, language },
	});
}

/** Text without headings, or widgets which are interactive themselves. */
function text(label: string, description?: string) {
	return fields.richText({
		label,
		description,
		marks,
		nodes: ["bulletList", "orderedList", "blockquote", "codeBlock", "table"],
		linkCollections,
		inlineBlocks: { footnote, inlineImage, language },
		// oxlint-disable-next-line no-use-before-define
		blocks: { figure, video, embed },
	});
}

/* Media. */

const figure = block({
	label: "Figure",
	fields: {
		image: fields.image({ label: "Image" }),
		alt: imageDescription(),
		caption: optional(line("Caption")),
		alignment: fields.select({ label: "Alignment", options: figureAlignments, defaultValue: "stretch" }),
		disableLightbox: fields.boolean({
			label: "Disable enlarging",
			description: "Readers will not be able to open the image in an enlarged view.",
		}),
	},
});

const video = block({
	label: "Video",
	fields: {
		provider: videoProvider(),
		id: videoId(),
		startTime: videoStartTime(),
		caption: optional(line("Caption")),
	},
});

const videoCard = block({
	label: "Video card",
	fields: {
		title: requiredText("Title"),
		subtitle: optionalText("Subtitle"),
		provider: videoProvider(),
		id: videoId(),
		startTime: videoStartTime(),
		image: fields.image({ label: "Preview image" }),
	},
});

const embed = block({
	label: "Embed",
	fields: { src: fields.url({ label: "URL" }), caption: optional(line("Caption")) },
});

const diagram = block({
	label: "Diagram",
	fields: {
		code: fields.textarea({
			label: "Diagram definition",
			description: "In the mermaid syntax, see https://mermaid.js.org.",
			validation: [v.minLength(1, "Required.")],
		}),
		caption: optional(line("Caption")),
		link: fields.boolean({
			label: "Add link to caption",
			description: "Include a link to open the graphic in a separate tab.",
		}),
	},
});

const carousel = block({
	label: "Carousel",
	fields: {
		label: optionalText(
			"Label",
			"Accessible name, announced by screen readers. Should not include the word “carousel”.",
		),
		slides: fields.array(
			fields.object({
				label: "Slide",
				fields: {
					image: fields.image({ label: "Image" }),
					alt: imageDescription(),
					caption: optional(line("Caption")),
				},
			}),
			{ label: "Slides", validation: [v.minLength(1, "Required.")] },
		),
		loop: fields.boolean({
			label: "Loop",
			description: "Continue from the last slide back to the first slide.",
		}),
	},
});

const imageLayers = block({
	label: "Image layers",
	fields: {
		label: optionalText("Label", "Accessible name for the slider, displayed above it."),
		layers: fields.array(
			fields.object({
				label: "Layer",
				fields: {
					image: fields.image({ label: "Image" }),
					label: optionalText(
						"Layer name",
						"Identifies the layer when it is selected with the slider. Defaults to its position.",
					),
					alt: imageDescription(),
				},
			}),
			{
				label: "Layers",
				description: "Stacked images, revealed with a slider. The first one is the base image.",
				validation: [v.minLength(1, "Required.")],
			},
		),
	},
});

const imageComparisonSlider = block({
	label: "Image comparison slider",
	fields: {
		left: fields.image({ label: "Left image" }),
		leftAlt: imageDescription("Left image description for assistive technology"),
		right: fields.image({ label: "Right image" }),
		rightAlt: imageDescription("Right image description for assistive technology"),
		orientation: fields.select({
			label: "Orientation",
			options: [
				{ label: "Horizontal", value: "horizontal" },
				{ label: "Vertical", value: "vertical" },
			],
			defaultValue: "horizontal",
		}),
		caption: optional(line("Caption")),
	},
});

/* Links. */

const externalResource = block({
	label: "External resource",
	fields: {
		title: requiredText("Title"),
		subtitle: requiredText("Subtitle"),
		url: fields.url({ label: "URL" }),
	},
});

const linkButton = block({
	label: "Link button",
	fields: {
		label: requiredText("Label"),
		url: optional(
			fields.url({
				label: "URL",
				description: "Also accepts pages of this site, e.g. “/search”, and headings, e.g. “#contact”.",
				allowRelative: true,
			}),
		),
		file: optional(file({ label: "File", description: "To offer a download, instead of a link." })),
	},
});

const splitPoint = block({
	label: "Split point",
	fields: {
		id: optionalUrlSegment(
			"ID",
			"Starts a new section, on a page of its own. The ID is part of its url, and generated when left empty, but then changes whenever a section is inserted before it.",
		),
	},
});

/* Exercises. */

const question = optional(text("Question", "The task the exercise sets, shown above it."));

const instantFeedback = fields.boolean({
	label: "Instant feedback",
	description: "Mark each item right or wrong as soon as it is placed, instead of only when answers are checked.",
});

const items = fields.array(requiredText("Item"), {
	label: "Correct items",
	description: "The items which belong here.",
});

const distractors = fields.array(requiredText("Item"), {
	label: "Distractors",
	description: "Items which do not belong anywhere, so the exercise cannot be solved by elimination.",
});

const explanation = optional(text("Explanation", "Revealed once the exercise has been answered."));

const singleChoice = {
	label: "Multiple choice",
	fields: {
		variant: fields.select({
			label: "Variant",
			options: [
				{ label: "Single correct answer", value: "single" },
				{ label: "Multiple correct answers", value: "multiple" },
			],
			defaultValue: "multiple",
		}),
		question,
		answers: fields.array(
			fields.object({
				label: "Answer",
				fields: {
					kind: fields.select({
						label: "Kind",
						options: [
							{ label: "Correct", value: "correct" },
							{ label: "Incorrect", value: "incorrect" },
						],
						defaultValue: "incorrect",
					}),
					label: text("Answer"),
					errorMessage: optional(
						text("Error message", "Shown when this answer was selected, or left out, by mistake."),
					),
				},
			}),
			{ label: "Answers", validation: [v.minLength(1, "Required.")] },
		),
		successMessage: optional(text("Success message", "Shown when all answers are correct.")),
		errorMessage: optional(text("Error message", "Shown when there are incorrect answers.")),
		buttonLabel: optionalText("Button label", "Custom label for the “Check answer” button."),
	},
} as const;

const blank = block({
	label: "Blank",
	fields: {
		answers: fields.array(requiredText("Answer"), {
			label: "Accepted answers",
			description: "The first one is shown as the solution.",
			validation: [v.minLength(1, "Required.")],
		}),
		hint: optionalText("Hint"),
	},
});

const word = block({
	label: "Word",
	fields: { answer: requiredText("Word", "The word which belongs in this gap."), hint: optionalText("Hint") },
});

const gapTextNodes = ["bulletList", "orderedList", "blockquote", "codeBlock", "table"] as const;

const questions = {
	choice: block(singleChoice),
	fillInTheBlank: block({
		label: "Fill in the blank",
		fields: {
			question,
			text: fields.richText({
				label: "Text",
				description: "Insert a “Blank” wherever something should be filled in.",
				marks,
				nodes: gapTextNodes,
				linkCollections,
				inlineBlocks: { blank },
			}),
			caseSensitive: fields.boolean({ label: "Case sensitive" }),
			validateOnBlur: fields.boolean({
				label: "Instant feedback",
				description: "Mark each blank right or wrong as soon as it is left, instead of only when answers are checked.",
			}),
		},
	}),
	dragTheWords: block({
		label: "Drag the words",
		fields: {
			question,
			text: fields.richText({
				label: "Text",
				description: "Insert a “Word” wherever one should be dragged to.",
				marks,
				nodes: gapTextNodes,
				linkCollections,
				inlineBlocks: { word },
			}),
			distractors: fields.array(requiredText("Word"), {
				label: "Distractors",
				description: "Words which do not fit anywhere, so the exercise cannot be solved by elimination.",
			}),
			instantFeedback,
		},
	}),
	imageHotspots: block({
		label: "Image hotspots",
		fields: {
			question,
			image: fields.image({ label: "Image" }),
			alt: imageDescription(),
			presentation: fields.select({
				label: "Hotspot content presentation",
				description: "Where the content of a hotspot is shown when it is selected.",
				options: [
					{ label: "Inline panel", value: "inline" },
					{ label: "Modal side panel", value: "sidepanel" },
					{ label: "Anchored popover", value: "popover" },
				],
				defaultValue: "inline",
			}),
			hotspots: fields.array(
				fields.object({
					label: "Hotspot",
					fields: {
						label: requiredText("Label", "Identifies the hotspot to screen-reader users, and titles its content."),
						x: percentage("Horizontal position (%)", { defaultValue: 50, description: "From the image's left edge." }),
						y: percentage("Vertical position (%)", { defaultValue: 50, description: "From the image's top edge." }),
						content: text("Content"),
					},
				}),
				{ label: "Hotspots", validation: [v.minLength(1, "Required.")] },
			),
		},
	}),
	imageDropZones: block({
		label: "Image drop zones",
		fields: {
			question,
			image: fields.image({ label: "Background image" }),
			alt: imageDescription(),
			zones: fields.array(
				fields.object({
					label: "Drop zone",
					fields: {
						label: optionalText("Label", "Identifies the drop zone to every user. Defaults to its position."),
						items,
						shape: fields.select({
							label: "Shape",
							options: [
								{ label: "Rectangle", value: "rectangle" },
								{ label: "Ellipse", value: "ellipse" },
							],
							defaultValue: "rectangle",
						}),
						x: percentage("Horizontal position (%)", { description: "From the image's left edge." }),
						y: percentage("Vertical position (%)", { description: "From the image's top edge." }),
						width: percentage("Width (%)", { description: "Share of the image's width.", min: 1 }),
						height: percentage("Height (%)", {
							description: "Share of the image's height. A rectangle grows past it to fit what is dropped in.",
							min: 1,
						}),
						explanation,
					},
				}),
				{ label: "Drop zones", validation: [v.minLength(1, "Required.")] },
			),
			distractors,
			instantFeedback,
		},
	}),
	matching: block({
		label: "Matching",
		fields: {
			question,
			zones: fields.array(
				fields.object({
					label: "Zone",
					fields: {
						label: optionalText("Label", "Identifies the zone to every user. Defaults to its position."),
						items,
						explanation,
					},
				}),
				{ label: "Zones", validation: [v.minLength(1, "Required.")] },
			),
			distractors,
			orderedZones: fields.boolean({
				label: "Ordered zones",
				description: "Zones are shown out of order, and have to be put into the order they have here.",
			}),
			instantFeedback,
		},
	}),
	ordering: block({
		label: "Ordering",
		fields: {
			question,
			items: fields.array(fields.object({ label: "Item", fields: { label: requiredText("Item"), explanation } }), {
				label: "Items",
				description: "In the correct order. Readers will see them out of order.",
				validation: [v.minLength(2, "At least two items are needed.")],
			}),
			instantFeedback,
		},
	}),
};

const quiz = block({
	label: "Quiz",
	fields: {
		questions: fields.blocks({
			label: "Questions",
			description: "Several questions are shown one after the other.",
			blocks: questions,
			validation: [notEmpty()],
		}),
	},
});

const worksheet = block({
	label: "Worksheet",
	fields: {
		title: optionalText("Document title", "Also used as title of the downloaded document."),
		description: optional(text("Introduction")),
		sections: fields.array(
			fields.object({
				label: "Section",
				fields: {
					title: optionalText("Section title"),
					description: optional(text("Introduction")),
					questions: fields.array(
						fields.object({
							label: "Question",
							fields: {
								label: requiredText("Prompt", "Also used as heading in the downloaded document."),
								description: optionalText("Helper text", "Guidance below the prompt. Not downloaded."),
								variant: fields.select({
									label: "Input type",
									options: [
										{ label: "Multiple lines", value: "long" },
										{ label: "Single line", value: "short" },
									],
									defaultValue: "long",
								}),
								placeholder: optionalText("Placeholder", "Example answer, shown in the empty input."),
							},
						}),
						{ label: "Questions", validation: [v.minLength(1, "Required.")] },
					),
				},
			}),
			{ label: "Sections", description: "Each is shown as one step.", validation: [v.minLength(1, "Required.")] },
		),
	},
});

/** Widgets which don't have rich text content with widgets of their own. */
const widgets = {
	figure,
	video,
	videoCard,
	carousel,
	imageLayers,
	imageComparisonSlider,
	embed,
	diagram,
	externalResource,
	linkButton,
	quiz,
	worksheet,
	splitPoint,
};

type Widgets = typeof widgets;

/** Widgets which group other content. */
function createContainers(content: ReturnType<typeof createContentField>) {
	return {
		callout: block({
			label: "Callout",
			fields: {
				kind: fields.select({ label: "Kind", options: calloutKinds, defaultValue: "note" }),
				title: optionalText("Title"),
				content,
			},
		}),
		disclosure: block({ label: "Disclosure", fields: { title: requiredText("Title"), content } }),
		tabs: block({
			label: "Tabs",
			fields: {
				tabs: fields.array(fields.object({ label: "Tab", fields: { title: requiredText("Title"), content } }), {
					label: "Tabs",
					validation: [v.minLength(1, "Required.")],
				}),
			},
		}),
		grid: block({
			label: "Grid",
			fields: {
				layout: fields.select({ label: "Layout", options: gridLayouts, defaultValue: "two-columns" }),
				alignment: fields.select({
					label: "Vertical alignment",
					options: gridAlignments,
					defaultValue: "stretch",
				}),
				items: fields.array(
					fields.object({
						label: "Cell",
						fields: {
							content,
							alignment: fields.select({
								label: "Vertical alignment",
								options: gridAlignments,
								defaultValue: "stretch",
							}),
						},
					}),
					{ label: "Cells", validation: [v.minLength(1, "Required.")] },
				),
			},
		}),
		languageBlock: block({
			label: "Content in another language",
			fields: {
				lang: fields.select({ label: "Language", options: inlineLanguages, defaultValue: "en" }),
				content,
			},
		}),
	};
}

type Containers = ReturnType<typeof createContainers>;

type WidgetName = keyof Containers | keyof Widgets;

interface ContentFieldParams {
	label: string;
	description?: string;
	widgets: ReadonlyArray<WidgetName>;
}

/** Containers can be nested, but not infinitely: the fields of all levels need to be known to the cms. */
const maxDepth = 3;

function createContentField(params: ContentFieldParams, depth = maxDepth): ReturnType<typeof fields.richText> {
	const { widgets: names, ...rest } = params;

	/** A page can only be split at its top level. */
	const nested = names.filter((name) => name !== "splitPoint");
	const containers =
		depth > 0 ? createContainers(createContentField({ label: "Content", widgets: nested }, depth - 1)) : {};
	const available: Partial<Containers & Widgets> = { ...containers, ...widgets };

	return fields.richText({
		...rest,
		marks,
		nodes,
		headingLevels,
		linkCollections,
		inlineBlocks: inlineWidgets,
		blocks: Object.fromEntries(
			names.flatMap((name) => {
				const widget = available[name];

				return widget != null ? [[name, widget]] : [];
			}),
		),
	});
}

export function content(params: ContentFieldParams) {
	return createContentField(params);
}

/** A short text with links and lists, e.g. a biography. */
export function description(label: string, help?: string) {
	return fields.richText({
		label,
		description: help,
		marks,
		nodes: ["bulletList", "orderedList", "horizontalRule"],
		linkCollections,
	});
}

/** All widgets, regardless of where they can be inserted. */
export const widgetBlocks: WidgetBlocks = {
	...widgets,
	...inlineWidgets,
	blank,
	word,
	...createContainers(createContentField({ label: "Content", widgets: [] }, 0)),
};

export type WidgetBlocks = Containers & Widgets & typeof inlineWidgets & { blank: typeof blank; word: typeof word };

export type QuestionBlocks = typeof questions;
