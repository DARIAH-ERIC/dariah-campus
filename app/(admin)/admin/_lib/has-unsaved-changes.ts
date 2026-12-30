/**
 * The editor of the cms does not expose whether there are unsaved changes, but it does tell the browser, when asked
 * with a `beforeunload` event.
 */
export function hasUnsavedChanges(): boolean {
	const event = new Event("beforeunload", { cancelable: true });

	return !window.dispatchEvent(event);
}
