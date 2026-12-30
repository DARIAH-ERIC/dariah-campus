import type { Block, Field, Fields, RichTextDocument } from "@acdh-oeaw/cms/schema";
import type * as v from "valibot";

export interface ResolvedImage {
	alt: string;
	height: number;
	src: string;
	width: number;
}

// oxlint-disable-next-line typescript/ban-types
type Simplify<T> = { [K in keyof T]: T[K] } & {};

/**
 * The value of a field, after references to the media library are resolved: images to their url, dimensions, and
 * description, and files to their url.
 */
type ResolvedValue<TField, TRichText> = TField extends { kind: "image" }
	? ResolvedImage
	: TField extends { kind: "richText" }
		? TRichText
		: TField extends { kind: "object"; fields: infer TFields }
			? ResolvedFields<TFields, TRichText>
			: TField extends { kind: "array"; item: infer TItem }
				? Array<ResolvedValue<TItem, TRichText>>
				: TField extends { kind: "blocks"; blocks: infer TBlocks }
					? Array<
							{
								[K in keyof TBlocks]: {
									id: string;
									type: K;
									data: TBlocks[K] extends { fields: infer TFields } ? ResolvedFields<TFields, TRichText> : never;
								};
							}[keyof TBlocks]
						>
					: TField extends { schema: v.GenericSchema }
						? NonNullable<v.InferOutput<TField["schema"]>>
						: never;

type OptionalKey<TFields> = {
	[K in keyof TFields]: TFields[K] extends { optional: true } ? K : never;
}[keyof TFields];

export type ResolvedFields<TFields, TRichText> = Simplify<
	{ -readonly [K in Exclude<keyof TFields, OptionalKey<TFields>>]: ResolvedValue<TFields[K], TRichText> } & {
		-readonly [K in OptionalKey<TFields>]?: ResolvedValue<TFields[K], TRichText>;
	}
>;

export interface FieldResolvers<TRichText> {
	file: (id: string) => Promise<string>;
	/** The description is the one set on the field next to the image, if there is one. */
	image: (id: string, alt: string | undefined) => Promise<ResolvedImage>;
	richText: (value: RichTextDocument) => Promise<TRichText>;
}

/** Fields which override the description of an image from the media library, by the name of the image field. */
const descriptionFields: Record<string, string> = { image: "alt", left: "leftAlt", right: "rightAlt" };

/** Resolves validated data, in the order of its fields. */
export async function resolveFields<TFields, TRichText>(
	fields: TFields,
	data: unknown,
	resolvers: FieldResolvers<TRichText>,
): Promise<ResolvedFields<TFields, TRichText>> {
	const values = data as Record<string, unknown>;
	const result: Record<string, unknown> = {};

	for (const [name, field] of Object.entries(fields as Fields)) {
		const value = values[name];

		if (value == null) {
			continue;
		}

		const description = descriptionFields[name];
		const alt = description != null ? values[description] : undefined;

		result[name] = await resolveValue(field, value, typeof alt === "string" ? alt : undefined, resolvers);
	}

	return result as ResolvedFields<TFields, TRichText>;
}

async function resolveValue<TRichText>(
	field: Field,
	value: unknown,
	alt: string | undefined,
	resolvers: FieldResolvers<TRichText>,
): Promise<unknown> {
	switch (field.kind) {
		case "array": {
			const { item } = field as unknown as { item: Field };
			const result = [];

			for (const entry of value as Array<unknown>) {
				result.push(await resolveValue(item, entry, undefined, resolvers));
			}

			return result;
		}

		case "blocks": {
			const { blocks } = field as unknown as { blocks: Record<string, Block> };
			const result = [];

			for (const { data, id, type } of value as Array<{ data: unknown; id: string; type: string }>) {
				result.push({ id, type, data: await resolveFields(blocks[type]!.fields, data, resolvers) });
			}

			return result;
		}

		case "image": {
			return resolvers.image(value as string, alt);
		}

		case "object": {
			return resolveFields((field as unknown as { fields: Fields }).fields, value, resolvers);
		}

		case "reference": {
			const { collection } = field as unknown as { collection: string };

			return collection === "media" ? resolvers.file(value as string) : value;
		}

		case "richText": {
			return resolvers.richText(value as RichTextDocument);
		}

		default: {
			return value;
		}
	}
}
