---
name: viet-bai
description: >
  Viết bài từ transcript YouTube (yt-dlp) hoặc từ nội dung do người dùng cung cấp.
  Áp dụng văn phong Dinglang. Hỗ trợ ba thể loại: Sách (chương truyện), Pháp thoại, Bài viết blog.
  Kích hoạt khi: người dùng nói "viết bài", "tạo bài từ transcript", "viết chương mới", "tạo pháp thoại" hoặc cung cấp URL YouTube kèm yêu cầu viết bài.
skills:
  - clean-code
  - seo-fundamentals
---

# Skill: viet-bai

> **Nguồn chân lý về frontmatter là `src/content/config.ts`** — các ví dụ dưới đây đã đối chiếu schema đó (03/10/2026). Schema đổi thì sửa file này theo config.ts.
> Sau khi thêm bài/chương, chạy lại `node scripts/build-content-data.mjs && node scripts/build-search-index.mjs`, không thì card ở trang danh sách không có bài mới (`public/content-data.json` là file sinh tự động, không sửa tay).

## 1. Mục đích

Skill này hướng dẫn Agent tự động:
1. **Tải phụ đề** từ video YouTube bằng `yt-dlp` (thông qua helper script).
2. **Làm sạch** transcript thô thành văn bản có cấu trúc.
3. **Viết bài** theo đúng thể loại và văn phong Dinglang.

---

## 2. Socratic Gate (BẮT BUỘC — Chạy trước mọi thao tác)

> 🔴 **MANDATORY**: Trước khi làm bất kỳ điều gì, Agent phải xác nhận đủ thông tin sau. Nếu thiếu → DỪNG và HỎI.

| Thông tin cần xác nhận | Câu hỏi gợi ý |
|---|---|
| **Thể loại bài viết** (Sách / Pháp thoại / Bài viết) | "Bài này thuộc thể loại gì — Sách (chương truyện), Pháp thoại, hay Bài viết blog?" |
| **Nguồn nội dung** (URL YouTube hoặc transcript có sẵn) | "Bạn có URL YouTube hoặc file transcript sẵn chưa?" |
| **Tên sách / slug** (nếu là Sách) | "Bài này thuộc cuốn sách nào? Số chương là bao nhiêu?" |
| **Tiêu đề bài viết** (nếu không lấy từ video) | "Tiêu đề bạn muốn đặt cho bài này là gì?" |

**Quy tắc:**
- Nếu người dùng **chưa chỉ định thể loại** → Phải hỏi. Không được giả định.
- Nếu người dùng cung cấp URL → Chạy `download` trước khi hỏi tiếp.
- Nếu phụ đề **không tồn tại** → Cảnh báo ngay, không tiếp tục viết bài.

---

## 3. Quy trình thực hiện

### Bước 1: Tải phụ đề (nếu có URL YouTube)

```powershell
python .agent/skills/viet-bai/scripts/viet_bai_helper.py download <URL> --output transcript.vi.srt
```

- Nếu lệnh trả về **exit code 1** → Cảnh báo người dùng: *"Video này không có phụ đề tiếng Việt. Vui lòng cung cấp transcript thủ công hoặc chọn video khác."* → DỪNG.
- Nếu thành công → Tiếp tục Bước 2.

### Bước 2: Tải thumbnail YouTube làm ảnh cover

Sau khi có video ID, tải ảnh thumbnail từ YouTube:

```python
import urllib.request
video_id = "VIDEO_ID"
slug = "ten-bai-viet"
url = f"https://img.youtube.com/vi/{video_id}/maxresdefault.jpg"
out = f"src/assets/bai-viet/{slug}.jpg"
urllib.request.urlretrieve(url, out)
```

- Nếu `maxresdefault` trả về < 1000 bytes → thử lại với `hqdefault` hoặc `sddefault`.
- Ảnh phải nằm trong `src/assets/...` rồi khai đường dẫn tương đối trong frontmatter: `cover: ../../assets/bai-viet/{slug}.jpg` (pháp thoại thì `src/assets/media/{slug}.webp`).
  `public/images/bai-viet-*` là bản sinh tự động, bị `.gitignore` — không phải chỗ đặt ảnh gốc.
- Không có cover thì card dùng placeholder và trông trống, nên bài viết nên luôn có cover.

### Bước 3: Làm sạch transcript

```powershell
python .agent/skills/viet-bai/scripts/viet_bai_helper.py clean transcript.vi.srt --output transcript.vi.txt
```

Đọc nội dung file `transcript.vi.txt` để làm nguồn nội dung cho bước viết bài.

### Bước 4: Viết bài theo thể loại

Đọc nội dung transcript sạch và viết lại theo **Văn phong Dinglang** (xem Mục 4) tương ứng với thể loại đã xác nhận.

---

## 4. Văn phong Dinglang (BẮT BUỘC cho mọi thể loại)

### Nguyên tắc chung
- **Ngôi kể**: Thứ ba — không dùng "tôi", "mình", "bạn" trong thân bài.
- **Giọng văn**: Tường thuật, có chiều sâu, gợi cảm xúc. Như đang kể một câu chuyện lịch sử hoặc huyền thoại.
- **Không dùng**: Từ ngữ khẩu ngữ thông thường, tiếng lóng, emoji trong thân bài.
- **Ngôn ngữ**: Tiếng Việt chuẩn, chữ Hán-Việt có giải thích khi cần.
- **Đối thoại/Lời dạy**: Dùng định dạng `> *"Lời thoại hoặc lời dạy."*`
- **Cấu trúc**: Dùng `##` cho tiêu đề phần, `**từ khoá quan trọng**` in đậm khái niệm.
- **Mở bài**: Bắt đầu bằng một đoạn văn mở đầy hình ảnh hoặc triết lý, không mở bằng "Trong bài viết này...".

