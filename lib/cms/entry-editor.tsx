"use client";

import { createEntryEditor } from "@acdh-oeaw/cms/next/entry-editor";
import type { ComponentProps, ReactNode } from "react";

import { config } from "#/lib/cms/config.ts";

/** The config cannot be passed as prop, because it is not serialisable. */
const CmsEntryEditor = createEntryEditor(config);

/** The router keeps the state of pages which were visited before, so start again when the entry has changed since. */
export function EntryEditor(props: Readonly<ComponentProps<typeof CmsEntryEditor>>): ReactNode {
	return <CmsEntryEditor {...props} key={props.revision} />;
}
