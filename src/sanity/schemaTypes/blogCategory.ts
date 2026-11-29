import { defineType, defineField } from 'sanity'
import { Tag } from 'lucide-react'
import { blogSeoFields } from './blogSeoFields'

export const blogCategory = defineType({
    name: 'blogCategory',
    title: 'Blog Categories',
    type: 'document',
    icon: Tag,
    groups: [
        { name: 'content', title: 'Content' },
        { name: 'seo', title: 'SEO' },
    ],
    fields: [
        defineField({
            name: 'title',
            title: 'Title',
            type: 'localizedString',
            group: 'content',
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'slug',
            title: 'Slug',
            type: 'slug',
            group: 'content',
            options: {
                source: 'title.en',
                maxLength: 96,
            },
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'description',
            title: 'Description',
            type: 'localizedText',
            group: 'content',
        }),
        defineField({
            name: 'displayOrder',
            title: 'Display Order',
            type: 'number',
            group: 'content',
            initialValue: 0,
        }),
        defineField({
            name: 'seo',
            title: 'SEO Overrides',
            type: 'object',
            fields: blogSeoFields,
            group: 'seo',
        }),
    ],
    preview: {
        select: {
            title: 'title.en',
            subtitle: 'slug.current',
        },
    },
})
