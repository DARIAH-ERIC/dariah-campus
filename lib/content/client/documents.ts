import curricula from "#content/curricula";
import documentation from "#content/documentation";
import indexPage from "#content/index-page";
import legalNotice from "#content/legal-notice";
import navigation from "#content/navigation";
import people from "#content/people";
import resourcesEvents from "#content/resources-events";
import resourcesExternal from "#content/resources-external";
import resourcesHosted from "#content/resources-hosted";
import resourcesPathfinders from "#content/resources-pathfinders";
import sources from "#content/sources";
import tags from "#content/tags";

function getDocuments<T>(collection: ReadonlyMap<string, { document: T }>): ReadonlyMap<string, T> {
	return new Map(Array.from(collection, ([id, { document }]) => [id, document]));
}

/** The content which was published when the site was built, by the names of collections and singletons in the cms. */
export const publishedDocuments = {
	curricula: getDocuments(curricula),
	documentation: getDocuments(documentation),
	people: getDocuments(people),
	"resources-events": getDocuments(resourcesEvents),
	"resources-external": getDocuments(resourcesExternal),
	"resources-hosted": getDocuments(resourcesHosted),
	"resources-pathfinders": getDocuments(resourcesPathfinders),
	sources: getDocuments(sources),
	tags: getDocuments(tags),

	"index-page": indexPage.get("")!.document,
	"legal-notice": legalNotice.get("")!.document,
	navigation: navigation.get("")!.document,
};

export type Documents = typeof publishedDocuments;
