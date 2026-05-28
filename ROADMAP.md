# 🗺️ Roadmap: Phúc Phật Pháp — Lộ Trình Phát Triển

> **Cập nhật:** 29/05/2026
> **Phiên bản hiện tại:** v0.0.1
> **Tính năng cần làm:** 11

---

## 📊 Tổng Quan Kiến Trúc

### Database hiện tại
```
D1 Tables (phucphatphap_auth):
  ├── user            — Tài khoản người dùng
  ├── session         — Phiên đăng nhập (7 ngày)
  ├── account         — OAuth / Email-Password
  ├── verification    — Xác thực email
  └── reading_progress — Tiến trình đọc (userId, slug, percent)
```

### Database cần thêm
```
Phase 1:
  └── bookmarks       — Đánh dấu / Đọc sau / Yêu thích

Phase 3:
  └── reading_goals   — Mục tiêu đọc hàng tuần
```

### Pages hiện tại
```
/                     — Trang chủ (SSG)
/bai-viet             — Danh sách bài viết (SSG)
/bai-viet/[slug]      — Chi tiết bài viết (SSG) + progress bar
/sach                 — Danh sách sách (SSG)
/sach/[slug]          — Chi tiết sách + danh sách chương (SSG) + progress bar
/chuong/[slug]        — Đọc chương (SSG) + progress bar
/media                — Danh sách pháp thoại (SSG)
/media/[slug]         — Chi tiết pháp thoại (SSG) + progress bar
/dang-nhap            — Đăng nhập (SSR)
/ho-so                — Hồ sơ cá nhân (SSR)
```

### Pages cần thêm
```
Phase 2: /tim-kiem    — Tìm kiếm (client-side)
Phase 3: /dashboard   — Dashboard đọc
Phase 3: /muc-tieu    — Mục tiêu đọc
Phase 3: /doc-sau     — Đọc sau
Phase 3: /yeu-thich   — Yêu thích
Phase 3: /sach-dang-doc — Sách đang đọc
```

---

## 🔧 Phase 1: Bookmark, Đọc Sau, Yêu Thích, Lịch Sử Đọc

> **Thời gian ước tính:** 2-3 giờ
> **Phụ thuộc:** Không
> **Output:** 1 D1 table mới, 1 API route, 1 component mới

### Mục tiêu
Tạo hệ thống đánh dấu nội dung cho phép người dùng lưu bài viết/sách/pháp thoại vào 3 danh sách:
- **Đọc sau** (Read Later) — Đánh dấu để đọc lúc khác
- **Yêu thích** (Favorite) — Đánh dấu bài hay
- **Đánh dấu** (Bookmark) — Đánh dấu quan trọng

### Bước 1.1: Tạo D1 table `bookmarks`

**File:** `src/lib/schema.ts`

```typescript
export const bookmarks = sqliteTable("bookmarks", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  type: text("type").notNull(), // 'bookmark' | 'read-later' | 'favorite'
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
```

**Tạo bảng D1:**
```bash
wrangler d1 execute phucphatphap-auth --command "
CREATE TABLE IF NOT EXISTS bookmarks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmarks_user_slug_type
ON bookmarks(user_id, slug, type);
"
```

### Bước 1.2: Tạo API Route

**File mới:** `src/pages/api/bookmarks.ts`

| Method | Endpoint | Body | Mô tả |
|--------|----------|------|-------|
| GET | `/api/bookmarks?type=read-later` | - | Lấy danh sách bookmarks của user |
| GET | `/api/bookmarks/check?slug=xxx&type=read-later` | - | Kiểm tra đã bookmark chưa |
| POST | `/api/bookmarks` | `{ slug, type }` | Thêm bookmark |
| DELETE | `/api/bookmarks` | `{ slug, type }` | Xóa bookmark |

**Logic:**
```
GET /api/bookmarks?type=xxx
  → Lấy userId từ session
  → SELECT * FROM bookmarks WHERE user_id = ? AND type = ?
  → Trả về danh sách

POST /api/bookmarks
  → Lấy userId từ session
  → INSERT INTO bookmarks (id, user_id, slug, type, created_at)
  → RETURN { success: true }

DELETE /api/bookmarks
  → Lấy userId từ session
  → DELETE FROM bookmarks WHERE user_id = ? AND slug = ? AND type = ?
  → RETURN { success: true }
```

