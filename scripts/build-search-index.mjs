import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const CONTENT_DIR = path.resolve("src/content");
const OUTPUT_FILE = path.resolve("public/search-index.json");

function getSlugFromFile(filePath) {
  return path.basename(filePath, path.extname(filePath));
}

function buildIndex() {
  const items = [];

  // Articles (bai-viet)
  const articlesDir = path.join(CONTENT_DIR, "bai-viet");
  if (fs.existsSync(articlesDir)) {
    const files = fs.readdirSync(articlesDir).filter((f) => f.endsWith(".md") || f.endsWith(".mdx"));
    for (const file of files) {
      const content = fs.readFileSync(path.join(articlesDir, file), "utf-8");
      const { data } = matter(content);
      const slug = getSlugFromFile(file);
      items.push({
        slug,
        title: data.title || slug,
        description: data.description || "",
        cover: data.cover || null,
        date: data.date ? new Date(data.date).toISOString().split("T")[0] : null,
        tags: data.tags || [],
        author: data.author || "",
        type: "article",
        url: `/bai-viet/${slug}`,
      });
    }
  }

  // Books (sach)
  const booksDir = path.join(CONTENT_DIR, "sach");
  if (fs.existsSync(booksDir)) {
    const files = fs.readdirSync(booksDir).filter((f) => f.endsWith(".md") || f.endsWith(".mdx"));
    for (const file of files) {
      const content = fs.readFileSync(path.join(booksDir, file), "utf-8");
      const { data } = matter(content);
      const slug = getSlugFromFile(file);
      items.push({
        slug,
        title: data.title || slug,
        description: data.description || "",
        cover: data.cover || null,
        date: null,
        tags: [],
        author: data.author || "",
        type: "book",
        url: `/sach/${slug}`,
      });
    }
  }

  // Media
  const mediaDir = path.join(CONTENT_DIR, "media");
  if (fs.existsSync(mediaDir)) {
    const files = fs.readdirSync(mediaDir).filter((f) => f.endsWith(".md") || f.endsWith(".mdx"));
    for (const file of files) {
      const content = fs.readFileSync(path.join(mediaDir, file), "utf-8");
      const { data } = matter(content);
      const slug = getSlugFromFile(file);

      let cover = null;
      if (data.url) {
        const match = data.url.match(
          /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/
        );
        if (match && match[2].length === 11) {
          cover = `https://img.youtube.com/vi/${match[2]}/maxresdefault.jpg`;
        }
      }

      items.push({
        slug,
        title: data.title || slug,
        description: data.description || "",
        cover,
        date: null,
        tags: [],
        author: data.author || "",
        type: "media",
        url: `/media/${slug}`,
      });
    }
  }

  items.sort((a, b) => {
    if (a.date && b.date) return new Date(b.date).getTime() - new Date(a.date).getTime();
    if (a.date) return -1;
    if (b.date) return 1;
    return 0;
  });

  return items;
}

const index = buildIndex();
fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
fs.writeFileSync(OUTPUT_FILE, JSON.stringify(index, null, 2));
console.log(`✅ Search index built: ${index.length} items → ${OUTPUT_FILE}`);
