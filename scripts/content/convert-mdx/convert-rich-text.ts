/** Converts mdx to the rich text format of the cms. */
import { withGfm } from "@acdh-oeaw/mdx-lib";
import { remark } from "remark";
import remarkMdx from "remark-mdx";

type Node = any;
export interface Ctx {
	issue: (message: string) => void;
	media: (src: string) => string | null;
	mediaOrRaw: (src: string) => { id: string } | { href: string };
	useAlt: (target: any, key: string, id: string, alt: string) => void;
	entryHref: (href: string) => string;
}

const processor = remark()
	.use(remarkMdx)
	.use(withGfm as any);

const inlineComponents = new Set([
	"Footnote",
	"HeadingId",
	"Link",
	"Language",
	"br",
	"sup",
	"sub",
	"a",
	"em",
	"strong",
	"code",
	"span",
	"i",
	"b",
	"u",
	"abbr",
	"small",
	"kbd",
]);

export function attrs(node: Node): Record<string, any> {
	const result: Record<string, any> = {};
	for (const a of node.attributes ?? []) {
		if (a.type !== "mdxJsxAttribute") throw new Error("spread attribute");
		if (a.value == null) result[a.name] = true;
		else if (typeof a.value === "string") result[a.name] = a.value;
		else result[a.name] = new Function(`return (${a.value.value})`)();
	}
	return result;
}

/** Like mdx: paragraphs which only have jsx are not paragraphs. */
function unravel(node: Node): void {
	if (node.children == null) return;
	const next: Array<Node> = [];
	for (const child of node.children) {
		if (
			child.type === "paragraph" &&
			child.children.some((c: Node) => c.type === "mdxJsxTextElement") &&
			child.children.every(
				(c: Node) => c.type === "mdxJsxTextElement" || (c.type === "text" && c.value.trim() === ""),
			) &&
			child.children.some((c: Node) => c.type === "mdxJsxTextElement" && !inlineComponents.has(c.name))
		) {
			for (const c of child.children)
				if (c.type === "mdxJsxTextElement") next.push({ ...c, type: "mdxJsxFlowElement" });
		} else next.push(child);
	}
	node.children = next;
	node.children.forEach(unravel);
}

const paragraph = (content: Array<Node>) =>
	content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" };
export const emptyDoc = () => ({ type: "doc", content: [{ type: "paragraph" }] });
export const isEmpty = (doc: Node) =>
	doc == null || doc.content.every((n: Node) => n.type === "paragraph" && (n.content?.length ?? 0) === 0);

export function convert(source: string, ctx: Ctx): Node {
	const tree: Node = processor.runSync(processor.parse(source));
	unravel(tree);
	const definitions = new Map<string, Node>();
	const footnotes = new Map<string, Node>();
	const collect = (n: Node) => {
		if (n.type === "definition") definitions.set(n.identifier, n);
		if (n.type === "footnoteDefinition") footnotes.set(n.identifier, n);
		n.children?.forEach(collect);
	};
	collect(tree);
	return new Converter(ctx, definitions, footnotes).doc(tree.children);
}

class Converter {
	private ctx: Ctx;
	private definitions: Map<string, Node>;
	private footnotes: Map<string, Node>;

	constructor(ctx: Ctx, definitions: Map<string, Node>, footnotes: Map<string, Node>) {
		this.ctx = ctx;
		this.definitions = definitions;
		this.footnotes = footnotes;
	}

	doc(children: Array<Node>): Node {
		const content = this.blocks(children);
		return { type: "doc", content: content.length > 0 ? content : [{ type: "paragraph" }] };
	}

	optionalDoc(children: Array<Node>): Node | undefined {
		const doc = this.doc(children);
		return isEmpty(doc) ? undefined : doc;
	}

	blocks(children: Array<Node>): Array<Node> {
		const result: Array<Node> = [];
		let loose: Array<Node> = [];
		const flush = () => {
			const inline = this.trim(this.inlines(loose, []));
			if (inline.length > 0) result.push(paragraph(inline));
			loose = [];
		};
		for (const child of children) {
			if (this.isInline(child)) loose.push(child);
			else {
				flush();
				result.push(...this.block(child));
			}
		}
		flush();
		return result;
	}

