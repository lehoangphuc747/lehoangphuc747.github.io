# AGENTS.md

Context cho AI agent (Claude Code, Codex, Hermes, Cursor...) làm việc trong repo này. Đọc trước khi sửa code.
Kiểm chứng lần cuối: 03/10/2026.

## Project

`PhucPhatPhap` — site đọc Phật pháp tiếng Việt của Phúc: bài viết, sách, pháp thoại (media).
Astro 5, `output: "server"`, adapter `@astrojs/cloudflare`, nội dung MDX/MD qua content collections.

- Repo: `github.com/lehoangphuc747/PhucPhatPhap`, branch làm việc `master`.
- Máy dev: Windows, node **v26.7.0**, npm **11.19.0**.
- Port dev: 4321.

## Lệnh

```bash
npm run dev          # build content+search data, rồi astro dev (4321)
npm run build        # y hệt + astro build -> dist/
npm run build:data   # chỉ scripts/build-content-data.mjs
npm run build:index  # chỉ scripts/build-search-index.mjs
```

`astro preview` **không dùng được** với adapter Cloudflare ("does not support the preview command").

Hai script build sinh ra `public/content-data.json` (106 item = 79 bài viết + 8 sách + 19 media; **chương
KHÔNG nằm trong file này**) và `public/search-index.json` (106 item).
Hai file này ĐƯỢC commit vào git nhưng là file sinh tự động — đừng sửa tay, chạy lại script.
Card ở trang danh sách fetch `/content-data.json`, nên thêm bài mới xong **phải chạy lại 2 script**,
không thì trang chi tiết render 200 mà bài vẫn không xuất hiện trong list.

## Ảnh: `astro dev` mất hết ảnh — phải xem bằng wrangler

Adapter Cloudflare làm endpoint `/_image` trả 500 dưới `astro dev` (`The dev image endpoint can only be
used in dev mode`) → **mọi cover biến mất, cả bài cũ lẫn bài mới**. Đây là lỗi của adapter, không phải ảnh sai.
Muốn xem đúng như production:

```bash
npm run build
npx wrangler pages dev dist --port 4444
```

Thứ tự bắt buộc: build xong mới bật wrangler. KHÔNG chạy `npm run build` khi wrangler đang chạy —
wrangler watch `dist/` nên sẽ recompile liên tục và treo server. Tắt wrangler xong kiểm lại port
(`netstat -ano | grep :4444`) rồi mới bật lại, không thì gặp node mồ côi giữ port.

## Deploy: CHƯA TỪNG DEPLOY

Kiểm 03/10/2026: tài khoản Cloudflare `118618f0fb679c181575e44d48b08ff4` **không có** project Pages nào tên
`phucphatphap` (wrangler báo "Project not found"), `phucphatphap.pages.dev` không tồn tại (NXDOMAIN),
repo không có `.github/workflows`. Đừng coi site này là đang live; mọi thứ mới chỉ chạy local.

Khi deploy lần đầu:

```bash
npm run build
npx wrangler pages deploy dist --project-name phucphatphap   # hoặc nối Git trong dashboard
```

Trước khi deploy phải xử lý `wrangler.toml`: nó còn `BETTER_AUTH_SECRET` và `GOOGLE_CLIENT_ID/SECRET`
**đã commit vào git** (coi như đã lộ, đừng tái sử dụng, xoá/rotate) cùng binding D1 `phucphatphap_auth`
mà giờ không còn code nào đọc.

## Không có auth, không có server state

better-auth + D1 đã bị gỡ (commit `4b9e5c8`). Bookmark + tiến trình đọc giờ nằm hoàn toàn trong
localStorage qua `src/lib/storage.ts` (keys `phucphatphap:bookmark:<type>`, `phucphatphap:progress`);
`src/pages/api/` rỗng, `src/env.d.ts` chỉ còn reference astro/client, `middleware.ts` đã xoá.

Không thêm lại login / endpoint đọc `ctx.locals.runtime.env`: dưới `astro dev` biến đó là `undefined`
(`Cannot read properties of undefined (reading 'env')`) → endpoint 500 dù build xanh.

`package.json` vẫn khai `better-auth` + `drizzle-orm` nhưng `src/` không import → xoá được, chưa xoá.

## Nội dung

4 collection trong `src/content/config.ts`:

| collection | thư mục | số file (03/10/2026) | frontmatter |
|---|---|---|---|
| `bai-viet` | `src/content/bai-viet` | 79 | `title`, `date`, `author`, `source?`, `cover?`, `description`, `tags[]` |
| `sach` | `src/content/sach` | 8 | `title`, `author`, `cover` (bắt buộc), `description`, `totalChapters` |
| `chuong` | `src/content/chuong/<book-slug>/` | 43 file trong 7 thư mục sách | `title`, `bookId` (reference sach), `part?`, `order` |
| `media` | `src/content/media` | 19 | `title`, `type`, `url`, `author`, `cover?`, `description?` |

