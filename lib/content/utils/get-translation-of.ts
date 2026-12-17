interface IsTranslationField {
	discriminant: boolean;
	value: { of: string; translators: ReadonlyArray<string> } | null;
}

/** Flattens the `is-translation` conditional field. */
export function getTranslationOf(field: IsTranslationField): {
	isTranslationOf: string | null;
	translators: ReadonlyArray<string>;
} {
	if (field.discriminant && field.value != null) {
		return { isTranslationOf: field.value.of, translators: field.value.translators };
	}

	return { isTranslationOf: null, translators: [] };
}
