import "server-nodejs-only";

import { createContentClient } from "#/lib/content/client/create-content-client.ts";
import { publishedDocuments } from "#/lib/content/client/documents.ts";

/** Published content. Use `createClient()` in pages, which includes drafts in previews. */
export const client = createContentClient(publishedDocuments);
