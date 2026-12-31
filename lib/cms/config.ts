import {
	block,
	collection,
	createMediaCollection,
	defineConfig,
	fields,
	optional,
	readOnly,
	singleton,
} from "@acdh-oeaw/cms/schema";
import * as v from "valibot";

import * as f from "#/lib/cms/fields.ts";
import { content, description } from "#/lib/cms/rich-text.ts";
import { socialMediaKinds } from "#/lib/content/options.ts";

/**
 * What can be edited in the cms, see https://github.com/acdh-oeaw/cms.
 *
 * This module is also part of the admin ui, so it must not import server-only code. After changing it, run `pnpm run
 * lint:content:check` to see whether existing content needs to be changed as well.
 */

const commonWidgets = [
	"callout",
	"carousel",
	"diagram",
	"disclosure",
	"embed",
	"figure",
	"grid",
	"imageLayers",
	"linkButton",
	"tabs",
	"video",
	"worksheet",
] as const;

const eventWidgets = [...commonWidgets, "languageBlock"] as const;

const doi = optional(
	readOnly(fields.text({ label: "PID (readonly)", description: "Automatically assigned Handle PID." })),
);

const publicationDate = f.withDefaultValue(fields.date({ label: "Publication date" }), f.today);

const version = f.withDefaultValue(fields.text({ label: "Version" }), () => "1.0.0");

const estimatedEffort = f.optionalText(
	"Estimated effort",
	"Approximate effort to complete, e.g. “45 min” or “6 ECTS”.",
);

const tags = f.references({ label: "Tags", collection: "tags", itemLabel: "Tag", min: 1 });

const featuredImage = optional(fields.image({ label: "Featured image" }));

const tableOfContents = fields.boolean({ label: "Table of contents", defaultValue: true });

function sources(min: number) {
	return f.references({ label: "Sources", collection: "sources", itemLabel: "Source", min });
}

const resourcesHosted = collection({
	label: "Hosted resources",
	path: "content/en/resources/hosted",
	slug: { from: "title" },
	sort: { field: "publication-date", direction: "desc" },
	preview: ({ id }) => `/resources/hosted/${id}`,
	fields: {
		title: f.requiredText("Title"),
		locale: f.locale(),
		"publication-date": publicationDate,
		version,
		"estimated-effort": estimatedEffort,
		authors: f.people("Authors", { min: 1 }),
		editors: f.people("Editors"),
		contributors: f.people("Contributors"),
		tags,
		sources: sources(1),
		"featured-image": featuredImage,
		license: f.license(),
		"table-of-contents": tableOfContents,
		summary: f.summary(),
		"content-type": f.contentType(),
		content: content({
			label: "Content",
			widgets: [...commonWidgets, "imageComparisonSlider", "languageBlock", "quiz", "splitPoint", "videoCard"],
		}),
		translations: f.translations("resources-hosted"),
		"is-translation": f.translationOf("resources-hosted"),
		...f.dariahContributors(),
		doi,
		draft: optional(
			readOnly(
				fields.boolean({ label: "Unlisted (readonly)", description: "Published, but not included in the search." }),
			),
		),
	},
});

const resourcesExternal = collection({
	label: "External resources",
	path: "content/en/resources/external",
	slug: { from: "title" },
	sort: { field: "publication-date", direction: "desc" },
	preview: ({ id }) => `/resources/external/${id}`,
	fields: {
		title: f.requiredText("Title"),
		locale: f.locale(),
		"publication-date": publicationDate,
		version,
		"estimated-effort": estimatedEffort,
		authors: f.people("Authors", { min: 1 }),
		editors: f.people("Editors"),
		contributors: f.people("Contributors"),
		tags,
		sources: sources(1),
		"featured-image": featuredImage,
		license: f.license(),
		"table-of-contents": fields.boolean({ label: "Table of contents" }),
		summary: f.summary(),
		"content-type": f.contentType(),
		remote: fields.object({
			label: "Remote host",
			fields: {
				"publication-date": fields.date({ label: "Publication date" }),
				url: fields.url({ label: "URL" }),
				publisher: f.requiredText("Publisher"),
			},
		}),
		content: content({
			label: "Content",
			widgets: ["callout", "diagram", "externalResource", "figure", "grid", "linkButton", "quiz", "video", "videoCard"],
		}),
		translations: f.translations("resources-external"),
		"is-translation": f.translationOf("resources-external"),
		...f.dariahContributors(),
		doi,
	},
});

