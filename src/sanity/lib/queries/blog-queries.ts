import { defineQuery } from 'next-sanity'

export const BLOG_SETTINGS_QUERY = defineQuery(`
  *[_type == "blogSettings"][0] {
    "heroTitle": coalesce(heroTitle[$locale], heroTitle.en, heroTitle),
    "heroSubtitle": coalesce(heroSubtitle[$locale], heroSubtitle.en, heroSubtitle),
    postsPerPage
  }
`)

// shortcut: fetch the current small catalog in full, add crawlable pagination as the archive grows.
export const BLOG_POSTS_QUERY = defineQuery(`
  *[_type == "blogPost"] | order(publishedAt desc) {
    _id,
    "title": coalesce(title[$locale], title.en, title),
    "slug": slug.current,
    "excerpt": coalesce(excerpt[$locale], excerpt.en, excerpt),
    publishedAt,
    readingTime,
    isFeatured,
    categories[defined(@->_id)]->{
      "title": coalesce(title[$locale], title.en, title),
      "slug": slug.current
    },
    author->{
      name,
      "role": coalesce(role[$locale], role.en, role)
    }
  }
`)

export const BLOG_RECENT_POSTS_QUERY = defineQuery(`
  *[_type == "blogPost" && isFeatured != true] | order(publishedAt desc) [0...$limit] {
    _id,
    "title": coalesce(title[$locale], title.en, title),
    "slug": slug.current,
    "excerpt": coalesce(excerpt[$locale], excerpt.en, excerpt),
    publishedAt,
    readingTime,
    isFeatured,
    categories[defined(@->_id)]->{
      "title": coalesce(title[$locale], title.en, title),
      "slug": slug.current
    },
    author->{
      name,
      "role": coalesce(role[$locale], role.en, role)
    }
  }
`)

export const BLOG_POST_QUERY = defineQuery(`
  *[_type == "blogPost" && slug.current == $slug][0] {
    _id,
    "hasSpanishTranslation": select(defined(title.es) && title.es != "" && count(body.es[_type == "block"]) > 0 => true, false),
    "title": select(defined(title[$locale]) && title[$locale] != "" => title[$locale], defined(title.en) && title.en != "" => title.en, title),
    "slug": slug.current,
    "excerpt": select(defined(excerpt[$locale]) && excerpt[$locale] != "" => excerpt[$locale], defined(excerpt.en) && excerpt.en != "" => excerpt.en, excerpt),
    "body": select(count(body[$locale][_type == "block"]) > 0 => body[$locale], count(body.en[_type == "block"]) > 0 => body.en, body)[_type == "block"],
    publishedAt,
    readingTime,
    categories[defined(@->_id)]->{
      "title": coalesce(title[$locale], title.en, title),
      "slug": slug.current
    },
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
  *[_type == "blogPost" && isFeatured == true] | order(publishedAt desc) [0...3] {
    _id,
    "title": coalesce(title[$locale], title.en, title),
    "slug": slug.current,
    "excerpt": coalesce(excerpt[$locale], excerpt.en, excerpt),
    publishedAt,
    readingTime,
    isFeatured,
    categories[defined(@->_id)]->{
      "title": coalesce(title[$locale], title.en, title),
      "slug": slug.current
    },
    author->{ name }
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
  *[_type == "blogPost" && _id != $currentId && count((categories[]->slug.current)[@ in $categorySlugs]) > 0] | order(publishedAt desc) [0...3] {
    _id,
    "title": coalesce(title[$locale], title.en, title),
    "slug": slug.current,
    publishedAt,
    author->{
      name
    }
  }
`)
