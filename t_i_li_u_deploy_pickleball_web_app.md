# Tổng hợp quy trình Deploy Full-stack Pickleball Web Application

Tài liệu này lưu lại toàn bộ cấu hình và các bước đã thực hiện để đưa dự án Pickleball (React + Vite, Node.js, MySQL) lên môi trường Cloud với tên miền riêng `gongmya.site`.

---

## 1. Kiến trúc hệ thống & Dịch vụ sử dụng

| Thành phần | Dịch vụ Cloud | Thông tin / Đường dẫn |
| :--- | :--- | :--- |
| **Database** | Aiven MySQL (Developer tier / Trial) | `mysql-3de4f64f-pickleball.i.aivencloud.com:12576` |
| **Backend API** | Render (Web Service - Free) | `https://pickleball-api-ygxm.onrender.com` |
| **Frontend** | Vercel (Hobby - Free) | `https://pickleball-iota-ruddy.vercel.app` |
| **Custom Domain** | Nhân Hòa DNS → Vercel | `https://gongmya.site` |

---

## 2. Database (Aiven MySQL)

* **Host:** `mysql-3de4f64f-pickleball.i.aivencloud.com`
* **Port:** `12576`
* **User:** `avnadmin`
* **Database Name:** `pickleball_db` (Dung lượng: `304.0 KiB`)
* **Danh sách 6 bảng đã import:**
  * `bookings`
  * `courts` (20 sân)
  * `orders`
  * `order_items`
  * `products` (176 sản phẩm)
  * `users`

### Lưu ý khi kết nối bằng HeidiSQL
* Chuyển **Library** từ `libmariadb.dll` sang **`libmysql-8.4.0.dll`** để tương thích với MySQL 8.4 trên Aiven.
* Ở tab **SSL**: Tích chọn **Use SSL** (nếu không nạp file `ca.pem`, chuyển *Certificate verification* sang `No verification`).
* Import dữ liệu bằng **File → Load SQL file...** (`pickleball_db.sql`) → bấm **Execute SQL (`F9`)**.

---

## 3. Backend (Render)

* **Repository:** `gongmya11/doanthuctap`
* **Branch:** `main`
* **Region:** Singapore (Southeast Asia)
* **Runtime:** Node
* **Build Command:** `npm install`
* **Start Command:** `node server/index.js`
* **Compute:** Free ($0/month)
* **Primary URL:** `https://pickleball-api-ygxm.onrender.com`

### Environment Variables trên Render
```env
DB_HOST=mysql-3de4f64f-pickleball.i.aivencloud.com
DB_PORT=12576
DB_USER=avnadmin
DB_PASSWORD=<mat_khau_aiven>
DB_NAME=pickleball_db
FRONTEND_URL=https://gongmya.site
VNP_RETURN_URL=https://pickleball-api-ygxm.onrender.com/api/vnpay/return
```
*(Kèm theo các biến bí mật khác từ file `.env` local như `JWT_SECRET`, `VNP_TMN_CODE`, `VNP_HASH_SECRET`, `VNP_URL` — lưu ý đúng dấu gạch dưới `_` để khớp với `server/index.js`.)*

---

## 4. Frontend (Vercel)

* **Repository:** `gongmya11/doanthuctap`
* **Framework Preset:** `Vite`
* **Build Command:** `npm run build`
* **Output Directory:** `dist`
* **Production URL:** `https://gongmya.site` (Link gốc `pickleball-iota-ruddy.vercel.app` đã tự động chuyển hướng `307` về tên miền chính).

### Environment Variables trên Vercel
```env
VITE_API_URL=https://pickleball-api-ygxm.onrender.com/api
VITE_GOOGLE_CLIENT_ID=1034768357315-8h998kd7to32mqff08ghu4jsehpa2mr7.apps.googleusercontent.com
```

---

## 5. Tên miền & DNS (Nhân Hòa → Vercel)

* **Tên miền:** `gongmya.site`
* **Trạng thái trên Vercel:** Valid Configuration (Tích xanh & đã cấp SSL)
* **Bản ghi DNS đã cấu hình tại Nhân Hòa:**

| Loại (Type) | Tên (Name) | Giá trị (Value) | TTL |
| :--- | :--- | :--- | :--- |
| `A` | `@` | `216.198.79.1` | `1h` (`3600s`) |

---

## 6. Checklist hoàn thiện cuối cùng

* [x] Export database local (`pickleball_db.sql`) và import thành công lên Aiven MySQL.
* [x] Deploy Backend lên Render, kết nối thành công tới `pickleball_db` (Status: **Live**).
* [x] Cập nhật lại `VNP_RETURN_URL` theo đúng link `.onrender.com` thật.
* [x] Deploy Frontend lên Vercel.
* [x] Gắn custom domain `gongmya.site` trên Vercel và cấu hình bản ghi `A` trên Nhân Hòa DNS.
* [x] Thêm `vercel.json` (SPA rewrite chống 404 khi F5 hoặc redirect VNPay) và tăng timeout API lên `60s` chống cold-start Render Free.
* [x] Hỗ trợ cả 2 tên biến VNPay (`VNP_TMN_CODE`/`VNP_TMNCODE` và `VNP_HASH_SECRET`/`VNP_HASHSECRET`) trong `server/index.js`.
* [ ] **Cập nhật Google Cloud Console OAuth:** Vào *APIs & Services → Credentials → OAuth 2.0 Client ID*, thêm `https://gongmya.site` vào mục **Authorized JavaScript origins** để tính năng đăng nhập bằng Google hoạt động trên tên miền mới.