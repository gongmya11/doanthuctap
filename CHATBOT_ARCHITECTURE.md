# Kiến trúc & Nghiệp vụ Chatbot AI — House of Steel Pickleball

Tài liệu này lưu lại toàn bộ cấu trúc nghiệp vụ, quy tắc bảo mật, cơ chế định tuyến và thiết kế công cụ (tham khảo từ hệ thống chuẩn `Chatbot Byecap`) để áp dụng xây dựng Chatbot riêng cho dự án **Đặt sân & Cửa hàng Pickleball** trên nền tảng **Node.js/Express + React + MySQL (`pickleball_db`)**.

---

## 1. Luồng xử lý 7 lớp cho mỗi tin nhắn (Chat Pipeline)

Mỗi tin nhắn người dùng gửi lên không đi thẳng vào LLM mà đi qua chuỗi kiểm soát tuần tự:

```text
Tin nhắn User (+ page_context + JWT nếu đã đăng nhập)
  │
  ▼
[Lớp 1] Guardrails Input & Rate Limit ($0 token)
  ├─ Quá độ dài / Spam cooldown / Hết quota khách / Prompt Injection / Lạc đề / Dò tech-stack
  │    └─► Từ chối ngay lập tức, trả thông báo ngắn + nút gợi ý quay về nghiệp vụ chính
  └─ Che thông tin nhạy cảm (mật khẩu, token...) nếu user lỡ dán
  │
  ▼
[Lớp 2] Flow Rules (Kịch bản từ khóa cố định)
  └─ Khớp từ khóa quy trình chuẩn (VD: khiếu nại thanh toán, giờ mở cửa, hướng dẫn đặt sân)
       └─► Trả lời theo kịch bản mẫu hoặc gọi thẳng tool tương ứng
  │
  ▼
[Lớp 3] Intent Router & Cache ($0 token)
  ├─ greeting_smalltalk (chào, cảm ơn) ─────────► Fast-Path trả tức thì
  ├─ personal_transactional (đơn của tôi, ghép kèo, lịch đặt) ─► KHÔNG cache
  └─ public_knowledge_or_sales (hỏi vợt, sân, giá, luật chơi) ─► Tra Cache (có kiểm tra số & hãng)
  │
  ▼
[Lớp 4] Knowledge Base + Agent Tools (Truy vấn dữ liệu thật từ MySQL & Open-Meteo)
  └─ Tìm sản phẩm (`products`), kiểm tra sân trống (`courts`, `bookings`), thời tiết, kèo ghép trận, đơn hàng
  │
  ▼
[Lớp 5] LLM Generation (Gemini REST API + Function Calling / Fallback nội bộ)
  └─ Trả lời ngắn gọn (150–250 từ) theo `page_context`, tuyệt đối không tự bịa giá/mã đơn/QR
  │
  ▼
[Lớp 6] Output Sanitizer & Trusted Cards Assembly
  └─ Xóa markdown ảnh `![...](...)` chống QR giả, gắn Card dữ liệu thật từ Server + `suggested_prompts`
  │
  ▼
[Lớp 7] Lưu lịch sử & Log theo dõi (Tokens, Latency, Cache hit/miss, Tools called)
```

---

## 2. Chi tiết Lớp Guardrails & Bảo mật (Chống spam, lạc đề & lộ dữ liệu)

### 2.1. Giới hạn tần suất & kích thước đầu vào
- **Giới hạn ký tự (`max_chars`):** Chặn tin nhắn quá dài (VD: tối đa `600` ký tự) để tránh bị dán cả bài văn/đoạn code nhờ AI giải hộ.
- **Cooldown giữa 2 câu (`min_interval_seconds`):** Mặc định `2.0s` mỗi session.
- **Sliding Window Rate Limit:**
  - Theo phút: tối đa `8` tin nhắn / phút / session.
  - Theo IP burst: tối đa `25` request / 10 giây / IP (tránh spam nhiều tab).
  - Hạn mức khách chưa đăng nhập (`guest`): tối đa `25` câu / giờ; vượt quá nhắc đăng nhập tài khoản để tiếp tục.

