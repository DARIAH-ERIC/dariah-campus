import { assert } from "@acdh-oeaw/lib";
import { DownloadIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { StaticImageData } from "next/image";
import type { ReactNode } from "react";

import { RichText } from "#/components/content/rich-text.tsx";
import { Image } from "#/components/image.tsx";
import { createClient } from "#/lib/content/create-client.ts";
import type { RichTextContent } from "#/lib/content/rich-text/types.ts";

interface SessionProps {
	attachments: ReadonlyArray<{ label: string; file: string }>;
	children: ReactNode;
	index: number;
	links: ReadonlyArray<{ label: string; href: string }>;
	presentations: ReadonlyArray<{
		attachments: ReadonlyArray<{ label: string; file: string }>;
		content: RichTextContent;
		links: ReadonlyArray<{ label: string; href: string }>;
		speakers: ReadonlyArray<string>;
		title: string;
	}>;
	speakers: ReadonlyArray<{
		id: string;
		name: string;
		image: StaticImageData | string;
		description: RichTextContent;
	}>;
	title: string;
}

export async function Session(props: Readonly<SessionProps>): Promise<ReactNode> {
	const { attachments, children, index, links, presentations, speakers, title } = props;

	const t = await getTranslations("Session");

	const client = await createClient();

	return (
		<article className="grid content-start gap-y-8 py-8">
			<div className="prose">
				<h2>
					<span className="me-2">{index}.</span>
					{title}
				</h2>
			</div>

			{children}

			{speakers.length > 0 || attachments.length > 0 || links.length > 0 ? (
				<footer className="my-8 rounded-lg border border-neutral-200 bg-neutral-100 p-8">
					<dl className="grid content-start gap-y-8">
						{speakers.length > 0 ? (
							<div className="grid content-start gap-y-6">
								<dt className="border-be border-neutral-200 pbe-2 text-xl font-bold">
									{t("speakers", { count: speakers.length })}
								</dt>
								<dd>
									<ul className="grid list-none content-start gap-y-12" role="list">
										{speakers.map((speaker, index) => {
											const { description, image, name } = speaker;

											return (
												<li key={index}>
													<div className="grid content-start gap-y-4">
														<Image
															alt=""
															className="aspect-square rounded-full border border-neutral-200 object-cover block-20 inline-20"
															height={128}
															sizes="256px"
															src={image}
															width={128}
														/>
														<strong className="text-lg font-bold">{name}</strong>
														<div className="prose prose-sm">
															<RichText content={description} />
														</div>
													</div>
												</li>
											);
										})}
									</ul>
								</dd>
							</div>
						) : null}

						{attachments.length > 0 ? (
							<div className="grid content-start gap-y-6">
								<dt className="border-be border-neutral-200 pbe-2 text-xl font-bold">
									{t("attachments", { count: attachments.length })}
								</dt>
								<dd>
									{attachments.map((attachment, index) => (
										<a
											key={index}
											className="inline-flex items-center gap-x-2 text-brand-700 transition hover:underline focus:outline-none focus-visible:ring focus-visible:ring-brand-700"
											download={true}
											href={attachment.file}
										>
											<DownloadIcon aria-hidden={true} className="shrink-0 block-4 inline-4" />
											{attachment.label}
										</a>
									))}
								</dd>
							</div>
						) : null}

						{links.length > 0 ? (
							<div className="grid content-start gap-y-6">
								<dt className="border-be border-neutral-200 pbe-2 text-xl font-bold">
									{t("links", { count: links.length })}
								</dt>
								<dd>
									{links.map((link, index) => (
										<a
											key={index}
											className="inline-flex items-center gap-x-2 text-brand-700 transition hover:underline focus:outline-none focus-visible:ring focus-visible:ring-brand-700"
											href={link.href}
										>
											{link.label}
										</a>
									))}
								</dd>
							</div>
						) : null}
					</dl>
				</footer>
			) : null}

			{presentations.length > 0 ? (
				<ol>
					{await Promise.all(
						presentations.map(async (presentation, presentationIndex) => {
							const { title, links, attachments, content } = presentation;

							const speakers = await Promise.all(
								presentation.speakers.map(async (id) => {
									const person = await client.collections.people.get(id);
									assert(person, `Missing person "${id}".`);
									return {
										id,
										...person.metadata,
										description: person.content,
									};
								}),
							);

							return (
								<li key={presentationIndex}>
									<article className="grid content-start gap-y-8 py-8">
										<div className="prose">
											<h2>
												<span className="me-2">
													{index}.{presentationIndex + 1}.
												</span>
												{title}
											</h2>
										</div>

										<div className="prose">
											<RichText content={content} />
										</div>

										{speakers.length > 0 || attachments.length > 0 || links.length > 0 ? (
											<footer className="my-8 rounded-lg border border-neutral-200 bg-neutral-100 p-8">
												<dl className="grid content-start gap-y-8">
													{speakers.length > 0 ? (
														<div className="grid content-start gap-y-6">
															<dt className="border-be border-neutral-200 pbe-2 text-xl font-bold">
																{t("speakers", { count: speakers.length })}
															</dt>
															<dd>
																<ul className="grid list-none content-start gap-y-12" role="list">
																	{speakers.map((speaker, index) => {
																		const { description, image, name } = speaker;

																		return (
																			<li key={index}>
																				<div className="grid content-start gap-y-4">
																					<Image
																						alt=""
																						className="aspect-square rounded-full border border-neutral-200 object-cover block-20 inline-20"
																						height={128}
																						sizes="256px"
																						src={image}
																						width={128}
																					/>
																					<strong className="text-lg font-bold">{name}</strong>
																					<div className="prose prose-sm">
																						<RichText content={description} />
																					</div>
																				</div>
																			</li>
																		);
																	})}
																</ul>
															</dd>
														</div>
													) : null}

													{attachments.length > 0 ? (
														<div className="grid content-start gap-y-6">
															<dt className="border-be border-neutral-200 pbe-2 text-xl font-bold">
																{t("attachments", { count: attachments.length })}
															</dt>
															<dd>
																{attachments.map((attachment, index) => (
																	<a
																		key={index}
																		className="inline-flex items-center gap-x-2 text-brand-700 transition hover:underline focus:outline-none focus-visible:ring focus-visible:ring-brand-700"
																		download={true}
																		href={attachment.file}
																	>
																		<DownloadIcon aria-hidden={true} className="shrink-0 block-4 inline-4" />
																		{attachment.label}
																	</a>
																))}
															</dd>
														</div>
													) : null}

													{links.length > 0 ? (
														<div className="grid content-start gap-y-6">
															<dt className="border-be border-neutral-200 pbe-2 text-xl font-bold">
																{t("links", { count: links.length })}
															</dt>
															<dd>
																{links.map((link, index) => (
																	<a
																		key={index}
																		className="inline-flex items-center gap-x-2 text-brand-700 transition hover:underline focus:outline-none focus-visible:ring focus-visible:ring-brand-700"
																		href={link.href}
																	>
																		{link.label}
																	</a>
																))}
															</dd>
														</div>
													) : null}
												</dl>
											</footer>
										) : null}
									</article>
								</li>
							);
						}),
					)}
				</ol>
			) : null}
		</article>
	);
}
