---
name: docker-deploy-ops
description: Cấu hình Docker, Docker Compose và checklist triển khai production cho hệ thống PeakGear (MedusaJS + Next.js + Redis + Supabase).
---

# Quy chuẩn Đóng gói & Triển khai Production (PeakGear)

Repo hiện chưa có `Dockerfile` hay `docker-compose.yml`. Khi thêm các file đó hoặc chuẩn bị deploy lên server, bắt buộc kiểm tra:

## 1. Cấu hình Container & Network
- **MedusaJS Backend**: Chạy lệnh `npx medusa db:migrate` trước khi start server production (`npm run start`). Khai báo `healthcheck` trỏ tới `/health`.
- **Next.js Storefront**: Bật `output: "standalone"` trong `next.config.mjs` để giảm dung lượng Docker image. Lưu ý các biến `NEXT_PUBLIC_*` phải được truyền dưới dạng `ARG` ngay lúc `docker build`.
- **Redis**: Bắt buộc có service `redis` (hoặc Upstash URL) cho Medusa Event Bus và Cache module trong môi trường production.

## 2. Kết nối Database (Supabase PostgreSQL)
- Đảm bảo chuỗi `DATABASE_URL` có tham số `?sslmode=require` (hoặc cấu hình `ssl: { rejectUnauthorized: false }` trong `medusa-config.ts`) để tránh lỗi từ chối kết nối SSL khi chạy trong container.
- Tách biệt connection pooler (port `6543` cho query app) và direct connection (port `5432` cho `db:migrate`).

## 3. Bảo mật & CORS
- Kiểm tra `STORE_CORS` và `ADMIN_CORS` trong `.env` của Medusa phải khớp chính xác với domain/IP public của Next.js (không thừa dấu `/` ở cuối).
- Không bao giờ commit file `.env` chứa `JWT_SECRET`, `COOKIE_SECRET` hay Supabase Service Role Key lên Git.