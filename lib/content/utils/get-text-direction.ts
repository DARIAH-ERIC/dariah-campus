import { isRTL } from "react-aria-components";

import type { InlineLanguage } from "#/lib/content/options.ts";

export function getTextDirection(language: InlineLanguage): "ltr" | "rtl" {
	return isRTL(language) ? "rtl" : "ltr";
}
