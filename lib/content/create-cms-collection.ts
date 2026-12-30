import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { type CollectionConfig, createCollection } from "@acdh-oeaw/content-lib";
import { log } from "@acdh-oeaw/lib";
import * as v from "valibot";

import { config } from "#/lib/cms/config.ts";
import {
	type CollectionName,
	type EntryTransformer,
	type MediaFile,
	type SingletonName,
	createEntryTransformer,
} from "#/lib/content/entries/create-entry-transformer.ts";

async function readJson(path: string): Promise<unknown> {
	return JSON.parse(await readFile(path, { encoding: "utf-8" })) as unknown;
}

const transformer = createEntryTransformer({
	async getMediaFile(id) {
		return (await readJson(join(config.collections.media.path, id, "index.json"))) as MediaFile;
	},
	warn(message) {
		log.warn(message);
	},
});

async function readEntry(schema: v.GenericSchema, path: string): Promise<unknown> {
	const result = v.safeParse(schema, await readJson(path));

	if (!result.success) {
		throw new Error(`Invalid content in "${path}":\n${v.summarize(result.issues)}`);
	}

	return result.output;
}

/**
 * Reads the published entries of a collection in the cms.
 *
 * Files are read when transforming them, instead of in `read`, because everything returned from there would be included
 * in the generated output.
 */
export function createCmsCollection<TName extends CollectionName, TDocument>(
	name: TName,
	transform: (id: string, data: unknown, transformer: EntryTransformer) => Promise<TDocument>,
): CollectionConfig<TName, null, TDocument> {
	const { path, schema } = config.collections[name];

	return createCollection({
		name,
		directory: `./${path}/`,
		include: ["*/index.json"],
		read: () => null,
		async transform(_, item) {
			return transform(item.id, await readEntry(schema, item.absoluteFilePath), transformer);
		},
	});
}

/** Reads a published singleton in the cms. */
export function createCmsSingleton<TName extends SingletonName, TDocument>(
	name: TName,
	transform: (data: unknown, transformer: EntryTransformer) => Promise<TDocument>,
): CollectionConfig<TName, null, TDocument> {
	const { path, schema } = config.singletons[name];

	return createCollection({
		name,
		directory: `./${path}/`,
		include: ["index.json"],
		read: () => null,
		async transform(_, item) {
			return transform(await readEntry(schema, item.absoluteFilePath), transformer);
		},
	});
}

/** Reads a document which consists of rich text only, and cannot be edited in the cms. */
// oxlint-disable-next-line typescript/explicit-module-boundary-types
export function createDocumentCollection<TName extends string>(name: TName, directory: string) {
	return createCollection({
		name,
		directory,
		include: ["index.json"],
		read: () => null,
		async transform(_, item) {
			const { content } = (await readJson(item.absoluteFilePath)) as {
				content: Parameters<EntryTransformer["resolveRichText"]>[0];
			};

			return { id: item.id, content: await transformer.resolveRichText(content) };
		},
	});
}
