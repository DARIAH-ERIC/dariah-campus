# DARIAH-Campus

DARIAH-Campus (D-C) is a combined discovery layer and hosting platform for all learning resources
associated with DARIAH-EU. As a discovery layer, D-C links to existing, externally hosted, resources
(such as #dariahTeach, PARTHENOS etc.); and as a hosting platform, D-C offers a flexible framework
for developing and sharing web-based training materials, as well as capturing face-to-face events.

D-C materials are hosted and version-controlled in this GitHub repository and will be delivered to
the user as a Next.js-based overlay website.

Authors and contributors will be provided with comprehensive author guidelines on how to port
existing or create new content for D-C in Markdown, a lightweight markup language with plain text
formatting syntax. The overarching aim of D-C is to improve the openness, discoverability,
usability, and long-term sustainability of training resources, and to achieve best practice in the
production and management of open educational resources in the DARIAH ecosystem.

_Co-funded by the Horizon 2020 innovation and research programme of the European Union under grants
no. 731081 and 823782._

## View content

Visit the website at <https://campus.dariah.eu>.

## Contribute content

Follow the contributing guidelines at
<https://campus.dariah.eu/documentation/proposing-a-contribution>.

## Content management

Content is edited at <https://campus.dariah.eu/admin>, with
[`@acdh-oeaw/cms`](https://github.com/acdh-oeaw/cms). It is stored in this repository: entries as
JSON in `content/en/`, and files in `content/media/`. What can be edited is described in
`lib/cms/config.ts`, and content widgets in `lib/cms/rich-text.ts`.

- Drafts are saved to branches which start with `cms/drafts/`, and can be previewed on the website.
- Publishing commits to the `main` branch, which deploys the website.
- Access is managed in the repository: users with the `maintain` or `admin` role can publish, users
  with the `write` role can save drafts and ask for a review.

In local development, the cms reads and writes the working directory, and anyone can sign in. In
production, set `CMS_STORAGE="github"`, and the credentials described in `.env.local.example`.
