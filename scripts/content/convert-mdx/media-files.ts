import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, dirname, extname } from "node:path";

import { log } from "@acdh-oeaw/lib";
import slugify from "@sindresorhus/slugify";
import { imageSize } from "image-size";

import type { GitTree } from "#/scripts/content/convert-mdx/git-tree.ts";
/** Files which were moved to the media library when all content was converted. */
import _convertedFiles from "#/scripts/content/convert-mdx/media-files.json" with { type: "json" };

const convertedFiles: Record<string, string> = _convertedFiles;

const contentTypes: Record<string, string> = {
	avif: "image/avif",
	csv: "text/csv",
	docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	gif: "image/gif",
	jpeg: "image/jpeg",
	jpg: "image/jpeg",
	mp4: "video/mp4",
	pdf: "application/pdf",
	png: "image/png",
	pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
	rmd: "text/x-r-markdown",
	svg: "image/svg+xml",
	webp: "image/webp",
	xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	zip: "application/zip",
};

/** Names which do not say what is in a file. */
const genericNamePattern = /^(?:image|featured-image|src|file|logo|left|right|\d+|[a-z]{1,2})$/;

function toSlug(value: string): string {
	const slug = value.toLowerCase().replaceAll(/[\s._]+/g, "-");
	return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : slugify(value);
}

interface NewFile {
	contentType: string;
	filename: string;
	path: string;
	/** Everywhere the file is used, with its alternative text. */
	uses: Array<{ alt: string; key: string; target: Record<string, unknown> }>;
}

function readEntry(id: string): Record<string, unknown> {
	return JSON.parse(readFileSync(`content/media/${id}/index.json`, "utf-8")) as Record<string, unknown>;
}

function getPath(src: string): string {
	return `public${decodeURIComponent(src)}`;
}

/** Finds files in the media library by their previous url, and collects those which need to be added. */
export function createMediaFiles(tree: GitTree, base: GitTree) {
	const added = new Map<string, NewFile>();
	const addedIds = new Map<string, string>();
	const replaced = new Map<string, string>();
	const copied = new Set<string>();
	/** Files which are in the media library already, e.g. because another branch added them too. */
	const reused = new Set<string>();

	function isSameFile(id: string, path: string): boolean {
		return readFileSync(String(readEntry(id).key)).equals(tree.read(path));
	}

	function createId(src: string, name: string, path: string): string {
		const segments = src.replace(/^\/assets\/content\/(?:assets|downloads)\/en\//, "").split("/");
		const entry = toSlug(
			segments[0] === "resources" ? segments[2]! : segments.length > 2 ? segments[1]! : segments[0]!,
		);

		let prefix =
			segments[0] === "people" && genericNamePattern.test(name)
				? entry
				: name.startsWith(entry)
					? name
					: `${entry}-${name}`;

		if (prefix.length > 80) {
			prefix = prefix.slice(0, 81).replace(/-[^-]*$/, "");
		}

		let id = prefix;

		for (let count = 2; added.has(id) || existsSync(`content/media/${id}`); count++) {
			if (!added.has(id) && isSameFile(id, path)) {
				reused.add(path);
				break;
			}

			id = `${prefix}-${String(count)}`;
		}

		return id;
	}

	return {
		/** The id in the media library, or `null` for files which do not exist, or cannot be added to it. */
		getId(src: string): string | null {
			if (!src.startsWith("/assets/")) {
				return null;
			}

			const path = getPath(src);
			const id = convertedFiles[src]?.split("/")[2];

			if (id != null) {
				if (tree.has(path) && tree.hash(path) !== base.hash(path)) {
					replaced.set(id, path);
				}

				return id;
			}

			if (addedIds.has(src)) {
				return addedIds.get(src)!;
			}

			const extension = extname(path).slice(1).toLowerCase();
			const contentType = contentTypes[extension];

			if (!tree.has(path) || contentType == null) {
				return null;
			}

			const name = toSlug(basename(path, extname(path))) || "file";
			const newId = createId(src, name, path);
			addedIds.set(src, newId);

			if (reused.has(path)) {
				return newId;
			}

			added.set(newId, {
				contentType,
				filename: `${genericNamePattern.test(name) ? newId : name}.${extension === "jpeg" ? "jpg" : extension}`,
				path,
				uses: [],
			});

			return newId;
		},

		/** Keeps files at their previous url, if the media library does not support them, e.g. audio. */
		keep(src: string): boolean {
			const path = getPath(src);

			if (!src.startsWith("/assets/") || !tree.has(path)) {
				return false;
			}

			copied.add(path);

			return true;
		},

		/** Only sets an alternative text if it is not the same as in the media library. */
		setAlt(target: Record<string, unknown>, key: string, id: string, value: string): void {
			const alt = value.trim();
			const file = added.get(id);

			if (file != null) {
				file.uses.push({ alt, key, target });
				target[key] = alt;
			} else if (readEntry(id).alt !== alt) {
				target[key] = alt;
			}
		},

		/** Has to be called after all entries were converted, and before they are written. */
		resolveAlts(): Map<string, string> {
			return new Map(
				Array.from(added, ([id, { uses }]) => {
					const alts = new Set(uses.map((use) => use.alt));
					const alt = alts.size === 1 ? uses[0]!.alt : "";

					for (const use of uses) {
						if (use.alt === alt) {
							delete use.target[use.key];
						}
					}

					return [id, alt];
				}),
			);
		},

		isUsed(path: string): boolean {
			return (
				copied.has(path) ||
				reused.has(path) ||
				Array.from(replaced.values()).includes(path) ||
				Array.from(added.values()).some((file) => file.path === path)
			);
		},

		async write(alts: Map<string, string>): Promise<void> {
			async function writeMediaFile(id: string, path: string, entry: Record<string, unknown>): Promise<void> {
				const file = tree.read(path);
				const key = `content/media/${id}/${String(entry.filename)}`;
				const dimensions = String(entry.contentType).startsWith("image/") ? imageSize(file) : null;

				await mkdir(dirname(key), { recursive: true });
				await writeFile(key, file);
				await writeFile(
					`content/media/${id}/index.json`,
					`${JSON.stringify(
						{
							alt: entry.alt,
							filename: entry.filename,
							contentType: entry.contentType,
							size: file.byteLength,
							...(dimensions != null
								? { width: Math.round(dimensions.width), height: Math.round(dimensions.height) }
								: {}),
							storage: "repo",
							key,
						},
						null,
						"\t",
					)}\n`,
				);
			}

			for (const [id, { contentType, filename, path }] of added) {
				await writeMediaFile(id, path, { alt: alts.get(id) ?? "", filename, contentType });
			}

			for (const [id, path] of replaced) {
				await writeMediaFile(id, path, readEntry(id));
			}

			for (const path of copied) {
				if (!existsSync(path)) {
					await mkdir(dirname(path), { recursive: true });
					await writeFile(path, tree.read(path));
				}
			}

			log.info(
				`Added ${String(added.size)}, replaced ${String(replaced.size)}, and kept ${String(copied.size)} files.`,
			);
		},
	};
}

export type MediaFiles = ReturnType<typeof createMediaFiles>;