### Bước 1.3: Tạo Component `BookmarkButton`

**File mới:** `src/components/common/BookmarkButton.astro`

```
Props:
  slug: string       — Slug của nội dung
  type: 'bookmark' | 'read-later' | 'favorite'
  label: string      — Text hiển thị (vd: "Đọc sau")
  icon: string       — SVG icon hoặc emoji

Behavior:
  1. On load → GET /api/bookmarks/check?slug=X&type=Y
  2. Nếu đã bookmark → hiển thị active state
  3. Click → POST hoặc DELETE toggle
  4. Cập nhật UI (icon filled/outline, text)
```

### Bước 1.4: Thêm vào các trang chi tiết

**Sửa các file:**
- `src/pages/bai-viet/[...slug].astro` — Thêm BookmarkButton (đọc sau + yêu thích)
- `src/pages/sach/[...slug].astro` — Thêm BookmarkButton
- `src/pages/media/[...slug].astro` — Thêm BookmarkButton
- `src/pages/chuong/[...slug].astro` — Thêm BookmarkButton

### Bước 1.5: Tạo trang "Đọc Sau" và "Yêu Thích"

**File mới:** `src/pages/doc-sau.astro`
- SSR (prerender = false)
- Fetch `/api/bookmarks?type=read-later`
- Hiển thị danh sách bài đã lưu
- Mỗi item: title, description, link, nút xóa

**File mới:** `src/pages/yeu-thich.astro`
- SSR (prerender = false)
- Fetch `/api/bookmarks?type=favorite`
- Hiển thị danh sách yêu thích

### Bước 1.6: Cập nhật Header

**Sửa:** `src/components/common/Header.astro`
- Thêm icon 🔖 (Đọc sau) vào navbar khi đã đăng nhập
- Link đến `/doc-sau`

### Kiểm tra Phase 1
- [ ] Đăng nhập → mở bài viết → bấm "Đọc sau" → hiện active
- [ ] Mở trang `/doc-sau` → thấy bài vừa lưu
- [ ] Bấm "Yêu thích" trên 1 bài → mở `/yeu-thich` → thấy bài đó
- [ ] Bấm lại để xóa → biến mất khỏi danh sách
- [ ] Chưa đăng nhập → không thấy nút bookmark

---

## 🔍 Phase 2: Tìm Kiếm

> **Thời gian ước tính:** 1-2 giờ
> **Phụ thuộc:** Không
> **Output:** SearchModal component, search index JSON

### Mục tiêu
Tìm kiếm toàn bộ nội dung (bài viết, sách, pháp thoại) bằng modal overlay.

### Bước 2.1: Tạo Search Index

**File mới:** `src/lib/search-index.ts`

```typescript
// Tạo tại build time, export ra JSON
interface SearchItem {
  slug: string;
  title: string;
  description: string;
  tags: string[];
  type: 'article' | 'book' | 'media';
  url: string;
}
```

**Logic:** Fetch tất cả collections → map thành SearchItem[] → export JSON

### Bước 2.2: Tạo SearchModal Component

**File mới:** `src/components/common/SearchModal.astro`

```
UI:
  ┌─────────────────────────────────────┐
  │ 🔍 Tìm kiếm...                     │
  ├─────────────────────────────────────┤
  │ Kết quả:                            │
  │  [Bài Viết] Lấy Giới Làm Gốc      │
  │  [Sách]     Bát Nhã Ba La Mật      │
  │  [Pháp Thoại] Pháp Thoại Về...     │
  └─────────────────────────────────────┘

Behavior:
  1. Ctrl+K hoặc click icon 🔍 → mở modal
  2. Type → debounce 300ms → filter search index
  3. Hiển thị kết quả theo loại (Bài Viết / Sách / Pháp Thoại)
  4. Click → navigate đến trang
  5. Escape hoặc click ngoài → đóng modal
```

### Bước 2.3: Thêm nút tìm kiếm vào Header

**Sửa:** `src/components/common/Header.astro`
- Thêm icon 🔍 trong navbar
- Click → mở SearchModal
- Thêm keyboard shortcut Ctrl+K

### Bước 2.4: CSS & Animation