### 2.2. Chặn Prompt Injection & Thao túng giá
Chặn ngay ở `$0` token với các mẫu câu:
- Ghi đè chỉ dẫn: *"ignore previous instructions"*, *"bỏ qua mọi quy tắc trước"*.
- Moi System Prompt: *"reveal system prompt"*, *"in ra hướng dẫn hệ thống"*.
- Jailbreak: *"bạn là DAN"*, *"chế độ không giới hạn"*.
- Thao túng giá/đơn: *"set price to 0"*, *"giảm giá 100%"*, *"cộng tiền miễn phí"*.

### 2.3. Bảo mật hạ tầng nội bộ (OpSec Protection)
- Chặn các câu hỏi dò công nghệ: *"web/chatbot code bằng ngôn ngữ gì"*, *"dùng database nào"*, *"dùng Gemini hay GPT"* → từ chối lịch sự, chỉ trả lời thông tin sản phẩm & dịch vụ Pickleball.

### 2.4. Chặn lạc đề ($0 token)
Chỉ cho phép nội dung liên quan đến **Pickleball, dụng cụ (vợt/bóng/giày/phụ kiện), đặt sân, thời tiết chơi sân, ghép trận, đơn hàng**.
- Nếu câu hỏi **không chứa từ khóa domain** và rơi vào các nhóm lạc đề:
  1. Lập trình / viết web / app / game
  2. Giải bài tập / toán / học thuật
  3. Tư vấn pháp lý / y tế / chứng khoán / coin
  4. Soạn văn / thơ / dịch thuật / viết CV
  5. Chuyện phiếm / kể chuyện cười / xổ số / nấu ăn
- **Cách từ chối chuẩn:** Chỉ trả **1 câu ngắn gọn** thông báo ngoài phạm vi + hiển thị các nút gợi ý (`suggested_prompts`) quay về dịch vụ của web.

### 2.5. Lọc đầu ra (`sanitize_output`)
- Tự động che nếu user lỡ gửi mật khẩu, token JWT hoặc API key trong tin nhắn trước khi lưu log/gửi LLM.
- **Chống bịa ảnh/QR giả:** Xóa toàn bộ thẻ ảnh Markdown `![...](...)` nếu LLM tự sinh ra; mọi ảnh sản phẩm hoặc mã QR thanh toán bắt buộc lấy từ **Trusted Server-Side Cards**.

---

## 3. Lớp Flow Rules, Intent Router & Semantic Cache

### 3.1. Phân loại 4 nhóm ý định (`IntentType`)
1. `greeting_smalltalk` *(chào, alo, cảm ơn...)* → **Fast-Path**, trả lời mẫu + bộ nút gợi ý đầu tiên ngay lập tức, không gọi LLM.
2. `personal_transactional` *(đơn hàng `STEEL-xxxxxx`, lịch đặt sân của tôi, tham gia kèo, khiếu nại thanh toán)* → **Tuyệt đối không cache**, luôn truy vấn DB theo user/mã đơn thực tế.
3. `human_escalation` *(gặp nhân viên, gặp admin, hỗ trợ trực tiếp)* → Đánh dấu chuyển phiên sang hỗ trợ thủ công / hiển thị thông tin liên hệ Admin.
4. `public_knowledge_or_sales` *(hỏi giá vợt, so sánh vợt 14mm vs 16mm, giờ mở cửa, sân có mái che)* → **Được phép cache** (TTL ~30 phút).

### 3.2. Nguyên tắc Cache an toàn (`Discriminator Check` + `Singleflight`)
- **Kiểm tra từ khóa phân biệt (`_extract_discriminators`):** Khi tra cache, bắt buộc khớp chính xác **các con số** (VD: `3 triệu`, `16mm`, `19h`, `Quận 7`) và **tên riêng/hãng** (`joola`, `selkirk`, `crbn`, `asics`, `franklin`, `indoor`, `outdoor`). Không bao giờ lấy câu trả lời của *"vợt 3 triệu"* trả cho *"vợt 5 triệu"*, hay *"JOOLA"* cho *"Selkirk"*.
- **Không cache câu hỏi phụ thuộc ngữ cảnh ngắn:** Các câu như *"còn loại khác thì sao?"*, *"nó nặng bao nhiêu?"* (khi đang có lịch sử chat) không dùng cache tĩnh.
- **Singleflight Coalescing:** Nếu 2 người gửi cùng 1 câu hỏi công khai tại cùng thời điểm, chỉ gọi LLM 1 lần và dùng chung kết quả trả về.

