import { slugPattern } from "#/lib/cms/fields.ts";
import { videoProviders } from "#/lib/content/options.ts";
import { createVideoUrl } from "#/lib/navigation/create-video-url.ts";

const urlFields = new Set(["doi", "href", "src", "url"]);

type VideoProvider = (typeof videoProviders)[number]["value"];

function isVideo(value: object): value is { id: string; provider: VideoProvider } {
	return (
		"provider" in value &&
		"id" in value &&
		typeof value.id === "string" &&
		videoProviders.some((provider) => provider.value === value.provider)
	);
}

/** Finds all urls in the fields, and the rich text, of an entry. Does not include email addresses. */
export function collectUrls(value: unknown): Array<string> {
	if (Array.isArray(value)) {
		return value.flatMap(collectUrls);
	}

	if (value == null || typeof value !== "object") {
		return [];
	}

	if ("kind" in value && value.kind === "email") {
		return [];
	}

	const urls = isVideo(value) ? [String(createVideoUrl(value.provider, value.id))] : [];

	for (const [key, item] of Object.entries(value)) {
		if (typeof item === "string") {
			/** Files in the media library are referenced by id. */
			if (urlFields.has(key) && item !== "" && !slugPattern.test(item)) {
				urls.push(item);
			}
		} else {
			urls.push(...collectUrls(item));
		}
	}

	return urls;
}
