import * as path from "node:path";

import { defineConfig } from "oxlint";

import base from "#/configs/oxlint/base.ts";
import nextjs from "#/configs/oxlint/nextjs.ts";
import playwright from "#/configs/oxlint/playwright.ts";
import react from "#/configs/oxlint/react.ts";
import regexp from "#/configs/oxlint/regexp.ts";
import tailwindcss from "#/configs/oxlint/tailwindcss.ts";

const baseRestrictedImports = {
	paths: [
		{
			message: "Please use `next/navigation` instead.",
			name: "next/router",
		},
	],
	patterns: [{ group: ["./**", "../**"] }],
};

const config = defineConfig({
	extends: [base, nextjs, playwright, react, regexp, tailwindcss],
	/** The converter for mdx files is temporary, and works with untyped syntax trees. */
	ignorePatterns: ["**/*.d.ts", "scripts/content/convert-mdx/**"],
	options: {
		reportUnusedDisableDirectives: "error",
		typeAware: true,
		typeCheck: true,
	},
	rules: {
		"no-redeclare": "off",
		"no-restricted-imports": ["error", baseRestrictedImports],
	},
	settings: {
		"better-tailwindcss": {
			cwd: import.meta.dirname,
			entryPoint: path.join(import.meta.dirname, "./styles/index.css"),
		},
	},
	overrides: [
		{
			files: ["configs/**/*.ts", "vitest.config.ts"],
			rules: {
				"import/no-default-export": "off",
			},
		},
		{
			/** Uses the tailwind theme of the cms in `styles/admin.css`, but there can only be one entry point. */
			files: ["app/(admin)/**/*.tsx"],
			rules: {
				"better-tailwindcss/enforce-consistent-class-order": "off",
				"better-tailwindcss/no-unknown-classes": "off",
			},
		},
		{
			/** The types of fields are what the types of all content are derived from, and cannot be written down. */
			files: ["lib/cms/fields.ts", "lib/cms/rich-text.ts"],
			rules: {
				"typescript/explicit-module-boundary-types": "off",
			},
		},
	],
});

export default config;
