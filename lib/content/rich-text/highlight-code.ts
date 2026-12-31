import {
	transformerNotationDiff,
	transformerNotationHighlight,
	transformerNotationWordHighlight,
} from "@shikijs/transformers";
import { type BundledLanguage, bundledLanguages, bundledLanguagesAlias, codeToHtml } from "shiki";

export interface HighlightedCode {
	className: string;
	html: string;
	style: string;
}

const pattern = /^<pre class="(?<className>[^"]*)" style="(?<style>[^"]*)"[^>]*>(?<html>[\s\S]*)<\/pre>$/;

function isSupported(language: string): language is BundledLanguage {
	return language in bundledLanguages || language in bundledLanguagesAlias;
}

/** Languages are lazy-loaded on demand. Unknown languages are not highlighted. */
export async function highlightCode(code: string, language: string | null | undefined): Promise<HighlightedCode> {
	const pre = await codeToHtml(code, {
		defaultColor: "light",
		lang: language != null && isSupported(language) ? language : "text",
		themes: { light: "github-light" },
		/** @see {@link https://shiki.style/packages/transformers} */
		transformers: [
			transformerNotationDiff({ matchAlgorithm: "v3" }),
			transformerNotationHighlight({ matchAlgorithm: "v3" }),
			transformerNotationWordHighlight({ matchAlgorithm: "v3" }),
		],
	});

	const { className, html, style } = pattern.exec(pre)!.groups!;

	return { className: className!, html: html!, style: style! };
}
