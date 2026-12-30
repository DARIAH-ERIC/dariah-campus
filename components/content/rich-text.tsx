import { useTranslations } from "next-intl";
import { Fragment, type ReactNode } from "react";

import { Callout } from "#/components/content/callout.tsx";
import { Carousel } from "#/components/content/carousel.tsx";
import { Diagram } from "#/components/content/diagram.tsx";
import { Disclosure } from "#/components/content/disclosure.tsx";
import { Drop, QuizDragTheWords } from "#/components/content/drag-the-words.tsx";
import { Embed } from "#/components/content/embed.tsx";
import { ExternalResource } from "#/components/content/external-resource.tsx";
import { Figure } from "#/components/content/figure.tsx";
import { Blank, QuizFillInTheBlank } from "#/components/content/fill-in-the-blank.tsx";
import { Grid, GridItem } from "#/components/content/grid.tsx";
import { ImageComparisonSlider } from "#/components/content/image-comparison-slider.tsx";
import { QuizImageDropZones } from "#/components/content/image-drop-zones.tsx";
import { ImageLayers } from "#/components/content/image-layers.tsx";
import { Language, LanguageBlock } from "#/components/content/language.tsx";
import { LinkButton } from "#/components/content/link-button.tsx";
import { QuizMatching } from "#/components/content/matching.tsx";
import { QuizOrdering } from "#/components/content/ordering.tsx";
import { QuizChoice } from "#/components/content/quiz-choice.tsx";
import { QuizImageHotspots } from "#/components/content/quiz-image-hotspots.tsx";
import { Quiz } from "#/components/content/quiz.tsx";
import { Tabs } from "#/components/content/tabs.tsx";
import { VideoCard } from "#/components/content/video-card.tsx";
import { Video } from "#/components/content/video.tsx";
import { Worksheet } from "#/components/content/worksheet.tsx";
import { Image } from "#/components/image.tsx";
import { Link } from "#/components/link.tsx";
import { getPlainText } from "#/lib/content/rich-text/get-plain-text.ts";
import type {
	Footnote,
	RichTextContent,
	RichTextMark,
	RichTextNode,
	RichTextNodes,
	TextNode,
	WidgetProps,
} from "#/lib/content/rich-text/types.ts";
import { type ContentSectionLink, resolveContentSectionHref } from "#/lib/content/utils/get-content-sections.ts";

interface RenderOptions {
	/** Rewrites the link target, e.g. to point in-page links at the section which contains the target heading. */
	resolveHref: (href: string) => string;
}

interface RichTextProps {
	content: RichTextContent;
	/**
	 * Displays a single section of a document which has split points. Sections which are not displayed are never
	 * rendered, so neither their markup nor their client components end up in the payload.
	 */
	section?: { id: string; headingSections: Record<string, ContentSectionLink> };
}

/** Renders rich text which was prepared with `prepareRichText()`. */
export function RichText(props: Readonly<RichTextProps>): ReactNode {
	const { content, section } = props;

	const parts = section != null ? content.parts.filter((part) => part.section?.id === section.id) : content.parts;

	const options: RenderOptions = {
		resolveHref(href) {
			return section != null ? resolveContentSectionHref(href, section.headingSections, section.id) : href;
		},
	};

	return parts.map((part, index) => (
		<Fragment key={index}>
			{renderNodes(part.nodes, options)}
			{part.footnotes.length > 0 ? <Footnotes footnotes={part.footnotes} options={options} /> : null}
		</Fragment>
	));
}

