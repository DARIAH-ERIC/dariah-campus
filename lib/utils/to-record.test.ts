import { describe, expect, it } from "vitest";

import { toRecord } from "#/lib/utils/to-record.ts";

describe("toRecord", () => {
	it("builds one entry per key", () => {
		expect(toRecord(["a", "b"], (key) => key.toUpperCase())).toEqual({ a: "A", b: "B" });
	});

	it("returns an empty record for no keys", () => {
		expect(toRecord([], () => null)).toEqual({});
	});
});
