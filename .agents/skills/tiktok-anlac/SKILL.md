# Skill: tiktok-anlac

**Description:** 
Chuyên xử lý, tải và định dạng các video/bài đăng từ kênh TikTok @anlac2307 để tự động thêm vào đầu sách "An Lạc" trong dự án Astro.

**Triggers:**
"tạo bài viết từ tiktok an lạc", "xử lý video an lạc", "thêm bài an lạc", "xử lý tiktok anlac"

---

## MỤC TIÊU VÀ QUY TRÌNH (WORKFLOW)

Khi người dùng cung cấp một URL TikTok của kênh @anlac2307 kèm nội dung văn bản (hoặc OCR), hãy thực hiện tuần tự các bước sau (dùng `todowrite` để quản lý):

### Bước 1: Tải Video/Âm thanh
- Sử dụng `yt-dlp` để tải nội dung đa phương tiện. Tên file bắt buộc theo chuẩn: `public/video-[VIDEO_ID].mp4`
- **Lưu ý chống chặn:** 
  - Thường xuyên gặp lỗi `impersonation` hoặc chặn bot từ TikTok. Phải dùng cờ `--sleep-requests 2` để bypass.
  - Nếu URL chứa `/photo/` (bài đăng dạng ảnh trượt / slideshow âm thanh), hãy đổi phần `/photo/` thành `/video/` trong URL truyền vào `yt-dlp`.

### Bước 2: Tạo File MDX và Frontmatter
- Tạo file `.mdx` lưu trong `src/content/chuong/an-lac/`.
- Tên file bắt buộc dựa vào **Ngày đăng** của nội dung, định dạng: `YYYY-MM-DD.mdx`. Nếu ngày đó đã có bài, tự động tăng dần hậu tố: `YYYY-MM-DD-2.mdx`, `YYYY-MM-DD-3.mdx`...
- **Frontmatter chuẩn:**
  ```mdx
  ---
  title: "Ngày DD/MM/YYYY: [Tiêu đề tự nghĩ sao cho sâu sắc, phù hợp nội dung]"
  bookId: "an-lac"
  order: [Tự động đếm số bài hiện có trong folder và +1]
  ---
  import VideoPlayer from '../../../components/media/VideoPlayer.astro';

  > Ngày đăng: DD/MM/YYYY - Từ kênh TikTok @anlac2307
  ```

### Bước 3: Chuẩn Hóa Nội Dung (QUAN TRỌNG)
- **Sửa lỗi chính tả đặc trưng:** Người dùng hoặc bản OCR thường viết sai. Phải tự động sửa: `ko` -> `không`, `dc` -> `được`, `ah` -> `ạ`, `trãi` -> `trải`, `nổi đau` -> `nỗi đau`, `suôn` -> `suông`, `thuồn luồn` -> `thuồng luồng`...
- **Định dạng Thơ (Verse):** Bất kỳ đoạn văn bản nào có cấu trúc vần điệu, 4 câu, 6/8, mang tính chất sấm truyền, bắt buộc phải bọc bằng cấu trúc HTML sau để trang web render chuẩn:
  ```html
  <div class="verse">
    <p>Câu thơ 1...</p>
    <p>Câu thơ 2...</p>
  </div>
  ```
- **Chèn Video Component:** Luôn chèn dòng code này ở cuối bài chính (trước phần bình luận nếu có):
  ```jsx
  <VideoPlayer src="/video-[VIDEO_ID].mp4" />
  ```

### Bước 4: Định dạng Bình luận / Lời Bàn
- Nếu người dùng cung cấp đoạn hội thoại giữa người xem và Creator, phải tách riêng xuống cuối bài, ngăn cách bằng thẻ `<br/>`.
- Định dạng theo Markdown:
  ```md
  ### Lời bàn và Đàm đạo

  **[Tên User]:**
  Nội dung câu hỏi...

  **An Lạc (Creator):**
  Nội dung câu trả lời...
  ```

### Bước 5: Kiểm chứng Sự kiện Thực tế (Fact-check Context)
- Nếu trong bài đăng có nhắc đến một hiện tượng thời tiết (lốc xoáy, bão...), thảm họa, hoặc sự kiện thế giới (Nổ ở Myanmar, chiến tranh...), Agent **BẮT BUỘC** dùng Python (hoặc DuckDuckGo / Wikipedia API) để tra cứu thông tin thực tế khớp với thời điểm của bài đăng.
- Chèn khối thông tin giải nghĩa ở cuối bài:
  ```md
  > **Thôngত্তি bổ sung:** Cơn bão [Tên Bão] / Sự kiện [Tên Sự Kiện] thực tế đã xảy ra vào ngày...
  ```

### Bước 6: Hoàn tất
- `git add` file `.mdx` và file `mp4` trong `public/`.
- `git commit -m "feat: add chapter [Ngày] to An Lac book"`
- `git push`
- Báo cáo cho người dùng URL cục bộ: `http://localhost:4321/chuong/an-lac/YYYY-MM-DD`