function renderNodes(nodes: RichTextNodes | undefined, options: RenderOptions): ReactNode {
	if (nodes == null) {
		return undefined;
	}

	const children: Array<ReactNode> = [];

	for (let index = 0; index < nodes.length; index++) {
		const node = nodes[index]!;
		const link = getLink(node);

		if (link == null) {
			children.push(<Fragment key={index}>{renderNode(node, options)}</Fragment>);
			continue;
		}

		/** Text with different formatting is stored as separate nodes, but should still be a single link. */
		const texts: Array<ReactNode> = [];
		const start = index;

		for (; index < nodes.length && getLink(nodes[index]!)?.href === link.href; index++) {
			const { marks = [], text } = nodes[index] as TextNode;

			texts.push(
				<Fragment key={index}>
					{renderMarks(
						text,
						marks.filter((mark) => mark.type !== "link"),
					)}
				</Fragment>,
			);
		}

		index--;

		children.push(
			<Link key={start} download={link.download} href={options.resolveHref(link.href)}>
				{texts}
			</Link>,
		);
	}

	return children;
}

function getLink(node: RichTextNode): RichTextMark["attrs"] {
	return node.type === "text" ? node.marks?.find((mark) => mark.type === "link")?.attrs : undefined;
}

/** For text which is optional. */
function renderOptionalNodes(nodes: RichTextNodes | undefined, options: RenderOptions): ReactNode {
	return nodes != null && nodes.length > 0 ? renderNodes(nodes, options) : undefined;
}

