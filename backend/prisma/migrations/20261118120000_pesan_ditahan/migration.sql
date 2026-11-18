-- Pengiriman email dan WhatsApp bisa dimatikan sementara (MESSAGING_PAUSED, permintaan pengguna 2026-11-18): pesan
-- selama itu dicatat berstatus `ditahan` dan tidak pernah dikirim otomatis, juga setelah pengiriman dinyalakan lagi.
ALTER TYPE "notification_status" ADD VALUE 'ditahan';
