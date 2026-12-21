# Hướng Dẫn Tích Hợp & Kiểm Thử Cổng Thanh Toán MoMo (StudyHub)

## 1. Cấu hình biến môi trường (.env)
Khai báo các biến môi trường cho MoMo trong file `.env`:

```env
# MoMo Sandbox Credentials
MOMO_PARTNER_CODE=MOMO
MOMO_ACCESS_KEY=F8BBA842ECF85
MOMO_SECRET_KEY=K951B6PE1waDMi640xX08PD3vg6EkVlz
MOMO_ENDPOINT=https://test-payment.momo.vn/v2/gateway/api/create
MOMO_QUERY_ENDPOINT=https://test-payment.momo.vn/v2/gateway/api/query
MOMO_REDIRECT_URL=http://localhost:5173/payment/momo/result
MOMO_IPN_URL=http://localhost:5000/api/payments/momo/ipn

# Chế độ Dev Mock (Bật true để bỏ qua cổng thẻ MoMo Sandbox khi cổng test bị lỗi)
PAYMENT_MOCK=true
```

> **Lưu ý bảo mật:** Khi triển khai production (`NODE_ENV=production`), cờ `PAYMENT_MOCK` sẽ bị vô hiệu hóa hoàn toàn bởi hệ thống.

---

## 2. Công cụ chẩn đoán độc lập (MoMo Diagnostic Script)
Để kiểm tra xem endpoint của MoMo và chữ ký HMAC SHA256 có hợp lệ hay không mà không phụ thuộc vào Database hay Web App:

```bash
npm run momo:diagnose
```
Script sẽ khởi tạo 2 giao dịch thử nghiệm 10.000đ (`payWithATM` và `captureWallet`) và in ra `payUrl` tương ứng.

---

## 3. Cách test IPN thật từ MoMo về Localhost (Ngrok / Cloudflared)
Do MoMo IPN là cơ chế Webhook Server-to-Server, server MoMo không thể gọi trực tiếp tới `http://localhost:5000`. Khi muốn thử nghiệm luồng IPN thật từ server MoMo:

### Cách 1: Sử dụng Ngrok
1. Cài đặt và mở terminal chạy lệnh:
   ```bash
   ngrok http 5000
   ```
2. Ngrok sẽ cấp cho bạn một domain public HTTPS (ví dụ: `https://abcd-1234.ngrok-free.app`).
3. Cập nhật biến `MOMO_IPN_URL` trong file `.env`:
   ```env
   MOMO_IPN_URL=https://abcd-1234.ngrok-free.app/api/payments/momo/ipn
   ```
4. Khởi động lại backend server (`npm run dev`). Giờ đây MoMo có thể bắn IPN trực tiếp về máy của bạn.

### Cách 2: Sử dụng Cloudflared Tunnel
1. Chạy lệnh:
   ```bash
   cloudflared tunnel --url http://localhost:5000
   ```
2. Sao chép URL `https://...trycloudflare.com` được cấp và gán vào `MOMO_IPN_URL` trong `.env`.

---

## 4. Chế độ Mock Thanh Toán cho Developer (`PAYMENT_MOCK=true`)
Khi cổng test thẻ Napas của MoMo Sandbox gặp trục trặc (báo lỗi *Transaction rejected by the issuers of the payment accounts*):
1. Đặt `PAYMENT_MOCK=true` trong `.env`.
2. Khi học viên chọn thanh toán MoMo trên website:
   - Hệ thống tự động tạo đơn hàng, kích hoạt ghi danh toàn bộ khóa học vào tài khoản học viên (idempotent, không trùng lặp).
   - Tự động sinh lịch sử giao dịch sinh viên và gửi email xác nhận.
   - Trả `payUrl` chuyển hướng thẳng về trang kết quả thành công mà không gọi MoMo Gateway.
3. Khi muốn thử nghiệm với cổng MoMo thật hoặc Sandbox thật, chỉ cần đặt `PAYMENT_MOCK=false`.
