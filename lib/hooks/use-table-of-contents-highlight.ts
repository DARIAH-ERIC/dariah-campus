"use client";

import { useEffect, useState } from "react";

/**
 * Headings which are part of the content. Headings in navigation landmarks (e.g. the visually hidden heading of the
 * content section navigation) are not part of the table of contents.
 */
const selector = "article :is(h2, h3, h4, h5)[id]:not(nav *)";

/**
 * Returns the id of the heading of the section which is currently being read, i.e. the last heading which has been
 * scrolled past the activation line in the upper part of the viewport.
 */
export function useTableOfContentsHighlight(): string | undefined {
	const [currentHeadingId, setCurrentHeadingId] = useState<string | undefined>();

	useEffect(() => {
		const controller = new AbortController();

		// tmp fix: should be queried instead of hardcoded
		const topOffset = 96;

		let frame: number | null = null;

		function getCurrentHeading(): Element | undefined {
			const headings = Array.from(document.querySelectorAll(selector));

			if (headings.length === 0) {
				return undefined;
			}

			const viewportHeight = window.innerHeight;
			/** Headings become current once they have moved into the upper third of the viewport. */
			const activationLine = topOffset + (viewportHeight - topOffset) / 3;

			const isScrolledToBottom =
				Math.ceil(window.scrollY + viewportHeight) >= document.documentElement.scrollHeight - 1;

			/**
			 * Headings close to the end of the page may never reach the activation line, so once the page cannot be scrolled
			 * any further, the last heading which is visible counts as current.
			 */
			if (isScrolledToBottom) {
				const lastVisibleHeading = headings.findLast((heading) => heading.getBoundingClientRect().top < viewportHeight);

				if (lastVisibleHeading != null) {
					return lastVisibleHeading;
				}
			}

			return headings.findLast((heading) => heading.getBoundingClientRect().top <= activationLine);
		}

		function update() {
			frame = null;

			const currentHeading = getCurrentHeading();

			/** Level 5 headings are not included in the table of contents, so highlight their parent heading. */
			if (currentHeading?.tagName === "H5") {
				const headings = Array.from(document.querySelectorAll(selector));
				const headingIndex = headings.indexOf(currentHeading);
				const parentHeading = headings.slice(0, headingIndex).findLast((heading) => heading.matches(":is(h2, h3, h4)"));

				setCurrentHeadingId(parentHeading?.id);
			} else {
				setCurrentHeadingId(currentHeading?.id);
			}
		}

		function scheduleUpdate() {
			if (frame != null) {
				return;
			}

			frame = requestAnimationFrame(update);
		}

		update();

		window.addEventListener("resize", scheduleUpdate, {
			passive: true,
			signal: controller.signal,
		});
		window.addEventListener("scroll", scheduleUpdate, {
			passive: true,
			signal: controller.signal,
		});

		return () => {
			controller.abort();

			if (frame != null) {
				cancelAnimationFrame(frame);
			}
		};
	}, []);

	return currentHeadingId;
}
