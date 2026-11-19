// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import mdx from '@astrojs/mdx';

// GH Pages build: static output; /api/store chỉ còn sống ở local.
const ghPages = process.env.BUILD_TARGET === 'gh-pages';

// https://astro.build/config
export default defineConfig({
  output: ghPages ? 'static' : 'server',
  adapter: cloudflare({
    imageService: 'passthrough', // shortcut: ảnh không resize dưới dev, chỉ passthrough; build production vẫn dùng Cloudflare Image
  }),
  integrations: [mdx()],
  build: {
    inlineStylesheets: 'auto',
  },
});