```
- Modal backdrop: rgba(0,0,0,0.5) + blur
- Modal content: max-width 600px, centered
- Input: full width, large font
- Results: list items, hover highlight
- Animation: fade-in + slide-down
```

### Kiểm tra Phase 2
- [ ] Click icon 🔍 → modal hiện
- [ ] Gõ "giới luật" → hiện bài viết có tag "Giới Luật"
- [ ] Gõ "Bát Nhã" → hiện sách "Bát Nhã Ba La Mật"
- [ ] Click kết quả → chuyển trang
- [ ] Ctrl+K → mở modal từ bất kỳ đâu
- [ ] Escape → đóng modal

---

## 📊 Phase 3: Dashboard, Mục Tiêu, Sách Đang Đọc

> **Thời gian ước tính:** 3-4 giờ
> **Phụ thuộc:** Phase 1 (bookmarks)
> **Output:** 4 pages mới, 1 D1 table mới

### Mục tiêu
Tạo trang tổng quan cho người dùng cá nhân, theo dõi tiến trình đọc.

### Bước 3.1: Tạo D1 table `reading_goals`

**File:** `src/lib/schema.ts`

```typescript
export const readingGoals = sqliteTable("reading_goals", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  week: text("week").notNull(),     // '2026-W22'
  target: integer("target").notNull().default(5),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
```

### Bước 3.2: Tạo API cho Goals

**File mới:** `src/pages/api/goals.ts`

| Method | Endpoint | Body | Mô tả |
|--------|----------|------|-------|
| GET | `/api/goals?week=2026-W22` | - | Lấy mục tiêu tuần |
| POST | `/api/goals` | `{ week, target }` | Đặt mục tiêu |

### Bước 3.3: Tạo trang Dashboard

**File mới:** `src/pages/dashboard.astro`

```
Layout:
┌─────────────────────────────────────────────────┐
│  📊 Dashboard Đọc                               │
├─────────────────────────────────────────────────┤
│                                                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │ 12       │ │ 3        │ │ 75%      │        │
│  │ Bài Đọc  │ │ Sách     │ │ Tuần này │        │
│  └──────────┘ └──────────┘ └──────────┘        │
│                                                  │
│  📅 Lịch sử đọc gần đây                         │
│  ├── 28/05: "Bùa Lỗ Bàng..." (100%)            │
│  ├── 28/05: "Ma Gõ Vào Ngón Tay..." (26%)      │
│  └── 27/05: "Lấy Giới Làm Gốc" (100%)          │
│                                                  │
│  📚 Sách đang đọc                               │
│  ├── Bát Nhã Ba La Mật ──────── 45%            │
│  └── Pháp Sư Họ Trần ────────── 20%            │
│                                                  │
│  🎯 Mục tiêu tuần: 3/5 bài                     │
│  [████████░░] 60%                               │
│                                                  │
└─────────────────────────────────────────────────┘
```

**Data sources:**
- Tổng bài đọc: `SELECT COUNT(*) FROM reading_progress WHERE percent = 100`
- Lịch sử: `SELECT * FROM reading_progress ORDER BY updated_at DESC LIMIT 10`
- Sách đang đọc: Query chapter progress + aggregate
- Mục tiêu: `reading_goals` table

### Bước 3.4: Tạo trang Mục Tiêu

**File mới:** `src/pages/muc-tieu.astro`

```
UI:
  ┌─────────────────────────────────────┐
  │  🎯 Mục Tiêu Đọc Tuần Này          │
  │                                     │
  │  Tuần: 26/05 - 01/06/2026          │
  │                                     │
  │  Mục tiêu: [5] bài/tuần           │
  │                                     │
  │  Đã đọc: 3 bài                     │
  │  [████████████░░░░] 60%            │
  │                                     │
  │  Còn lại: 2 bài                    │
  │                                     │
  │  [Đặt mục tiêu mới]               │
  └─────────────────────────────────────┘
```

### Bước 3.5: Tạo trang Sách Đang Đọc

**File mới:** `src/pages/sach-dang-doc.astro`

