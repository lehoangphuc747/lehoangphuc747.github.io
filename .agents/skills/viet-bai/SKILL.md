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
- Ảnh sẽ được dùng làm `cover` trong frontmatter: `cover: ../../assets/bai-viet/{slug}.jpg`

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
- Cấu trúc file: `src/content/chuong/{book-slug}/{chapter-number}.md`
- Frontmatter bắt buộc:
  ```yaml
  ---
  title: "Chương N: Tên chương"
  bookId: "{book-slug}"
  chapterNumber: N
  description: "Mô tả ngắn"
  pubDate: YYYY-MM-DD
  videoUrl: "https://youtu.be/..."
  ---
  ```
- Văn phong: Tường thuật thứ ba, chia cảnh rõ ràng bằng `##`, lời thoại dùng `> *"..."*`.
- Sau khi tạo chương mới, **cập nhật** `src/content/sach/{book-slug}.md` → tăng `totalChapters`.

### Thể loại: Pháp thoại
- Cấu trúc file: `src/content/bai-viet/{slug}.md`
- Frontmatter bắt buộc:
  ```yaml
  ---
  title: "Tên bài pháp thoại"
  description: "Mô tả ngắn (120-160 ký tự)"
  pubDate: YYYY-MM-DD
  category: "phap-thoai"
  videoUrl: "https://youtu.be/..."
  tags: ["..."]
  ---
  ```
- Văn phong: Kính trọng, dùng "Thầy", "Ngài" thay vì tên; trích dẫn lời dạy bằng `> *"..."*`; tường thuật cảm nhận của người nghe (ngôi thứ ba: "hành giả", "người nghe").

### Thể loại: Bài viết (Blog)
- Cấu trúc file: `src/content/bai-viet/{slug}.md`
- Frontmatter bắt buộc:
  ```yaml
  ---
  title: "Tiêu đề bài viết (có từ khoá SEO)"
  description: "Mô tả ngắn (120-160 ký tự, có từ khoá)"
  pubDate: YYYY-MM-DD
  category: "..."
  videoUrl: "https://youtu.be/..."
  tags: ["..."]
  ---
  ```
- Văn phong: Nghiêm túc, đủ chiều sâu. SEO tự nhiên: từ khoá trong tiêu đề, đoạn mở và tiêu đề `##`. Không viết kiểu listicle nhạt.

---

## 5. Checklist sau khi viết bài

- [ ] Frontmatter đầy đủ và đúng schema collection.
- [ ] Không có lời khẩu ngữ ("mình", "bạn", "tôi") trong thân bài.
- [ ] Đối thoại/lời dạy dùng `> *"..."*`.
- [ ] Nếu là Sách → đã cập nhật `totalChapters` trong file `sach/{book-slug}.md`.
- [ ] Tiêu đề `##` rõ ràng, logic.
- [ ] Bài viết ít nhất 600 chữ (đủ chiều sâu).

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
