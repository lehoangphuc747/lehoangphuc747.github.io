import { defineCollection, z, reference } from 'astro:content';

const articles = defineCollection({
    type: 'content',
    schema: ({ image }) => z.object({
        title: z.string(),
        date: z.date(),
        author: z.string(),
        source: z.string().optional(),
        cover: image().optional(),
        description: z.string(),
        tags: z.array(z.string()),
    }),
});

const books = defineCollection({
    type: 'content',
    schema: ({ image }) => z.object({
        title: z.string(),
        author: z.string(),
        cover: image(),
        description: z.string(),
        totalChapters: z.number().default(0),
    }),
});

const chapters = defineCollection({
    type: 'content',
    schema: z.object({
        title: z.string(),
        bookId: reference('sach'),
        part: z.string().optional(),
        order: z.number(),
    }),
});

const media = defineCollection({
    type: 'content',
    schema: ({ image }) => z.object({
        title: z.string(),
        type: z.enum(['youtube', 'custom-video']).default('youtube'),
        url: z.string(),
        author: z.string(),
        cover: image().optional(),
        description: z.string().optional(),
    }),
});

export const collections = {
    'bai-viet': articles,
    'sach': books,
    'chuong': chapters,
    'media': media,
};
