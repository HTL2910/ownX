# Build Your Own X — Hệ Thống Học Trực Quan & Sổ Tay Bản Chất

Trang web tĩnh tổng hợp và trực quan hóa kiến thức từ [Build Your Own X](https://github.com/HTL2910/build-your-own-x), tối ưu để học trực tiếp trên trình duyệt qua GitHub Pages.

## Truy cập trực tiếp trên web

- **Trang chủ (Master Hub):** https://htl2910.github.io/ownX/
- **AI Model Visual Interactive Lab:** https://htl2910.github.io/ownX/AIModel.html
- **Sơ đồ tư duy Pan/Zoom tương tác:** https://htl2910.github.io/ownX/mindmap.html
- **Sổ tay bản chất 31 chủ đề:** https://htl2910.github.io/ownX/topic.html

## Cấu trúc các trang

1. [`index.html`](https://htl2910.github.io/ownX/index.html) — Bảng điều khiển trung tâm gồm 7 lĩnh vực, 31 chủ đề và 383 tài liệu tham khảo gốc, đồng bộ tiến độ học tập.
2. [`AIModel.html`](https://htl2910.github.io/ownX/AIModel.html) — Phòng thí nghiệm mô phỏng trực quan theo lộ trình Dễ → Sâu với 7 bài lab tương tác (BPE & Vector Cosine, Self-Attention & Causal Mask, Transformer & Decoding, Majority Voting & GRPO, RAG Hybrid, Coding Agent Loop, Diffusion & Superposition/SAE) kèm 7 bài kiểm tra và liên kết nguồn gốc.
3. [`mindmap.html`](https://htl2910.github.io/ownX/mindmap.html) — Sơ đồ tư duy SVG toàn cục hỗ trợ Pan/Zoom, Focus Mode thu gọn nhánh phụ, bảng đọc chi tiết và 2 chế độ (`?mode=all` và `?mode=ai`).
4. [`topic.html`](https://htl2910.github.io/ownX/topic.html) — Sổ tay đào sâu cho cả 31 chủ đề (`?t=<slug>`), mỗi chủ đề gồm 5 trụ cột bản chất (155 trụ cột), 93 câu hỏi Q&A, sơ đồ nhánh mini và toàn bộ liên kết gốc.

## Lưu trữ tiến độ học tập

Mọi trạng thái hoàn thành, ghi chú và giao diện sáng/tối được lưu tự động trong `localStorage` trên cùng origin `https://htl2910.github.io/ownX/` nên đồng bộ xuyên suốt giữa 4 trang. Khi cần sao lưu hoặc chuyển sang thiết bị khác, dùng tính năng **Export / Import JSON** tích hợp sẵn trong `index.html`, `topic.html` và `mindmap.html`.