const resourcesPathfinders = collection({
	label: "Pathfinders",
	path: "content/en/resources/pathfinders",
	slug: { from: "title" },
	sort: { field: "publication-date", direction: "desc" },
	preview: ({ id }) => `/resources/pathfinders/${id}`,
	fields: {
		title: f.requiredText("Title"),
		locale: f.locale(),
		"publication-date": publicationDate,
		version,
		"estimated-effort": estimatedEffort,
		authors: f.people("Authors", { min: 1 }),
		editors: f.people("Editors"),
		contributors: f.people("Contributors"),
		tags,
		sources: sources(1),
		"featured-image": featuredImage,
		license: f.license(),
		"table-of-contents": tableOfContents,
		summary: f.summary(),
		content: content({ label: "Content", widgets: [...commonWidgets, "languageBlock", "splitPoint"] }),
		translations: f.translations("resources-pathfinders"),
		"is-translation": f.translationOf("resources-pathfinders"),
		...f.dariahContributors(),
		doi,
	},
});

const eventContent = content({ label: "Content", widgets: eventWidgets });

const session = {
	title: f.requiredText("Title"),
	speakers: f.people("Speakers"),
	attachments: f.attachments(),
	links: f.links(),
	content: eventContent,
};

const resourcesEvents = collection({
	label: "Events",
	path: "content/en/resources/events",
	slug: { from: "title" },
	sort: { field: "start-date", direction: "desc" },
	preview: ({ id }) => `/resources/events/${id}`,
	fields: {
		title: f.requiredText("Title"),
		locale: f.locale(),
		"publication-date": publicationDate,
		"start-date": fields.date({ label: "Start date" }),
		"end-date": optional(fields.date({ label: "End date" })),
		location: f.requiredText("Location"),
		version,
		"estimated-effort": estimatedEffort,
		authors: f.people("Authors", { min: 1 }),
		organisations: fields.array(
			fields.object({
				label: "Organisation",
				fields: {
					name: f.requiredText("Name"),
					url: fields.url({ label: "URL" }),
					logo: fields.image({ label: "Logo" }),
				},
			}),
			{ label: "Organisations" },
		),
		tags,
		sources: sources(1),
		"featured-image": featuredImage,
		license: f.license(),
		"table-of-contents": tableOfContents,
		attachments: f.attachments(),
		links: f.links(),
		social: f.social(),
		summary: f.summary(),
		content: eventContent,
		sessions: fields.array(
			fields.object({
				label: "Session",
				fields: {
					...session,
					presentations: fields.array(fields.object({ label: "Presentation", fields: session }), {
						label: "Presentations",
					}),
				},
			}),
			{ label: "Sessions" },
		),
		translations: f.translations("resources-events"),
		"is-translation": f.translationOf("resources-events"),
		...f.dariahContributors(),
		doi,
	},
});

