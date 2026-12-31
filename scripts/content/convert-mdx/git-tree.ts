import { execFileSync } from "node:child_process";

export function git(...args: Array<string>): Buffer {
	return execFileSync("git", args, { maxBuffer: 1024 ** 3, stdio: ["ignore", "pipe", "pipe"] });
}

/** Files in a git tree, which are read without checking it out. */
export interface GitTree {
	/** Identifies the content of a file. */
	hash: (path: string) => string | undefined;
	has: (path: string) => boolean;
	paths: () => Iterable<string>;
	read: (path: string) => Buffer;
}

export function createGitTree(ref: string): GitTree {
	const hashes = new Map<string, string>();

	for (const line of git("ls-tree", "-r", "-z", ref, "content", "public/assets").toString().split("\0")) {
		const [info, path] = line.split("\t", 2);

		if (info != null && path != null) {
			hashes.set(path, info.split(" ")[2]!);
		}
	}

	return {
		hash(path) {
			return hashes.get(path);
		},
		has(path) {
			return hashes.has(path);
		},
		paths() {
			return hashes.keys();
		},
		read(path) {
			return git("cat-file", "blob", hashes.get(path)!);
		},
	};
}
