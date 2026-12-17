import * as v from "valibot";

export const sourceMetadataSchema = v.object({ id: v.string(), name: v.string() });

export type SourceMetadata = v.InferOutput<typeof sourceMetadataSchema>;

export const tagMetadataSchema = v.object({ id: v.string(), name: v.string() });

export type TagMetadata = v.InferOutput<typeof tagMetadataSchema>;

export const curriculumMetadataSchema = v.object({
	id: v.string(),
	collection: v.literal("curriculum"),
	version: v.string(),
	pid: v.string(),
	title: v.string(),
	summary: v.object({ title: v.string(), content: v.string() }),
	license: v.string(),
	locale: v.string(),
	translations: v.array(v.string()),
	"publication-date": v.string(),
	"content-type": v.literal("curriculum"),
	tags: v.array(v.object({ id: v.string(), name: v.string() })),
	editors: v.array(v.object({ id: v.string(), name: v.string(), orcid: v.nullable(v.string()) })),
	translators: v.optional(v.array(v.object({ id: v.string(), name: v.string(), orcid: v.nullable(v.string()) })), []),
	sources: v.optional(v.array(v.object({ id: v.string(), name: v.string() })), []),
	resources: v.array(v.object({ id: v.string(), collection: v.string() })),
	domain: v.string(),
	"target-group": v.string(),
	"dariah-national-consortia": v.optional(
		v.array(v.object({ code: v.string(), "sshoc-marketplace-id": v.string() })),
		[],
	),
	"dariah-working-groups": v.optional(v.array(v.object({ slug: v.string(), "sshoc-marketplace-id": v.string() })), []),
});

export type CurriculumMetadata = v.InferOutput<typeof curriculumMetadataSchema>;

const baseResourceFields = {
	id: v.string(),
	version: v.string(),
	pid: v.string(),
	title: v.string(),
	summary: v.object({ title: v.string(), content: v.string() }),
	license: v.string(),
	locale: v.string(),
	translations: v.array(v.string()),
	"publication-date": v.string(),
	"content-type": v.string(),
	tags: v.array(v.object({ id: v.string(), name: v.string() })),
	authors: v.array(v.object({ id: v.string(), name: v.string(), orcid: v.nullable(v.string()) })),
	editors: v.array(v.object({ id: v.string(), name: v.string(), orcid: v.nullable(v.string()) })),
	contributors: v.array(v.object({ id: v.string(), name: v.string(), orcid: v.nullable(v.string()) })),
	translators: v.optional(v.array(v.object({ id: v.string(), name: v.string(), orcid: v.nullable(v.string()) })), []),
	sources: v.array(v.object({ id: v.string(), name: v.string() })),
	domain: v.string(),
	"target-group": v.string(),
	"dariah-national-consortia": v.optional(
		v.array(v.object({ code: v.string(), "sshoc-marketplace-id": v.string() })),
		[],
	),
	"dariah-working-groups": v.optional(v.array(v.object({ slug: v.string(), "sshoc-marketplace-id": v.string() })), []),
};

const eventResourceSchema = v.object({
	...baseResourceFields,
	collection: v.literal("resourcesEvents"),
	kind: v.literal("event"),
});

const externalResourceSchema = v.object({
	...baseResourceFields,
	collection: v.literal("resourcesExternal"),
	kind: v.literal("external"),
	/** External resources are hosted elsewhere and are not assigned a handle pid. */
	pid: v.null(),
	external: v.object({
		url: v.string(),
		"publication-date": v.string(),
	}),
});

const hostedResourceSchema = v.object({
	...baseResourceFields,
	collection: v.literal("resourcesHosted"),
	kind: v.literal("hosted"),
});

const pathfinderResourceSchema = v.object({
	...baseResourceFields,
	collection: v.literal("resourcesPathfinders"),
	kind: v.literal("pathfinder"),
});

export const resourceMetadataSchema = v.variant("kind", [
	eventResourceSchema,
	externalResourceSchema,
	hostedResourceSchema,
	pathfinderResourceSchema,
]);

export type EventResourceMetadata = v.InferOutput<typeof eventResourceSchema>;
export type ExternalResourceMetadata = v.InferOutput<typeof externalResourceSchema>;
export type HostedResourceMetadata = v.InferOutput<typeof hostedResourceSchema>;
export type PathfinderResourceMetadata = v.InferOutput<typeof pathfinderResourceSchema>;

export type ResourceMetadata = v.InferOutput<typeof resourceMetadataSchema>;
