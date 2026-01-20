# Hướng dẫn Triển khai PDF Compare AI

Ứng dụng này là một Progressive Web App (PWA) tĩnh, có thể triển khai dễ dàng lên Vercel, Netlify hoặc GitHub Pages.

## Cách 1: Triển khai với Vercel (Khuyên dùng)

### Bước 1: Chuẩn bị Github
1. Đẩy toàn bộ code hiện tại lên một repository trên GitHub.
2. Đảm bảo file `index.html`, `app.js`, `styles.css` nằm ở thư mục gốc (root).

### Bước 2: Kết nối Vercel
1. Truy cập [Vercel Dashboard](https://vercel.com/dashboard).
2. Nhấn **"Add New..."** -> **"Project"**.
3. Chọn repository GitHub bạn vừa tạo (Import).
4. Ở màn hình "Configure Project":
   - **Framework Preset:** Chọn "Other".
   - **Root Directory:** Để trống (hoặc `./` nếu code ở root).
   - **Build Command:** Để trống.
   - **Output Directory:** Để trống.
   - *Lưu ý:* File `vercel.json` trong dự án sẽ tự động cấu hình các thiết lập này cho bạn.
5. Nhấn **"Deploy"**.

### Bước 3: Kiểm tra
1. Sau khi deploy xong, Vercel sẽ cấp 1 domain (ví dụ: `pdf-compare-ai.vercel.app`).
2. Truy cập domain đó để kiểm tra.
3. Nếu ứng dụng yêu cầu Camera, hãy chắc chắn bạn truy cập bằng `https://`.

## Cách 2: Triển khai thủ công (Kéo thả)
Nếu không muốn dùng GitHub, bạn có thể cài [Vercel CLI](https://vercel.com/docs/cli).
1. Mở terminal tại thư mục dự án.
2. Chạy lệnh: `vercel`.
3. Làm theo hướng dẫn trên màn hình (nhấn Enter để chọn mặc định).

## Khắc phục lỗi thường gặp

*   **Lỗi 404 Not Found:** Kiểm tra xem file `index.html` có nằm đúng thư mục root không. Đảm bảo tên file viết thường (không phải `Index.html`).
*   **Lỗi Camera không hoạt động:** Bắt buộc phải dùng `HTTPS`. Nếu deploy local (localhost), camera vẫn hoạt động, nhưng khi deploy online phải có SSL (Vercel tự động có).
*   **Lỗi Service Worker:** Đảm bảo file `sw.js` nằm cùng cấp với `index.html`.

## Kiểm tra PWA
Sau khi deploy, trên điện thoại Android (Chrome) hoặc iOS (Safari), bạn sẽ thấy tùy chọn "Add to Home Screen" (Thêm vào màn hình chính). Nhấn vào đó để cài đặt app.