```
UI:
  ┌─────────────────────────────────────┐
  │  📚 Sách Đang Đọc                  │
  │                                     │
  │  ┌─────────┐ Bát Nhã Ba La Mật    │
  │  │  [img]  │ Tác giả: Thích...    │
  │  └─────────┘ Đã đọc: 45%          │
  │               [████████░░░░]       │
  │               Chương 2/5           │
  │                                     │
  │  ┌─────────┐ Pháp Sư Họ Trần      │
  │  │  [img]  │ Tác giả: Thích...    │
  │  └─────────┘ Đã đọc: 20%          │
  │               [████░░░░░░░░]       │
  │               Chương 1/8           │
  └─────────────────────────────────────┘
```

### Bước 3.6: Cập nhật Header

**Sửa:** `src/components/common/Header.astro`
- Thêm dropdown menu cho user (Dashboard / Đọc Sau / Yêu Thích / Mục Tiêu)

### Kiểm tra Phase 3
- [ ] Mở `/dashboard` → thấy thống kê tổng quan
- [ ] Mở `/muc-tieu` → đặt mục tiêu 5 bài/tuần
- [ ] Đọc thêm 2 bài → quay lại `/muc-tieu` → thấy cập nhật
- [ ] Mở `/sach-dang-doc` → thấy sách + % chương
- [ ] Tất cả trang yêu cầu đăng nhập → redirect nếu chưa login

---

## 🎨 Phase 4: Dark Mode, Mobile, Share

> **Thời gian ước tính:** 1-2 giờ
> **Phụ thuộc:** Không
> **Output:** Component mới, CSS updates

### Mục tiêu
Tối ưu trải nghiệm người dùng trên mobile, thêm dark mode thủ công, chia sẻ mạng xã hội.

### Bước 4.1: Dark Mode Toggle

**File mới:** `src/components/common/DarkModeToggle.astro`

```
Behavior:
  1. Check localStorage('theme') → 'dark' | 'light' | 'auto'
  2. Default: auto (theo OS preference)
  3. Click toggle → cycle: auto → dark → light → auto
  4. Apply class 'dark' to <html>
  5. Save to localStorage

UI:
  - Nút 🌙/☀️/💻 trong Header
  - Tooltip: "Chế độ tối" / "Chế độ sáng" / "Tự động"
```

**CSS:** Thêm `html.dark` overrides vào `global.css`
```css
html.dark {
  --color-bg: #1A1816;
  --color-bg-alt: #242220;
  --color-bg-card: #2A2826;
  --color-text: #F5F3EF;
  --color-text-light: #A8A4A0;
  --color-text-muted: #7A7672;
  --color-border: #3D3B38;
  --color-border-light: #333130;
}
```

### Bước 4.2: Tốiưu Mobile

**Sửa:** Các file CSS hiện tại
- Kiểm tra responsive breakpoints
- Đảm bảo touch targets ≥ 44px
- Kiểm tra spacing trên mobile
- Đảm bảo hamburger menu hoạt động đúng

### Bước 4.3: Share Button

**File mới:** `src/components/common/ShareButton.astro`

```
Props:
  title: string
  url: string

UI:
  ┌──────────────────────┐
  │ 🔗 Chia sẻ           │
  ├──────────────────────┤
  │ Facebook              │
  │ Zalo                  │
  │ Copy link             │
  └──────────────────────┘

Behavior:
  - Facebook: window.open('https://www.facebook.com/sharer/sharer.php?u=...')
  - Zalo: window.open('https://zalo.me/share?url=...')
  - Copy: navigator.clipboard.writeText(url)
```

### Kiểm tra Phase 4
- [ ] Click 🌙 → chuyển sang dark mode
- [ ] Click ☀️ → chuyển sang light mode
- [ ] Reload → giữ nguyên chế độ đã chọn
- [ ] Mobile: hamburger menu mở/đóng mượt
- [ ] Mobile: touch target đủ lớn
- [ ] Click "Share" → hiện dropdown
- [ ] Click "Copy link" → hiện "Đã copy!"

---

## 📱 Phase 5: PWA / Offline

> **Thời gian ước tính:** 1-2 giờ
> **Phụ thuộc:** Phase 4 (dark mode)
> **Output:** Service Worker, Manifest

### Mục tiêu
Cho phép đọc offline trên điện thoại, cài đặt như app.

### Bước 5.1: Tạo Web Manifest

**File mới:** `public/manifest.json`

