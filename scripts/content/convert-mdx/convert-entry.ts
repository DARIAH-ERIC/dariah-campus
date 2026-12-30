import * as v from "valibot";
import { parse } from "yaml";

import { config } from "#/lib/cms/config.ts";
import { type Ctx, convert } from "#/scripts/content/convert-mdx/convert-rich-text.ts";
import type { GitTree } from "#/scripts/content/convert-mdx/git-tree.ts";
import type { MediaFiles } from "#/scripts/content/convert-mdx/media-files.ts";

/** Not exported by the package. */
import { addSectionIds } from "../../../node_modules/@acdh-oeaw/cms/dist/schema/section-ids.js";

type AnyCollection = Extract<Parameters<typeof addSectionIds>[0], { path: string }>;

export const collections = config.collections as unknown as Record<string, AnyCollection>;

/** Collections with pages, which can be linked to. */
const linkCollections = [
	"resources-hosted",
	"resources-external",
	"resources-events",
	"resources-pathfinders",
	"curricula",
	"documentation",
];

/** Collections which already were json files, but without a folder for each entry. */
export const jsonCollections = ["dariah-national-consortia", "dariah-working-groups"];

function omitEmpty(data: Record<string, any>): Record<string, any> {
	return Object.fromEntries(Object.entries(data).filter(([, value]) => value != null && value !== ""));
}

/** Fields which had not been set yet in older entries. */
function getDefaultValue(field: any): unknown {
	switch (field.kind) {
		case "array":
		case "blocks":
		case "multiSelect":
			return [];
		case "boolean":
		case "select":
			return field.defaultValue?.();
		default:
			return undefined;
	}
}

interface ConvertEntryParams {
	collection: string;
	id: string;
	media: MediaFiles;
	onIssue: (message: string) => void;
	tree: GitTree;
}

