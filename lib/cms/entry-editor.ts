"use client";

import { createEntryEditor } from "@acdh-oeaw/cms/next/entry-editor";

import { config } from "#/lib/cms/config.ts";

/** The config cannot be passed as prop, because it is not serialisable. */
export const EntryEditor = createEntryEditor(config);
