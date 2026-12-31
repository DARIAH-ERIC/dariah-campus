interface IsTranslationField {
	of: string;
	translators: ReadonlyArray<string>;
}

export function getTranslationOf(field: IsTranslationField | null): {
	isTranslationOf: string | null;
	translators: ReadonlyArray<string>;
} {
	return { isTranslationOf: field?.of ?? null, translators: field?.translators ?? [] };
}
