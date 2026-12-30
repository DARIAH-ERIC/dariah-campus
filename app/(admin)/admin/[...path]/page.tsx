import { createAdminPage } from "@acdh-oeaw/cms/next/admin";

import { EntryEditor } from "#/lib/cms/entry-editor.ts";
import { brand } from "#/lib/cms/navigation.ts";
import { cms } from "#/lib/cms/server.ts";

/** All pages of the cms, except the dashboard. */
export default createAdminPage(cms, { brand, EntryEditor });
