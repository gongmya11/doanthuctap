# Hướng Dẫn Kích Hoạt Đăng Nhập Bằng Google (Google OAuth)

Phần code Frontend và Backend cho tính năng đăng nhập/đăng ký bằng Google đã được tích hợp sẵn trong dự án. Bạn chỉ cần tạo **Google OAuth Client ID** trên Google Cloud Console và điền vào file `.env` theo các bước sau:

---

## Bước 1: Tạo Project & OAuth Consent Screen trên Google Cloud Console

1. Truy cập: https://console.cloud.google.com/
2. Đăng nhập bằng tài khoản Google của bạn.
3. Ở góc trên bên trái, bấm chọn Project hiện tại → bấm **New Project** (hoặc chọn Project có sẵn):
   - **Project name**: `Pickleball Booking` (hoặc tên bất kỳ) → bấm **Create**.
4. Vào menu trái: **APIs & Services** → **OAuth consent screen** (hoặc tìm `OAuth consent screen` trên thanh tìm kiếm).
5. Chọn **External** → bấm **Create**.
6. Điền các thông tin bắt buộc:
   - **App name**: `House of Steel Pickleball`
   - **User support email**: chọn email của bạn
   - **Developer contact information** (Email addresses): nhập email của bạn
7. Bấm **Save and Continue** qua các bước (Scopes, Test users — ở bước Test users, nếu app đang ở chế độ **Testing**, bạn nên bấm **+ Add Users** và thêm chính email Google bạn sẽ dùng để test đăng nhập).

---

## Bước 2: Tạo OAuth Client ID

1. Vào menu trái: **APIs & Services** → **Credentials**.
2. Bấm **+ CREATE CREDENTIALS** → chọn **OAuth client ID**.
3. Điền thông tin:
   - **Application type**: chọn **Web application**
   - **Name**: `Pickleball Web Local`
   - **Authorized JavaScript origins**: bấm **+ ADD URI** và nhập chính xác:
     ```
     http://localhost:5173
     ```
     *(Nếu sau này đổi port hoặc deploy lên domain thật, hãy thêm URL đó vào đây).*
4. Bấm **Create**.
5. Một popup hiện ra, hãy copy **Your Client ID** (có dạng `1234567890-xxxxxxxx.apps.googleusercontent.com`).

---

## Bước 3: Điền Client ID vào file `.env`

1. Mở file `.env` ở thư mục gốc của dự án (`f:\Đồ án thực tập\.env`).
2. Dán Client ID vừa copy vào dòng `VITE_GOOGLE_CLIENT_ID`:
   ```env
   VITE_API_URL=http://localhost:5000/api
   VITE_GOOGLE_CLIENT_ID=1234567890-xxxxxxxx.apps.googleusercontent.com
   JWT_SECRET=pickleball_super_secret_jwt_key_2026_secure
   ```
3. Lưu file `.env`.

---

## Bước 4: Khởi động lại Frontend & Test

1. Khởi động lại server Frontend (`npm run dev`) để Vite nhận biến môi trường `VITE_GOOGLE_CLIENT_ID` mới (hoặc nhắn mình khởi động lại giúp bạn).
2. Vào http://localhost:5173/login (hoặc `/register`).
3. Bấm nút **[ ĐĂNG NHẬP VỚI GOOGLE ]** → chọn tài khoản Google → hệ thống sẽ tự động tạo tài khoản trong MySQL (bảng `users`) và đăng nhập vào trang chủ.
