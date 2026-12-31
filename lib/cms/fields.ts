import { type Field, block, fields, optional } from "@acdh-oeaw/cms/schema";
import * as v from "valibot";

import {
	contentLanguages,
	contentLicenses,
	contentTypes,
	socialMediaKinds,
	videoProviders,
} from "#/lib/content/options.ts";

/**
 * Fields which are shared by several collections. This module is also part of the admin ui, so it must not import
 * server-only code.
 */

interface FieldOptions {
	label: string;
	description?: string;
}

/** For lists of blocks, whose type cannot be inferred by `v.minLength()`. */
// oxlint-disable-next-line typescript/no-explicit-any -- The types of items are only known to the field.
export function notEmpty(): v.GenericPipeItem<any, any> {
	return v.check((value: ReadonlyArray<unknown>) => value.length > 0, "Required.");
}

/**
 * What a field starts with in new entries. The cms only has an option for this for some kinds of fields.
 *
 * @see https://github.com/acdh-oeaw/cms/issues/109
 */
export function withDefaultValue<TField extends Field>(
	field: TField,
	getDefaultValue: () => v.InferOutput<TField["schema"]>,
): TField {
	return { ...field, defaultValue: getDefaultValue };
}

/** In the format of date fields, i.e. `yyyy-mm-dd`. */
export function today(): string {
	return new Date().toISOString().slice(0, 10);
}

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function requiredText(label: string, description?: string) {
	return fields.text({ label, description, validation: [v.trim(), v.minLength(1, "Required.")] });
}

export function requiredTextarea(label: string, description?: string) {
	return fields.textarea({ label, description, validation: [v.trim(), v.minLength(1, "Required.")] });
}

export function optionalText(label: string, description?: string) {
	return optional(fields.text({ label, description }));
}

/** An identifier which is used in urls. */
export function optionalUrlSegment(label: string, description?: string) {
	return optional(
		fields.text({
			label,
			description,
			validation: [v.regex(slugPattern, "Must only contain lowercase letters, digits, and dashes.")],
		}),
	);
}

export function percentage(label: string, params: { defaultValue?: number; description?: string; min?: number } = {}) {
	const { defaultValue = 0, description, min = 0 } = params;

	return withDefaultValue(
		fields.number({ label, description, validation: [v.minValue(min), v.maxValue(100)] }),
		() => defaultValue,
	);
}

/** Overrides the description in the media library, which is what images use by default. */
export function imageDescription(label = "Image description for assistive technology") {
	return optional(
		fields.text({
			label,
			description:
				"Only needed if the description from the media library does not fit here. Images which are decorative, or already explained in the text, don't need one.",
		}),
	);
}

export function file(params: FieldOptions) {
	return fields.reference({ ...params, collection: "media" });
}

export function references<TItem extends Field = ReturnType<typeof fields.reference>>(
	params: FieldOptions & { collection: string; itemLabel: string; min?: number },
) {
	const { collection, itemLabel, min = 0, ...rest } = params;

	return fields.array(fields.reference({ label: itemLabel, collection }) as unknown as TItem, {
		...rest,
		validation: min > 0 ? [v.minLength(min, "Required.")] : undefined,
	});
}

export function people(label: string, params: { description?: string; min?: number } = {}) {
	return references({ label, collection: "people", itemLabel: "Person", ...params });
}

export function videoProvider() {
	return fields.select({ label: "Provider", options: videoProviders, defaultValue: "youtube" });
}

export function videoId() {
	return fields.text({
		label: "Video ID",
		description: "Only the ID, not the full URL.",
		validation: [
			v.trim(),
			v.minLength(1, "Required."),
			v.regex(/^(?!https?:\/\/)/, "Must only include the ID, not the full URL."),
		],
	});
}

export function videoStartTime() {
	return optional(fields.number({ label: "Start time", description: "In seconds.", validation: [v.minValue(0)] }));
}

export function locale() {
	return fields.select({ label: "Language", options: contentLanguages, defaultValue: "en" });
}

export function license() {
	return fields.select({ label: "License", options: contentLicenses, defaultValue: "cc-by-4.0" });
}

export function contentType() {
	return fields.select({ label: "Content type", options: contentTypes, defaultValue: "training-module" });
}

export function summary() {
	return fields.object({
		label: "Summary",
		fields: {
			title: optionalText("Summary title"),
			content: requiredTextarea("Summary"),
		},
	});
}

export function attachments() {
	return fields.array(
		fields.object({
			label: "Attachment",
			fields: { label: requiredText("Label"), file: file({ label: "File" }) },
		}),
		{ label: "Attachments" },
	);
}

export function links() {
	return fields.array(
		fields.object({
			label: "Link",
			fields: { label: requiredText("Label"), href: fields.url({ label: "URL", allowRelative: true }) },
		}),
		{ label: "Links" },
	);
}

export function social() {
	return fields.array(
		fields.object({
			label: "Account",
			fields: {
				kind: fields.select({ label: "Kind", options: socialMediaKinds, defaultValue: "website" }),
				url: requiredText("URL", "For the kind “Email”, enter the email address."),
			},
		}),
		{ label: "Social media" },
	);
}

export function translations(collection: string) {
	return references({ label: "Translations", collection, itemLabel: "Translation" });
}

export function translationOf(collection: string) {
	return optional(
		fields.object({
			label: "Is translation",
			description: "Add if this is a translation of another resource.",
			fields: {
				of: fields.reference({ label: "Is translation of", collection }),
				translators: people("Translators", { min: 1 }),
			},
		}),
	);
}

export function dariahContributors() {
	return {
		"dariah-national-consortia": references({
			label: "DARIAH national consortia",
			description: "DARIAH member countries contributing to resource (where applicable).",
			collection: "dariah-national-consortia",
			itemLabel: "National consortium",
		}),
		"dariah-working-groups": references({
			label: "DARIAH working groups",
			description: "DARIAH working groups contributing to resource (where applicable).",
			collection: "dariah-working-groups",
			itemLabel: "Working group",
		}),
	};
}

/** Lists entries of several collections, in one order. */
export function resources() {
	function resource(label: string, collection: string) {
		return block({ label, fields: { entry: fields.reference({ label, collection }) } });
	}

	return fields.blocks({
		label: "Resources",
		blocks: {
			"resources-hosted": resource("Hosted resource", "resources-hosted"),
			"resources-external": resource("External resource", "resources-external"),
			"resources-events": resource("Captured event", "resources-events"),
			"resources-pathfinders": resource("Pathfinder", "resources-pathfinders"),
		},
		validation: [notEmpty()],
	});
}