function renderNode(node: RichTextNode, options: RenderOptions): ReactNode {
	switch (node.type) {
		/* Text. */

		case "text": {
			return renderMarks(node.text, node.marks ?? []);
		}

		case "hardBreak": {
			return <br />;
		}

		case "paragraph": {
			return <p>{renderNodes(node.content, options)}</p>;
		}

		case "heading": {
			const Heading = `h${node.attrs.level}` as const;

			return <Heading id={node.attrs.id}>{renderNodes(node.content, options)}</Heading>;
		}

		case "bulletList": {
			return <ul>{renderListItems(node.content, options)}</ul>;
		}

		case "orderedList": {
			const start = node.attrs?.start;

			return <ol start={start === 1 ? undefined : start}>{renderListItems(node.content, options)}</ol>;
		}

		case "listItem": {
			return <li>{renderNodes(node.content, options)}</li>;
		}

		case "blockquote": {
			return <blockquote>{renderNodes(node.content, options)}</blockquote>;
		}

		case "horizontalRule": {
			return <hr />;
		}

		case "codeBlock": {
			const { highlighted } = node.attrs ?? {};

			if (highlighted == null) {
				return (
					<pre>
						<code>{getPlainText(node.content)}</code>
					</pre>
				);
			}

			return (
				<pre
					className={highlighted.className}
					dangerouslySetInnerHTML={{ __html: highlighted.html }}
					style={parseStyle(highlighted.style)}
					// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Code may need to be scrolled.
					tabIndex={0}
				/>
			);
		}

		case "table": {
			return <Table options={options} rows={node.content} />;
		}

		case "tableCell":
		case "tableHeader":
		case "tableRow": {
			/** Rendered by the table. */
			return null;
		}

		/* Inline widgets. */

		case "blank": {
			return <Blank answers={node.attrs.answers} hint={node.attrs.hint} index={node.attrs.index} />;
		}

		case "footnote": {
			const { number } = node.attrs;

			return (
				<sup>
					<Link
						aria-describedby="footnote-label"
						href={`#user-content-fn-${String(number)}`}
						id={`user-content-fnref-${String(number)}`}
					>
						{number}
					</Link>
				</sup>
			);
		}

		case "headingId": {
			/** Only has an effect inside of a heading, which has it as `id`. */
			return null;
		}

		case "inlineImage": {
			const { alt, height, src, width } = node.attrs.image;

			return <Image alt={alt} height={height} src={src} width={width} />;
		}

		case "language": {
			return <Language lang={node.attrs.lang}>{node.attrs.text}</Language>;
		}

		case "word": {
			return <Drop answer={node.attrs.answer} hint={node.attrs.hint} index={node.attrs.index} />;
		}

		/* Widgets. */

		case "callout": {
			const { content, kind, title } = node.attrs;

			return (
				<Callout kind={kind} title={title}>
					{renderNodes(content, options)}
				</Callout>
			);
		}

		case "carousel": {
			const { label, loop, slides } = node.attrs;

			return (
				<Carousel
					label={label}
					loop={loop}
					slides={slides.map((slide) => {
						return { caption: renderNodes(slide.caption, options), image: slide.image };
					})}
				/>
			);
		}

		case "diagram": {
			const { caption, code, link } = node.attrs;

			return <Diagram caption={renderOptionalNodes(caption, options)} code={code} link={link} />;
		}

		case "disclosure": {
			const { content, title } = node.attrs;

			return <Disclosure title={title}>{renderNodes(content, options)}</Disclosure>;
		}

		case "embed": {
			const { caption, src } = node.attrs;

			return (
				<Embed src={src} title={getPlainText(caption)}>
					{renderNodes(caption, options)}
				</Embed>
			);
		}

		case "externalResource": {
			const { subtitle, title, url } = node.attrs;

			return <ExternalResource subtitle={subtitle} title={title} url={url} />;
		}

		case "figure": {
			const { alignment, caption, disableLightbox, image } = node.attrs;

			return (
				<Figure
					alignment={alignment}
					alt={image.alt}
					disableLightbox={disableLightbox}
					height={image.height}
					src={image.src}
					width={image.width}
				>
					{renderNodes(caption, options)}
				</Figure>
			);
		}

		case "grid": {
			const { alignment, items, layout } = node.attrs;

			return (
				<Grid alignment={alignment} layout={layout}>
					{items.map((item, index) => (
						<GridItem key={index} alignment={item.alignment}>
							{renderNodes(item.content, options)}
						</GridItem>
					))}
				</Grid>
			);
		}

		case "imageComparisonSlider": {
			const { caption, left, orientation, right } = node.attrs;

			return (
				<ImageComparisonSlider
					height={left.height}
					left={left.src}
					leftAlt={left.alt}
					orientation={orientation}
					right={right.src}
					rightAlt={right.alt}
					width={left.width}
				>
					{renderOptionalNodes(caption, options)}
				</ImageComparisonSlider>
			);
		}

		case "imageLayers": {
			return <ImageLayers label={node.attrs.label} layers={node.attrs.layers} />;
		}

		case "languageBlock": {
			const { content, lang } = node.attrs;

			return <LanguageBlock lang={lang}>{renderNodes(content, options)}</LanguageBlock>;
		}

		case "linkButton": {
			const { file, label, url } = node.attrs;

			if (file != null) {
				return (
					<LinkButton download={true} href={file}>
						{label}
					</LinkButton>
				);
			}

			return url != null ? <LinkButton href={options.resolveHref(url)}>{label}</LinkButton> : null;
		}

		case "quiz": {
			return (
				<Quiz
					questions={node.attrs.questions.map((question, index) => (
						<Fragment key={index}>{renderQuestion(question, options)}</Fragment>
					))}
				/>
			);
		}

		case "splitPoint": {
			/** Documents are split when their content is prepared. */
			return null;
		}

		case "tabs": {
			return (
				<Tabs
					tabs={node.attrs.tabs.map((tab) => {
						return { content: renderNodes(tab.content, options), title: tab.title };
					})}
				/>
			);
		}

		case "video": {
			const { caption, id, provider, startTime } = node.attrs;

			return (
				<Video id={id} provider={provider} startTime={startTime} title={getPlainText(caption)}>
					{renderNodes(caption, options)}
				</Video>
			);
		}

		case "videoCard": {
			const { id, image, provider, startTime, subtitle, title } = node.attrs;

			return (
				<VideoCard
					id={id}
					provider={provider}
					src={image.src}
					startTime={startTime}
					subtitle={subtitle}
					title={title}
				/>
			);
		}

		case "worksheet": {
			const { description, sections, title } = node.attrs;

			return (
				<Worksheet
					description={renderOptionalNodes(description, options)}
					// oxlint-disable-next-line oxc/no-map-spread
					sections={sections.map((section) => {
						return { ...section, description: renderOptionalNodes(section.description, options) };
					})}
					title={title}
				/>
			);
		}
	}
}

