import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { compile } from "@mdx-js/mdx";
import { VFile } from "vfile";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { withImageComparisonSliderSizes } from "#/lib/content/mdx/with-image-comparison-slider-sizes.ts";

/** A png signature and header chunk is all `image-size` needs to read the dimensions. */
function createPng(width: number, height: number): Buffer {
	const header = Buffer.alloc(33);
	Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header, 0);
	header.writeUInt32BE(13, 8);
	header.write("IHDR", 12, "ascii");
	header.writeUInt32BE(width, 16);
	header.writeUInt32BE(height, 20);

	return header;
}

let publicPath: string;

beforeAll(() => {
	publicPath = mkdtempSync(join(tmpdir(), "image-comparison-slider-"));
	writeFileSync(join(publicPath, "left.png"), createPng(380, 486));
	writeFileSync(join(publicPath, "right.png"), createPng(1000, 500));
});

afterAll(() => {
	rmSync(publicPath, { force: true, recursive: true });
});

async function process(value: string) {
	const file = await compile(new VFile({ value, path: join(publicPath, "index.mdx") }), {
		format: "mdx",
		jsx: true,
		rehypePlugins: [[withImageComparisonSliderSizes, { publicPath }]],
	});

	return String(file);
}

describe("withImageComparisonSliderSizes", () => {
	it("adds the size of the left image", async () => {
		const value = await process('<ImageComparisonSlider left="/left.png" right="/right.png" />');

		expect(value).toContain("width={380}");
		expect(value).toContain("height={486}");
	});

	it("resolves images relative to the mdx file, also when nested in other components", async () => {
		const value = await process(
			'<Tabs>\n  <Tab>\n    <ImageComparisonSlider left="./left.png" right="./right.png" />\n  </Tab>\n</Tabs>',
		);

		expect(value).toContain("width={380}");
		expect(value).toContain("height={486}");
	});

	it("keeps explicitly provided sizes, and ignores remote images", async () => {
		const explicit = await process(
			'<ImageComparisonSlider left="/left.png" right="/right.png" width={1} height={2} />',
		);

		expect(explicit).toContain("width={1}");
		expect(explicit).not.toContain("width={380}");

		const remote = await process('<ImageComparisonSlider left="https://example.com/left.png" right="/right.png" />');

		expect(remote).not.toContain("width=");
	});
});