### Thể loại: Sách (Chương truyện)
- Cấu trúc file: `src/content/chuong/{book-slug}/<ten-file>.md` — sách thường đặt `1.md`, `2.md`...; sách `an-lac` đặt theo ngày `YYYY-MM-DD.mdx` (trùng ngày thì thêm `-2`, `-3`).
- Frontmatter bắt buộc (schema `chuong`):
  ```yaml
  ---
  title: "Tên chương"
  bookId: "{book-slug}"     # phải khớp tên file trong src/content/sach
  order: N                  # số thứ tự chương, bắt đầu từ 1
  # part: "Phần I"          # tuỳ chọn (kinh-kim-cang đang dùng)
  ---
  ```
- KHÔNG dùng `chapterNumber`, `pubDate`, `videoUrl`: schema không có các field đó nên sẽ bị bỏ. Nguồn video ghi bằng câu dẫn đầu bài, đúng như các chương hiện có:
  `> Bài viết được biên tập từ video [tên video](https://youtu.be/...) trên kênh **Dinglang Food And Horror**.`
- Văn phong: Tường thuật thứ ba, chia cảnh rõ ràng bằng `##`, lời thoại dùng `> *"..."*`.
- Sau khi tạo chương mới, **cập nhật** `src/content/sach/{book-slug}.md` → tăng `totalChapters`.

### Thể loại: Pháp thoại
- Cấu trúc file: `src/content/media/{slug}.md` — pháp thoại thuộc collection `media`, **KHÔNG** phải `bai-viet`.
- Frontmatter (schema `media`):
  ```yaml
  ---
  title: "Tên bài pháp thoại"
  type: "youtube"                        # hoặc "custom-video"
  url: "https://youtu.be/..."
  author: "Hòa Thượng ..."
  cover: ../../assets/media/{slug}.webp  # tuỳ chọn
  description: "Mô tả ngắn"              # tuỳ chọn
  ---
  ```
- Văn phong: Kính trọng, dùng "Thầy", "Ngài" thay vì tên; trích dẫn lời dạy bằng `> *"..."*`; tường thuật cảm nhận của người nghe (ngôi thứ ba: "hành giả", "người nghe").

### Thể loại: Bài viết (Blog)
- Cấu trúc file: `src/content/bai-viet/{slug}.md`
- Frontmatter (schema `bai-viet`):
  ```yaml
  ---
  title: "Tiêu đề bài viết (có từ khoá SEO)"
  date: YYYY-MM-DD
  author: "Dinglang Food and Horror"
  source: "https://youtu.be/..."           # tuỳ chọn
  cover: ../../assets/bai-viet/{slug}.jpg  # tuỳ chọn nhưng nên có
  description: "Mô tả ngắn (120-160 ký tự, có từ khoá)"
  tags: ["Tâm Linh", "..."]
  ---
  ```
- Văn phong: Nghiêm túc, đủ chiều sâu. SEO tự nhiên: từ khoá trong tiêu đề, đoạn mở và tiêu đề `##`. Không viết kiểu listicle nhạt.

---

## 5. Checklist sau khi viết bài

- [ ] Frontmatter đầy đủ và khớp `src/content/config.ts` (không bê nguyên `pubDate` / `category` / `videoUrl` / `chapterNumber` — schema không có).
- [ ] Không có lời khẩu ngữ ("mình", "bạn", "tôi") trong thân bài.
- [ ] Đối thoại/lời dạy dùng `> *"..."*`, đối đáp ngắn dùng `*"..."*`, tên riêng/phép/nghi lễ in đậm.
- [ ] Nếu là Sách → đã cập nhật `totalChapters` trong file `sach/{book-slug}.md`.
- [ ] Tiêu đề `##` rõ ràng, logic.
- [ ] Bài viết ít nhất 600 chữ (đủ chiều sâu).
- [ ] Đã chạy lại `build-content-data.mjs` + `build-search-index.mjs`; `curl` trang bài trả 200 và grep thấy tiêu đề.

---

## 6. Ví dụ lời cảnh báo khi không có phụ đề

```
⚠️ CẢNH BÁO: Video này không có phụ đề tiếng Việt.
yt-dlp không tìm thấy track phụ đề ngôn ngữ "vi" cho URL: <url>

Bạn có thể:
1. Cung cấp file transcript (.srt hoặc .txt) thủ công.
2. Chọn một video khác có phụ đề tiếng Việt.
3. Tự gõ tóm tắt nội dung để Agent viết bài từ đó.
```

---

## 7. Gọi skill này

Skill được kích hoạt khi người dùng:
- Nói: *"viết bài từ video"*, *"tạo chương mới"*, *"tải transcript"*, *"viết pháp thoại"*...
- Cung cấp URL YouTube kèm yêu cầu tạo nội dung.
- Dùng lệnh `/enhance` hoặc `/create` kèm ngữ cảnh về bài viết/sách/pháp thoại.

**Luôn chạy Socratic Gate (Mục 2) trước tiên.**
