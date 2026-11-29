import { seo } from './seo'

export const blogSeoFields = seo.fields.filter((field) => field.name !== 'openGraphImage')