export function convertEntry(params: ConvertEntryParams): Record<string, unknown> {
	const { collection, id, media, onIssue, tree } = params;

	const descriptor = collections[collection]!;

	if (jsonCollections.includes(collection)) {
		return omitEmpty(JSON.parse(tree.read(`${descriptor.path}/${id}.json`).toString()));
	}

	const directory = `${descriptor.path}/${id}`;

	const context: Ctx = {
		issue: onIssue,
		media: media.getId,
		mediaOrRaw(src) {
			const mediaId = media.getId(src);

			if (mediaId != null) {
				return { id: mediaId };
			}

			onIssue(
				media.keep(src)
					? `note: ${src} is not supported by the media library, and kept in place`
					: `missing file ${src}`,
			);

			return { href: src };
		},
		useAlt: media.setAlt,
		entryHref(href) {
			if (href.startsWith("doi:")) {
				return `https://doi.org/${href.slice(4)}`;
			}

			if (href.startsWith("/assets/")) {
				const file = context.mediaOrRaw(href);
				return "id" in file ? `entry:media/${file.id}` : file.href;
			}

			for (const name of linkCollections) {
				const prefix = `/${collections[name]!.path.replace("content/en/", "")}/`;
				const match = href.startsWith(prefix)
					? /^(?<id>[a-z0-9-]+)\/?(?<hash>#[^\s#]+)?$/.exec(href.slice(prefix.length))
					: null;

				if (match != null && tree.has(`${collections[name]!.path}/${match.groups!.id!}/index.mdx`)) {
					return `entry:${name}/${match.groups!.id!}${match.groups!.hash ?? ""}`;
				}
			}

			return href;
		},
	};

	function richText(source: string) {
		return convert(source, context);
	}

	/** Content of nested fields is in files of its own. */
	function richTextFile(name: string) {
		const path = `${directory}/${name}.mdx`;
		return richText(tree.has(path) ? tree.read(path).toString() : "");
	}

	function file(src: string | undefined) {
		if (src == null) {
			return undefined;
		}

		const mediaId = media.getId(src);

		if (mediaId == null) {
			onIssue(`file ${src} does not exist, or is not supported by the media library`);
		}

		return mediaId ?? undefined;
	}

	function attachments(items: Array<any> = []) {
		return items.map((item) => {
			return { label: item.label, file: file(item.file) };
		});
	}

	function links(items: Array<any> = []) {
		return items.map((item) => {
			return { label: item.label, href: item.href };
		});
	}

	function session(item: any, path: string) {
		return {
			title: item.title,
			speakers: item.speakers ?? [],
			attachments: attachments(item.attachments),
			links: links(item.links),
			content: richTextFile(`${path}/content`),
		};
	}

	const source = tree.read(`${directory}/index.mdx`).toString().replaceAll("\r\n", "\n");
	const match = /^---\n(?<frontmatter>[\s\S]*?)\n---(?:\n(?<content>[\s\S]*))?$/.exec(source);

	if (match == null) {
		throw new Error(`Missing frontmatter in "${directory}/index.mdx".`);
	}

	const metadata = parse(match.groups!.frontmatter!) as Record<string, any>;
	const data: Record<string, any> = { ...metadata, content: richText(match.groups!.content ?? "") };

	for (const key of ["featured-image", "image"]) {
		if (metadata[key] != null) {
			data[key] = file(metadata[key]);
		}
	}
	if (metadata.social != null) {
		data.social = metadata.social.map((item: any) => {
			return { kind: item.discriminant, url: item.value };
		});
	}
	if (metadata.attachments != null) {
		data.attachments = attachments(metadata.attachments);
	}
	if (metadata.links != null) {
		data.links = links(metadata.links);
	}
	if (metadata.summary != null) {
		data.summary = omitEmpty(metadata.summary);
	}
	if (metadata["is-translation"] != null) {
		data["is-translation"] =
			metadata["is-translation"].discriminant === true ? metadata["is-translation"].value : undefined;
	}
	if (metadata.organisations != null) {
		data.organisations = metadata.organisations.map((item: any) => {
			return { name: item.name, url: item.url, logo: file(item.logo) };
		});
	}
	if (metadata.sessions != null) {
		data.sessions = metadata.sessions.map((item: any, index: number) => {
			const path = `sessions/${String(index)}`;

			return {
				...session(item, path),
				presentations: (item.presentations ?? []).map((presentation: any, index: number) =>
					session(presentation, `${path}/presentations/${String(index)}`),
				),
			};
		});
	}
	if (metadata.sections != null) {
		data.sections = metadata.sections.map((item: any, index: number) =>
			omitEmpty({
				title: item.title,
				id: item.id,
				content: richTextFile(`sections/${String(index)}/content`),
				resources: (item.resources ?? []).map((resource: any, index: number) => {
					return { id: `resource-${String(index + 1)}`, type: resource.discriminant, data: { entry: resource.value } };
				}),
			}),
		);
	}
	if ("supplementary-information" in descriptor.fields) {
		data["supplementary-information"] = richTextFile("supplementary-information");
	}

	for (const key of Object.keys(data)) {
		if (!(key in descriptor.fields)) {
			onIssue(`field "${key}" does not exist anymore`);
		}
	}

	return omitEmpty(
		Object.fromEntries(
			Object.entries(descriptor.fields).map(([name, field]) => {
				if (name === "draft") {
					return [name, data.draft === true ? true : undefined];
				}

				return [name, data[name] ?? getDefaultValue(field)];
			}),
		),
	);
}

/** Has to be called after alternative texts were resolved. */
export function serializeEntry(collection: string, data: Record<string, unknown>): string {
	return `${JSON.stringify(addSectionIds(collections[collection]!, data), null, "\t")}\n`;
}

export function validateEntry(collection: string, data: Record<string, unknown>): Array<string> {
	const result = v.safeParse(collections[collection]!.schema, data);

	return result.success
		? []
		: result.issues.map(
				(issue) => `${v.getDotPath(issue) ?? ""}: ${issue.message} ${String(JSON.stringify(issue.input)).slice(0, 80)}`,
			);
}
