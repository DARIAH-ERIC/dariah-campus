import { cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { log } from "@acdh-oeaw/lib";
import sharp from "sharp";
import * as v from "valibot";

const positionalArgsSchema = v.optional(v.picklist(["create", "remove"]), "create");

const root = join(import.meta.dirname, "..", "..");

/**
 * The e2e suite drives the content widgets through the whole pipeline - rich text, the content collection, and the
 * rendered page - so its fixtures have to be real content, compiled by `content:build` like everything else.
 *
 * They are copied in from `e2e/fixtures/resources/` instead of living in the content collection, and the copies are
 * gitignored, so a real deployment never builds them: there is no branch to gate, the files are simply not there. Note
 * that this means the fixtures _are_ part of the search index and the metadata dump of a build which has them.
 */
const sourceDirectory = join(root, "e2e", "fixtures", "resources");
const targetDirectory = join(root, "content", "en", "resources", "hosted");
const mediaDirectory = join(root, "content", "media");

/**
 * The image widgets need real files in the media library. They are generated rather than committed, because nothing
 * about them matters except that they are distinct, and that keeps binaries out of the repository.
 */
const images = [
	{ name: "layer-1", background: { r: 205, g: 226, b: 245 } },
	{ name: "layer-2", background: { r: 129, g: 178, b: 224 } },
	{ name: "layer-3", background: { r: 27, g: 94, b: 154 } },
	{ name: "annotated", background: { r: 240, g: 233, b: 214 } },
];

const imageSize = { height: 360, width: 640 };

const mediaIds = images.map((image) => `e2e-content-widgets-${image.name}`);

async function createImages(): Promise<void> {
	for (const [index, { background, name }] of images.entries()) {
		const id = mediaIds[index]!;
		const directory = join(mediaDirectory, id);
		const filename = `${name}.png`;
		const image = await sharp({ create: { ...imageSize, background, channels: 3 } })
			.png()
			.toBuffer();
		const entry = {
			alt: "",
			filename,
			contentType: "image/png",
			size: image.byteLength,
			...imageSize,
			storage: "repo",
			key: `content/media/${id}/${filename}`,
		};

		await mkdir(directory, { recursive: true });
		await writeFile(join(directory, filename), image);
		await writeFile(join(directory, "index.json"), `${JSON.stringify(entry, null, "\t")}\n`, { encoding: "utf-8" });
	}
}

async function getFixtureIds(): Promise<Array<string>> {
	const entries = await readdir(sourceDirectory, { withFileTypes: true });

	return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

async function create(): Promise<void> {
	const ids = await getFixtureIds();

	for (const id of ids) {
		await cp(join(sourceDirectory, id), join(targetDirectory, id), { force: true, recursive: true });
	}

	await createImages();

	log.success(`Created ${String(ids.length)} e2e fixture resource${ids.length === 1 ? "" : "s"}: ${ids.join(", ")}.`);
}

async function remove(): Promise<void> {
	const ids = await getFixtureIds();

	for (const id of ids) {
		await rm(join(targetDirectory, id), { force: true, recursive: true });
	}

	for (const id of mediaIds) {
		await rm(join(mediaDirectory, id), { force: true, recursive: true });
	}

	log.success(`Removed ${String(ids.length)} e2e fixture resource${ids.length === 1 ? "" : "s"}: ${ids.join(", ")}.`);
}

async function run(): Promise<void> {
	const { positionals } = parseArgs({ allowPositionals: true });
	const mode = v.parse(positionalArgsSchema, positionals.at(0));

	switch (mode) {
		case "create": {
			await create();
			break;
		}

		case "remove": {
			await remove();
			break;
		}
	}
}

run().catch((error: unknown) => {
	log.error("Failed to update e2e fixture content.\n", error);
	process.exitCode = 1;
});