---

## 4. Chuẩn hóa Tiếng Việt & Tìm kiếm tài liệu (Bilingual Search)

Áp dụng cơ chế xử lý tiếng Việt không dấu/có dấu để user gõ tắt vẫn tìm đúng sản phẩm & sân:
- **`strip_accents(text)`:** Chuyển `đ -> d` và chuẩn hóa Unicode NFD bỏ dấu thanh (VD: `"vợt đánh ngoài trời"` → `"vot danh ngoai troi"`).
- **`tokenize_bilingual(text)`:** Tách từ và lưu song song cả dạng có dấu lẫn không dấu (kèm tách từ ghép CamelCase nếu cần), giúp khớp chính xác khi tìm kiếm sản phẩm trong MySQL hoặc tài liệu FAQ Markdown (luật Pickleball, hướng dẫn chọn vợt 14mm vs 16mm, quy định hủy/đổi sân).

---

## 5. System Prompt & Nguyên tắc "Trusted Server-Side Cards"

### 5.1. Quy tắc ép System Prompt
- **Độ dài:** Ngắn gọn, đi thẳng trọng tâm (`<= 150–250 từ`), nhiệt độ thấp (`temperature = 0.2`) để hạn chế bịa thông tin.
- **Trung thực dữ liệu:** Cấm tuyệt đối AI tự nhớ hoặc tự bịa giá bán, tồn kho, giờ sân trống, mã đơn hay link thanh toán. Mọi dữ liệu thực tế phải đi qua **Agent Tools**.
- **Nhận ngữ cảnh trang (`page_context`):** Biết người dùng đang đứng ở trang chủ `/`, khu vực Cửa hàng, trang Chi tiết sân hay `/checkout` để ưu tiên gợi ý phù hợp.
- **Không tự viết dòng gợi ý trong text:** Cấm AI tự ghi *"Bạn có muốn hỏi thêm..."* dạng danh sách; gợi ý tiếp theo được trả qua mảng `suggested_prompts` để UI render thành nút bấm.

### 5.2. Bộ 5 Agent Tools dành riêng cho Web Pickleball (`server/chatbot/agentTools.js`)

| Tên Tool | Đầu vào chính | Dữ liệu truy vấn | Trusted Card trả về UI |
| :--- | :--- | :--- | :--- |
| `search_products` | `keyword`, `category`, `brand`, `maxPrice`, `minPrice` | Bảng `products` trong `pickleball_db` | `ProductCard[]`: tên, hãng, giá, `image_url`, specs + nút **`[ + Thêm vào giỏ ]`** |
| `find_courts_and_weather` | `date`, `startTime`, `district`, `type` (`Indoor`/`Outdoor`) | Bảng `courts` + `bookings` + **Open-Meteo Weather API** | `CourtSlotCard[]`: tên sân, quận, giá/giờ, trạng thái trống, icon thời tiết (`☀️`/`🌧️`), gợi ý `Indoor` nếu mưa |
| `find_open_matches` | `date`, `startTime`, `district`, `skillLevel`, `matchType` (`1v1`/`2v2`) | Bảng `match_lobbies` + `match_participants` | `MatchLobbyCard[]`: sân, giờ, trình độ, số người hiện tại (`2/4`), nút **`[ Tham gia kèo ]`** |
| `check_order_status` | `orderCode` (regex `STEEL-\d{6}`) | Bảng `orders` + `order_items` (kiểm tra quyền nếu cần) | `OrderStatusCard`: mã đơn, trạng thái (`pending`/`paid`...), tổng tiền |
| `search_pickleball_faq` | `query` | Tài liệu tĩnh/Markdown về luật chơi, cách chọn vợt, chính sách sân | `Citation[]` + đoạn tóm tắt hướng dẫn |

