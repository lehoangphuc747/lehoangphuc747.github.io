// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import mdx from '@astrojs/mdx';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: cloudflare({
    imageService: 'passthrough', // shortcut: ảnh không resize dưới dev, chỉ passthrough; build production vẫn dùng Cloudflare Image
  }),
  integrations: [mdx()],
  build: {
    inlineStylesheets: 'auto',
  },
});