const curricula = collection({
	label: "Curricula",
	path: "content/en/curricula",
	slug: { from: "title" },
	sort: { field: "publication-date", direction: "desc" },
	preview: ({ id }) => `/curricula/${id}`,
	fields: {
		title: f.requiredText("Title"),
		locale: f.locale(),
		"publication-date": publicationDate,
		version,
		"estimated-effort": estimatedEffort,
		editors: f.people("Editors", { min: 1 }),
		tags,
		sources: sources(0),
		"featured-image": featuredImage,
		license: f.license(),
		summary: f.summary(),
		sections: fields.array(
			fields.object({
				label: "Section",
				fields: {
					title: f.optionalText("Title", "Leave empty to list resources without a section heading."),
					id: f.optionalUrlSegment(
						"ID",
						"Identifies the section in the page url, e.g. “#getting-started”. Generated when left empty, but then changes whenever a section is inserted before it.",
					),
					content: content({
						label: "Introduction",
						widgets: ["callout", "disclosure", "embed", "figure", "linkButton", "video"],
					}),
					resources: f.resources(),
				},
			}),
			{ label: "Sections", validation: [v.minLength(1, "Required.")] },
		),
		content: content({ label: "Content", widgets: [...commonWidgets, "languageBlock", "quiz", "videoCard"] }),
		"supplementary-information": content({
			label: "Supplementary information",
			description: "Use this for further reading, references, or other notes.",
			widgets: commonWidgets,
		}),
		translations: f.translations("curricula"),
		"is-translation": f.translationOf("curricula"),
		...f.dariahContributors(),
		doi,
	},
});

const documentation = collection({
	label: "Documentation",
	path: "content/en/documentation",
	slug: { from: "title" },
	preview: ({ id }) => `/documentation/${id}`,
	fields: {
		title: f.requiredText("Title"),
		lead: f.requiredTextarea("Lead"),
		content: content({ label: "Content", widgets: [...commonWidgets, "quiz", "splitPoint"] }),
	},
});

const people = collection({
	label: "People",
	path: "content/en/people",
	slug: { from: "name" },
	preview: ({ id }) => `/people/${id}`,
	fields: {
		name: f.requiredText("Name", "By convention, the ID starts with the last name, e.g. “doe-jane” for “Jane Doe”."),
		image: fields.image({ label: "Image" }),
		social: f.social(),
		content: description("Description"),
	},
});

const sourcesCollection = collection({
	label: "Sources",
	path: "content/en/sources",
	slug: { from: "name" },
	preview: ({ id }) => `/sources/${id}`,
	fields: {
		name: f.requiredText("Name"),
		image: fields.image({ label: "Image" }),
		content: description("Description"),
	},
});

const tagsCollection = collection({
	label: "Tags",
	path: "content/en/tags",
	slug: { from: "name" },
	preview: ({ id }) => `/topics/${id}`,
	fields: {
		name: f.requiredText("Name"),
		content: description("Description", "Please add a short description for the tag (ca. 50 words)."),
	},
});

const dariahNationalConsortia = collection({
	label: "DARIAH national consortia",
	path: "content/en/dariah-national-consortia",
	slug: { from: "code" },
	fields: {
		code: f.requiredText("Country code"),
		name: f.requiredText("Name"),
		"sshoc-marketplace-id": f.optionalText("SSHOC marketplace identifier"),
	},
});

const dariahWorkingGroups = collection({
	label: "DARIAH working groups",
	path: "content/en/dariah-working-groups",
	slug: { from: "slug" },
	fields: {
		slug: f.requiredText("Working group slug"),
		name: f.requiredText("Name"),
		"sshoc-marketplace-id": f.optionalText("SSHOC marketplace identifier"),
	},
});

function videoSection(label: string) {
	return fields.object({
		label,
		fields: {
			title: f.requiredText("Title"),
			lead: f.requiredTextarea("Lead"),
			videos: fields.array(
				fields.object({
					label: "Video",
					fields: {
						title: f.requiredText("Title"),
						description: f.requiredTextarea("Description"),
						id: f.requiredText("YouTube ID"),
						src: fields.image({ label: "Image" }),
					},
				}),
				{ label: "Videos", validation: [v.minLength(1, "Required.")] },
			),
		},
	});
}

