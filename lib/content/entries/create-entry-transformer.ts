import type { RichTextDocument } from "@acdh-oeaw/cms/schema";
import { assert } from "@acdh-oeaw/lib";

import { type Config, config } from "#/lib/cms/config.ts";
import { widgetBlocks } from "#/lib/cms/rich-text.ts";
import { type RichTextContext, prepareRichText } from "#/lib/content/rich-text/prepare-rich-text.ts";
import { type ResolvedFields, type ResolvedImage, resolveFields } from "#/lib/content/rich-text/resolve-fields.ts";
import type { RichTextContent } from "#/lib/content/rich-text/types.ts";

type Collections = Config["collections"];
type Singletons = Config["singletons"];

export type CollectionName = Exclude<keyof Collections, "media">;
export type SingletonName = keyof Singletons;

export type ResolvedEntry<TName extends CollectionName | SingletonName> = ResolvedFields<
	(Collections & Singletons)[TName]["fields"],
	RichTextContent
>;

export interface MediaFile {
	alt: string;
	height?: number | undefined;
	key: string;
	width?: number | undefined;
}

export interface EntryTransformer {
	/** Resolves everything an entry refers to in the media library, and prepares its rich text to be rendered. */
	resolve: <TName extends CollectionName | SingletonName>(name: TName, data: unknown) => Promise<ResolvedEntry<TName>>;
	resolveRichText: (value: RichTextDocument) => Promise<RichTextContent>;
	warn: (message: string) => void;
}

interface EntryTransformerParams {
	/** Reads an entry of the media library. */
	getMediaFile: (id: string) => Promise<MediaFile>;
	warn?: (message: string) => void;
}

export function getMediaPath(id: string, file: Pick<MediaFile, "key">): string {
	return `/media/${id}/${file.key.slice(file.key.lastIndexOf("/") + 1)}`;
}

const linkPattern = /^entry:(?<collection>[^/]+)\/(?<id>[^/#]+)(?<hash>#.+)?$/;

/** Used for published content when the site is built, and for previews on request. */
export function createEntryTransformer(params: EntryTransformerParams): EntryTransformer {
	const { getMediaFile, warn = () => {} } = params;

	const context: RichTextContext = {
		async file(id) {
			return getMediaPath(id, await getMediaFile(id));
		},
		async image(id, alt): Promise<ResolvedImage> {
			const file = await getMediaFile(id);

			return {
				alt: alt ?? file.alt,
				/** The dimensions of svg images are not always known. */
				height: file.height ?? 900,
				src: getMediaPath(id, file),
				width: file.width ?? 1600,
			};
		},
		async link(href) {
			const match = linkPattern.exec(href);
			assert(match?.groups, `Invalid link "${href}".`);
			const { collection, hash = "", id } = match.groups;

			if (collection === "media") {
				return { href: getMediaPath(id!, await getMediaFile(id!)), download: true };
			}

			const { preview } = config.collections[collection as CollectionName];
			assert(preview, `Entries in "${collection!}" have no page, so "${href}" cannot link to one.`);

			/** The path of a page never depends on its content. */
			return { href: preview({ id: id!, data: {} as never }) + hash };
		},
		warn,
		widgets: widgetBlocks,
	};

	function resolveRichText(value: RichTextDocument): Promise<RichTextContent> {
		return prepareRichText(value, context);
	}

	return {
		async resolve(name, data) {
			const { fields } = { ...config.collections, ...config.singletons }[name];

			return resolveFields(fields, data, {
				file: context.file,
				image: context.image,
				richText: resolveRichText,
			}) as Promise<ResolvedEntry<typeof name>>;
		},
		resolveRichText,
		warn,
	};
}
