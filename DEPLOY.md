# Hướng dẫn Deploy StudyHub (Frontend → Vercel, Backend → Render)

Tài liệu này hướng dẫn từng bước đưa **StudyHub** lên hosting miễn phí:
- **Frontend** (`web/frontend`): **Vercel**
- **Backend** (`web/backend`): **Render**
- **Database**: **MongoDB Atlas**

> **Lưu ý bảo mật:** File `.env` đã nằm trong `.gitignore` — **tuyệt đối không** push file `.env` thật lên GitHub. Hãy copy các giá trị bí mật trực tiếp vào **Environment Variables** trên Dashboard của Render và Vercel.

---

## Bước 1: Push mã nguồn lên GitHub

Kiểm tra nhanh trước khi push:
```bash
git status
git ls-files "*.env*"
```
Đảm bảo chỉ thấy `web/backend/.env.example` và `web/frontend/.env.example` (không thấy `.env` thật). Sau đó commit & push toàn bộ lên GitHub.

---

## Bước 2: Mở kết nối MongoDB Atlas

1. Đăng nhập **MongoDB Atlas** → chọn Cluster đang dùng.
2. Vào **Network Access** → **Add IP Address**.
3. Chọn **Allow Access from Anywhere (`0.0.0.0/0`)** → **Confirm**.
   *(Bắt buộc để server Render có thể kết nối tới MongoDB Atlas.)*

---

## Bước 3: Deploy Backend lên Render (`web/backend`)

