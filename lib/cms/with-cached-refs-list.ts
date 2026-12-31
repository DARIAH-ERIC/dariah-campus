import type { ContentStorage } from "@acdh-oeaw/cms";

type RefsList = ReturnType<ContentStorage["listRefs"]>;

/**
 * Reuses the list of drafts for a few seconds, because it is needed for most pages of the cms, and all previews. Drafts
 * which are saved by another server can therefore show up a bit later.
 *
 * Lists are not reused right after this server has changed a ref: github may still respond with the previous state for
 * a few seconds, which should not be kept even longer.
 */
export function withCachedRefsList<T extends ContentStorage>(
	storage: T,
	options: { ttl?: number; now?: () => number } = {},
): T {
	const { ttl = 5000, now = Date.now } = options;

	const lists = new Map<string, { refs: RefsList; expiresAt: number }>();
	let changedAt = Number.NEGATIVE_INFINITY;

	/** Also when it has failed, since it is not known whether github has applied the change. */
	async function change<TResult>(write: () => Promise<TResult>): Promise<TResult> {
		try {
			return await write();
		} finally {
			changedAt = now();
			lists.clear();
		}
	}

	return {
		...storage,

		commit: (params) => change(() => storage.commit(params)),
		createRef: (ref, revision) => change(() => storage.createRef(ref, revision)),
		deleteRef: (ref) => change(() => storage.deleteRef(ref)),

		listRefs(prefix) {
			const cached = lists.get(prefix);

			if (cached != null && cached.expiresAt > now()) {
				return cached.refs;
			}

			const refs = storage.listRefs(prefix);

			if (now() - changedAt < ttl) {
				return refs;
			}

			const entry = { refs, expiresAt: now() + ttl };

			lists.set(prefix, entry);

			refs.catch(() => {
				if (lists.get(prefix) === entry) {
					lists.delete(prefix);
				}
			});

			return refs;
		},
	};
}
