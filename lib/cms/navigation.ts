import type { Config } from "#/lib/cms/config.ts";

type CollectionName = keyof Config["collections"];
type SingletonName = keyof Config["singletons"];

export interface AdminNavigationItem {
	/** Collections only, to show the number of entries. */
	collection?: CollectionName;
	href: string;
	label: string;
}

export interface AdminNavigationSection {
	label: string;
	items: Array<AdminNavigationItem>;
}

function collection(name: CollectionName, label: string): AdminNavigationItem {
	return { collection: name, href: name === "media" ? "/admin/media" : `/admin/collections/${name}`, label };
}

function singleton(name: SingletonName, label: string): AdminNavigationItem {
	return { href: `/admin/singletons/${name}`, label };
}

/**
 * How content is grouped in the sidebar and on the dashboard.
 *
 * DARIAH national consortia and working groups can be edited at `/admin/collections/dariah-national-consortia` and
 * `/admin/collections/dariah-working-groups`, but are not listed, since they rarely change.
 */
export const navigation: Array<AdminNavigationSection> = [
	{
		label: "Content",
		items: [
			collection("resources-hosted", "Hosted resources"),
			collection("resources-external", "External resources"),
			collection("resources-pathfinders", "Pathfinders"),
			collection("resources-events", "Events"),
			collection("curricula", "Curricula"),
		],
	},
	{
		label: "Data",
		items: [
			collection("people", "People"),
			collection("sources", "Sources"),
			collection("tags", "Tags"),
			collection("media", "Media library"),
		],
	},
	{
		label: "Pages",
		items: [singleton("index-page", "Home page"), collection("documentation", "Documentation")],
	},
	{
		label: "Settings",
		items: [singleton("navigation", "Navigation"), singleton("metadata", "Metadata")],
	},
];

export const brand = { name: "DARIAH-Campus", logo: "/icon.svg", icon: "/icon.svg" };