### Cách A: Tự động bằng Blueprint (`render.yaml` đã tạo sẵn ở gốc repo)
1. Đăng nhập [render.com](https://render.com) → **New** → **Blueprint**.
2. Kết nối repo GitHub chứa StudyHub.
3. Render sẽ tự đọc file `render.yaml` (`rootDir: web/backend`, `buildCommand: npm ci --omit=dev`, `startCommand: npm start`, `healthCheckPath: /health`, `region: singapore`).
4. Điền các biến môi trường có `sync: false` bên dưới rồi nhấn **Apply**.

### Cách B: Tạo thủ công (Web Service)
1. Vào **New** → **Web Service** → chọn repo GitHub.
2. Cấu hình:
   - **Name**: `studyhub-backend`
   - **Region**: `Singapore (Southeast Asia)`
   - **Root Directory**: `web/backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm ci --omit=dev`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/health`
   - **Instance Type**: `Free`

### Danh sách Environment Variables cần khai báo trên Render

| Biến | Giá trị mẫu / Ghi chú |
|---|---|
| `NODE_ENV` | `production` |
| `ALLOW_VERCEL_PREVIEWS` | `true` (cho phép mọi domain `*.vercel.app`) |
| `MONGODB_URI` | Chuỗi kết nối MongoDB Atlas |
| `JWT_SECRET` | Chuỗi bí mật ngẫu nhiên (tối thiểu 32 ký tự) |
| `JWT_EXPIRES_IN` | `1d` |
| `REFRESH_TOKEN_SECRET` | Chuỗi bí mật refresh token khác `JWT_SECRET` |
| `REFRESH_TOKEN_EXPIRES_IN` | `7d` |
| `CLIENT_URL` | `https://<ten-project>.vercel.app` *(cập nhật sau Bước 4)* |
| `FRONTEND_URL` | `https://<ten-project>.vercel.app` *(cập nhật sau Bước 4)* |
| `ADMIN_FRONTEND_URL` | `https://<ten-project>.vercel.app` *(cập nhật sau Bước 4)* |
| `CORS_ORIGINS` | *(Tùy chọn)* Domain custom bổ sung, cách nhau dấu phẩy |
| `GOOGLE_CLIENT_ID` | Client ID từ Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Client Secret từ Google Cloud Console |
| `GOOGLE_REDIRECT_URI` | `https://<ten-backend>.onrender.com/auth/google/callback` |
| `CLOUDINARY_CLOUD_NAME` | Tên cloud Cloudinary |
| `CLOUDINARY_API_KEY` | API key Cloudinary |
| `CLOUDINARY_API_SECRET` | API secret Cloudinary |
| `BREVO_API_KEY` | API key Brevo (gửi OTP/email) |
| `BREVO_SENDER_EMAIL` | Email đã xác thực trên Brevo |
| `BREVO_SENDER_NAME` | `StudyHub` |
| `GEMINI_API_KEY` | API key Google Gemini *(nếu dùng)* |
| `BEEKNOEE_API_KEY` | API key Beeknoee |
| `BEEKNOEE_BASE_URL` | `https://platform.beeknoee.com/api/v1` |
| `AI_MODEL` | `bee-tok/claude-haiku-5-5` |
| `AI_TEACHER_MODEL` | `bee/gpt-6-luna` |
| `AI_ADMIN_MODEL` | `bee/claude-sonnet-5` |
| `AI_DEMAND_THRESHOLD` | `3` |
| `MOMO_PARTNER_CODE` | `MOMO` *(hoặc thông tin MoMo thật)* |
| `MOMO_ACCESS_KEY` | Access Key MoMo |
| `MOMO_SECRET_KEY` | Secret Key MoMo |
| `MOMO_ENDPOINT` | `https://test-payment.momo.vn/v2/gateway/api/create` |
| `MOMO_QUERY_ENDPOINT` | `https://test-payment.momo.vn/v2/gateway/api/query` |
| `MOMO_REDIRECT_URL` | `https://<ten-project>.vercel.app/payment/momo/result` |
| `MOMO_IPN_URL` | `https://<ten-backend>.onrender.com/api/payments/momo/ipn` |
| `PAYMENT_MOCK` | `false` |
| `SEPAY_WEBHOOK_SECRET` | Secret webhook SePay *(nếu dùng)* |

Sau khi deploy xong, mở `https://<ten-backend>.onrender.com/health` kiểm tra trả về:
```json
{ "status": "OK", "message": "StudyHub Backend API is running" }
```

---

## Bước 4: Deploy Frontend lên Vercel (`web/frontend`)

1. Đăng nhập [vercel.com](https://vercel.com) → **Add New** → **Project** → import repo GitHub StudyHub.
2. Cấu hình:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `web/frontend` *(rất quan trọng!)*
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Thêm **Environment Variables** trên Vercel (thay `<ten-backend>` bằng URL Render thật ở Bước 3):

| Biến | Giá trị |
|---|---|
| `VITE_API_URL` | `https://<ten-backend>.onrender.com/api` *(phải có `/api`, không có dấu `/` cuối)* |
| `VITE_SOCKET_URL` | `https://<ten-backend>.onrender.com` *(không có `/api`)* |
| `VITE_APP_URL` | `https://<ten-project>.vercel.app` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Client ID *(giống bên backend)* |
| `VITE_CLOUDINARY_CLOUD_NAME` | Tên cloud Cloudinary |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | `studyhubMedia` |
| `VITE_GEMINI_API_KEY` | *(Tùy chọn)* API key Gemini nếu gọi client-side |

4. Nhấn **Deploy** và chờ build hoàn tất. File `web/frontend/vercel.json` đã cấu hình sẵn SPA rewrite (reload trang con không bị lỗi 404) và cache/security headers.

---

## Bước 5: Liên kết Frontend ↔ Backend & Dịch vụ bên ngoài

1. **Quay lại Render** → cập nhật các biến sau thành domain Vercel thật của bạn (rồi **Save** để Render redeploy):
   - `CLIENT_URL=https://<ten-project>.vercel.app`
   - `FRONTEND_URL=https://<ten-project>.vercel.app`
   - `ADMIN_FRONTEND_URL=https://<ten-project>.vercel.app`
   - `MOMO_REDIRECT_URL=https://<ten-project>.vercel.app/payment/momo/result`
2. **Google Cloud Console** (nếu dùng Google Login / Google Drive):
   - **Authorized JavaScript origins**: thêm `https://<ten-project>.vercel.app`
   - **Authorized redirect URIs**: thêm `https://<ten-backend>.onrender.com/auth/google/callback`
3. **SePay Dashboard** (nếu dùng webhook chuyển khoản):
   - Đặt Webhook URL thành `https://<ten-backend>.onrender.com/webhook/sepay`
4. **Cập nhật `VITE_APP_URL` trên Vercel** thành domain chính thức của Vercel (nếu chưa có lúc deploy lần đầu) rồi **Redeploy** frontend.

---

## Bước 6: Lưu ý khi dùng Render Free Tier

- Gói Free của Render sẽ **tự ngủ (sleep) sau 15 phút không có request**; lần truy cập đầu tiên sau khi ngủ mất khoảng **30–50 giây** để khởi động lại.
- Để tránh cold start, bạn có thể dùng dịch vụ miễn phí như **UptimeRobot** ping URL `https://<ten-backend>.onrender.com/health` mỗi **10–14 phút**.
- Socket.IO chat realtime đã được cấu hình dùng chung bộ kiểm tra CORS với Express (`credentials: true`, hỗ trợ cả `websocket` và `polling`) nên hoạt động tốt qua HTTPS của Render + Vercel.