Route: `/`, `/bai-viet`, `/bai-viet/[slug]`, `/sach`, `/sach/[slug]`, `/chuong/[slug]`, `/media`,
`/media/[slug]`, `/yeu-thich`, `/doc-sau`.

`cover` của `bai-viet` phải là ảnh LOCAL trong repo: để file ở `src/assets/bai-viet/<name>.<ext>` rồi khai
`cover: ../../assets/bai-viet/<name>.<ext>`. `scripts/build-content-data.mjs` copy sang
`public/images/bai-viet-<slug>.<ext>`. `public/images/bai-viet-*` bị `.gitignore` (file sinh ra) — ảnh gốc
là thứ phải commit. Không có cover thì card dùng placeholder và trông trống.

## Thêm bài viết từ video YouTube

1. Lấy sub tự động: `yt-dlp --skip-download --write-auto-sub --sub-langs "vi,vn" --sub-format vtt --convert-subs srt -o "ytdltmp_%(id)s.%(ext)s" <url>`.
   Cảnh báo `No supported JavaScript runtime` là vô hại.
2. SRT tiếng Việt tự động lặp mỗi câu ~3 lần (cửa sổ cue chồng nhau). Phải bỏ số cue + timestamp rồi
   gộp n-gram trùng (cửa sổ 1..6 từ) TRƯỚC khi đọc. Cũng phải sửa lỗi ASR tên riêng (ví dụ "Hủy Miu" /
   "Hồng Thủy Miu") — chọn 1 cách viết rồi dùng nhất quán.
3. Viết lại thành bài kể chuyện tiếng Việt có biên tập, KHÔNG dump transcript. Lưu ở
   `src/content/bai-viet/<slug>.md`, slug theo chủ đề chứ không theo ID video.
4. Cover: `yt-dlp --skip-download --write-thumbnail --convert-thumbnails jpg -o "cover_tmp_%(id)s.%(ext)s" <url>`
   rồi copy `cover_tmp_maxresdefault.jpg` vào `src/assets/bai-viet/<slug>.jpg` và khai trong frontmatter.
   Không có cơ chế tự lấy thumbnail YouTube cho `bai-viet` (chỉ `media` mới tự dựng `img.youtube.com/vi/...`).
5. Viết theo CHUNK: `write_file` phần đầu rồi `patch` append từng đoạn. Viết cả bài dài trong 1 lần dễ timeout.
6. Chạy lại 2 script build data rồi verify: `curl -s -o /dev/null -w "%{http_code}" <url bài>` = 200 và
   grep được title trong HTML. Dọn file tạm `ytdltmp_*`, `cover_tmp_*`.

### Hội thoại phải được format (user yêu cầu rõ)

- Câu thoại dài, tiết lộ quan trọng, lời cảnh báo, tiếng khóc → blockquote: `> *"..."*`
- Đối đáp ngắn trong dòng → italic: `*"..."*`
- Tên riêng / phép / nghi lễ / câu chốt quan trọng → bold `**...**`
- Phải soát cả bài, không spot check: user sẽ gửi lại TỪNG câu thoại còn sót. Sau khi format thì grep
  các cặp `"` còn lại trong body và xử lý hết, rồi đọc lại file đã lưu để kiểm.

## Header và layout

`.site-header` không còn là thanh full-width: `src/components/common/Header.astro` render một pill kính nổi
`fixed` ở giữa trên (`nav-island-wrap` → `nav-island`), `backdrop-filter: blur(18px) saturate(160%)`,
viền sáng mờ, **không có shadow** — đã thử và user từ chối shadow cho nav nổi. Hover chỉ đậm nền, không
thêm shadow. Menu mobile là `ul.nav-links` (toggle hashtop). Vì header `fixed`, `.site-main` trong
`BaseLayout.astro` có `padding-top: 84px` — trang mới bị cắt mất hero là do thiếu padding này, không phải
lỗi hero. Link điều hướng nằm ở mảng `links` trong frontmatter của `Header.astro`.

## Bản đồ file .md trong repo — tin cái nào

| File | Trạng thái |
|---|---|
| `AGENTS.md` (file này) | Tài liệu cho agent, số liệu verify 03/10/2026 |
| `src/content/config.ts` | Nguồn chân lý THẬT của frontmatter (zod schema) — mọi tài liệu khác phải đối chiếu file này |
| `README.md` | README mặc định của Astro starter, vô dụng |
| `ROADMAP.md` | 29/05/2026, lỗi thời (còn tả phase D1/bookmark/login đã gỡ, danh sách route thiếu) |
| `design-system/phucphatphap/MASTER.md` | Sinh tự động 27/01/2026, SAI với site: ghi palette teal `#0F766E` / category "Banking/Traditional Finance" trong khi site dùng đỏ trầm + saffron + nền giấy. Đừng lấy màu ở đây |
| `.agent/` và `.agents/` | Hai bản gần trùng của pack "Antigravity Kit" (20 agent, ~38 skill, 11 workflow) — không phải tài liệu dự án. Khác nhau: `.agents/skills` có thêm `astro`, `minimalist-ui`, `tiktok-anlac`; `.agent/skills` có thêm `doc.md` |
| `.agent/rules/GEMINI.md` | Rules P0 của pack Antigravity (auto-routing agent, phân loại request), không ràng buộc repo này |
| `.agents/skills/viet-bai/SKILL.md` | Skill viết bài của user — dùng phần văn phong, nhưng frontmatter trong đó ĐÃ SAI (xem dưới) |
| `.agents/skills/tiktok-anlac/SKILL.md` | Quy trình thêm bài từ TikTok @anlac2307 — khớp schema thật, dùng được |

