export interface CollectionClient<T extends { id: string }> {
	ids: () => Promise<Array<string>>;
	all: () => Promise<Array<T>>;
	byId: () => Promise<Map<string, T>>;
	get: (id: T["id"]) => Promise<T | null>;
}

export interface SingletonClient<T> {
	get: () => Promise<T>;
}

export interface Client {
	// oxlint-disable-next-line @typescript-eslint/no-explicit-any
	collections: Record<string, CollectionClient<any>>;
	// oxlint-disable-next-line @typescript-eslint/no-explicit-any
	singletons: Record<string, SingletonClient<any>>;
}