function renderQuestion(question: WidgetProps["quiz"]["questions"][number], options: RenderOptions): ReactNode {
	const { data, type } = question;

	const task = renderOptionalNodes(data.question, options);

	switch (type) {
		case "choice": {
			const { answers, buttonLabel, errorMessage, successMessage, variant } = data;

			return (
				<QuizChoice
					answers={answers.map((answer) => {
						return {
							errorMessage: renderOptionalNodes(answer.errorMessage, options),
							kind: answer.kind,
							label: renderNodes(answer.label, options),
						};
					})}
					buttonLabel={buttonLabel}
					errorMessage={renderOptionalNodes(errorMessage, options)}
					question={task}
					successMessage={renderOptionalNodes(successMessage, options)}
					variant={variant}
				/>
			);
		}

		case "dragTheWords": {
			const { distractors, instantFeedback, text } = data;

			return (
				<QuizDragTheWords
					answers={getInlineWidgets(text, "word").map((word) => word.answer)}
					distractors={distractors}
					instantFeedback={instantFeedback}
				>
					{task}
					{renderNodes(text, options)}
				</QuizDragTheWords>
			);
		}

		case "fillInTheBlank": {
			const { caseSensitive, text, validateOnBlur } = data;

			return (
				<QuizFillInTheBlank
					answers={getInlineWidgets(text, "blank").map((blank) => blank.answers)}
					caseSensitive={caseSensitive}
					validateOnBlur={validateOnBlur}
				>
					{task}
					{renderNodes(text, options)}
				</QuizFillInTheBlank>
			);
		}

		case "imageDropZones": {
			const { distractors, image, instantFeedback, zones } = data;

			return (
				<QuizImageDropZones
					distractors={distractors}
					image={image}
					instantFeedback={instantFeedback}
					question={task}
					// oxlint-disable-next-line oxc/no-map-spread
					zones={zones.map((zone) => {
						return { ...zone, explanation: renderOptionalNodes(zone.explanation, options) };
					})}
				/>
			);
		}

		case "imageHotspots": {
			const { hotspots, image, presentation } = data;

			return (
				<QuizImageHotspots
					// oxlint-disable-next-line oxc/no-map-spread
					hotspots={hotspots.map((hotspot) => {
						return { ...hotspot, content: renderNodes(hotspot.content, options) };
					})}
					image={image}
					presentation={presentation}
					question={task}
				/>
			);
		}

		case "matching": {
			const { distractors, instantFeedback, orderedZones, zones } = data;

			return (
				<QuizMatching
					distractors={distractors}
					instantFeedback={instantFeedback}
					orderedZones={orderedZones}
					question={task}
					// oxlint-disable-next-line oxc/no-map-spread
					zones={zones.map((zone) => {
						return { ...zone, explanation: renderOptionalNodes(zone.explanation, options) };
					})}
				/>
			);
		}

		case "ordering": {
			const { instantFeedback, items } = data;

			return (
				<QuizOrdering
					instantFeedback={instantFeedback}
					items={items.map((item) => {
						return { explanation: renderOptionalNodes(item.explanation, options), label: item.label };
					})}
					question={task}
				/>
			);
		}
	}
}

/** The data of all gaps in a text, in reading order. */
function getInlineWidgets<TType extends "blank" | "word">(
	nodes: RichTextNodes,
	type: TType,
): Array<WidgetProps[TType]> {
	return nodes.flatMap((node) => {
		if (node.type === type) {
			return [(node as unknown as { attrs: WidgetProps[TType] }).attrs];
		}

		return "content" in node && node.content != null ? getInlineWidgets(node.content, type) : [];
	});
}

function renderMarks(text: string, marks: Array<RichTextMark>): ReactNode {
	/** The first mark is the outermost element. */
	return marks.reduceRight<ReactNode>((children, mark) => {
		switch (mark.type) {
			case "bold": {
				return <strong>{children}</strong>;
			}

			case "code": {
				return <code>{children}</code>;
			}

			case "italic": {
				return <em>{children}</em>;
			}

			case "link": {
				/** Rendered together with adjacent text which has the same link, see `renderNodes`. */
				return children;
			}

			case "strike": {
				return <del>{children}</del>;
			}

			case "subscript": {
				return <sub>{children}</sub>;
			}

			case "superscript": {
				return <sup>{children}</sup>;
			}

			case "underline": {
				return <u>{children}</u>;
			}
		}
	}, text);
}

