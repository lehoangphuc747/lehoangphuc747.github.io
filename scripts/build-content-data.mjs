import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const CONTENT_DIR = path.resolve("src/content");
const ASSETS_DIR = path.resolve("src/assets");
const PUBLIC_DIR = path.resolve("public");
const IMAGES_DIR = path.join(PUBLIC_DIR, "images");
const OUTPUT_FILE = path.join(PUBLIC_DIR, "content-data.json");

function getSlugFromFile(filePath) {
  return path.basename(filePath, path.extname(filePath));
}

function resolveCoverPath(coverRaw, slug, collectionType) {
  if (!coverRaw) return null;

  // Handle @/assets/... paths
  if (coverRaw.startsWith("@/")) {
    const relativePath = coverRaw.replace("@/", "");
    const fullPath = path.resolve(relativePath);
    if (fs.existsSync(fullPath)) {
      const ext = path.extname(fullPath);
      const destName = `${collectionType}-${slug}${ext}`;
      return `/images/${destName}`;
    }
    return null;
  }

  // Handle relative paths like ../../assets/bai-viet/image.jpg
  if (coverRaw.startsWith("..") || coverRaw.startsWith("./")) {
    // Try to find the image in src/assets
    const possibleDirs = [
      path.join(ASSETS_DIR, "bai-viet"),
      path.join(ASSETS_DIR, "books"),
      path.join(ASSETS_DIR, "media"),
      ASSETS_DIR,
    ];

    for (const dir of possibleDirs) {
      const ext = path.extname(coverRaw);
      const baseName = path.basename(coverRaw, ext);
      const candidate = path.join(dir, `${baseName}${ext}`);
      if (fs.existsSync(candidate)) {
        const destName = `${collectionType}-${slug}${ext}`;
        return `/images/${destName}`;
      }
    }
    return null;
  }

  // If it's already a URL or absolute path
  if (coverRaw.startsWith("/") || coverRaw.startsWith("http")) {
    return coverRaw;
  }

  return null;
}

function copyImage(sourcePath, destPath) {
  const destDir = path.dirname(destPath);
  fs.mkdirSync(destDir, { recursive: true });
  fs.copyFileSync(sourcePath, destPath);
}

function findImageFile(coverRaw) {
  if (!coverRaw) return null;

  // Handle @/assets/... paths
  if (coverRaw.startsWith("@/")) {
    const relativePath = coverRaw.replace("@/", "src/");
    const fullPath = path.resolve(relativePath);
    if (fs.existsSync(fullPath)) return fullPath;
  }

  // Handle relative paths
  if (coverRaw.startsWith("..") || coverRaw.startsWith("./")) {
    const possibleDirs = [
      path.join(ASSETS_DIR, "bai-viet"),
      path.join(ASSETS_DIR, "books"),
      path.join(ASSETS_DIR, "media"),
      ASSETS_DIR,
    ];

    for (const dir of possibleDirs) {
      const ext = path.extname(coverRaw);
      const baseName = path.basename(coverRaw, ext);
      for (const tryExt of [ext, ".jpg", ".webp", ".png", ".svg"]) {
        const candidate = path.join(dir, `${baseName}${tryExt}`);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }

  return null;
}

function buildContentData() {
  const items = [];
  let imageCount = 0;

  // Articles (bai-viet)
  const articlesDir = path.join(CONTENT_DIR, "bai-viet");
  if (fs.existsSync(articlesDir)) {
    const files = fs.readdirSync(articlesDir).filter((f) => f.endsWith(".md") || f.endsWith(".mdx"));
    for (const file of files) {
      const content = fs.readFileSync(path.join(articlesDir, file), "utf-8");
      const { data } = matter(content);
      const slug = getSlugFromFile(file);

      let coverUrl = null;
      if (data.cover) {
        const imgFile = findImageFile(data.cover);
        if (imgFile) {
          const ext = path.extname(imgFile);
          const destName = `bai-viet-${slug}${ext}`;
          copyImage(imgFile, path.join(IMAGES_DIR, destName));
          coverUrl = `/images/${destName}`;
          imageCount++;
        }
      }

      items.push({
        slug,
        title: data.title || slug,
        description: data.description || "",
        cover: coverUrl,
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

      let coverUrl = null;
      if (data.cover) {
        const imgFile = findImageFile(data.cover);
        if (imgFile) {
          const ext = path.extname(imgFile);
          const destName = `sach-${slug}${ext}`;
          copyImage(imgFile, path.join(IMAGES_DIR, destName));
          coverUrl = `/images/${destName}`;
          imageCount++;
        }
      }

      items.push({
        slug,
        title: data.title || slug,
        description: data.description || "",
        cover: coverUrl,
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

      let coverUrl = null;
      if (data.url) {
        const match = data.url.match(
          /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/
        );
        if (match && match[2].length === 11) {
          coverUrl = `https://img.youtube.com/vi/${match[2]}/maxresdefault.jpg`;
        }
      }

      items.push({
        slug,
        title: data.title || slug,
        description: data.description || "",
        cover: coverUrl,
        date: null,
        tags: [],
        author: data.author || "",
        type: "media",
        url: `/media/${slug}`,
      });
    }
  }

  // Sort by date (newest first)
  items.sort((a, b) => {
    if (a.date && b.date) return new Date(b.date).getTime() - new Date(a.date).getTime();
    if (a.date) return -1;
    if (b.date) return 1;
    return 0;
  });

  return { items, imageCount };
}

// Clean old images
if (fs.existsSync(IMAGES_DIR)) {
  fs.rmSync(IMAGES_DIR, { recursive: true });
}

const { items, imageCount } = buildContentData();
fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
fs.writeFileSync(OUTPUT_FILE, JSON.stringify(items, null, 2));
console.log(`✅ Content data built: ${items.length} items, ${imageCount} images → ${OUTPUT_FILE}`);