	isInline(n: Node): boolean {
		return (
			[
				"text",
				"emphasis",
				"strong",
				"delete",
				"inlineCode",
				"link",
				"linkReference",
				"image",
				"imageReference",
				"break",
				"footnoteReference",
				"mdxTextExpression",
			].includes(n.type) ||
			((n.type === "mdxJsxTextElement" || n.type === "mdxJsxFlowElement") && inlineComponents.has(n.name))
		);
	}

	trim(nodes: Array<Node>): Array<Node> {
		const out = nodes.map((n) => ({ ...n }));
		while (out[0]?.type === "text" && (out[0].text = out[0].text.trimStart()) === "") out.shift();
		while (out.at(-1)?.type === "text" && (out.at(-1).text = out.at(-1).text.trimEnd()) === "") out.pop();
		return out;
	}

	para(children: Array<Node>): Array<Node> {
		// widgets inside of a line of text
		const groups: Array<Node> = [];
		let line: Array<Node> = [];
		const flush = () => {
			const inline = this.trim(this.inlines(line, []));
			if (inline.length > 0) groups.push(paragraph(inline));
			line = [];
		};
		for (const c of children) {
			if (this.isInline(c)) line.push(c);
			else {
				if (c.type !== "mdxJsxTextElement") this.ctx.issue(`paragraph with ${c.type}`);
				else this.ctx.issue(`note: <${c.name}> within a paragraph`);
				flush();
				groups.push(...this.block({ ...c, type: "mdxJsxFlowElement" }));
			}
		}
		flush();
		return groups;
	}