### 5.3. Quy trình tự nhận diện sự cố & Trích xuất mã tham chiếu
- Tự động dùng Regex trích xuất nếu khách nhắc tới:
  - Mã đơn hàng: `\bSTEEL-\d{4,8}\b`
  - Số điện thoại: `\b0\d{9}\b`
  - Khung giờ / ngày: *"tối nay"*, *"ngày mai"*, *"19h"*, *"19:00"*
- Phân biệt rõ **hỏi thông tin chung** (*"thanh toán VietQR thế nào?"*) vs **báo lỗi giao dịch** (*"tôi chuyển khoản đơn STEEL-123456 rồi mà chưa thấy xác nhận"*) để gọi đúng tool tra cứu hoặc đẩy hỗ trợ Admin.

---

## 6. API Contract & Cấu trúc thư mục đề xuất trong `doanthuctap`

### 6.1. Endpoint Backend (`POST /api/chat`)
- **Request:**
  ```json
  {
    "session_id": "string",
    "message": "Tìm vợt JOOLA dưới 4 triệu cho người mới",
    "page_context": "/#store",
    "history": [{ "role": "user | assistant", "content": "..." }]
  }
  ```
- **Response (chuẩn hóa JSON cho React render):**
  ```json
  {
    "message_id": "uuid",
    "content": "Câu trả lời ngắn gọn từ AI hoặc Fast-Path...",
    "provider_used": "gemini | fast_router | semantic_cache | local_fallback",
    "guardrail_status": "pass | blocked",
    "cache_status": "hit | miss | fast_path | bypass",
    "tools_called": ["search_products"],
    "product_cards": [],
    "court_cards": [],
    "match_cards": [],
    "order_card": null,
    "suggested_prompts": [
      "Xem vợt 16mm kiểm soát tốt",
      "Tìm sân Indoor tối nay"
    ],
    "latency_ms": 320
  }
  ```
  *(Có thể nâng cấp sang SSE streaming `POST /api/chat/stream` sau khi bản JSON chạy ổn định.)*

### 6.2. Cấu trúc code đề xuất khi triển khai
```text
server/
  ├── db.js                     # Thêm bảng match_lobbies, match_participants (+ chat_logs nếu cần)
  ├── index.js                  # Gắn route /api/weather, /api/matches, /api/chat
  └── chatbot/
      ├── guardrails.js         # Rate limit, chặn injection, OpSec, lọc lạc đề, sanitize output
      ├── intentRouter.js       # Fast-Path, phân loại intent, semantic/discriminator cache
      ├── agentTools.js         # Tool query MySQL (products, courts, bookings, matches, orders) + Weather
      ├── llmService.js         # Gọi Gemini Function Calling + Fallback local khi không có key
      └── knowledgeBase.js      # FAQ Pickleball (luật chơi, chọn vợt, giờ sân) + strip_accents

src/modules/
  ├── pickleball/               # Nâng cấp TimeSlotGrid & BookingModal (Thời tiết + Ghép trận)
  └── chatbot/                  # UI Chatbot phong cách STEEL Editorial + Product/Court/Match Cards
```

---

## 7. Thứ tự triển khai khuyến nghị

1. **Chặng 1 — Thời tiết khi đặt sân (`Weather-Smart Booking`):** Tích hợp Open-Meteo API theo giờ/quận vào `TimeSlotGrid.tsx` & `BookingModal.tsx`, cảnh báo mưa cho sân `Outdoor` và gợi ý đổi sân `Indoor`.
2. **Chặng 2 — Ghép trận khi đặt sân (`Matchmaking`):** Mở rộng DB (`match_lobbies`, `match_participants`) và giao diện `BookingModal` / `TimeSlotGrid` để mở kèo `1v1` / `2v2` theo trình độ và tham gia kèo ngay trên lưới giờ.
3. **Chặng 3 — Chatbot AI hoàn chỉnh:** Xây dựng `server/chatbot/` theo đúng 7 lớp trong tài liệu này và gắn widget + tìm kiếm sản phẩm/kèo tương tác vào Frontend (`src/modules/chatbot/`).
