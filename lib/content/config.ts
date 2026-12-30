import { createConfig } from "@acdh-oeaw/content-lib";

import {
	createCmsCollection,
	createCmsSingleton,
	createDocumentCollection,
} from "#/lib/content/create-cms-collection.ts";
import {
	transformCurriculum,
	transformDocumentation,
	transformEventResource,
	transformExternalResource,
	transformHostedResource,
	transformIndexPage,
	transformNavigation,
	transformPathfinderResource,
	transformPerson,
	transformSource,
	transformTag,
} from "#/lib/content/entries/transform-entry.ts";

export const curricula = createCmsCollection("curricula", transformCurriculum);
export const documentation = createCmsCollection("documentation", transformDocumentation);
export const people = createCmsCollection("people", transformPerson);
export const resourcesEvents = createCmsCollection("resources-events", transformEventResource);
export const resourcesExternal = createCmsCollection("resources-external", transformExternalResource);
export const resourcesHosted = createCmsCollection("resources-hosted", transformHostedResource);
export const resourcesPathfinders = createCmsCollection("resources-pathfinders", transformPathfinderResource);
export const sources = createCmsCollection("sources", transformSource);
export const tags = createCmsCollection("tags", transformTag);

export const indexPage = createCmsSingleton("index-page", transformIndexPage);
export const navigation = createCmsSingleton("navigation", transformNavigation);

/** Currently not editable in the cms. */
export const legalNotice = createDocumentCollection("legal-notice", "./content/en/legal-notice/");

export const config = createConfig({
	collections: [
		curricula,
		documentation,
		people,
		resourcesEvents,
		resourcesExternal,
		resourcesHosted,
		resourcesPathfinders,
		sources,
		tags,

		indexPage,
		legalNotice,
		navigation,
	],
});
