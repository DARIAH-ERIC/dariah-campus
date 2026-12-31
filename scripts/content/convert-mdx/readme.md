# Convert pull requests with MDX files

Content was converted from MDX to JSON when Keystatic was replaced with `@acdh-oeaw/cms`. Pull requests from before that still
add, or change, MDX files, and files in `public/assets/content`. This script converts them, without having to check out their
branch.

To convert the branch of an open pull request, and keep the pull request:

```sh
git fetch origin
# Only shows what would be converted, and what would go wrong.
pnpm run content:convert-mdx origin/content/my-branch --dry-run

git switch --create converted/my-branch origin/main
pnpm run content:convert-mdx origin/content/my-branch
pnpm run lint:content:check
pnpm run lint:links:check

git add content public/assets
git commit --message "content: convert to json"
# Keeps the converted files, but adds the history of the pull request, so that it can be pushed without force.
git merge --strategy ours origin/content/my-branch
git push origin HEAD:content/my-branch
```

The changes of the branch are applied to entries which were changed on `main` in the meantime. Conflicts are marked in the
JSON file, and have to be resolved before the content can be built.

What the script cannot convert is reported, and has to be corrected by hand, either in the MDX file before, or in the JSON
file after converting it. The files are also written when there are errors. For example:

- H5P content, which the website does not support.
- Content in places where the CMS does not allow it, e.g. a callout in the caption of a figure.
- Changes to anything but content.

This folder, the script `content:convert-mdx`, and the dependencies `@sindresorhus/slugify`, `remark`, `remark-mdx`, and `yaml`,
can be removed once there are no more pull requests with MDX files.