**CẢNH BÁO:** `.agents/skills/viet-bai/SKILL.md` khai frontmatter `pubDate`, `category`, `videoUrl`,
`chapterNumber` và đường dẫn `src/content/chuong/{book-slug}/{chapter-number}.md`. Schema thật là `date`,
`source`, `author`, `tags`; chương dùng `bookId` + `order` (và `part` tuỳ chọn). Làm theo skill đó là fail
validation. Phần văn phong trong skill vẫn đúng nên giữ: ngôi thứ ba, không "tôi/mình/bạn" trong thân bài,
lời thoại `> *"..."*`, mở bài bằng hình ảnh hoặc triết lý chứ không "Trong bài viết này...", thân bài ≥ 600 chữ.

## Design tokens — nguồn chân lý là `src/styles/global.css`

- Primary đỏ trầm `#8B1538` (dark `#6B1028`, light `#A52048`), saffron `#D4A017`, lotus `#E8A5A5`
- Nền giấy `#FAF8F3`, section `#F2EFE9`, card trắng, chữ `#1A1A1A`
- Font: heading `Lora`, body `Raleway` (nạp ở `BaseLayout.astro`, kèm `Noto Serif` và subset vietnamese)
- Dark mode đổi saffron thành `#E8B832`, primary thành `#C42050`
- Biến spacing `--spacing-*`, chữ `--text-*` đều nằm trong `global.css`; đừng bịa token mới.

## Thêm chương sách từ TikTok (@anlac2307)

Theo `.agents/skills/tiktok-anlac/SKILL.md` (khớp schema):
- Tải video về `public/video-[VIDEO_ID].mp4`, thêm `--sleep-requests 2` để né chặn; URL có `/photo/` thì đổi thành `/video/`.
- Chương mới ở `src/content/chuong/an-lac/YYYY-MM-DD.mdx`; trùng ngày thì thêm `-2`, `-3`; frontmatter `title` dạng `"Ngày DD/MM/YYYY: ..."`, `bookId: an-lac`, `order` = số chương hiện có + 1.
- Sách `an-lac` hiện có 17 chương đặt tên theo ngày; các sách khác đặt `1.md`, `2.md`...

## Pitfalls

- Import trong `<script>`/`<style>` của Astro tính theo thư mục CỦA FILE: `src/pages/yeu-thich.astro` →
  `../lib/storage`; `src/components/common/BookmarkButton.astro` → `../../lib/storage`. Sai số `../` chỉ
  fail lúc build ("Could not resolve ..."), nên đếm lại trước khi build.
- `public/content-data.json`, `public/search-index.json` là file sinh tự động nhưng có commit — sửa tay sẽ bị ghi đè.
- Phải grep lại TOÀN BỘ tham chiếu (`/api/`, `locals.runtime`, `better-auth`, `drizzle`, `dang-nhap`,
  `not-logged-in`) sau khi gỡ một tính năng; import cũ tới module đã xoá chỉ fail sâu trong bước build client script.
- Không để `astro dev` chạy nền lâu (watch loop ăn CPU); verify xong thì kill theo PID.
- Rác ở root repo: `transcript*.txt/srt/vtt`, `clean_vtt.py`, `tmp_unicode_test.txt`, `meta_5.txt`,
  `meta_6.txt` — không tracked, không cần dọn, nhưng đừng nhầm là nội dung site.
- `README.md` và `ROADMAP.md` là tài liệu cũ/sai — xem bảng "Bản đồ file .md" ở trên, đừng tin chúng về trạng thái hiện tại.

## Việc còn treo

- Chưa deploy lần nào (xem mục Deploy).
- `wrangler.toml` còn secret + binding D1 chết.
- `better-auth`, `drizzle-orm` còn trong `package.json` mà không ai dùng.
- Site chưa có trang tìm kiếm dù đã có `search-index.json` sẵn.
- Sách `kinh-phap-cu` có file trong `src/content/sach` nhưng 0 chương (`src/content/chuong/kinh-phap-cu` không tồn tại).
- `.agents/skills/viet-bai/SKILL.md` còn frontmatter sai schema, chưa sửa.