/** Lists whose items are a single line, with or without nested lists, are displayed without space between items. */
function renderListItems(items: RichTextNodes | undefined, options: RenderOptions): ReactNode {
	const isCompact = items?.every((item) => {
		const [, ...rest] = "content" in item ? (item.content ?? []) : [];

		return rest.every((node) => node.type === "bulletList" || node.type === "orderedList");
	});

	return items?.map((item, index) => {
		const [first, ...rest] = "content" in item ? (item.content ?? []) : [];

		if (isCompact === true && first?.type === "paragraph") {
			return (
				<li key={index}>
					{renderNodes(first.content, options)}
					{renderNodes(rest, options)}
				</li>
			);
		}

		return <Fragment key={index}>{renderNode(item, options)}</Fragment>;
	});
}

interface TableProps {
	options: RenderOptions;
	rows: RichTextNodes | undefined;
}

function Table(props: Readonly<TableProps>): ReactNode {
	const { options, rows: _rows = [] } = props;

	const rows = _rows.map((row) => ("content" in row ? (row.content ?? []) : []));
	const firstBodyRow = rows.findIndex((cells) => cells.some((cell) => cell.type !== "tableHeader"));
	const headLength = firstBodyRow === -1 ? rows.length : firstBodyRow;

	function renderRow(cells: RichTextNodes, index: number, scope: "col" | "row"): ReactNode {
		return (
			<tr key={index}>
				{cells.map((cell, index) => {
					const paragraphs = "content" in cell ? (cell.content ?? []) : [];
					const [first] = paragraphs;
					const content = renderNodes(
						paragraphs.length === 1 && first?.type === "paragraph" ? first.content : paragraphs,
						options,
					);

					return cell.type === "tableHeader" ? (
						<th key={index} scope={scope}>
							{content}
						</th>
					) : (
						<td key={index}>{content}</td>
					);
				})}
			</tr>
		);
	}

	return (
		<table>
			{headLength > 0 ? (
				<thead>{rows.slice(0, headLength).map((cells, index) => renderRow(cells, index, "col"))}</thead>
			) : null}
			{rows.length > headLength ? (
				<tbody>{rows.slice(headLength).map((cells, index) => renderRow(cells, index, "row"))}</tbody>
			) : null}
		</table>
	);
}

interface FootnotesProps {
	footnotes: Array<Footnote>;
	options: RenderOptions;
}

function Footnotes(props: Readonly<FootnotesProps>): ReactNode {
	const { footnotes, options } = props;

	const t = useTranslations("mdx");

	return (
		<section>
			<h2 id="footnote-label">{t("footnotes")}</h2>
			<ol>
				{footnotes.map((footnote) => {
					const { content, number } = footnote;

					/** The link back is part of the last paragraph. */
					const last = content.at(-1);
					const nodes = last?.type === "paragraph" ? content.slice(0, -1) : content;

					return (
						<li key={number} id={`user-content-fn-${String(number)}`}>
							{renderNodes(nodes, options)}
							<p>
								{last?.type === "paragraph" ? renderNodes(last.content, options) : null}{" "}
								<Link
									aria-label={t("footnote-back-label", { reference: String(number) })}
									href={`#user-content-fnref-${String(number)}`}
								>
									{"↩"}
								</Link>
							</p>
						</li>
					);
				})}
			</ol>
		</section>
	);
}

function parseStyle(style: string): Record<string, string> {
	return Object.fromEntries(
		style.split(";").flatMap((declaration) => {
			const [property, value] = declaration.split(":", 2);

			if (property == null || value == null) {
				return [];
			}

			return [[property.trim().replaceAll(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()), value.trim()]];
		}),
	);
}