const indexPage = singleton({
	label: "Home page",
	path: "content/en/index-page",
	preview: () => "/",
	fields: {
		title: f.requiredText("Title"),
		lead: f.requiredTextarea("Lead"),
		image: fields.image({ label: "Image" }),
		"browse-section": fields.object({
			label: "Browse section",
			fields: {
				title: f.requiredText("Title"),
				lead: f.requiredTextarea("Lead"),
				links: fields.array(
					fields.object({
						label: "Link",
						fields: {
							title: f.requiredText("Title"),
							description: f.requiredTextarea("Description"),
							href: fields.url({ label: "URL", allowRelative: true }),
							image: fields.image({ label: "Image" }),
						},
					}),
					{ label: "Links", validation: [v.minLength(1, "Required.")] },
				),
			},
		}),
		"about-section": videoSection("About section"),
		"faq-section": fields.object({
			label: "FAQ section",
			fields: {
				title: f.requiredText("Title"),
				lead: f.requiredTextarea("Lead"),
				faq: fields.array(
					fields.object({
						label: "FAQ",
						fields: { title: f.requiredText("Title"), content: description("Content") },
					}),
					{ label: "FAQ", validation: [v.minLength(1, "Required.")] },
				),
			},
		}),
		"testimonial-section": videoSection("Testimonial section"),
		"team-section": fields.object({
			label: "Team section",
			fields: {
				title: f.requiredText("Title"),
				lead: f.requiredTextarea("Lead"),
				team: fields.array(
					fields.object({
						label: "Team member",
						fields: {
							person: fields.reference({ label: "Person", collection: "people" }),
							role: f.requiredText("Description"),
						},
					}),
					{ label: "Team", validation: [v.minLength(1, "Required.")] },
				),
			},
		}),
	},
});

const metadata = singleton({
	label: "Metadata",
	path: "content/en/metadata",
	fields: {
		title: f.requiredText("Title"),
		description: f.requiredText("Description"),
		creator: f.requiredText("Creator"),
		manifest: fields.object({
			label: "Webmanifest",
			fields: {
				name: f.requiredText("Name"),
				"short-name": f.requiredText("Short name"),
				description: f.requiredText("Description"),
			},
		}),
		social: fields.array(
			fields.object({
				label: "Account",
				fields: {
					kind: fields.select({ label: "Kind", options: socialMediaKinds, defaultValue: "website" }),
					href: f.requiredText("URL", "For the kind “Email”, enter the email address."),
				},
			}),
			{ label: "Social media", validation: [v.minLength(1, "Required.")] },
		),
	},
});

const navigation = singleton({
	label: "Navigation",
	path: "content/en/navigation",
	preview: () => "/",
	fields: {
		links: fields.blocks({
			label: "Links",
			blocks: {
				link: block({
					label: "Link",
					fields: {
						label: f.requiredText("Label"),
						href: fields.url({
							label: "URL",
							description: "Also accepts pages of this site, e.g. “/search”.",
							allowRelative: true,
						}),
					},
				}),
				separator: block({ label: "Separator", fields: {} }),
			},
			validation: [f.notEmpty()],
		}),
		documentation: f.references({
			label: "Documentation pages",
			description: "In the order in which they are listed on documentation pages.",
			collection: "documentation",
			itemLabel: "Page",
			min: 1,
		}),
	},
});

export const config = defineConfig({
	collections: {
		media: createMediaCollection(),
		"resources-hosted": resourcesHosted,
		"resources-external": resourcesExternal,
		"resources-pathfinders": resourcesPathfinders,
		"resources-events": resourcesEvents,
		curricula,
		people,
		sources: sourcesCollection,
		tags: tagsCollection,
		"dariah-national-consortia": dariahNationalConsortia,
		"dariah-working-groups": dariahWorkingGroups,
		documentation,
	},
	singletons: {
		"index-page": indexPage,
		navigation,
		metadata,
	},
});

export type Config = typeof config;
