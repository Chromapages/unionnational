import { defineQuery } from 'next-sanity'

export const BLOG_PUBLIC_POST_FILTER = `
  _type == "blogPost" && defined(slug.current) && slug.current != ""
  && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
`

const englishTitle = `coalesce(title.en, title)`
const englishExcerpt = `coalesce(excerpt.en, select(string(excerpt) == excerpt => excerpt))`
const englishBody = `coalesce(body.en, body)[_type == "block"]`

// An empty block or a legacy image is not a published text translation.
function hasArticleText(title: string, blocks: string) {
  return `(${title} match "*" && count((${blocks})[count(children[_type == "span" && text match "*"]) > 0]) > 0)`
}

export const BLOG_HAS_ENGLISH_CONTENT = hasArticleText(englishTitle, englishBody)
export const BLOG_HAS_SPANISH_TRANSLATION = hasArticleText(`title.es`, `body.es[_type == "block"]`)
export const BLOG_LOCALE_CONTENT_FILTER = `select($locale == "es" => ${BLOG_HAS_SPANISH_TRANSLATION}, ${BLOG_HAS_ENGLISH_CONTENT})`

const blogCategories = `
  categories[defined(@->_id)]->{
    "title": coalesce(title[$locale], title.en, title),
    "slug": slug.current
  }
`

const blogCardFields = `
  _id,
  "title": select($locale == "es" => title.es, ${englishTitle}),
  "slug": slug.current,
  "excerpt": select($locale == "es" => excerpt.es, ${englishExcerpt}),
  publishedAt,
  readingTime,
  isFeatured,
  ${blogCategories},
  author->{
    name,
    "role": coalesce(role[$locale], role.en, role)
  }
`

export const BLOG_SETTINGS_QUERY = defineQuery(`
  *[_type == "blogSettings"][0] {
    "heroTitle": coalesce(heroTitle[$locale], heroTitle.en, heroTitle),
    "heroSubtitle": coalesce(heroSubtitle[$locale], heroSubtitle.en, heroSubtitle),
    postsPerPage
  }
`)

// Fetch the full small catalog so archive search covers every page.
export const BLOG_POSTS_QUERY = defineQuery(`
  *[${BLOG_PUBLIC_POST_FILTER} && ${BLOG_LOCALE_CONTENT_FILTER}] | order(publishedAt desc) {
    ${blogCardFields}
  }
`)

export const BLOG_RECENT_POSTS_QUERY = defineQuery(`
  *[${BLOG_PUBLIC_POST_FILTER} && ${BLOG_LOCALE_CONTENT_FILTER} && isFeatured != true]
  | order(publishedAt desc)[0...12] {
    ${blogCardFields}
  }
`)

export const BLOG_POST_QUERY = defineQuery(`
  *[${BLOG_PUBLIC_POST_FILTER} && slug.current == $slug] {
    ...,
    "hasEnglishContent": ${BLOG_HAS_ENGLISH_CONTENT},
    "hasSpanishTranslation": ${BLOG_HAS_SPANISH_TRANSLATION}
  }[hasEnglishContent || ($locale == "es" && hasSpanishTranslation)][0] {
    _id,
    hasEnglishContent,
    hasSpanishTranslation,
    "slug": slug.current,
    ...select($locale == "es" && hasSpanishTranslation => {
      "title": title.es,
      "excerpt": excerpt.es,
      "body": body.es[_type == "block"]
    }, {
      "title": ${englishTitle},
      "excerpt": ${englishExcerpt},
      "body": ${englishBody}
    }),
    publishedAt,
    readingTime,
    ${blogCategories},
    author->{
      name,
      "role": coalesce(role[$locale], role.en, role),
      "description": coalesce(description[$locale], description.en, description),
      linkedinUrl
    },
    seo { noIndex }
  }
`)

export const FEATURED_POSTS_QUERY = defineQuery(`
  *[${BLOG_PUBLIC_POST_FILTER} && ${BLOG_LOCALE_CONTENT_FILTER} && isFeatured == true]
  | order(publishedAt desc)[0...3] {
    ${blogCardFields}
  }
`)

export const BLOG_CATEGORIES_QUERY = defineQuery(`
  *[_type == "blogCategory"] | order(displayOrder asc) {
    _id,
    "title": coalesce(title[$locale], title.en, title),
    "slug": slug.current,
    "description": coalesce(description[$locale], description.en, description)
  }
`)

export const RELATED_POSTS_QUERY = defineQuery(`
  *[${BLOG_PUBLIC_POST_FILTER} && ${BLOG_LOCALE_CONTENT_FILTER} && _id != $currentId
      && count((categories[]->slug.current)[@ in $categorySlugs]) > 0]
  | order(publishedAt desc)[0...3] {
    ${blogCardFields}
  }
`)