```json
{
  "name": "Phúc Phật Pháp",
  "short_name": "Phật Pháp",
  "description": "Lưu trữ tài liệu tu học cá nhân",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#FAF8F3",
  "theme_color": "#D4A017",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

### Bước 5.2: Tạo Service Worker

**File mới:** `public/sw.js`

```
Strategy: Cache-First cho static assets, Network-First cho pages

Cache:
  - Static: CSS, JS, images, fonts
  - Pages: homepage, article listing
  - Offline fallback: trang "Không có kết nối"

Events:
  - install: cache static assets
  - activate: cleanup old caches
  - fetch: serve from cache or network
```

### Bước 5.3: Đăng ký Service Worker

**Sửa:** `src/layouts/BaseLayout.astro`

```html
<head>
  <link rel="manifest" href="/manifest.json">
  <meta name="theme-color" content="#D4A017">
</head>
<script>
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js');
  }
</script>
```

### Kiểm tra Phase 5
- [ ] Mở DevTools → Application → Manifest → thấy thông tin app
- [ ] Mở DevTools → Application → Service Worker → active
- [ ] Tắt WiFi → reload trang → thấy nội dung cached
- [ ] Điện thoại: Cài đặt → "Thêm vào màn hình chính"

---

## 📋 Checklist Tổng Hợp

### Phase 1: Bookmark, Đọc Sau, Yêu Thích
- [ ] Tạo D1 table `bookmarks`
- [ ] Tạo API `/api/bookmarks`
- [ ] Tạo component `BookmarkButton`
- [ ] Thêm vào trang chi tiết bài viết
- [ ] Thêm vào trang chi tiết sách
- [ ] Thêm vào trang chi tiết pháp thoại
- [ ] Thêm vào trang chương
- [ ] Tạo trang `/doc-sau`
- [ ] Tạo trang `/yeu-thich`
- [ ] Cập nhật Header

### Phase 2: Tìm Kiếm
- [ ] Tạo search index
- [ ] Tạo SearchModal component
- [ ] Thêm nút 🔍 vào Header
- [ ] Thêm keyboard shortcut Ctrl+K
- [ ] CSS & Animation

### Phase 3: Dashboard & Mục Tiêu
- [ ] Tạo D1 table `reading_goals`
- [ ] Tạo API `/api/goals`
- [ ] Tạo trang `/dashboard`
- [ ] Tạo trang `/muc-tieu`
- [ ] Tạo trang `/sach-dang-doc`
- [ ] Cập nhật Header dropdown

### Phase 4: UI/UX
- [ ] Tạo DarkModeToggle component
- [ ] Thêm dark mode CSS
- [ ] Tối ưu mobile responsive
- [ ] Tạo ShareButton component
- [ ] Thêm share vào trang chi tiết

### Phase 5: PWA
- [ ] Tạo manifest.json
- [ ] Tạo service worker
- [ ] Đăng ký SW trong BaseLayout
- [ ] Tạo icon cho PWA
- [ ] Test offline

---

## 📊 Thống Kê

| Metric | Giá trị |
|--------|---------|
| D1 Tables mới | 2 (`bookmarks`, `reading_goals`) |
| API Routes mới | 2 (`/api/bookmarks`, `/api/goals`) |
| Pages mới | 5 (`/doc-sau`, `/yeu-thich`, `/dashboard`, `/muc-tieu`, `/sach-dang-doc`) |
| Components mới | 4 (`BookmarkButton`, `SearchModal`, `DarkModeToggle`, `ShareButton`) |
| Files sửa | ~10 (Header,各 trang chi tiết, global.css, BaseLayout) |
| Tổng files | ~21 files |
| Ước tính thời gian | 8-13 giờ |

---

## 🔄 Sau khi hoàn thành Phase 5

### Upgrade lên v0.1.0
- [ ] Cập nhật README.md
- [ ] Deploy lên Cloudflare Pages
- [ ] Test trên điện thoại thật
- [ ] Viết changelog

### Features tương lai (v0.2.0+)
- [ ] RSS Feed
- [ ] Keyboard shortcuts (j/k, [/])
- [ ] In bài viết (print CSS)
- [ ] Chế độ đọc (focus mode)
- [ ] Quiz/Trắc nghiệm
- [ ] Ghi chú cá nhân trên bài viết
- [ ] Thống kê chi tiết hơn (reading streak, charts)