	block(n: Node): Array<Node> {
		switch (n.type) {
			case "paragraph":
				return this.para(n.children);
			case "heading": {
				let content = this.trim(this.inlines(n.children, []));
				const last = content.at(-1);
				const match = last?.type === "text" ? /\s*\[#([\s\S]+?)\]\s*$/.exec(last.text) : null;
				if (match != null) {
					last.text = last.text.slice(0, match.index);
					if (last.text === "") content.pop();
					content.push({ type: "headingId", attrs: { id: match[1] } });
				}
				if (content.length === 0) return [];
				const i = content.findIndex((c) => c.type === "headingId");
				if (i > 0 && content[i - 1].type === "text") content[i - 1].text = content[i - 1].text.trimEnd();
				content = content.filter((c) => c.type !== "text" || c.text !== "");
				return [{ type: "heading", attrs: { level: n.depth }, content }];
			}
			case "blockquote":
				return [{ type: "blockquote", content: this.nonEmpty(this.blocks(n.children)) }];
			case "thematicBreak":
				return [{ type: "horizontalRule" }];
			case "list": {
				const content = n.children.map((item: Node) => {
					if (item.checked != null) this.ctx.issue("task list");
					const blocks = this.nonEmpty(this.blocks(item.children));
					if (blocks[0].type !== "paragraph") blocks.unshift({ type: "paragraph" });
					return { type: "listItem", content: blocks };
				});
				return [
					n.ordered
						? { type: "orderedList", attrs: { start: n.start ?? 1 }, content }
						: { type: "bulletList", content },
				];
			}
			case "code":
				if (n.meta) this.ctx.issue(`code meta ${n.meta}`);
				if (n.lang === "mermaid") return [{ type: "diagram", attrs: { code: n.value, link: false } }];
				return [
					{
						type: "codeBlock",
						attrs: { language: n.lang ?? null },
						...(n.value !== "" ? { content: [{ type: "text", text: n.value }] } : {}),
					},
				];
			case "table": {
				if (n.align?.some((a: any) => a != null && a !== "left"))
					this.ctx.issue(`note: table alignment ${n.align.join()}`);
				const width = Math.max(...n.children.map((r: Node) => r.children.length));
				return [
					{
						type: "table",
						content: n.children.map((row: Node, r: number) => ({
							type: "tableRow",
							content: Array.from({ length: width }, (_, c) => ({
								type: r === 0 ? "tableHeader" : "tableCell",
								content: [paragraph(this.trim(this.inlines(row.children[c]?.children ?? [], [])))],
							})),
						})),
					},
				];
			}
			case "definition":
			case "footnoteDefinition":
				return [];
			case "mdxFlowExpression":
			case "mdxTextExpression": {
				if (!/^\s*(\/\*[\s\S]*\*\/)?\s*$/.test(n.value)) this.ctx.issue(`expression {${n.value}}`);
				return [];
			}
			case "mdxJsxFlowElement":
			case "mdxJsxTextElement":
				return this.component(n);
			default:
				this.ctx.issue(`unknown block ${n.type}`);
				return [];
		}
	}

	nonEmpty(blocks: Array<Node>) {
		return blocks.length > 0 ? blocks : [{ type: "paragraph" }];
	}

	inlines(nodes: Array<Node>, marks: Array<Node>): Array<Node> {
		const result: Array<Node> = [];
		const text = (value: string, m = marks) => {
			if (value === "") return;
			const previous = result.at(-1);
			if (previous?.type === "text" && JSON.stringify(previous.marks ?? []) === JSON.stringify(m))
				previous.text += value;
			else result.push({ type: "text", text: value, ...(m.length > 0 ? { marks: m } : {}) });
		};
		const add = (mark: Node) => (marks.some((x) => x.type === mark.type) ? marks : [...marks, mark]);
		for (const n of nodes) {
			switch (n.type) {
				case "text":
					text(n.value.replace(/[ \t]*\n[ \t]*/g, " "));
					break;
				case "emphasis":
					result.push(...this.inlines(n.children, add({ type: "italic" })));
					break;
				case "strong":
					result.push(...this.inlines(n.children, add({ type: "bold" })));
					break;
				case "delete":
					result.push(...this.inlines(n.children, add({ type: "strike" })));
					break;
				case "inlineCode":
					text(n.value.replace(/\n/g, " "), add({ type: "code" }));
					break;
				case "break":
					result.push({ type: "hardBreak" });
					break;
				case "link":
					result.push(...this.link(n.children, n.url, marks));
					break;
				case "linkReference":
					result.push(...this.link(n.children, this.definitions.get(n.identifier).url, marks));
					break;
				case "image":
					result.push(this.image(n.url, n.alt ?? ""));
					break;
				case "imageReference":
					result.push(this.image(this.definitions.get(n.identifier).url, n.alt ?? ""));
					break;
				case "footnoteReference": {
					const d = this.footnotes.get(n.identifier);
					if (d.used) this.ctx.issue(`note: footnote ${n.identifier} referenced more than once`);
					d.used = true;
					result.push({ type: "footnote", attrs: { text: this.doc(d.children) } });
					break;
				}
				case "mdxTextExpression":
					this.block(n);
					break;
				case "mdxJsxTextElement":
				case "mdxJsxFlowElement": {
					const a = attrs(n);
					const kids = this.flattenParagraph(n.children);
					switch (n.name) {
						case "br":
							result.push({ type: "hardBreak" });
							break;
						case "sup":
							result.push(...this.inlines(kids, add({ type: "superscript" })));
							break;
						case "sub":
							result.push(...this.inlines(kids, add({ type: "subscript" })));
							break;
						case "em":
						case "i":
							result.push(...this.inlines(kids, add({ type: "italic" })));
							break;
						case "strong":
						case "b":
							result.push(...this.inlines(kids, add({ type: "bold" })));
							break;
						case "code":
						case "kbd":
							result.push(...this.inlines(kids, add({ type: "code" })));
							break;
						case "a":
							result.push(...this.link(kids, a.href, marks));
							break;
						case "Footnote":
							result.push({ type: "footnote", attrs: { text: this.doc(kids) } });
							break;
						case "HeadingId":
							result.push({ type: "headingId", attrs: { id: a.id } });
							break;
						case "Link":
							result.push(...this.link(kids, linkHref(a.link, this.ctx), marks, true));
							break;
						case "Language": {
							const content = this.inlines(kids, []);
							if (content.some((c) => c.type !== "text" || c.marks != null)) {
								this.ctx.issue(`formatting is lost in <Language lang="${a.lang}">`);
							}
							result.push({
								type: "language",
								attrs: {
									lang: a.lang ?? "en",
									text: content
										.map((c) => c.text ?? "")
										.join("")
										.trim(),
								},
							});
							break;
						}
						default:
							this.ctx.issue(`inline <${n.name}> ${JSON.stringify(a)}`);
							result.push(...this.inlines(kids, marks));
					}
					break;
				}
				default:
					this.ctx.issue(`unknown inline ${n.type}`);
			}
		}
		if (marks.length > 0 && result.some((r) => r.type === "inlineImage") && marks.some((m) => m.type === "link"))
			this.ctx.issue(`linked image ${JSON.stringify(marks)}`);
		// merge
		const merged: Array<Node> = [];
		for (const r of result) {
			const p = merged.at(-1);
			if (p?.type === "text" && r.type === "text" && JSON.stringify(p.marks ?? []) === JSON.stringify(r.marks ?? []))
				p.text += r.text;
			else merged.push(r);
		}
		return merged;
	}

	flattenParagraph(children: Array<Node>): Array<Node> {
		return children.flatMap((c, i) =>
			c.type === "paragraph" ? [...(i > 0 ? [{ type: "text", value: " " }] : []), ...c.children] : [c],
		);
	}

	link(children: Array<Node>, href: string, marks: Array<Node>, resolved = false): Array<Node> {
		const target = resolved ? href : this.ctx.entryHref(href);
		return this.inlines(children, [
			...marks.filter((m) => m.type !== "link"),
			{ type: "link", attrs: { href: target } },
		]);
	}

	image(src: string, alt: string): Node {
		const id = this.ctx.media(src);
		if (id == null) {
			this.ctx.issue(`image ${src}`);
			return { type: "text", text: `[${alt}]` };
		}
		const node = { type: "inlineImage", attrs: { image: id } as any };
		this.ctx.useAlt(node.attrs, "alt", id, alt);
		return node;
	}

	/** Children of a widget, by component. */
	parts(n: Node, allowed: Array<string>): Record<string, Array<Node>> {
		const result: Record<string, Array<Node>> = Object.fromEntries(allowed.map((a) => [a, []]));
		for (const c of n.children) {
			const list = c.type === "paragraph" ? c.children : [c];
			for (const x of list) {
				if (x.type === "text" && x.value.trim() === "") continue;
				if (x.name != null && allowed.includes(x.name)) result[x.name]!.push(x);
				else this.ctx.issue(`<${n.name}> has unexpected ${x.name ?? x.type}: ${JSON.stringify(x.value ?? "")}`);
			}
		}
		return result;
	}

	joined(nodes: Array<Node>): Node | undefined {
		return this.optionalDoc(nodes.flatMap((n) => n.children).map((n) => this.withoutHeading(n)));
	}

	/** Text in widgets cannot have headings anymore. */
	withoutHeading(n: Node): Node {
		if (n.type !== "heading") return n;
		this.ctx.issue("note: heading in a widget is converted to bold text");
		return { type: "paragraph", children: [{ type: "strong", children: n.children }] };
	}

	img(target: any, key: string, altKey: string, src: string | undefined, alt: string | undefined): void {
		if (src == null || src === "") {
			this.ctx.issue("missing image");
			return;
		}
		const id = this.ctx.media(src);
		if (id == null) {
			this.ctx.issue(`image ${src}`);
			return;
		}
		target[key] = id;
		if (altKey !== "") this.ctx.useAlt(target, altKey, id, alt ?? "");
	}

	component(n: Node): Array<Node> {
		const a = attrs(n);
		const known = (...names: Array<string>) =>
			Object.keys(a).forEach((k) => {
				if (!names.includes(k)) this.ctx.issue(`<${n.name}> attribute ${k}`);
			});
		const node = (type: string, values: Record<string, any>) => [
			{
				type,
				attrs: Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined && v !== "" && v !== null)),
			},
		];
		switch (n.name) {
			case "Callout":
				known("kind", "title");
				return node("callout", { kind: a.kind ?? "note", title: a.title, content: this.doc(n.children) });
			case "LanguageBlock":
				known("lang");
				return node("languageBlock", { lang: a.lang ?? "en", content: this.doc(n.children) });
			case "Disclosure":
				known("title");
				return node("disclosure", { title: a.title, content: this.doc(n.children) });
			case "Figure": {
				known("src", "alt", "alignment", "disableLightbox");
				const v: any = {};
				this.img(v, "image", "alt", a.src, a.alt);
				return this.defer("figure", v, {
					caption: this.optionalDoc(n.children),
					alignment: a.alignment ?? "stretch",
					disableLightbox: a.disableLightbox ?? false,
				});
			}
			case "Video":
				known("provider", "id", "startTime");
				return node("video", {
					provider: a.provider,
					id: a.id,
					startTime: a.startTime,
					caption: this.optionalDoc(n.children),
				});
			case "VideoCard": {
				known("provider", "id", "startTime", "title", "subtitle", "src", "v");
				const v: any = {};
				this.img(v, "image", "", a.src ?? a.v, "");
				return node("videoCard", {
					title: a.title.trim(),
					subtitle: a.subtitle,
					provider: a.provider,
					id: a.id.replace("https://youtu.be/", ""),
					startTime: a.startTime,
					...v,
				});
			}
			case "Embed":
				known("src");
				return node("embed", { src: a.src, caption: this.optionalDoc(n.children) });
			case "ExternalResource":
				known("title", "subtitle", "url");
				return node("externalResource", { title: a.title, subtitle: a.subtitle, url: a.url });
			case "SplitPoint":
				known("id");
				return node("splitPoint", { id: a.id });
			case "Grid": {
				known("layout", "alignment");
				const p = this.parts(n, ["GridItem"]);
				return node("grid", {
					layout: a.layout ?? "two-columns",
					alignment: a.alignment ?? "stretch",
					items: p.GridItem!.map((i) => ({
						content: this.doc(i.children),
						alignment: attrs(i).alignment ?? "stretch",
					})),
				});
			}
			case "Tabs": {
				const p = this.parts(n, ["Tab"]);
				return node("tabs", { tabs: p.Tab!.map((t) => ({ title: attrs(t).title, content: this.doc(t.children) })) });
			}
			case "Carousel": {
				known("label", "loop");
				const p = this.parts(n, ["CarouselItem"]);
				return node("carousel", {
					label: a.label,
					slides: p.CarouselItem!.map((i) => {
						const x = attrs(i);
						const v: any = {};
						this.img(v, "image", "alt", x.src, x.alt);
						const c = this.optionalDoc(i.children);
						if (c) v.caption = c;
						return v;
					}),
					loop: a.loop ?? false,
				});
			}
			case "ImageLayers": {
				known("label");
				const p = this.parts(n, ["ImageLayer"]);
				return node("imageLayers", {
					label: a.label,
					layers: p.ImageLayer!.map((i) => {
						const x = attrs(i);
						const v: any = {};
						this.img(v, "image", "alt", x.src, x.alt);
						if (x.label) v.label = x.label;
						return v;
					}),
				});
			}
			case "ImageComparisonSlider": {
				known("left", "leftAlt", "right", "rightAlt", "orientation");
				const v: any = {};
				this.img(v, "left", "leftAlt", a.left, a.leftAlt);
				this.img(v, "right", "rightAlt", a.right, a.rightAlt);
				return this.defer("imageComparisonSlider", v, {
					orientation: a.orientation ?? "horizontal",
					caption: this.optionalDoc(n.children),
				});
			}
			case "Diagram": {
				known("link");
				const p = this.parts(n, ["DiagramCaption", "DiagramCodeBlock"]);
				const code = p.DiagramCodeBlock!.flatMap((c) => c.children).filter((c: Node) => c.type === "code");
				if (code.length !== 1) this.ctx.issue("diagram code");
				return node("diagram", {
					code: code[0]?.value,
					caption: this.joined(p.DiagramCaption!),
					link: a.link ?? false,
				});
			}
			case "LinkButton": {
				const href = linkHref(a.link, this.ctx);
				const label = this.trim(this.inlines(this.flattenParagraph(n.children), []))
					.map((x) => x.text ?? "")
					.join("");
				const media = /^entry:media\/(.+)$/.exec(href);
				return node("linkButton", media ? { label, file: media[1] } : { label, url: href });
			}
			case "Worksheet": {
				known("title");
				const p = this.parts(n, ["WorksheetDescription", "WorksheetSection"]);
				const clean = (o: any) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""));
				return node("worksheet", {
					title: a.title,
					description: this.joined(p.WorksheetDescription!),
					sections: p
						.WorksheetSection!.map((s) => {
							const q = this.parts(s, ["WorksheetSectionDescription", "WorksheetQuestion"]);
							if (!q.WorksheetQuestion!.some((x) => attrs(x).label)) {
								this.ctx.issue(`worksheet section without questions is lost: "${attrs(s).title ?? ""}"`);
							}
							return clean({
								title: attrs(s).title,
								description: this.joined(q.WorksheetSectionDescription!),
								questions: q
									.WorksheetQuestion!.map(attrs)
									.filter((x) => x.label)
									.map((x) =>
										clean({
											label: x.label,
											description: x.description,
											variant: x.variant ?? "long",
											placeholder: x.placeholder,
										}),
									),
							});
						})
						.filter((s: any) => s.questions.length > 0),
				});
			}
			case "Quiz": {
				const names = [
					"QuizChoice",
					"QuizFillInTheBlank",
					"QuizDragTheWords",
					"QuizImageDropZones",
					"QuizMatching",
					"QuizOrdering",
					"QuizImageHotspots",
				];
				const list = n.children
					.flatMap((c: Node) => (c.type === "paragraph" ? c.children : [c]))
					.filter((c: Node) => !(c.type === "text" && c.value.trim() === ""));
				list.forEach((c: Node) => {
					if (!names.includes(c.name)) this.ctx.issue(`quiz with ${c.name ?? c.type}`);
				});
				const questions = list
					.filter((c: Node) => names.includes(c.name))
					.map((c: Node, i: number) => ({ id: `question-${String(i + 1)}`, ...this.question(c) }));
				if (questions.length === 0) return [];
				return node("quiz", { questions });
			}
			default:
				this.ctx.issue(`block <${n.name}>`);
				return this.blocks(n.children ?? []);
		}
	}

	/** Keeps the object which the alternative text may later be removed from. */
	defer(type: string, target: any, values: Record<string, any>): Array<Node> {
		for (const [k, v] of Object.entries(values)) if (v !== undefined) target[k] = v;
		return [{ type, attrs: target }];
	}

	question(n: Node): Node {
		const a = attrs(n);
		const items = (v: any): Array<string> =>
			v == null
				? []
				: (typeof v === "string" ? v.split(",") : v)
						.map((x: any) => (typeof x === "string" ? x : x.label).trim())
						.filter((x: string) => x !== "");
		const clean = (o: any) => {
			for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === "") delete o[k];
			return o;
		};
		switch (n.name) {
			case "QuizChoice": {
				const p = this.parts(n, ["QuizChoiceQuestion", "QuizChoiceAnswer", "QuizSuccessMessage", "QuizErrorMessage"]);
				return {
					type: "choice",
					data: clean({
						variant: a.variant ?? "multiple",
						question: this.joined(p.QuizChoiceQuestion!),
						answers: p.QuizChoiceAnswer!.map((x) => {
							const q = this.parts(x, ["QuizChoiceAnswerLabel", "QuizChoiceAnswerErrorMessage"]);
							return clean({
								kind: attrs(x).kind,
								label: this.doc(q.QuizChoiceAnswerLabel!.flatMap((l) => l.children)),
								errorMessage: this.joined(q.QuizChoiceAnswerErrorMessage!),
							});
						}),
						successMessage: this.joined(p.QuizSuccessMessage!),
						errorMessage: this.joined(p.QuizErrorMessage!),
						buttonLabel: a.buttonLabel,
					}),
				};
			}
			case "QuizFillInTheBlank":
				return {
					type: "fillInTheBlank",
					data: {
						text: this.gaps(this.doc(n.children), "blank"),
						caseSensitive: a.caseSensitive ?? false,
						validateOnBlur: a.validateOnBlur ?? false,
					},
				};
			case "QuizDragTheWords":
				return {
					type: "dragTheWords",
					data: {
						text: this.gaps(this.doc(n.children), "word"),
						distractors: items(a.distractors),
						instantFeedback: a.instantFeedback ?? false,
					},
				};
			case "QuizImageHotspots": {
				const p = this.parts(n, ["QuizQuestion", "QuizImageHotspot"]);
				const v: any = clean({ question: this.joined(p.QuizQuestion!) });
				this.img(v, "image", "alt", a.src, a.alt);
				return {
					type: "imageHotspots",
					data: Object.assign(v, {
						presentation: a.presentation ?? "inline",
						hotspots: p.QuizImageHotspot!.map((h) => {
							const x = attrs(h);
							return { label: x.label, x: Number(x.x), y: Number(x.y), content: this.doc(h.children) };
						}),
					}),
				};
			}
			case "QuizImageDropZones": {
				const p = this.parts(n, ["QuizQuestion", "QuizImageDropZone"]);
				const v: any = clean({ question: this.joined(p.QuizQuestion!) });
				this.img(v, "image", "alt", a.src, a.alt);
				return {
					type: "imageDropZones",
					data: Object.assign(v, {
						zones: p.QuizImageDropZone!.map((z) => {
							const x = attrs(z);
							return clean({
								label: x.label,
								items: items(x.items),
								shape: x.shape ?? "rectangle",
								x: x.x ?? 0,
								y: x.y ?? 0,
								width: x.width ?? 25,
								height: x.height ?? 20,
								explanation: this.optionalDoc(z.children),
							});
						}),
						distractors: items(a.distractors),
						instantFeedback: a.instantFeedback ?? false,
					}),
				};
			}
			case "QuizMatching": {
				const p = this.parts(n, ["QuizQuestion", "QuizMatchingZone"]);
				return {
					type: "matching",
					data: clean({
						question: this.joined(p.QuizQuestion!),
						zones: p.QuizMatchingZone!.map((z) => {
							const x = attrs(z);
							return clean({ label: x.label, items: items(x.items), explanation: this.optionalDoc(z.children) });
						}),
						distractors: items(a.distractors),
						orderedZones: a.orderedZones ?? false,
						instantFeedback: a.instantFeedback ?? false,
					}),
				};
			}
			default: {
				const p = this.parts(n, ["QuizQuestion", "QuizOrderingItem"]);
				return {
					type: "ordering",
					data: clean({
						question: this.joined(p.QuizQuestion!),
						items: p.QuizOrderingItem!.map((z) =>
							clean({ label: attrs(z).label, explanation: this.optionalDoc(z.children) }),
						),
						instantFeedback: a.instantFeedback ?? false,
					}),
				};
			}
		}
	}

	gaps(node: Node, type: "blank" | "word"): Node {
		if (node.content == null) return node;
		return {
			...node,
			content: node.content.flatMap((c: Node) => {
				if (c.type !== "text") return [this.gaps(c, type)];
				const parts = c.text.split(/@@([^@]+)@@/g);
				return parts.flatMap((part: string, i: number) => {
					if (i % 2 === 0) return part === "" ? [] : [{ ...c, text: part }];
					const s = part.indexOf("::");
					const answer = (s === -1 ? part : part.slice(0, s)).trim();
					const hint = s === -1 ? undefined : part.slice(s + 2).trim() || undefined;
					const values: any =
						type === "blank"
							? {
									answers: answer
										.split("//")
										.map((x) => x.trim())
										.filter(Boolean),
								}
							: { answer };
					if (hint) values.hint = hint;
					return [{ type, attrs: values }];
				});
			}),
		};
	}
}

export function linkHref(link: any, ctx: Ctx): string {
	const { discriminant: d, value } = link;
	switch (d) {
		case "external":
			return ctx.entryHref(value);
		case "hash":
			return value.startsWith("#") ? value : `#${value}`;
		case "download": {
			const m = ctx.mediaOrRaw(value);
			return "id" in m ? `entry:media/${m.id}` : m.href;
		}
		case "email":
			return `mailto:${value}`;
		case "search":
			return `/search${value.search ?? ""}`;
		default:
			return `entry:${d}/${value.id}${value.hash ? `#${value.hash.replace(/^#/, "")}` : ""}`;
	}
}
