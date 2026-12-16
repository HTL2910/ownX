# Build Your Own X — Hệ Thống Học Trực Quan & Sổ Tay Bản Chất

Trang web tĩnh tổng hợp và trực quan hóa kiến thức từ [Build Your Own X](https://github.com/HTL2910/build-your-own-x), tối ưu để học hiểu bản chất qua mô phỏng tương tác trực tiếp trên GitHub Pages.

## Truy cập trực tiếp trên web

- **Trang chủ (Master Hub):** https://htl2910.github.io/ownX/
- **30 Phòng Lab Trực Quan (tất cả chủ đề còn lại):** https://htl2910.github.io/ownX/lab.html
- **AI Model Visual Interactive Lab (7 bước):** https://htl2910.github.io/ownX/AIModel.html
- **Sơ đồ tư duy Pan/Zoom tương tác:** https://htl2910.github.io/ownX/mindmap.html
- **Sổ tay bản chất 31 chủ đề:** https://htl2910.github.io/ownX/topic.html

## Cấu trúc hệ thống

1. [`index.html`](https://htl2910.github.io/ownX/index.html) — Bảng điều khiển trung tâm gồm 7 lĩnh vực, 31 chủ đề và 383 tài liệu tham khảo gốc, đồng bộ tiến độ học tập.
2. [`lab.html`](https://htl2910.github.io/ownX/lab.html) + `labs/*.js` — Hệ thống **90 phòng mô phỏng trực quan** phủ toàn bộ 30 chủ đề (`?t=<slug>`): lý thuyết + công thức cốt lõi, mô phỏng chạy số thật (Canvas/SVG/bảng tính từng bước), 3 ý chốt bản chất, quiz kiểm tra nhanh và tài liệu gốc đồng bộ.
3. [`AIModel.html`](https://htl2910.github.io/ownX/AIModel.html) — Phòng thí nghiệm chuyên sâu cho chủ đề AI Model với 7 mô phỏng tương tác (BPE & Vector Cosine, Self-Attention Q/K/V & Causal Mask, Transformer & Decoding, Majority Voting & GRPO, RAG Hybrid, Coding Agent Loop, Diffusion & Superposition/SAE) kèm 7 quiz.
4. [`mindmap.html`](https://htl2910.github.io/ownX/mindmap.html) — Sơ đồ tư duy SVG toàn cục hỗ trợ Pan/Zoom, Focus Mode thu gọn nhánh phụ và bảng đọc chi tiết (`?mode=all` & `?mode=ai`).
5. [`topic.html`](https://htl2910.github.io/ownX/topic.html) — Sổ tay đào sâu cho cả 31 chủ đề (`?t=<slug>`), mỗi chủ đề gồm 5 trụ cột bản chất (155 trụ cột), 93 Q&A, sơ đồ nhánh mini và toàn bộ liên kết gốc.

## Lưu trữ tiến độ học tập

Mọi trạng thái hoàn thành (`byox_tracker_v1`, `byox_concepts_v1`, `byox_aimodel_lab_v1`, `byox_labs_v1`) và giao diện sáng/tối được lưu tự động trong `localStorage` trên cùng origin `https://htl2910.github.io/ownX/`. Dùng nút **Xuất JSON / Nhập JSON** trên `index.html` để sao lưu hoặc chuyển tiến độ sang thiết bị khác.
