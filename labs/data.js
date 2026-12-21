window.BYOX_LABS = window.BYOX_LABS || {};

(function () {
  "use strict";

  // Deterministic 64-bit mix hash (two independent 32-bit FNV/Murmur lanes -> 16 hex chars)
  function hash64Hex(input) {
    const str = String(input);
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= c + ((i + 1) * 31);
      h2 = Math.imul(h2, 0x85ebca6b);
      h2 ^= h2 >>> 13;
    }
    h1 ^= h1 >>> 16;
    h1 = Math.imul(h1, 0x85ebca6b);
    h1 ^= h1 >>> 13;
    h1 = Math.imul(h1, 0xc2b2ae35);
    h1 ^= h1 >>> 16;

    h2 ^= h2 >>> 16;
    h2 = Math.imul(h2, 0xc2b2ae35);
    h2 ^= h2 >>> 13;
    h2 = Math.imul(h2, 0x27d4eb2f);
    h2 ^= h2 >>> 15;

    const p1 = (h1 >>> 0).toString(16).padStart(8, "0");
    const p2 = (h2 >>> 0).toString(16).padStart(8, "0");
    return p1 + p2;
  }

  function themePalette(isDark) {
    return isDark
      ? {
          bg: "#131b24",
          bgAlt: "#192430",
          border: "#263445",
          text: "#e6edf3",
          muted: "#94a3b8",
          brand: "#34d399",
          brandSoft: "#0c2b22",
          blue: "#60a5fa",
          blueSoft: "#0f2038",
          warn: "#fbbf24",
          warnSoft: "#2b1e08",
          danger: "#f87171",
          dangerSoft: "#321216"
        }
      : {
          bg: "#ffffff",
          bgAlt: "#f1f5f9",
          border: "#dce3ec",
          text: "#0f172a",
          muted: "#475569",
          brand: "#047857",
          brandSoft: "#ecfdf5",
          blue: "#1d4ed8",
          blueSoft: "#eff6ff",
          warn: "#b45309",
          warnSoft: "#fffbeb",
          danger: "#b91c1c",
          dangerSoft: "#fef2f2"
        };
  }

  // =========================================================================
  // TOPIC 1: DATABASE
  // =========================================================================
  window.BYOX_LABS["database"] = {
    summary:
      "Cơ sở dữ liệu đi từ tổ chức chỉ mục B-Tree O(log N) để tránh quét toàn bảng O(N), đến nhật ký Write-Ahead Log (WAL) bảo toàn tính nguyên tử khi sập nguồn, và cuối cùng là MVCC Snapshot giúp đọc-ghi đồng thời không khóa nhau.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Full Table Scan O(N) vs B-Tree Index O(log N) — Tìm kiếm có chỉ mục",
        problem:
          "Khi bảng có hàng triệu dòng nằm tuần tự trên đĩa, việc duyệt từng dòng để tìm một khóa tốn O(N) I/O. Làm sao cấu trúc cây B-Tree rút số lần đọc trang xuống chỉ còn O(log_B N)?",
        theory: {
          summary: "Nguyên lý phân nhánh cây B-Tree bậc B & Độ phức tạp I/O",
          formula: "Chi phí tìm kiếm: Full Scan = O(N)  vs  B-Tree = O(log_B N)  (với chiều cao h = 3)",
          cards: [
            {
              label: "Full Table Scan",
              desc: "Đọc tuần tự từng dòng từ đầu đến cuối bảng cho đến khi gặp khóa hoặc hết bảng (trung bình N/2, xấu nhất N)."
            },
            {
              label: "B-Tree (Root → Internal → Leaf)",
              desc: "Mỗi nút giữ các khóa dẫn đường đã sắp xếp; mỗi bước so sánh thu hẹp không gian tìm kiếm theo hệ số nhánh B."
            },
            {
              label: "Chi phí thực tế",
              desc: "Với 15 dòng (bậc 3), B-Tree luôn chỉ thăm đúng 3 nút; ở quy mô 10 triệu dòng (bậc 500), chiều cao cây vẫn chỉ ~3–4 tầng."
            }
          ],
          steps: [
            "Đặt khóa k cần tìm (1..99) và bắt đầu tại nút Root [37 | 68].",
            "Nếu k < 37 đi nhánh trái; 37 ≤ k < 68 đi nhánh giữa; k ≥ 68 đi nhánh phải để xuống tầng Internal.",
            "Tại nút Internal, lặp lại phép so sánh ngưỡng để rẽ đúng vào 1 nút Leaf chứa dải khóa mục tiêu."
          ]
        },
        points: [
          "Full Table Scan tăng tuyến tính O(N) theo số dòng; nếu khóa không tồn tại phải quét đủ 100% bảng.",
          "B-Tree giữ cây cân bằng tuyệt đối: mọi lá đều nằm ở cùng độ sâu h = O(log_B N).",
          "Chỉ mục đánh đổi thêm chi phí ghi và dung lượng lưu cây để tăng tốc độ đọc gấp hàng nghìn lần."
        ],
        quiz: {
          q: "Trong cây B-Tree cân bằng 3 tầng (Root → Internal → Leaf), tìm một khóa KHÔNG tồn tại trong bảng 15 dòng cần thăm bao nhiêu nút cây?",
          options: [
            "Đúng 3 nút (Root → Internal → Leaf) rồi kết luận không có",
            "Phải duyệt toàn bộ 7 nút Leaf để chắc chắn không tồn tại",
            "Chỉ 1 nút Root là đủ biết chắc chắn khóa có hay không"
          ],
          answer: 0,
          explain:
            "Ở mỗi tầng, khóa dẫn đường chỉ ra duy nhất 1 nhánh có thể chứa giá trị cần tìm; tới nút Leaf tương ứng nếu không thấy nghĩa là khóa không tồn tại."
        },
        mount(box, helpers) {
          const rows = [4, 9, 12, 18, 25, 31, 37, 45, 53, 60, 68, 72, 81, 88, 95];
          const treeNodes = {
            root: { id: "root", label: "Root", keys: [37, 68], x: 340, y: 34, w: 120 },
            int0: { id: "int0", label: "Internal L", keys: [12, 25], x: 120, y: 118, w: 112 },
            int1: { id: "int1", label: "Internal M", keys: [53], x: 340, y: 118, w: 96 },
            int2: { id: "int2", label: "Internal R", keys: [81], x: 560, y: 118, w: 96 },
            leaf0: { id: "leaf0", label: "Leaf 1", keys: [4, 9], x: 58, y: 206, w: 78 },
            leaf1: { id: "leaf1", label: "Leaf 2", keys: [12, 18], x: 146, y: 206, w: 82 },
            leaf2: { id: "leaf2", label: "Leaf 3", keys: [25, 31], x: 234, y: 206, w: 82 },
            leaf3: { id: "leaf3", label: "Leaf 4", keys: [37, 45], x: 322, y: 206, w: 82 },
            leaf4: { id: "leaf4", label: "Leaf 5", keys: [53, 60], x: 410, y: 206, w: 82 },
            leaf5: { id: "leaf5", label: "Leaf 6", keys: [68, 72], x: 500, y: 206, w: 82 },
            leaf6: { id: "leaf6", label: "Leaf 7", keys: [81, 88, 95], x: 604, y: 206, w: 108 }
          };

          const edges = [
            ["root", "int0"],
            ["root", "int1"],
            ["root", "int2"],
            ["int0", "leaf0"],
            ["int0", "leaf1"],
            ["int0", "leaf2"],
            ["int1", "leaf3"],
            ["int1", "leaf4"],
            ["int2", "leaf5"],
            ["int2", "leaf6"]
          ];

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng đường đi B-Tree (Order 3) vs Full Scan</span>
              <div class="lab-controls">
                <label class="mono" style="font-size:0.82rem;">Khóa cần tìm (1..99):
                  <input type="number" class="lab-input db1-key" min="1" max="99" value="45" style="width:82px;display:inline-block;padding:0.3rem 0.5rem;">
                </label>
                <button type="button" class="btn-primary db1-search">Tìm kiếm</button>
              </div>
            </div>
            <div class="word-chips db1-presets"></div>
            <div class="split-2" style="align-items:center;">
              <div class="badge badge-warn mono db1-scan-stat" style="justify-content:center;padding:0.45rem 0.7rem;"></div>
              <div class="badge badge-brand mono db1-tree-stat" style="justify-content:center;padding:0.45rem 0.7rem;"></div>
            </div>
            <div class="svg-panel">
              <svg class="db1-svg" viewBox="0 0 680 256" width="680" height="256" role="img" aria-label="Sơ đồ cây B-Tree"></svg>
            </div>
            <div class="split-2">
              <div>
                <div style="font-size:0.78rem;font-weight:700;color:var(--muted);margin-bottom:0.35rem;">FULL TABLE SCAN (15 DÒNG TUẦN TỰ)</div>
                <div class="vote-grid db1-rows" style="grid-template-columns:repeat(auto-fill,minmax(56px,1fr));"></div>
              </div>
              <div>
                <div style="font-size:0.78rem;font-weight:700;color:var(--muted);margin-bottom:0.35rem;">NHẬT KÝ DUYỆT CÂY B-TREE</div>
                <div class="log-box db1-log" style="min-height:110px;"></div>
              </div>
            </div>
          `;

          const presets = [12, 45, 50, 72, 95, 3];
          const presetWrap = box.querySelector(".db1-presets");
          const inputEl = box.querySelector(".db1-key");
          const searchBtn = box.querySelector(".db1-search");
          const scanStat = box.querySelector(".db1-scan-stat");
          const treeStat = box.querySelector(".db1-tree-stat");
          const svgEl = box.querySelector(".db1-svg");
          const rowsWrap = box.querySelector(".db1-rows");
          const logEl = box.querySelector(".db1-log");

          let currentKey = 45;

          for (const p of presets) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "word-btn";
            btn.textContent = p === 50 || p === 3 ? `Tìm ${p} (không có)` : `Tìm ${p}`;
            btn.addEventListener("click", () => {
              inputEl.value = String(p);
              currentKey = p;
              render();
            });
            presetWrap.appendChild(btn);
          }

          function traceBTree(k) {
            const path = ["root"];
            const steps = [];
            let intId = "";
            if (k < 37) {
              intId = "int0";
              steps.push(`1. Root [37 | 68]: ${k} < 37 → rẽ nhánh TRÁI (${treeNodes.int0.label})`);
            } else if (k < 68) {
              intId = "int1";
              steps.push(`1. Root [37 | 68]: 37 ≤ ${k} < 68 → rẽ nhánh GIỮA (${treeNodes.int1.label})`);
            } else {
              intId = "int2";
              steps.push(`1. Root [37 | 68]: ${k} ≥ 68 → rẽ nhánh PHẢI (${treeNodes.int2.label})`);
            }
            path.push(intId);

            let leafId = "";
            if (intId === "int0") {
              if (k < 12) {
                leafId = "leaf0";
                steps.push(`2. Internal L [12 | 25]: ${k} < 12 → xuống Leaf 1`);
              } else if (k < 25) {
                leafId = "leaf1";
                steps.push(`2. Internal L [12 | 25]: 12 ≤ ${k} < 25 → xuống Leaf 2`);
              } else {
                leafId = "leaf2";
                steps.push(`2. Internal L [12 | 25]: ${k} ≥ 25 → xuống Leaf 3`);
              }
            } else if (intId === "int1") {
              if (k < 53) {
                leafId = "leaf3";
                steps.push(`2. Internal M [53]: ${k} < 53 → xuống Leaf 4`);
              } else {
                leafId = "leaf4";
                steps.push(`2. Internal M [53]: ${k} ≥ 53 → xuống Leaf 5`);
              }
            } else {
              if (k < 81) {
                leafId = "leaf5";
                steps.push(`2. Internal R [81]: ${k} < 81 → xuống Leaf 6`);
              } else {
                leafId = "leaf6";
                steps.push(`2. Internal R [81]: ${k} ≥ 81 → xuống Leaf 7`);
              }
            }
            path.push(leafId);

            const leafKeys = treeNodes[leafId].keys;
            const found = leafKeys.includes(k);
            steps.push(
              `3. ${treeNodes[leafId].label} [${leafKeys.join(", ")}]: ` +
                (found ? `KHỚP khóa ${k} ✓` : `Không thấy ${k} → dừng tìm ✗`)
            );
            return { path, found, steps };
          }

          function render() {
            const k = Math.max(1, Math.min(99, Math.round(Number(inputEl.value) || 45)));
            currentKey = k;
            inputEl.value = String(k);

            const pal = themePalette(helpers.isDark());
            const bt = traceBTree(k);
            const foundIdx = rows.indexOf(k);
            const scanVisited = foundIdx >= 0 ? foundIdx + 1 : rows.length;

            scanStat.textContent =
              foundIdx >= 0
                ? `Full Scan: ${scanVisited} / 15 rows (tìm thấy ở dòng #${scanVisited})`
                : `Full Scan: 15 / 15 rows (quét hết bảng, không thấy)`;
            treeStat.textContent = `B-Tree: ${bt.path.length} nodes (${bt.path.map((id) => treeNodes[id].label).join(" → ")})`;

            // Render SVG
            const activeEdges = new Set([
              `${bt.path[0]}->${bt.path[1]}`,
              `${bt.path[1]}->${bt.path[2]}`
            ]);
            const pathSet = new Set(bt.path);

            let svgHtml = "";
            for (const [u, v] of edges) {
              const nu = treeNodes[u];
              const nv = treeNodes[v];
              const isAct = activeEdges.has(`${u}->${v}`);
              svgHtml += `<line x1="${nu.x}" y1="${nu.y + 18}" x2="${nv.x}" y2="${nv.y - 18}" stroke="${
                isAct ? pal.brand : pal.border
              }" stroke-width="${isAct ? 3 : 1.5}" stroke-linecap="round"/>`;
            }

            for (const node of Object.values(treeNodes)) {
              const inPath = pathSet.has(node.id);
              const isLeaf = node.id.startsWith("leaf");
              let fill = pal.bgAlt;
              let stroke = pal.border;
              let textColor = pal.text;
              if (inPath) {
                if (isLeaf && !bt.found) {
                  fill = pal.dangerSoft;
                  stroke = pal.danger;
                } else {
                  fill = pal.brandSoft;
                  stroke = pal.brand;
                }
              }
              const rx = node.x - node.w / 2;
              const ry = node.y - 18;
              svgHtml += `<rect x="${rx}" y="${ry}" width="${node.w}" height="36" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${
                inPath ? 2.4 : 1.2
              }"/>`;
              svgHtml += `<text x="${node.x}" y="${ry - 4}" text-anchor="middle" font-size="10" fill="${pal.muted}" font-family="ui-monospace,monospace">${helpers.escHtml(
                node.label
              )}</text>`;
              svgHtml += `<text x="${node.x}" y="${node.y + 5}" text-anchor="middle" font-size="12.5" font-weight="${
                inPath ? "700" : "500"
              }" fill="${textColor}" font-family="ui-monospace,monospace">[${node.keys.join(" | ")}]</text>`;
            }
            svgEl.innerHTML = svgHtml;

            // Render Full Scan grid
            rowsWrap.innerHTML = "";
            rows.forEach((val, idx) => {
              const cell = document.createElement("div");
              cell.className = "vote-card mono";
              cell.style.textAlign = "center";
              cell.style.padding = "0.32rem 0.25rem";
              const visited = idx < scanVisited;
              if (val === k) {
                cell.classList.add("is-right");
                cell.textContent = `${val} ✓`;
              } else if (visited) {
                cell.style.borderColor = pal.warn;
                cell.style.background = pal.warnSoft;
                cell.textContent = `${val}`;
              } else {
                cell.style.opacity = "0.45";
                cell.textContent = `${val}`;
              }
              rowsWrap.appendChild(cell);
            });

            logEl.textContent = bt.steps.join("\n");
          }

          searchBtn.addEventListener("click", render);
          inputEl.addEventListener("keydown", (e) => {
            if (e.key === "Enter") render();
          });
          helpers.onThemeChange(render);
          render();
        }
      },

      {
        id: "step-2",
        num: 2,
        title: "Write-Ahead Log (WAL) & Crash Recovery — Ghi log trước khi sửa trang đĩa",
        problem:
          "Nếu database sửa trang dữ liệu trực tiếp trên RAM rồi mất điện giữa chừng khi mới ghi được 1 nửa giao dịch chuyển tiền, dữ liệu sẽ mất tính nguyên tử (Atomicity). WAL giải quyết việc này ra sao?",
        theory: {
          summary: "Nguyên tắc Write-Ahead Logging (REDO & UNDO)",
          formula: "Quy tắc bất biến:  Flush(WAL Record)  PHẢI XẢY RA TRƯỚC  Flush(Dirty Data Page)",
          cards: [
            {
              label: "WAL trên Đĩa (Append-Only)",
              desc: "Mọi thay đổi (old → new) được ghi nối đuôi tuần tự vào file WAL và ép xuống đĩa (fsync) trước khi báo Commit."
            },
            {
              label: "Buffer Pool (RAM)",
              desc: "Trang dữ liệu được sửa trên RAM (Dirty Page) để tránh random disk I/O chậm chạp ở mỗi câu lệnh."
            },
            {
              label: "Crash Recovery (REDO / UNDO)",
              desc: "Khi khởi động lại: giao dịch đã có COMMIT trong WAL được REDO lại; giao dịch dở dang (chưa COMMIT) bị UNDO trả về oldVal."
            }
          ],
          steps: [
            "Nhấn '1. Ghi WAL + Commit' để xem luồng bình thường: WAL ghi xuống đĩa → RAM đánh dấu Dirty → Flush xuống Data Page.",
            "Nhấn '2. Ghi WAL chưa flush Data → Cúp điện!' để mô phỏng RAM bị xóa sạch khi Data Page trên đĩa vẫn mang giá trị cũ.",
            "Nhấn '3. Khởi động lại (Replay WAL)' để xem hệ thống phát lại bản ghi WAL đã Commit (REDO) hoặc hoàn tác bản ghi dở dang (UNDO)."
          ]
        },
        points: [
          "Ghi nối đuôi (append-only) vào WAL nhanh hơn rất nhiều so với ghi ngẫu nhiên (random I/O) vào nhiều trang B-Tree.",
          "Dù mất điện khi Buffer Pool RAM bay hơi sạch, bản ghi COMMIT trong WAL vẫn đủ để REDO khôi phục trạng thái mới.",
          "Nếu giao dịch chưa kịp COMMIT trước khi sập nguồn, Replay WAL sẽ dùng giá trị cũ (UNDO) để giữ toàn vẹn dữ liệu."
        ],
        quiz: {
          q: "Sau khi cúp điện và khởi động lại, hệ thống đọc WAL thấy `Tx#2: UPDATE A 1000→800` nhưng KHÔNG có bản ghi `COMMIT` cho Tx#2. Cơ chế phục hồi sẽ làm gì?",
          options: [
            "Thực hiện REDO để áp dụng giá trị 800 xuống đĩa vì đã lỡ ghi WAL",
            "Thực hiện UNDO hoàn tác về 1000 (hoặc bỏ qua thay đổi chưa commit) để bảo toàn Atomicity",
            "Xóa toàn bộ file WAL cũ và giữ nguyên trang dữ liệu trên đĩa"
          ],
          answer: 1,
          explain:
            "Không có bản ghi COMMIT đồng nghĩa giao dịch chưa hoàn tất trước khi cúp điện; UNDO đảm bảo nguyên tắc tất cả hoặc không có gì (Atomicity)."
        },
        mount(box, helpers) {
          let state = {
            disk: { A: 1000, B: 500 },
            ram: { A: 1000, B: 500, dirty: false, wiped: false },
            wal: [],
            lsn: 1,
            txCounter: 1,
            logs: ["Hệ thống khởi tạo sạch: Disk Pages A=1000, B=500."]
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Phòng lab Write-Ahead Log & Crash Recovery</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary db2-commit">1. Ghi WAL + Commit</button>
                <button type="button" class="btn-danger db2-crash">2. Ghi WAL chưa flush Data → Cúp điện!</button>
                <button type="button" class="btn-chip db2-replay">3. Khởi động lại (Replay WAL)</button>
                <button type="button" class="db2-uncommit" title="Thử giao dịch dở dang chưa Commit rồi cúp điện">Tx dở dang → Cúp điện (Undo)</button>
                <button type="button" class="db2-reset">Đặt lại</button>
              </div>
            </div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Buffer Pool (RAM — bay hơi khi mất điện)</strong>
                  <span class="badge mono db2-ram-badge">Clean</span>
                </div>
                <div style="padding:0.75rem;display:flex;gap:0.75rem;" class="mono db2-ram-vals"></div>
              </div>
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Disk Data Pages (Bền vững trên đĩa)</strong>
                  <span class="badge badge-brand mono db2-disk-badge">Synced</span>
                </div>
                <div style="padding:0.75rem;display:flex;gap:0.75rem;" class="mono db2-disk-vals"></div>
              </div>
            </div>
            <div class="calc-wrap">
              <div class="calc-head">
                <strong>WAL Disk Log (Append-Only — đã fsync xuống đĩa)</strong>
                <span class="mono db2-wal-cnt" style="color:var(--muted);">0 records</span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr><th>LSN</th><th>Tx</th><th>Thao tác</th><th>Old → New</th><th>Trạng thái</th></tr>
                </thead>
                <tbody class="db2-wal-body"></tbody>
              </table>
            </div>
            <div class="log-box db2-log"></div>
          `;

          const ramBadge = box.querySelector(".db2-ram-badge");
          const ramVals = box.querySelector(".db2-ram-vals");
          const diskBadge = box.querySelector(".db2-disk-badge");
          const diskVals = box.querySelector(".db2-disk-vals");
          const walCnt = box.querySelector(".db2-wal-cnt");
          const walBody = box.querySelector(".db2-wal-body");
          const logBox = box.querySelector(".db2-log");

          function addLog(msg) {
            state.logs.push(msg);
            if (state.logs.length > 8) state.logs.shift();
          }

          function pushWal(tx, op, key, oldVal, newVal) {
            state.wal.push({
              lsn: state.lsn++,
              tx,
              op,
              key,
              oldVal,
              newVal,
              replayed: false
            });
          }

          box.querySelector(".db2-commit").addEventListener("click", () => {
            if (state.ram.wiped) {
              addLog("! RAM đang hỏng sau cúp điện — hãy nhấn '3. Khởi động lại (Replay WAL)' trước.");
              render();
              return;
            }
            const tx = `T${state.txCounter++}`;
            const oldA = state.ram.A;
            const oldB = state.ram.B;
            const newA = oldA - 200;
            const newB = oldB + 200;
            pushWal(tx, "BEGIN", "-", "-", "-");
            pushWal(tx, "UPDATE A", "A", oldA, newA);
            pushWal(tx, "UPDATE B", "B", oldB, newB);
            pushWal(tx, "COMMIT", "-", "-", "-");
            state.ram.A = newA;
            state.ram.B = newB;
            state.ram.dirty = false;
            state.disk.A = newA;
            state.disk.B = newB;
            addLog(`[${tx}] Ghi WAL + fsync COMMIT → Flush Buffer Pool xuống Disk Pages (A=${newA}, B=${newB}).`);
            render();
          });

          box.querySelector(".db2-crash").addEventListener("click", () => {
            const tx = `T${state.txCounter++}`;
            const baseA = state.ram.wiped ? state.disk.A : state.ram.A;
            const baseB = state.ram.wiped ? state.disk.B : state.ram.B;
            const newA = baseA - 200;
            const newB = baseB + 200;
            pushWal(tx, "BEGIN", "-", "-", "-");
            pushWal(tx, "UPDATE A", "A", baseA, newA);
            pushWal(tx, "UPDATE B", "B", baseB, newB);
            pushWal(tx, "COMMIT", "-", "-", "-");
            // Simulate crash before Buffer Pool flushes to Disk Data Pages
            state.ram = { A: null, B: null, dirty: false, wiped: true };
            addLog(
              `[${tx}] Đã ghi WAL + COMMIT lên đĩa, RAM đang giữ Dirty Page (${newA}/${newB}) nhưng CHƯA flush xuống Data Page → CÚP ĐIỆN! RAM bay hơi sạch!`
            );
            render();
          });

          box.querySelector(".db2-uncommit").addEventListener("click", () => {
            const tx = `T${state.txCounter++}`;
            const baseA = state.ram.wiped ? state.disk.A : state.ram.A;
            const baseB = state.ram.wiped ? state.disk.B : state.ram.B;
            const newA = baseA - 300;
            pushWal(tx, "BEGIN", "-", "-", "-");
            pushWal(tx, "UPDATE A", "A", baseA, newA);
            // Suppose dirty page flushed half-way OR wiped before commit
            state.disk.A = newA;
            state.ram = { A: null, B: null, dirty: false, wiped: true };
            addLog(
              `[${tx}] Ghi dở UPDATE A (${baseA}→${newA}) chưa kịp COMMIT (stolen dirty page) → CÚP ĐIỆN! Cần UNDO khi bật lại.`
            );
            render();
          });

          box.querySelector(".db2-replay").addEventListener("click", () => {
            // Group WAL by tx to detect committed vs uncommitted
            const txStatus = new Map();
            const txWrites = new Map();
            for (const rec of state.wal) {
              if (rec.op === "BEGIN") {
                txStatus.set(rec.tx, "ACTIVE");
                txWrites.set(rec.tx, []);
              } else if (rec.op.startsWith("UPDATE")) {
                if (!txWrites.has(rec.tx)) txWrites.set(rec.tx, []);
                txWrites.get(rec.tx).push(rec);
              } else if (rec.op === "COMMIT") {
                txStatus.set(rec.tx, "COMMITTED");
              } else if (rec.op === "ABORT") {
                txStatus.set(rec.tx, "ABORTED");
              }
            }

            let redoCount = 0;
            let undoCount = 0;

            // Redo all committed writes in LSN order
            for (const rec of state.wal) {
              if (rec.op.startsWith("UPDATE") && txStatus.get(rec.tx) === "COMMITTED") {
                state.disk[rec.key] = rec.newVal;
                rec.replayed = "REDO";
                redoCount++;
              }
            }
            // Undo uncommitted active transactions in reverse LSN order
            for (const [tx, st] of txStatus.entries()) {
              if (st === "ACTIVE") {
                const writes = (txWrites.get(tx) || []).slice().reverse();
                for (const w of writes) {
                  state.disk[w.key] = w.oldVal;
                  w.replayed = "UNDO";
                  undoCount++;
                }
                pushWal(tx, "ABORT", "-", "-", "-");
              }
            }

            state.ram = { A: state.disk.A, B: state.disk.B, dirty: false, wiped: false };
            addLog(
              `[RECOVERY] Replay WAL hoàn tất: REDO ${redoCount} ghi đã Commit, UNDO ${undoCount} ghi dở dang → Disk & RAM đồng bộ (A=${state.disk.A}, B=${state.disk.B}).`
            );
            render();
          });

          box.querySelector(".db2-reset").addEventListener("click", () => {
            state = {
              disk: { A: 1000, B: 500 },
              ram: { A: 1000, B: 500, dirty: false, wiped: false },
              wal: [],
              lsn: 1,
              txCounter: 1,
              logs: ["Đặt lại hệ thống: Disk Pages A=1000, B=500."]
            };
            render();
          });

          function render() {
            if (state.ram.wiped) {
              ramBadge.className = "badge badge-danger mono db2-ram-badge";
              ramBadge.textContent = "WIPED (Mất điện!)";
              ramVals.innerHTML = `<span style="color:var(--danger);font-weight:700;">[Buffer Pool trống — dữ liệu RAM đã mất sạch]</span>`;
            } else {
              ramBadge.className = state.ram.dirty
                ? "badge badge-warn mono db2-ram-badge"
                : "badge badge-brand mono db2-ram-badge";
              ramBadge.textContent = state.ram.dirty ? "Dirty (Chưa flush)" : "Clean";
              ramVals.innerHTML = `<span>Page A: <strong>${state.ram.A}</strong></span><span>Page B: <strong>${state.ram.B}</strong></span>`;
            }

            const total = state.disk.A + state.disk.B;
            const consistent = total === 1500 && !state.ram.wiped;
            diskBadge.className = consistent
              ? "badge badge-brand mono db2-disk-badge"
              : "badge badge-warn mono db2-disk-badge";
            diskBadge.textContent = state.ram.wiped ? "Cần Replay WAL" : `Tổng A+B = ${total}`;
            diskVals.innerHTML = `<span>Page A: <strong>${state.disk.A}</strong></span><span>Page B: <strong>${state.disk.B}</strong></span>`;

            walCnt.textContent = `${state.wal.length} records`;
            walBody.innerHTML = "";
            if (state.wal.length === 0) {
              walBody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--muted);">Chưa có bản ghi WAL nào</td></tr>`;
            } else {
              for (const rec of state.wal) {
                const tr = document.createElement("tr");
                if (rec.replayed === "REDO") tr.className = "is-top";
                const statusTxt =
                  rec.replayed === "REDO"
                    ? "REDO ✓"
                    : rec.replayed === "UNDO"
                    ? "UNDO ↩"
                    : rec.op === "COMMIT"
                    ? "Committed"
                    : rec.op === "ABORT"
                    ? "Aborted"
                    : "Logged";
                tr.innerHTML = `<td class="mono">${rec.lsn}</td><td class="mono">${helpers.escHtml(
                  rec.tx
                )}</td><td class="mono">${helpers.escHtml(rec.op)}</td><td class="mono">${
                  rec.oldVal === "-" ? "-" : `${rec.oldVal} → ${rec.newVal}`
                }</td><td class="mono">${statusTxt}</td>`;
                walBody.appendChild(tr);
              }
            }

            logBox.textContent = state.logs.join("\n");
          }

          render();
        }
      },

      {
        id: "step-3",
        num: 3,
        title: "Isolation Levels — Read Uncommitted (Dirty Read) vs MVCC Snapshot",
        problem:
          "Khi giao dịch T1 đang sửa dở số dư từ 100 lên 500 nhưng chưa Commit, làm sao T2 đọc được dữ liệu nhất quán mà không đọc nhầm số 'ma' 500 (Dirty Read) cũng không bị đứng chờ T1?",
        theory: {
          summary: "Cơ chế đa phiên bản MVCC (xmin / xmax) vs Ghi đè tại chỗ",
          formula: "Hiển thị MVCC:  xmin < snapshot_xid (đã commit)  VÀ  (xmax = ∞ HOẶC xmax chưa commit trong snapshot)",
          cards: [
            {
              label: "Read Uncommitted",
              desc: "Ghi đè trực tiếp hoặc bỏ qua khóa đọc; T2 thấy ngay giá trị chưa commit (500) → dính Dirty Read nếu T1 Rollback."
            },
            {
              label: "MVCC Snapshot (xmin, xmax)",
              desc: "Mỗi lần UPDATE tạo một phiên bản dòng mới (tuple v2) mang xmin=11, còn v1 giữ xmax=11 thay vì xóa ngay."
            },
            {
              label: "Đọc không chặn (Non-blocking)",
              desc: "T2 thấy xmin=11 đang chạy chưa commit nên tự động bỏ qua v2 và đọc v1 (balance=100) mà không cần đợi khóa."
            }
          ],
          steps: [
            "Chọn chế độ 'Read Uncommitted' hoặc 'MVCC Snapshot (Repeatable Read)'.",
            "Nhấn 'Bước tiếp theo' để chạy T1 (xid=11) UPDATE 100→500 (chưa commit), rồi tới T2 (xid=12) SELECT balance.",
            "Thử nhấn 'T1 Rollback' hoặc 'T1 Commit' để quan sát hậu quả Dirty Read ở chế độ Read Uncommitted vs sự ổn định của MVCC."
          ]
        },
        points: [
          "Dirty Read xảy ra khi giao dịch đọc dữ liệu chưa Commit của giao dịch khác — có thể bị Rollback thành số liệu không hề tồn tại.",
          "MVCC lưu nhiều phiên bản tuple với cặp nhãn xmin (ai tạo) và xmax (ai xóa/cập nhật) để phân biệt tầm nhìn.",
          "Nhờ MVCC, người đọc không bao giờ chặn người ghi và người ghi không bao giờ chặn người đọc."
        ],
        quiz: {
          q: "Trong hệ thống MVCC (ví dụ PostgreSQL), khi T1 (xid=11) đang chạy UPDATE balance 100→500 chưa Commit, T2 (xid=12) chạy SELECT sẽ thấy giá trị nào?",
          options: [
            "Thấy 500 ngay lập tức vì v2 có xmin=11 nhỏ hơn xid=12",
            "Bị chặn (block) đứng chờ đến khi T1 gọi COMMIT hoặc ROLLBACK",
            "Thấy 100 từ phiên bản cũ v1 (xmin=10, xmax=11) vì T1 chưa commit trong snapshot của T2"
          ],
          answer: 2,
          explain:
            "Snapshot của T2 biết xid=11 đang chạy (active/uncommitted), nên phiên bản v2 (xmin=11) bị ẩn và v1 (xmax=11 chưa commit) vẫn hợp lệ."
        },
        mount(box, helpers) {
          let mode = "mvcc"; // "dirty" | "mvcc"
          let step = 0; // 0=init, 1=T1_updated, 2=T2_selected, 3=T1_committed, 4=T1_rolledback
          let t2ReadVal = null;

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Chạy song song T1 (UPDATE) & T2 (SELECT)</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip db3-mode-dirty" aria-pressed="false">Read Uncommitted</button>
                <button type="button" class="btn-chip db3-mode-mvcc" aria-pressed="true">MVCC Snapshot (xmin=10, xmax=11)</button>
              </div>
            </div>
            <div class="lab-controls">
              <button type="button" class="btn-primary db3-next">Bước tiếp theo →</button>
              <button type="button" class="db3-commit">T1 Commit</button>
              <button type="button" class="btn-danger db3-rollback">T1 Rollback</button>
              <button type="button" class="db3-reset">Đặt lại</button>
            </div>
            <div class="agent-steps db3-timeline"></div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Bảng Tuple Versions trên Storage</strong>
                  <span class="mono badge badge-blue db3-snap-badge">T2 Snapshot: active=[11]</span>
                </div>
                <table class="calc-table">
                  <thead>
                    <tr><th>Version</th><th>balance</th><th>xmin</th><th>xmax</th><th>T2 thấy?</th></tr>
                  </thead>
                  <tbody class="db3-tuples"></tbody>
                </table>
              </div>
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Kết quả đọc của T2 (SELECT balance)</strong>
                  <span class="badge mono db3-res-badge">Chưa chạy SELECT</span>
                </div>
                <div class="blend-box db3-explain" style="border-top:none;min-height:110px;"></div>
              </div>
            </div>
          `;

          const btnDirty = box.querySelector(".db3-mode-dirty");
          const btnMvcc = box.querySelector(".db3-mode-mvcc");
          const nextBtn = box.querySelector(".db3-next");
          const commitBtn = box.querySelector(".db3-commit");
          const rollbackBtn = box.querySelector(".db3-rollback");
          const resetBtn = box.querySelector(".db3-reset");
          const timelineEl = box.querySelector(".db3-timeline");
          const snapBadge = box.querySelector(".db3-snap-badge");
          const tuplesEl = box.querySelector(".db3-tuples");
          const resBadge = box.querySelector(".db3-res-badge");
          const explainEl = box.querySelector(".db3-explain");

          function resetState() {
            step = 0;
            t2ReadVal = null;
            render();
          }

          btnDirty.addEventListener("click", () => {
            mode = "dirty";
            resetState();
          });
          btnMvcc.addEventListener("click", () => {
            mode = "mvcc";
            resetState();
          });
          nextBtn.addEventListener("click", () => {
            if (step === 0) {
              step = 1; // T1 updates 100->500
            } else if (step === 1) {
              step = 2; // T2 selects
              t2ReadVal = mode === "dirty" ? 500 : 100;
            }
            render();
          });
          commitBtn.addEventListener("click", () => {
            if (step === 0) step = 1;
            step = 3;
            render();
          });
          rollbackBtn.addEventListener("click", () => {
            if (step === 0) step = 1;
            step = 4;
            render();
          });
          resetBtn.addEventListener("click", resetState);

          function render() {
            btnDirty.setAttribute("aria-pressed", mode === "dirty" ? "true" : "false");
            btnMvcc.setAttribute("aria-pressed", mode === "mvcc" ? "true" : "false");

            const stepCards = [
              { lbl: "0. Khởi tạo", desc: "balance=100 (xmin=10)", active: step === 0, done: step > 0 },
              {
                lbl: "1. T1 (xid=11) UPDATE",
                desc: "100 → 500 (chưa commit)",
                active: step === 1,
                done: step > 1,
                gate: step === 1
              },
              {
                lbl: "2. T2 (xid=12) SELECT",
                desc: t2ReadVal !== null ? `Đọc được: ${t2ReadVal}` : "Chờ thực thi",
                active: step === 2,
                done: step > 2
              },
              {
                lbl: step === 4 ? "3. T1 ROLLBACK" : "3. T1 COMMIT",
                desc: step === 3 ? "T1 đã xác nhận 500" : step === 4 ? "T1 hủy → quay về 100" : "Chưa kết thúc T1",
                active: step === 3 || step === 4,
                done: false
              }
            ];

            timelineEl.innerHTML = "";
            for (const c of stepCards) {
              const div = document.createElement("div");
              div.className = "agent-step";
              if (c.active) div.classList.add(c.gate ? "is-gate" : "is-active");
              else if (c.done) div.classList.add("is-done");
              div.innerHTML = `<div>${helpers.escHtml(c.lbl)}</div><div class="mono" style="font-size:0.75rem;color:var(--muted);margin-top:0.2rem;">${helpers.escHtml(
                c.desc
              )}</div>`;
              timelineEl.appendChild(div);
            }

            snapBadge.textContent =
              mode === "dirty"
                ? "Chế độ: Đọc cả dữ liệu chưa Commit"
                : step === 3
                ? "T2 Snapshot: giữ biên xid<12 (active=[11])"
                : "T2 Snapshot: xmin=10 ✓, xid=11 (active)";

            // Tuple versions table
            tuplesEl.innerHTML = "";
            const rowsData = [];
            if (mode === "dirty") {
              if (step === 0 || step === 4) {
                rowsData.push({ ver: "row#1 (in-place)", bal: 100, xmin: "10 (commit)", xmax: "∞", vis: "Có (100)", top: true });
              } else if (step === 1 || step === 2) {
                rowsData.push({ ver: "row#1 (in-place)", bal: 500, xmin: "11 (dirty!)", xmax: "∞", vis: "Có → 500 (LỖI!)", warn: true });
              } else if (step === 3) {
                rowsData.push({ ver: "row#1 (in-place)", bal: 500, xmin: "11 (commit)", xmax: "∞", vis: "Có (500)", top: true });
              }
            } else {
              if (step === 0) {
                rowsData.push({ ver: "v1", bal: 100, xmin: "10 (commit)", xmax: "∞", vis: "Có ✓ (100)", top: true });
              } else if (step === 1 || step === 2) {
                rowsData.push({ ver: "v1", bal: 100, xmin: "10 (commit)", xmax: "11 (chưa commit)", vis: "Có ✓ (100)", top: true });
                rowsData.push({ ver: "v2", bal: 500, xmin: "11 (active)", xmax: "∞", vis: "Ẩn (chưa commit)", masked: true });
              } else if (step === 3) {
                rowsData.push({ ver: "v1", bal: 100, xmin: "10 (commit)", xmax: "11 (commit)", vis: "Có ✓ với T2 snapshot", top: true });
                rowsData.push({ ver: "v2", bal: 500, xmin: "11 (commit)", xmax: "∞", vis: "Ẩn với T2 (hiện với T3)", masked: true });
              } else if (step === 4) {
                rowsData.push({ ver: "v1", bal: 100, xmin: "10 (commit)", xmax: "11 (aborted)", vis: "Có ✓ (100)", top: true });
                rowsData.push({ ver: "v2", bal: 500, xmin: "11 (aborted)", xmax: "∞", vis: "Rác (sẽ Vacuum)", masked: true });
              }
            }

            for (const r of rowsData) {
              const tr = document.createElement("tr");
              if (r.top) tr.className = "is-top";
              if (r.masked) tr.className = "is-masked";
              tr.innerHTML = `<td class="mono">${r.ver}</td><td class="mono"><strong>${r.bal}</strong></td><td class="mono">${r.xmin}</td><td class="mono">${r.xmax}</td><td class="mono" style="${
                r.warn ? "color:var(--danger);font-weight:700;" : ""
              }">${r.vis}</td>`;
              tuplesEl.appendChild(tr);
            }

            if (t2ReadVal === null) {
              resBadge.className = "badge mono db3-res-badge";
              resBadge.textContent = "Chưa chạy T2 SELECT";
              explainEl.innerHTML =
                step === 0
                  ? "<span>Nhấn <strong>Bước tiếp theo</strong> để T1 bắt đầu sửa balance từ 100 lên 500.</span>"
                  : "<span>T1 đã sửa balance thành 500 (chưa Commit). Nhấn <strong>Bước tiếp theo</strong> để T2 thực hiện SELECT.</span>";
            } else if (mode === "dirty") {
              resBadge.className = "badge badge-danger mono db3-res-badge";
              resBadge.textContent = `T2 đọc: ${t2ReadVal} (DIRTY READ!)`;
              explainEl.innerHTML =
                step === 4
                  ? `<strong style="color:var(--danger);">Thảm họa toàn vẹn:</strong> T2 đã đọc 500 rồi mang đi tính toán, nhưng T1 vừa ROLLBACK về 100 — số 500 chưa từng tồn tại!`
                  : `<strong style="color:var(--danger);">Dirty Read:</strong> Vì đọc trực tiếp dữ liệu chưa commit, T2 nhận 500. Thử nhấn <em>T1 Rollback</em> để thấy hậu quả.`;
            } else {
              resBadge.className = "badge badge-brand mono db3-res-badge";
              resBadge.textContent = `T2 đọc: ${t2ReadVal} (Nhất quán ✓)`;
              explainEl.innerHTML =
                step === 4
                  ? `<strong style="color:var(--brand);">An toàn tuyệt đối:</strong> T1 vừa Rollback về 100, khớp hoàn toàn với phiên bản 100 mà T2 đã đọc mà không cần khóa bảng.`
                  : step === 3
                  ? `<strong style="color:var(--brand);">Repeatable Read giữ nguyên:</strong> Dù T1 vừa Commit 500, snapshot của T2 vẫn thấy nhất quán 100 từ v1 (xmin=10, xmax=11).`
                  : `<strong style="color:var(--brand);">MVCC không khóa:</strong> T2 thấy v2 có xmin=11 đang active nên bỏ qua, đọc v1 (balance=100) tức thì không bị block!`;
            }

            nextBtn.disabled = step >= 2;
          }

          render();
        }
      }
    ]
  };

  // =========================================================================
  // TOPIC 2: DISTRIBUTED SYSTEMS
  // =========================================================================
  window.BYOX_LABS["distributed-systems"] = {
    summary:
      "Hệ phân tán giải 3 bài toán cốt lõi: Raft dùng đa số Quorum để bầu duy nhất 1 Leader chống chia tách, bộ ba (N, W, R) cân bằng nhất quán và khả dụng theo bất đẳng thức W + R > N, còn Vector Clocks xác định thứ tự nhân quả khi không có đồng hồ vật lý chung.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Raft Leader Election & Split-Brain Partition — Bầu cử đa số Quorum",
        problem:
          "Khi cáp mạng bị đứt làm cụm 5 nút tách đôi (3 nút bên trái, 2 nút bên phải), làm thế nào hệ thống bầu được Leader mới mà không rơi vào cảnh hai Leader cùng tồn tại (Split-Brain)?",
        theory: {
          summary: "Quy tắc đa số Quorum & Nhiệm kỳ đơn điệu (Term)",
          formula: "Quorum = floor(N / 2) + 1 = floor(5 / 2) + 1 = 3  |  Hai tập đa số luôn giao nhau ≥ 1 nút",
          cards: [
            {
              label: "Quorum (3 / 5 nút)",
              desc: "Mỗi ứng viên phải gom đủ ≥ 3 phiếu trong cùng một Term mới được làm Leader; không thể có hai nhóm ≥ 3 nút rời nhau."
            },
            {
              label: "Phe thiểu số (2 / 5 nút)",
              desc: "Chỉ có 2 < 3 nút nên mãi kẹt ở trạng thái Candidate hoặc Leader cũ bị cô lập, không thể commit ghi mới."
            },
            {
              label: "Term tăng đơn điệu",
              desc: "Khi mạng nối lại, Leader cũ mang Term nhỏ gặp Term lớn hơn sẽ lập tức tự hạ cấp về Follower."
            }
          ],
          steps: [
            "Nhấn 'Cắt mạng (3 vs 2)' để chia cụm thành phe đa số {N3, N4, N5} và phe thiểu số {N1 (Leader cũ), N2}.",
            "Nhấn 'Bầu cử mới' để thấy phe 3 nút tăng Term và bầu được Leader mới, trong khi phe 2 nút bị kẹt vì < 3 Quorum.",
            "Thử 'Ngắt nút Leader' hoặc 'Hàn gắn mạng' để quan sát cụm tự phục hồi và triệt tiêu Leader cũ."
          ]
        },
        points: [
          "Điều kiện đa số ⌊N/2⌋ + 1 bảo đảm toán học: tại bất kỳ Term nào cũng chỉ tối đa 1 Leader đắc cử.",
          "Khi mạng đứt đôi (3 vs 2), phe thiểu số vẫn giữ được an toàn (không thể bầu Leader hay ghi bậy) dù mất khả dụng tạm thời.",
          "Term đóng vai trò đồng hồ logic: nút có Term nhỏ luôn phải phục tùng nút có Term lớn hơn."
        ],
        quiz: {
          q: "Một cụm Raft có 5 nút bị chia cắt thành 2 vùng mạng: Vùng A (2 nút, có Leader cũ) và Vùng B (3 nút). Điều gì xảy ra khi Vùng B hết timeout bầu cử?",
          options: [
            "Cả Vùng A và Vùng B đều bầu Leader riêng, dẫn đến Split-Brain 2 Leader",
            "Vùng B tăng Term và bầu được Leader mới (đủ 3/5 phiếu); Vùng A không thể commit thêm giao dịch vì thiếu Quorum",
            "Không vùng nào hoạt động được vì bắt buộc phải có đủ 5/5 nút mới bầu được Leader"
          ],
          answer: 1,
          explain:
            "Vùng B có 3 ≥ Quorum (3) nên bầu thành công Leader ở Term mới; Vùng A chỉ có 2 nút nên mọi yêu cầu ghi hoặc bầu cử đều thiếu đa số."
        },
        mount(box, helpers) {
          // Nodes N1..N5. Partition mode: "none" | "split" (minority=[N1,N2], majority=[N3,N4,N5])
          let state = {
            term: 1,
            partition: false,
            nodes: [
              { id: "N1", role: "Leader", alive: true, side: "B", votes: 5, x: 115, y: 80 },
              { id: "N2", role: "Follower", alive: true, side: "B", votes: 0, x: 115, y: 200 },
              { id: "N3", role: "Follower", alive: true, side: "A", votes: 0, x: 350, y: 58 },
              { id: "N4", role: "Follower", alive: true, side: "A", votes: 0, x: 500, y: 140 },
              { id: "N5", role: "Follower", alive: true, side: "A", votes: 0, x: 350, y: 222 }
            ],
            note: "Cụm 5 nút khỏe mạnh (Term 1). N1 là Leader, Quorum = 3/5."
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Cụm Raft 5 nút · Quorum = 3/5</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip ds1-split" aria-pressed="false">Cắt mạng (3 vs 2)</button>
                <button type="button" class="btn-danger ds1-kill">Ngắt nút Leader</button>
                <button type="button" class="btn-primary ds1-elect">Bầu cử mới</button>
                <button type="button" class="ds1-heal">Hàn gắn / Đặt lại</button>
              </div>
            </div>
            <div class="split-2">
              <span class="badge badge-blue mono ds1-term" style="justify-content:center;padding:0.42rem;">Term: 1</span>
              <span class="badge badge-brand mono ds1-status" style="justify-content:center;padding:0.42rem;">Quorum: 5/5 kết nối</span>
            </div>
            <div class="svg-panel">
              <svg class="ds1-svg" viewBox="0 0 600 280" width="600" height="280" role="img" aria-label="Cụm Raft 5 nút"></svg>
            </div>
            <div class="log-box ds1-log"></div>
          `;

          const splitBtn = box.querySelector(".ds1-split");
          const killBtn = box.querySelector(".ds1-kill");
          const electBtn = box.querySelector(".ds1-elect");
          const healBtn = box.querySelector(".ds1-heal");
          const termBadge = box.querySelector(".ds1-term");
          const statusBadge = box.querySelector(".ds1-status");
          const svgEl = box.querySelector(".ds1-svg");
          const logEl = box.querySelector(".ds1-log");

          splitBtn.addEventListener("click", () => {
            state.partition = !state.partition;
            if (state.partition) {
              state.note =
                "ĐÃ CẮT MẠNG (Split 3 vs 2): Phe thiểu số {N1, N2} chỉ có 2 nút (< 3 Quorum). Phe đa số {N3, N4, N5} bị mất liên lạc với N1! Nhấn 'Bầu cử mới' để xem phe đa số bầu Leader.";
            } else {
              // Heal: step down stale lower-term leader if multiple leaders exist
              const leaders = state.nodes.filter((n) => n.alive && n.role === "Leader");
              if (leaders.length > 1) {
                leaders[0].role = "Follower";
              }
              for (const n of state.nodes) {
                if (n.alive && n.role === "Candidate") n.role = "Follower";
              }
              state.note = `Mạng đã nối lại toàn cụm ở Term ${state.term}. Chỉ giữ Leader hợp lệ có Term cao nhất.`;
            }
            render();
          });

          killBtn.addEventListener("click", () => {
            // Prefer killing majority leader, else any leader
            const target =
              state.nodes.find((n) => n.alive && n.role === "Leader" && (!state.partition || n.side === "A")) ||
              state.nodes.find((n) => n.alive && n.role === "Leader");
            if (!target) {
              state.note = "Hiện không có nút Leader sống nào để ngắt! Nhấn 'Bầu cử mới' hoặc 'Hàn gắn / Đặt lại'.";
              render();
              return;
            }
            target.alive = false;
            target.role = "Dead";
            target.votes = 0;
            state.note = `Nút Leader ${target.id} đã ngắt kết nối! Các Follower còn lại chuẩn bị hết heartbeat timeout — nhấn 'Bầu cử mới'.`;
            render();
          });

          electBtn.addEventListener("click", () => {
            state.term += 1;
            const logs = [`[Term ${state.term}] Bắt đầu vòng bầu cử mới (cần ≥ 3 phiếu):`];

            if (state.partition) {
              // Majority side A: N3, N4, N5
              const majAlive = state.nodes.filter((n) => n.side === "A" && n.alive);
              for (const n of majAlive) n.role = "Follower";
              if (majAlive.length >= 3) {
                const winner = majAlive[0];
                winner.role = "Leader";
                winner.votes = majAlive.length;
                logs.push(`• Phe đa số (A): ${winner.id} nhận ${majAlive.length}/5 phiếu (≥ 3) → ĐẮC CỬ LEADER!`);
              } else {
                if (majAlive[0]) {
                  majAlive[0].role = "Candidate";
                  majAlive[0].votes = majAlive.length;
                }
                logs.push(`• Phe đa số (A): chỉ còn ${majAlive.length}/5 nút sống (< 3) → KẸT KHÔNG BẦU ĐƯỢC!`);
              }

              // Minority side B: N1, N2
              const minAlive = state.nodes.filter((n) => n.side === "B" && n.alive);
              for (const n of minAlive) n.role = "Follower";
              if (minAlive.length > 0) {
                const cand = minAlive[minAlive.length - 1];
                cand.role = "Candidate";
                cand.votes = minAlive.length;
                logs.push(
                  `• Phe thiểu số (B): ${cand.id} xin phiếu nhưng chỉ đạt ${minAlive.length}/5 phiếu (< 3 Quorum) → KẸT CANDIDATE, không thể bầu Leader!`
                );
              }
            } else {
              const alive = state.nodes.filter((n) => n.alive);
              for (const n of alive) {
                n.role = "Follower";
                n.votes = 0;
              }
              if (alive.length >= 3) {
                // Pick next candidate (rotate off N1 if N1 dead or force new leader)
                const cand = alive.find((n) => n.id !== "N1") || alive[0];
                cand.role = "Leader";
                cand.votes = alive.length;
                logs.push(`• Toàn cụm đạt ${alive.length}/5 phiếu (≥ 3) → ${cand.id} trở thành Leader mới ở Term ${state.term}.`);
              } else {
                if (alive[0]) {
                  alive[0].role = "Candidate";
                  alive[0].votes = alive.length;
                }
                logs.push(`• Chỉ còn ${alive.length}/5 nút sống (< 3 Quorum) → Cụm mất khả dụng, không thể bầu Leader!`);
              }
            }
            state.note = logs.join("\n");
            render();
          });

          healBtn.addEventListener("click", () => {
            state = {
              term: 1,
              partition: false,
              nodes: [
                { id: "N1", role: "Leader", alive: true, side: "B", votes: 5, x: 115, y: 80 },
                { id: "N2", role: "Follower", alive: true, side: "B", votes: 0, x: 115, y: 200 },
                { id: "N3", role: "Follower", alive: true, side: "A", votes: 0, x: 350, y: 58 },
                { id: "N4", role: "Follower", alive: true, side: "A", votes: 0, x: 500, y: 140 },
                { id: "N5", role: "Follower", alive: true, side: "A", votes: 0, x: 350, y: 222 }
              ],
              note: "Đã hàn gắn & đặt lại toàn cụm: 5/5 nút khỏe mạnh ở Term 1, N1 làm Leader."
            };
            render();
          });

          function render() {
            splitBtn.setAttribute("aria-pressed", state.partition ? "true" : "false");
            termBadge.textContent = `Term: ${state.term}`;

            const majLeader = state.nodes.find((n) => n.alive && n.role === "Leader" && (!state.partition || n.side === "A"));
            const aliveCount = state.nodes.filter((n) => n.alive).length;
            if (state.partition) {
              statusBadge.className = majLeader ? "badge badge-brand mono ds1-status" : "badge badge-warn mono ds1-status";
              statusBadge.textContent = majLeader
                ? `Split 3 vs 2: ${majLeader.id} dẫn dắt phe đa số`
                : "Split 3 vs 2: Đang chờ bầu cử phe đa số";
            } else {
              statusBadge.className = aliveCount >= 3 ? "badge badge-brand mono ds1-status" : "badge badge-danger mono ds1-status";
              statusBadge.textContent = `${aliveCount}/5 nút sống · Quorum ${aliveCount >= 3 ? "Đạt ✓" : "Thiếu ✗"}`;
            }

            const pal = themePalette(helpers.isDark());
            let svgHtml = "";

            // Draw links between reachable alive nodes
            for (let i = 0; i < state.nodes.length; i++) {
              for (let j = i + 1; j < state.nodes.length; j++) {
                const a = state.nodes[i];
                const b = state.nodes[j];
                if (!a.alive || !b.alive) continue;
                if (state.partition && a.side !== b.side) continue;
                svgHtml += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${pal.border}" stroke-width="1.6"/>`;
              }
            }

            // Partition wall
            if (state.partition) {
              svgHtml += `<line x1="225" y1="16" x2="225" y2="264" stroke="${pal.danger}" stroke-width="2.5" stroke-dasharray="7 5"/>`;
              svgHtml += `<text x="115" y="24" text-anchor="middle" font-size="11" font-weight="700" fill="${pal.danger}" font-family="ui-monospace,monospace">Thiểu số (2/5 &lt; Quorum)</text>`;
              svgHtml += `<text x="415" y="24" text-anchor="middle" font-size="11" font-weight="700" fill="${pal.brand}" font-family="ui-monospace,monospace">Đa số (3/5 ≥ Quorum)</text>`;
            }

            for (const n of state.nodes) {
              let fill = pal.blueSoft;
              let stroke = pal.blue;
              if (!n.alive) {
                fill = pal.dangerSoft;
                stroke = pal.danger;
              } else if (n.role === "Leader") {
                fill = pal.brandSoft;
                stroke = pal.brand;
              } else if (n.role === "Candidate") {
                fill = pal.warnSoft;
                stroke = pal.warn;
              }
              svgHtml += `<circle cx="${n.x}" cy="${n.y}" r="31" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`;
              svgHtml += `<text x="${n.x}" y="${n.y - 3}" text-anchor="middle" font-size="13" font-weight="700" fill="${pal.text}" font-family="ui-monospace,monospace">${n.id}</text>`;
              svgHtml += `<text x="${n.x}" y="${n.y + 13}" text-anchor="middle" font-size="10.5" fill="${stroke}" font-weight="700" font-family="ui-monospace,monospace">${n.role}</text>`;
              if (n.role === "Candidate" || n.role === "Leader") {
                svgHtml += `<text x="${n.x}" y="${n.y + 44}" text-anchor="middle" font-size="10" fill="${pal.muted}" font-family="ui-monospace,monospace">${n.votes}/5 phiếu</text>`;
              }
            }

            svgEl.innerHTML = svgHtml;
            logEl.textContent = state.note;
          }

          helpers.onThemeChange(render);
          render();
        }
      },

      {
        id: "step-2",
        num: 2,
        title: "CAP & Quorum Sliders (N, W, R) — Bất đẳng thức nhất quán mạnh",
        problem:
          "Trong kho lưu trữ nhân bản N bản sao (như Cassandra/Dynamo), chọn ngưỡng ghi W và ngưỡng đọc R như thế nào để bảo đảm đọc luôn trúng bản mới nhất thay vì đọc nhầm dữ liệu cũ (Stale Read)?",
        theory: {
          summary: "Nguyên lý chuồng bồ câu cho Quorum Đọc/Ghi (W + R > N)",
          formula: "Strong Consistency ⇔ W + R > N   |   Số nút giao nhau tối thiểu = max(0, W + R - N)",
          cards: [
            {
              label: "N (Replicas)",
              desc: "Tổng số máy chủ lưu bản sao của cùng một khóa dữ liệu (ví dụ N = 5)."
            },
            {
              label: "W (Write Quorum)",
              desc: "Số máy tối thiểu phải xác nhận ghi thành công trước khi trả lời Client."
            },
            {
              label: "R (Read Quorum)",
              desc: "Số máy tối thiểu phải hỏi khi đọc để lấy bản ghi có version/timestamp lớn nhất."
            }
          ],
          steps: [
            "Kéo thanh trượt N (3..7), W (1..N) và R (1..N) để thay đổi cấu hình nhân bản.",
            "Quan sát các nút nhận ghi W (từ trái sang) và các nút được hỏi đọc R (từ phải sang — kịch bản giao nhau ít nhất).",
            "Khi W + R > N, chắc chắn tồn tại ≥ 1 nút nằm trong cả hai tập mang bản mới nhất v=2; khi W + R ≤ N, cảnh báo Stale Read xuất hiện."
          ]
        },
        points: [
          "Bất đẳng thức W + R > N đảm bảo tập W và tập R luôn có ít nhất 1 máy giao nhau chứa phiên bản mới nhất.",
          "Nếu W + R ≤ N, hệ thống có độ trễ thấp hơn và chịu mất nhiều nút hơn (AP), nhưng chấp nhận nguy cơ Stale Read (Eventual Consistency).",
          "Số lỗi máy chủ tối đa chịu được khi ghi là (N - W) và khi đọc là (N - R)."
        ],
        quiz: {
          q: "Với N = 5 bản sao và cấu hình ghi nhanh W = 2, cần chọn R tối thiểu bằng bao nhiêu để đảm bảo Strong Consistency (không bị Stale Read)?",
          options: [
            "R = 2 (vì 2 + 2 = 4 gần bằng 5)",
            "R = 3 (vì W + R = 2 + 3 = 5, vừa đủ bằng N)",
            "R = 4 (vì W + R = 2 + 4 = 6 > 5, bắt buộc giao nhau ≥ 1 nút)"
          ],
          answer: 2,
          explain:
            "Nếu W = 2 và R = 3 thì 2 máy ghi (N1, N2) và 3 máy đọc (N3, N4, N5) có thể hoàn toàn rời nhau; chỉ từ R = 4 (W + R > N) mới đảm bảo giao nhau."
        },
        mount(box, helpers) {
          let N = 5;
          let W = 3;
          let R = 3;

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Thí nghiệm Quorum N, W, R</span>
              <span class="badge mono ds2-verdict"></span>
            </div>
            <div style="display:flex;flex-direction:column;gap:0.45rem;">
              <label class="slider-row">
                <span>Replicas (N):</span>
                <input type="range" class="ds2-n" min="3" max="7" step="1" value="5">
                <span class="mono ds2-n-val">5</span>
              </label>
              <label class="slider-row">
                <span>Write Quorum (W):</span>
                <input type="range" class="ds2-w" min="1" max="5" step="1" value="3">
                <span class="mono ds2-w-val">3</span>
              </label>
              <label class="slider-row">
                <span>Read Quorum (R):</span>
                <input type="range" class="ds2-r" min="1" max="5" step="1" value="3">
                <span class="mono ds2-r-val">3</span>
              </label>
            </div>
            <div class="vote-grid ds2-nodes"></div>
            <div class="calc-wrap">
              <div class="calc-head">
                <strong class="mono ds2-formula"></strong>
                <span class="mono ds2-overlap"></span>
              </div>
              <div class="blend-box ds2-metrics" style="border-top:none;"></div>
            </div>
          `;

          const nSlider = box.querySelector(".ds2-n");
          const wSlider = box.querySelector(".ds2-w");
          const rSlider = box.querySelector(".ds2-r");
          const nVal = box.querySelector(".ds2-n-val");
          const wVal = box.querySelector(".ds2-w-val");
          const rVal = box.querySelector(".ds2-r-val");
          const verdictBadge = box.querySelector(".ds2-verdict");
          const nodesWrap = box.querySelector(".ds2-nodes");
          const formulaEl = box.querySelector(".ds2-formula");
          const overlapEl = box.querySelector(".ds2-overlap");
          const metricsEl = box.querySelector(".ds2-metrics");

          function syncSliders() {
            N = Number(nSlider.value);
            wSlider.max = String(N);
            rSlider.max = String(N);
            W = Math.min(N, Number(wSlider.value));
            R = Math.min(N, Number(rSlider.value));
            wSlider.value = String(W);
            rSlider.value = String(R);
            render();
          }

          nSlider.addEventListener("input", syncSliders);
          wSlider.addEventListener("input", syncSliders);
          rSlider.addEventListener("input", syncSliders);

          function render() {
            nVal.textContent = String(N);
            wVal.textContent = String(W);
            rVal.textContent = String(R);

            const sum = W + R;
            const strong = sum > N;
            const overlap = Math.max(0, sum - N);

            verdictBadge.className = strong
              ? "badge badge-brand mono ds2-verdict"
              : "badge badge-danger mono ds2-verdict";
            verdictBadge.textContent = strong
              ? `Strong Consistency ✓ (W+R = ${sum} > ${N})`
              : `Cảnh báo Stale Read! (W+R = ${sum} ≤ ${N})`;

            formulaEl.textContent = `W (${W}) + R (${R}) = ${sum}  ${strong ? ">" : "≤"}  N (${N})`;
            overlapEl.textContent = `Giao nhau tối thiểu: ${overlap} nút`;

            // Render N nodes: indices 0..W-1 got Write (v=2), indices N-R..N-1 got Read
            nodesWrap.innerHTML = "";
            for (let i = 0; i < N; i++) {
              const hasWrite = i < W;
              const hasRead = i >= N - R;
              const both = hasWrite && hasRead;
              const card = document.createElement("div");
              card.className = "vote-card";
              if (both) card.classList.add("is-right");
              else if (hasRead && !hasWrite && !strong) card.classList.add("is-wrong");
              else if (hasWrite) card.style.borderColor = "var(--blue)";

              const tags = [];
              if (hasWrite) tags.push("W ✓ (v=2)");
              if (hasRead) tags.push("R ? ");
              card.innerHTML = `
                <div class="mono" style="font-weight:700;">Node ${i + 1}</div>
                <div class="mono" style="font-size:0.74rem;color:var(--muted);">Dữ liệu: ${hasWrite ? "v=2 (mới)" : "v=1 (cũ)"}</div>
                <div class="mono" style="font-size:0.74rem;margin-top:0.15rem;font-weight:700;color:${
                  both ? "var(--brand)" : hasRead && !hasWrite ? "var(--danger)" : "var(--blue)"
                };">${both ? "GIAO W ∩ R (v=2 ✓)" : tags.join(" · ") || "Chờ"}</div>
              `;
              nodesWrap.appendChild(card);
            }

            metricsEl.innerHTML = `
              <span>• Kết quả đọcworst-case: <strong>${
                strong
                  ? `Client chắc chắn thấy bản mới nhất v=2 từ ${overlap} nút giao nhau.`
                  : "Tập R chỉ toàn hỏi trúng nút v=1 (cũ) → trả về dữ liệu lỗi thời (Stale Read)!"
              }</strong></span>
              <span>• Khả năng chịu lỗi (Fault Tolerance): chịu sập tối đa <strong>${
                N - W
              }</strong> nút khi ghi và <strong>${N - R}</strong> nút khi đọc.</span>
            `;
          }

          render();
        }
      },

      {
        id: "step-3",
        num: 3,
        title: "Vector Clocks [cA, cB, cC] — Xác định nhân quả & Xung đột đồng thời",
        problem:
          "Đồng hồ vật lý trên các máy chủ luôn bị trôi lệch (clock skew). Khi hai máy cùng sửa một khóa dữ liệu, làm sao phân biệt được bản nào sinh ra sau bản nào (Nhân quả A → B) và bản nào là xung đột đồng thời (A || C)?",
        theory: {
          summary: "Quy tắc cập nhật & So sánh vector đồng hồ [cA, cB, cC]",
          formula: "Nhân quả x → y ⇔ ∀i: V(x)[i] ≤ V(y)[i] và V(x) ≠ V(y)   |   Ngược lại: x || y (Xung đột)",
          cards: [
            {
              label: "Sự kiện cục bộ tại i",
              desc: "Nút i tự tăng bộ đếm của riêng mình: V_i[i] = V_i[i] + 1."
            },
            {
              label: "Nhận tin nhắn từ nút j",
              desc: "Nút i hợp nhất từng phần tử V_i[k] = max(V_i[k], V_msg[k]) rồi tăng V_i[i] += 1."
            },
            {
              label: "Phân loại quan hệ",
              desc: "Nếu mọi tọa độ của x đều ≤ y (và khác nhau) thì x xảy ra trước y; nếu có phần tử x > y và phần tử khác y > x thì là xung đột đồng thời."
            }
          ],
          steps: [
            "Nhấn các nút thao tác ('A gửi cho B', 'C tự sửa', 'B đồng bộ C', 'A và C sửa song song') để sinh chuỗi sự kiện thực tế.",
            "Quan sát vector [cA, cB, cC] được cộng dồn từng tọa độ qua hàm max() khi truyền tin.",
            "Chọn bất kỳ 2 sự kiện e_x và e_y ở bảng so sánh dưới để kiểm tra hệ thống phân loại 'Nhân quả' hay 'Xung đột đồng thời'."
          ]
        },
        points: [
          "Vector Clocks bắt trọn quan hệ nhân quả (Happens-Before) mà không phụ thuộc vào thời gian thực (NTP).",
          "Nếu V(x) < V(y) theo mọi thành phần, y chắc chắn đã biết trạng thái của x nên y ghi đè hợp lệ x.",
          "Nếu V(x) và V(y) không so sánh được với nhau (x || y), hệ thống phát hiện xung đột (conflict) để ứng dụng hoặc CRDT giải quyết."
        ],
        quiz: {
          q: "Cho hai sự kiện có Vector Clock: e1 = [2, 1, 0] và e2 = [1, 2, 1]. Quan hệ giữa e1 và e2 là gì?",
          options: [
            "Nhân quả e1 → e2 vì tổng của e2 là 4 > 3",
            "Nhân quả e2 → e1 vì cA ở e1 lớn hơn",
            "Xung đột đồng thời (e1 || e2) vì e1[0]=2 > e2[0]=1 nhưng e1[1]=1 < e2[1]=2"
          ],
          answer: 2,
          explain:
            "Không thể cộng tổng vector! Vì e1 lớn hơn ở tọa độ A (2 > 1) còn e2 lớn hơn ở tọa độ B và C, hai sự kiện xảy ra độc lập (concurrent)."
        },
        mount(box, helpers) {
          let clocks = { A: [0, 0, 0], B: [0, 0, 0], C: [0, 0, 0] };
          let events = [];

          function clone(v) {
            return [v[0], v[1], v[2]];
          }

          function recordEvent(node, label) {
            const idx = events.length + 1;
            events.push({
              id: `e${idx}`,
              node,
              label,
              vc: clone(clocks[node])
            });
          }

          function actLocal(node, desc) {
            const k = node === "A" ? 0 : node === "B" ? 1 : 2;
            clocks[node][k] += 1;
            recordEvent(node, desc);
          }

          function actSend(from, to) {
            const fk = from === "A" ? 0 : from === "B" ? 1 : 2;
            const tk = to === "A" ? 0 : to === "B" ? 1 : 2;
            clocks[from][fk] += 1;
            const msg = clone(clocks[from]);
            recordEvent(from, `Gửi msg tới ${to}`);
            for (let i = 0; i < 3; i++) {
              clocks[to][i] = Math.max(clocks[to][i], msg[i]);
            }
            clocks[to][tk] += 1;
            recordEvent(to, `Nhận & max() từ ${from}`);
          }

          function seedDefault() {
            clocks = { A: [0, 0, 0], B: [0, 0, 0], C: [0, 0, 0] };
            events = [];
            actSend("A", "B");
            actLocal("C", "C tự sửa");
            actSend("B", "C");
            actLocal("A", "A sửa song song");
            actLocal("C", "C sửa song song");
          }
          seedDefault();

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng Vector Clocks [cA, cB, cC]</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip ds3-ab">A gửi cho B</button>
                <button type="button" class="btn-chip ds3-c">C tự sửa</button>
                <button type="button" class="btn-chip ds3-bc">B đồng bộ C</button>
                <button type="button" class="btn-primary ds3-conc">A và C sửa song song</button>
                <button type="button" class="ds3-reset">Đặt lại</button>
              </div>
            </div>
            <div class="vote-grid ds3-nodes"></div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head"><strong>Lịch sử sự kiện</strong><span class="mono ds3-ev-cnt"></span></div>
                <table class="calc-table">
                  <thead><tr><th>ID</th><th>Node</th><th>Sự kiện</th><th>Vector [A, B, C]</th></tr></thead>
                  <tbody class="ds3-ev-body"></tbody>
                </table>
              </div>
              <div class="calc-wrap">
                <div class="calc-head"><strong>Kiểm tra quan hệ cặp sự kiện</strong></div>
                <div style="padding:0.65rem;display:flex;flex-direction:column;gap:0.55rem;">
                  <div class="lab-controls">
                    <select class="lab-select ds3-sel-x" aria-label="Sự kiện thứ nhất" style="max-width:130px;"></select>
                    <span class="mono">vs</span>
                    <select class="lab-select ds3-sel-y" aria-label="Sự kiện thứ hai" style="max-width:130px;"></select>
                  </div>
                  <div class="badge mono ds3-rel-badge" style="justify-content:center;padding:0.45rem;"></div>
                  <div class="log-box ds3-rel-detail" style="min-height:90px;"></div>
                </div>
              </div>
            </div>
          `;

          const nodesWrap = box.querySelector(".ds3-nodes");
          const evCnt = box.querySelector(".ds3-ev-cnt");
          const evBody = box.querySelector(".ds3-ev-body");
          const selX = box.querySelector(".ds3-sel-x");
          const selY = box.querySelector(".ds3-sel-y");
          const relBadge = box.querySelector(".ds3-rel-badge");
          const relDetail = box.querySelector(".ds3-rel-detail");

          box.querySelector(".ds3-ab").addEventListener("click", () => {
            actSend("A", "B");
            render(true);
          });
          box.querySelector(".ds3-c").addEventListener("click", () => {
            actLocal("C", "C tự sửa");
            render(true);
          });
          box.querySelector(".ds3-bc").addEventListener("click", () => {
            actSend("B", "C");
            render(true);
          });
          box.querySelector(".ds3-conc").addEventListener("click", () => {
            actLocal("A", "A sửa song song");
            actLocal("C", "C sửa song song");
            render(true);
          });
          box.querySelector(".ds3-reset").addEventListener("click", () => {
            clocks = { A: [0, 0, 0], B: [0, 0, 0], C: [0, 0, 0] };
            events = [];
            render(true);
          });

          selX.addEventListener("change", () => render(false));
          selY.addEventListener("change", () => render(false));

          function compareVectors(vx, vy) {
            let xLeY = true;
            let yLeX = true;
            let equal = true;
            for (let i = 0; i < 3; i++) {
              if (vx[i] !== vy[i]) equal = false;
              if (vx[i] > vy[i]) xLeY = false;
              if (vy[i] > vx[i]) yLeX = false;
            }
            if (equal) return { kind: "EQUAL", label: "Trùng vector (Cùng trạng thái)" };
            if (xLeY) return { kind: "X_TO_Y", label: "Nhân quả" };
            if (yLeX) return { kind: "Y_TO_X", label: "Nhân quả ngược" };
            return { kind: "CONCURRENT", label: "Xung đột đồng thời" };
          }

          function render(autoPickPair) {
            nodesWrap.innerHTML = "";
            for (const n of ["A", "B", "C"]) {
              const card = document.createElement("div");
              card.className = "vote-card";
              card.innerHTML = `<div style="font-weight:700;">Node ${n}</div><div class="mono" style="font-size:1rem;color:var(--blue);margin-top:0.15rem;">[${clocks[n].join(
                ", "
              )}]</div>`;
              nodesWrap.appendChild(card);
            }

            evCnt.textContent = `${events.length} events`;
            evBody.innerHTML = "";
            if (events.length === 0) {
              evBody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--muted);">Nhấn nút phía trên để tạo sự kiện</td></tr>`;
            } else {
              for (const ev of events) {
                const tr = document.createElement("tr");
                tr.innerHTML = `<td class="mono">${ev.id}</td><td class="mono"><strong>${ev.node}</strong></td><td>${helpers.escHtml(
                  ev.label
                )}</td><td class="mono">[${ev.vc.join(", ")}]</td>`;
                evBody.appendChild(tr);
              }
            }

            const prevX = selX.value;
            const prevY = selY.value;
            selX.innerHTML = "";
            selY.innerHTML = "";
            for (const ev of events) {
              const ox = document.createElement("option");
              ox.value = ev.id;
              ox.textContent = `${ev.id} (${ev.node}: [${ev.vc.join(",")}])`;
              selX.appendChild(ox);

              const oy = document.createElement("option");
              oy.value = ev.id;
              oy.textContent = `${ev.id} (${ev.node}: [${ev.vc.join(",")}])`;
              selY.appendChild(oy);
            }

            if (events.length >= 2) {
              if (autoPickPair) {
                selX.value = events[Math.max(0, events.length - 2)].id;
                selY.value = events[events.length - 1].id;
              } else {
                selX.value = events.some((e) => e.id === prevX) ? prevX : events[0].id;
                selY.value = events.some((e) => e.id === prevY) ? prevY : events[events.length - 1].id;
              }
            }

            const ex = events.find((e) => e.id === selX.value);
            const ey = events.find((e) => e.id === selY.value);
            if (!ex || !ey) {
              relBadge.className = "badge mono ds3-rel-badge";
              relBadge.textContent = "Cần ít nhất 2 sự kiện";
              relDetail.textContent = "Tạo ít nhất 2 sự kiện để kiểm tra quan hệ nhân quả.";
              return;
            }

            const cmp = compareVectors(ex.vc, ey.vc);
            if (cmp.kind === "X_TO_Y") {
              relBadge.className = "badge badge-brand mono ds3-rel-badge";
              relBadge.textContent = `Nhân quả (${ex.id} → ${ey.id})`;
              relDetail.textContent = `V(${ex.id}) = [${ex.vc.join(", ")}] ≤ V(${ey.id}) = [${ey.vc.join(
                ", "
              )}]\n→ Mọi tọa độ của ${ex.id} đều ≤ ${ey.id}.\n→ ${ex.id} xảy ra trước và ảnh hưởng nhân quả lên ${ey.id}.`;
            } else if (cmp.kind === "Y_TO_X") {
              relBadge.className = "badge badge-blue mono ds3-rel-badge";
              relBadge.textContent = `Nhân quả (${ey.id} → ${ex.id})`;
              relDetail.textContent = `V(${ey.id}) = [${ey.vc.join(", ")}] ≤ V(${ex.id}) = [${ex.vc.join(
                ", "
              )}]\n→ ${ey.id} xảy ra trước ${ex.id}.`;
            } else if (cmp.kind === "CONCURRENT") {
              relBadge.className = "badge badge-danger mono ds3-rel-badge";
              relBadge.textContent = `Xung đột đồng thời (${ex.id} || ${ey.id})`;
              const gtX = [];
              const gtY = [];
              const names = ["cA", "cB", "cC"];
              for (let i = 0; i < 3; i++) {
                if (ex.vc[i] > ey.vc[i]) gtX.push(`${names[i]}: ${ex.vc[i]}>${ey.vc[i]}`);
                if (ey.vc[i] > ex.vc[i]) gtY.push(`${names[i]}: ${ey.vc[i]}>${ex.vc[i]}`);
              }
              relDetail.textContent = `V(${ex.id})=[${ex.vc.join(",")}] vs V(${ey.id})=[${ey.vc.join(",")}]\n• ${
                ex.id
              } trội ở: ${gtX.join(", ")}\n• ${ey.id} trội ở: ${gtY.join(
                ", "
              )}\n→ Hai nhánh không biết tới nhau → XUNG ĐỘT ĐỒNG THỜI!`;
            } else {
              relBadge.className = "badge mono ds3-rel-badge";
              relBadge.textContent = `${ex.id} = ${ey.id}`;
              relDetail.textContent = "Hai sự kiện có vector giống hệt nhau.";
            }
          }

          render(true);
        }
      }
    ]
  };

  // =========================================================================
  // TOPIC 3: SEARCH ENGINE
  // =========================================================================
  window.BYOX_LABS["search-engine"] = {
    summary:
      "Máy tìm kiếm vận hành qua 3 lớp: Chỉ mục ngược (Inverted Index) gom tập tài liệu ứng viên bằng phép giao 2 con trỏ, BM25 chấm điểm theo độ hiếm IDF và bão hòa tần suất TF, còn PageRank lan truyền uy tín đồ thị liên kết qua vòng lặp hội tụ, cuối cùng TF-IDF kết hợp Logistic Regression biến chữ thành xác suất phân loại (Bước 4).",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Inverted Index & Posting List Intersection — Chỉ mục ngược & Giao con trỏ",
        problem:
          "Nếu quét toàn bộ văn bản mỗi lần người dùng gõ truy vấn, máy tìm kiếm sẽ chậm O(N * L). Làm sao Inverted Index giúp nhảy thẳng tới danh sách tài liệu chứa từ và giao chúng trong thời gian tuyến tính theo độ dài Posting List?",
        theory: {
          summary: "Cấu trúc Từ điển (Dictionary) → Danh sách Posting List sắp xếp tăng dần",
          formula: "Giao 2 con trỏ (Two-Pointer Merge):  O(|P1| + |P2|)  nhờ docId luôn tăng dần",
          cards: [
            {
              label: "Inverted Index",
              desc: "Bảng băm ánh xạ ngược mỗi từ khóa (token) → mảng docId tăng dần chứa từ đó, gọi là Posting List."
            },
            {
              label: "Giao (AND)",
              desc: "Đặt 2 con trỏ p1, p2 ở đầu mỗi danh sách: nếu docId bằng nhau thì nhận và nhích cả hai; bên nào nhỏ hơn thì nhích bên đó."
            },
            {
              label: "Hợp (OR)",
              desc: "Lấy mọi docId xuất hiện ở ít nhất 1 danh sách và loại trùng để trả về độ phủ rộng hơn."
            }
          ],
          steps: [
            "Nhập truy vấn nhiều từ (hoặc chọn chip mẫu) và chọn toán tử AND hay OR.",
            "Xem bảng Inverted Index tra thẳng Posting List của từng từ khóa trong O(1).",
            "Theo dõi nhật ký từng bước dịch chuyển con trỏ p1, p2 khi giao các Posting List theo docId tăng dần."
          ]
        },
        points: [
          "Chuyển từ ánh xạ Doc → Words (Forward Index) sang Word → Docs (Inverted Index) là nền tảng của mọi công cụ tìm kiếm.",
          "Vì các docId trong Posting List luôn được sắp xếp tăng dần, phép giao AND chỉ tốn O(|P1| + |P2|) thay vì O(|P1| × |P2|).",
          "Khi mở rộng sang hàng triệu văn bản, luôn chọn giao từ danh sách ngắn nhất (ít df nhất) trước để thu hẹp nhanh nhất."
        ],
        quiz: {
          q: "Cho hai Posting List đã sắp xếp: `index → [1, 3, 5, 8]` và `btree → [2, 3, 8, 9]`. Thuật toán giao hai con trỏ mất bao nhiêu bước so sánh để tìm giao `[3, 8]`?",
          options: [
            "4 × 4 = 16 lần so sánh vì phải lồng hai vòng lặp",
            "Tối đa 4 + 4 = 8 bước nhích con trỏ tuyến tính O(|P1| + |P2|)",
            "Chỉ 1 bước nếu dùng chỉ mục băm là xong ngay không cần duyệt"
          ],
          answer: 1,
          explain:
            "Mỗi lần so sánh có ít nhất 1 con trỏ tiến lên phía trước (hoặc cả hai cùng tiến khi khớp), nên tổng số bước tối đa là |P1| + |P2|."
        },
        mount(box, helpers) {
          const docs = [
            { id: 1, title: "Doc 1", text: "btree va chi muc database giup truy van nhanh" },
            { id: 2, title: "Doc 2", text: "he phan tan raft dung log va dong thuan" },
            { id: 3, title: "Doc 3", text: "tim kiem dung inverted index va thuat toan bm25" },
            { id: 4, title: "Doc 4", text: "database luu log tren dia va dung chi muc btree" },
            { id: 5, title: "Doc 5", text: "tim kiem nhanh nho index nguoc va btree" }
          ];

          // Build real inverted index
          const invIndex = new Map();
          for (const d of docs) {
            const tokens = Array.from(new Set(d.text.split(/\s+/)));
            for (const tok of tokens) {
              if (!invIndex.has(tok)) invIndex.set(tok, []);
              invIndex.get(tok).push(d.id);
            }
          }

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Inverted Index trên 5 tài liệu công nghệ</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip se1-op-and" aria-pressed="true">AND (Giao)</button>
                <button type="button" class="btn-chip se1-op-or" aria-pressed="false">OR (Hợp)</button>
              </div>
            </div>
            <div class="lab-controls">
              <input type="text" class="lab-input se1-q" value="btree database" aria-label="Truy vấn tìm kiếm" style="flex:1 1 220px;">
              <button type="button" class="btn-primary se1-run">Tìm</button>
            </div>
            <div class="word-chips se1-presets"></div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head"><strong>Posting Lists của truy vấn</strong><span class="mono se1-res-cnt"></span></div>
                <table class="calc-table">
                  <thead><tr><th>Token</th><th>df</th><th>Posting List (docId)</th></tr></thead>
                  <tbody class="se1-plist"></tbody>
                </table>
              </div>
              <div class="calc-wrap">
                <div class="calc-head"><strong>Quá trình Merge con trỏ</strong></div>
                <div class="log-box se1-trace" style="border:none;border-radius:0;min-height:110px;"></div>
              </div>
            </div>
            <div class="calc-wrap">
              <div class="calc-head"><strong>Kết quả tài liệu khớp</strong></div>
              <div class="blend-box se1-docs" style="border-top:none;gap:0.45rem;"></div>
            </div>
          `;

          const opAndBtn = box.querySelector(".se1-op-and");
          const opOrBtn = box.querySelector(".se1-op-or");
          const qInput = box.querySelector(".se1-q");
          const runBtn = box.querySelector(".se1-run");
          const presetsWrap = box.querySelector(".se1-presets");
          const resCnt = box.querySelector(".se1-res-cnt");
          const plistBody = box.querySelector(".se1-plist");
          const traceBox = box.querySelector(".se1-trace");
          const docsOut = box.querySelector(".se1-docs");

          let op = "AND";

          const presets = ["btree database", "index btree", "log database", "tim kiem bm25", "raft log"];
          for (const p of presets) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "word-btn";
            b.textContent = p;
            b.addEventListener("click", () => {
              qInput.value = p;
              render();
            });
            presetsWrap.appendChild(b);
          }

          opAndBtn.addEventListener("click", () => {
            op = "AND";
            render();
          });
          opOrBtn.addEventListener("click", () => {
            op = "OR";
            render();
          });
          runBtn.addEventListener("click", render);
          qInput.addEventListener("input", render);

          function intersectLists(a, b, trace) {
            const res = [];
            let i = 0;
            let j = 0;
            while (i < a.length && j < b.length) {
              if (a[i] === b[j]) {
                trace.push(`• p1=${a[i]} == p2=${b[j]} → KHỚP Doc ${a[i]} ✓ (nhích cả hai)`);
                res.push(a[i]);
                i++;
                j++;
              } else if (a[i] < b[j]) {
                trace.push(`• p1=${a[i]} < p2=${b[j]} → nhích p1`);
                i++;
              } else {
                trace.push(`• p1=${a[i]} > p2=${b[j]} → nhích p2`);
                j++;
              }
            }
            return res;
          }

          function unionLists(a, b, trace) {
            const set = new Set([...a, ...b]);
            const res = Array.from(set).sort((x, y) => x - y);
            trace.push(`• Hợp [${a.join(",")}] ∪ [${b.join(",")}] → [${res.join(", ")}]`);
            return res;
          }

          function render() {
            opAndBtn.setAttribute("aria-pressed", op === "AND" ? "true" : "false");
            opOrBtn.setAttribute("aria-pressed", op === "OR" ? "true" : "false");

            const rawTokens = qInput.value
              .toLowerCase()
              .trim()
              .split(/\s+/)
              .filter(Boolean);
            const tokens = Array.from(new Set(rawTokens));

            plistBody.innerHTML = "";
            const lists = [];
            for (const t of tokens) {
              const pl = invIndex.get(t) || [];
              lists.push({ token: t, pl });
              const tr = document.createElement("tr");
              if (pl.length === 0) tr.className = "is-masked";
              tr.innerHTML = `<td class="mono"><strong>${helpers.escHtml(t)}</strong></td><td class="mono">${pl.length}</td><td class="mono">[${pl.join(
                ", "
              )}]</td>`;
              plistBody.appendChild(tr);
            }

            const trace = [];
            let matchedIds = [];
            if (lists.length === 0) {
              trace.push("Nhập ít nhất 1 từ khóa (ví dụ: btree, database, index, log, raft).");
            } else if (lists.length === 1) {
              matchedIds = lists[0].pl.slice();
              trace.push(`1 từ khóa "${lists[0].token}" → lấy thẳng Posting List [${matchedIds.join(", ")}].`);
            } else {
              // Sort shortest first when intersecting
              const ordered =
                op === "AND" ? lists.slice().sort((a, b) => a.pl.length - b.pl.length) : lists.slice();
              matchedIds = ordered[0].pl.slice();
              trace.push(`Khởi đầu với "${ordered[0].token}" = [${matchedIds.join(", ")}]`);
              for (let k = 1; k < ordered.length; k++) {
                trace.push(`${op} với "${ordered[k].token}" = [${ordered[k].pl.join(", ")}]:`);
                matchedIds =
                  op === "AND"
                    ? intersectLists(matchedIds, ordered[k].pl, trace)
                    : unionLists(matchedIds, ordered[k].pl, trace);
              }
            }

            resCnt.textContent = `${matchedIds.length} doc khớp`;
            traceBox.textContent = trace.join("\n");

            docsOut.innerHTML = "";
            if (matchedIds.length === 0) {
              docsOut.innerHTML = `<span style="color:var(--muted);">Không có tài liệu nào khớp truy vấn hiện tại.</span>`;
            } else {
              const tokSet = new Set(tokens);
              for (const id of matchedIds) {
                const doc = docs.find((d) => d.id === id);
                const row = document.createElement("div");
                const wordsHtml = doc.text
                  .split(" ")
                  .map((w) =>
                    tokSet.has(w)
                      ? `<mark style="background:var(--brand-soft);color:var(--brand);font-weight:700;padding:0 0.2rem;border-radius:4px;">${helpers.escHtml(
                          w
                        )}</mark>`
                      : helpers.escHtml(w)
                  )
                  .join(" ");
                row.innerHTML = `<span class="badge badge-brand mono">${doc.title}</span> <span class="mono">${wordsHtml}</span>`;
                docsOut.appendChild(row);
              }
            }
          }

          render();
        }
      },

      {
        id: "step-2",
        num: 2,
        title: "Live BM25 Scoring Lab — Bão hòa tần suất (TF Saturation) & IDF",
        problem:
          "Nếu bài viết nhồi nhét từ khóa 100 lần (spam TF), công thức TF-IDF tuyến tính sẽ chấm điểm cao vô lý. BM25 khắc phục nhược điểm này và chuẩn hóa độ dài tài liệu như thế nào?",
        theory: {
          summary: "Công thức Okapi BM25 chuẩn công nghiệp",
          formula: "BM25 = IDF · [ tf · (k1 + 1) ] / [ tf + k1 · (1 - b + b · dl / avgdl) ]",
          cards: [
            {
              label: "IDF = ln((N-df+0.5)/(df+0.5)+1)",
              desc: "Từ càng hiếm (df nhỏ trong N=1000 bài) thì IDF càng lớn; từ xuất hiện ở mọi bài có IDF tiến về 0."
            },
            {
              label: "k1 (Bão hòa TF)",
              desc: "Khống chế mức tăng của tf: thành phần TF_norm bị chặn trên bởi (k1 + 1), chống spam lặp từ."
            },
            {
              label: "b (Phạt độ dài dl / avgdl)",
              desc: "b = 1 phạt mạnh bài dài hơn avgdl=100; b = 0 bỏ qua hoàn toàn độ dài tài liệu."
            }
          ],
          steps: [
            "Điều chỉnh tf (1..10), dl (30..400, avgdl=100), df (1..1000, N=1000), k1 (0.5..2.5) và b (0..1).",
            "Quan sát hai thành phần IDF và TF_norm tính trực tiếp theo thời gian thực.",
            "Nhìn đường cong SVG bên dưới để thấy rõ độ dốc TF_norm phẳng dần (bão hòa) khi tf tăng lên."
          ]
        },
        points: [
          "BM25 giới hạn trọng số tần suất bằng tiệm cận ngang (k1 + 1), nên lặp từ 50 lần không hơn 5 lần bao nhiêu.",
          "Hệ số b điều chỉnh mức độ phạt cho các tài liệu dài hơn mức trung bình avgdl.",
          "IDF thưởng điểm cao cho từ khóa đặc trưng hiếm gặp (df nhỏ) thay vì từ dừng phổ biến."
        ],
        quiz: {
          q: "Khi giữ cố định k1 = 1.2, b = 0.75, dl = avgdl = 100 và tăng tf tiến tới vô cực (spam từ khóa), giá trị TF_norm tiến tới giới hạn nào?",
          options: [
            "Tăng tuyến tính mãi theo tf lên vô cực",
            "Tiến tới hằng số bão hòa k1 + 1 = 2.2",
            "Giảm dần về 0 do bị chia cho mẫu số"
          ],
          answer: 1,
          explain:
            "Khi tf → ∞, biểu thức tf·(k1+1) / (tf + const) hội tụ về giới hạn trên đúng bằng k1 + 1 = 2.2."
        },
        mount(box, helpers) {
          const N = 1000;
          const avgdl = 100;

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Máy tính BM25 trực tiếp (N = 1000, avgdl = 100)</span>
              <span class="badge badge-brand mono se2-score-badge">BM25 = 0.00</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:0.42rem;">
              <label class="slider-row"><span>tf (tần suất):</span><input type="range" class="se2-tf" min="1" max="10" step="1" value="3"><span class="mono se2-tf-v">3</span></label>
              <label class="slider-row"><span>dl (độ dài bài):</span><input type="range" class="se2-dl" min="30" max="400" step="5" value="100"><span class="mono se2-dl-v">100</span></label>
              <label class="slider-row"><span>df (số bài chứa từ):</span><input type="range" class="se2-df" min="1" max="1000" step="1" value="40"><span class="mono se2-df-v">40</span></label>
              <label class="slider-row"><span>k1 (bão hòa TF):</span><input type="range" class="se2-k1" min="0.5" max="2.5" step="0.1" value="1.2"><span class="mono se2-k1-v">1.2</span></label>
              <label class="slider-row"><span>b (phạt độ dài):</span><input type="range" class="se2-b" min="0" max="1" step="0.05" value="0.75"><span class="mono se2-b-v">0.75</span></label>
            </div>
            <div class="vote-grid se2-cards"></div>
            <div class="svg-panel">
              <svg class="se2-svg" viewBox="0 0 560 190" width="560" height="190" role="img" aria-label="Đồ thị bão hòa TF của BM25"></svg>
            </div>
          `;

          const tfEl = box.querySelector(".se2-tf");
          const dlEl = box.querySelector(".se2-dl");
          const dfEl = box.querySelector(".se2-df");
          const k1El = box.querySelector(".se2-k1");
          const bEl = box.querySelector(".se2-b");

          const tfV = box.querySelector(".se2-tf-v");
          const dlV = box.querySelector(".se2-dl-v");
          const dfV = box.querySelector(".se2-df-v");
          const k1V = box.querySelector(".se2-k1-v");
          const bV = box.querySelector(".se2-b-v");

          const badge = box.querySelector(".se2-score-badge");
          const cardsWrap = box.querySelector(".se2-cards");
          const svgEl = box.querySelector(".se2-svg");

          [tfEl, dlEl, dfEl, k1El, bEl].forEach((el) => el.addEventListener("input", render));

          function calcBM25(tf, dl, df, k1, b) {
            const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
            const lenNorm = 1 - b + b * (dl / avgdl);
            const tfNorm = (tf * (k1 + 1)) / (tf + k1 * lenNorm);
            return { idf, lenNorm, tfNorm, bm25: idf * tfNorm, rawTfIdf: tf * idf };
          }

          function render() {
            const tf = Number(tfEl.value);
            const dl = Number(dlEl.value);
            const df = Number(dfEl.value);
            const k1 = Number(k1El.value);
            const b = Number(bEl.value);

            tfV.textContent = String(tf);
            dlV.textContent = String(dl);
            dfV.textContent = String(df);
            k1V.textContent = k1.toFixed(1);
            bV.textContent = b.toFixed(2);

            const res = calcBM25(tf, dl, df, k1, b);
            badge.textContent = `BM25 = ${res.bm25.toFixed(3)}`;

            cardsWrap.innerHTML = `
              <div class="vote-card">
                <div style="font-size:0.75rem;color:var(--muted);">IDF (Độ hiếm)</div>
                <div class="mono" style="font-size:1.05rem;font-weight:700;color:var(--blue);">${res.idf.toFixed(3)}</div>
              </div>
              <div class="vote-card">
                <div style="font-size:0.75rem;color:var(--muted);">TF_norm (trần ${(k1 + 1).toFixed(1)})</div>
                <div class="mono" style="font-size:1.05rem;font-weight:700;color:var(--brand);">${res.tfNorm.toFixed(3)}</div>
              </div>
              <div class="vote-card is-right">
                <div style="font-size:0.75rem;color:var(--muted);">BM25 = IDF × TF_norm</div>
                <div class="mono" style="font-size:1.05rem;font-weight:700;">${res.bm25.toFixed(3)}</div>
              </div>
              <div class="vote-card">
                <div style="font-size:0.75rem;color:var(--muted);">TF-IDF thô (không bão hòa)</div>
                <div class="mono" style="font-size:1.05rem;font-weight:700;color:var(--warn);">${res.rawTfIdf.toFixed(3)}</div>
              </div>
            `;

            // Draw TF saturation curve for tf = 1..10
            const pal = themePalette(helpers.isDark());
            const padL = 48;
            const padR = 24;
            const padT = 22;
            const padB = 30;
            const w = 560 - padL - padR;
            const h = 190 - padT - padB;
            const maxY = k1 + 1.2;

            const toX = (t) => padL + ((t - 1) / 9) * w;
            const toY = (v) => padT + h - (v / maxY) * h;

            let pts = [];
            for (let t = 1; t <= 10; t++) {
              const c = calcBM25(t, dl, df, k1, b);
              pts.push(`${toX(t).toFixed(1)},${toY(c.tfNorm).toFixed(1)}`);
            }
            const asymY = toY(k1 + 1);
            const curX = toX(tf);
            const curY = toY(res.tfNorm);

            let svgHtml = `
              <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="${pal.border}" stroke-width="1.5"/>
              <line x1="${padL}" y1="${padT + h}" x2="${padL + w}" y2="${padT + h}" stroke="${pal.border}" stroke-width="1.5"/>
              <line x1="${padL}" y1="${asymY.toFixed(1)}" x2="${padL + w}" y2="${asymY.toFixed(1)}" stroke="${pal.warn}" stroke-width="1.4" stroke-dasharray="5 4"/>
              <text x="${padL + w}" y="${(asymY - 5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="${pal.warn}" font-family="ui-monospace,monospace">Trần bão hòa (k1+1) = ${(k1 + 1).toFixed(1)}</text>
              <polyline fill="none" stroke="${pal.brand}" stroke-width="2.6" points="${pts.join(" ")}"/>
              <circle cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="5.5" fill="${pal.blue}" stroke="${pal.bg}" stroke-width="2"/>
              <text x="${curX.toFixed(1)}" y="${(curY - 10).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="${pal.blue}" font-family="ui-monospace,monospace">tf=${tf} (${res.tfNorm.toFixed(2)})</text>
              <text x="${padL + w / 2}" y="182" text-anchor="middle" font-size="10.5" fill="${pal.muted}" font-family="ui-monospace,monospace">Tần suất xuất hiện tf (1 → 10)</text>
            `;
            for (let t = 1; t <= 10; t++) {
              svgHtml += `<text x="${toX(t).toFixed(1)}" y="${padT + h + 14}" text-anchor="middle" font-size="10" fill="${pal.muted}" font-family="ui-monospace,monospace">${t}</text>`;
            }
            svgEl.innerHTML = svgHtml;
          }

          helpers.onThemeChange(render);
          render();
        }
      },

      {
        id: "step-3",
        num: 3,
        title: "PageRank Power Iteration — Lan truyền uy tín trên đồ thị liên kết",
        problem:
          "Nếu chỉ chấm điểm nội dung (BM25), trang web rác có thể chép văn bản hay từ trang khác. Làm sao dùng cấu trúc liên kết (Backlinks) để tính uy tín khách quan mà vẫn bảo toàn tổng xác suất bằng 1.000?",
        theory: {
          summary: "Phương trình lặp lũy thừa PageRank (Random Surfer Model)",
          formula: "PR(u) = (1 - d) / N  +  d · ∑_{v → u} [ PR(v) / out(v) ]",
          cards: [
            {
              label: "Damping Factor d (0.50..0.95)",
              desc: "Xác suất người lướt web bấm tiếp vào một liên kết ngẫu nhiên trên trang (thường d = 0.85); (1 - d) là xác suất nhảy ngẫu nhiên sang trang bất kỳ."
            },
            {
              label: "Chia đều theo out(v)",
              desc: "Một trang v uy tín cao nhưng trỏ ra quá nhiều link thì mỗi link chỉ nhận được lượng phiếu bầu nhỏ PR(v)/out(v)."
            },
            {
              label: "Hội tụ (Power Iteration)",
              desc: "Khởi tạo đều 1/N = 0.25 rồi lặp lại phép nhân truyền trọng số cho đến khi hiệu giữa 2 bước Δ < 0.0001."
            }
          ],
          steps: [
            "Điều chỉnh thanh trượt hệ số tắt dần d (0.50..0.95).",
            "Nhấn 'Bước lặp +1' để xem từng vòng phân phối lại giá trị PR(A, B, C, D) từ trạng thái ban đầu 0.2500.",
            "Quan sát tổng ∑ PR luôn bằng 1.0000 và trang C (nhận link từ A, B, D) cùng A (nhận toàn bộ uy tín của C) vượt trội hẳn trang D."
          ]
        },
        points: [
          "PageRank coi mỗi liên kết v → u là một phiếu bầu có trọng số tỷ lệ thuận với uy tín của v và tỷ lệ nghịch với out(v).",
          "Thành phần nhảy ngẫu nhiên (1 - d)/N đảm bảo đồ thị không bị kẹt ở vòng lặp kín (spider trap).",
          "Tổng PageRank của toàn mạng luôn bảo toàn bằng 1.0000 qua mọi bước lặp."
        ],
        quiz: {
          q: "Trang X có PageRank = 0.40 và trỏ liên kết ra 4 trang khác nhau (`out(X) = 4`), với `d = 0.85`. Mỗi trang đích nhận thêm bao nhiêu điểm PageRank từ X?",
          options: [
            "0.40 × 0.85 = 0.3400 cho mỗi trang",
            "0.85 × (0.40 / 4) = 0.0850 cho mỗi trang",
            "(1 - 0.85) / 4 = 0.0375 cho mỗi trang"
          ],
          answer: 1,
          explain:
            "Uy tín PR(X) = 0.40 phải chia đều cho out(X) = 4 đường ra, rồi nhân với hệ số theo liên kết d = 0.85 → 0.85 × 0.10 = 0.0850."
        },
        mount(box, helpers) {
          // 4-node directed graph: A->{B,C}, B->{C}, C->{A}, D->{B,C}
          const nodes = ["A", "B", "C", "D"];
          const outEdges = {
            A: ["B", "C"],
            B: ["C"],
            C: ["A"],
            D: ["B", "C"]
          };
          const inEdges = {
            A: ["C"],
            B: ["A", "D"],
            C: ["A", "B", "D"],
            D: []
          };
          const pos = {
            A: { x: 110, y: 65 },
            B: { x: 310, y: 65 },
            C: { x: 210, y: 185 },
            D: { x: 430, y: 125 }
          };

          let iter = 0;
          let d = 0.85;
          let pr = { A: 0.25, B: 0.25, C: 0.25, D: 0.25 };
          let lastDelta = 0;

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Đồ thị 4 trang web (A, B, C, D)</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary se3-step">Bước lặp +1</button>
                <button type="button" class="btn-chip se3-conv">Chạy hội tụ</button>
                <button type="button" class="se3-reset">Reset</button>
              </div>
            </div>
            <label class="slider-row">
              <span>Damping factor (d):</span>
              <input type="range" class="se3-d" min="0.50" max="0.95" step="0.05" value="0.85">
              <span class="mono se3-d-val">0.85</span>
            </label>
            <div class="split-2" style="align-items:center;">
              <span class="badge badge-blue mono se3-iter" style="justify-content:center;padding:0.4rem;">Bước lặp: 0 · ∑PR = 1.0000</span>
              <span class="badge mono se3-delta" style="justify-content:center;padding:0.4rem;">Δmax = —</span>
            </div>
            <div class="split-2">
              <div class="svg-panel">
                <svg class="se3-svg" viewBox="0 0 500 245" width="500" height="245" role="img" aria-label="Đồ thị PageRank 4 nút"></svg>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="attn-bars se3-bars"></div>
                <div class="log-box se3-log" style="min-height:110px;"></div>
              </div>
            </div>
          `;

          const dSlider = box.querySelector(".se3-d");
          const dVal = box.querySelector(".se3-d-val");
          const stepBtn = box.querySelector(".se3-step");
          const convBtn = box.querySelector(".se3-conv");
          const resetBtn = box.querySelector(".se3-reset");
          const iterBadge = box.querySelector(".se3-iter");
          const deltaBadge = box.querySelector(".se3-delta");
          const svgEl = box.querySelector(".se3-svg");
          const barsEl = box.querySelector(".se3-bars");
          const logEl = box.querySelector(".se3-log");

          function stepOnce() {
            const next = {};
            const base = (1 - d) / nodes.length;
            let delta = 0;
            for (const u of nodes) {
              let sum = 0;
              for (const v of inEdges[u]) {
                sum += pr[v] / outEdges[v].length;
              }
              next[u] = base + d * sum;
              delta = Math.max(delta, Math.abs(next[u] - pr[u]));
            }
            pr = next;
            iter += 1;
            lastDelta = delta;
          }

          stepBtn.addEventListener("click", () => {
            stepOnce();
            render();
          });

          convBtn.addEventListener("click", () => {
            for (let k = 0; k < 60; k++) {
              stepOnce();
              if (lastDelta < 0.00005) break;
            }
            render();
          });

          resetBtn.addEventListener("click", () => {
            iter = 0;
            pr = { A: 0.25, B: 0.25, C: 0.25, D: 0.25 };
            lastDelta = 0;
            render();
          });

          dSlider.addEventListener("input", () => {
            d = Number(dSlider.value);
            dVal.textContent = d.toFixed(2);
            render();
          });

          function render() {
            const total = nodes.reduce((s, u) => s + pr[u], 0);
            iterBadge.textContent = `Bước lặp: ${iter} · ∑PR = ${total.toFixed(4)}`;
            const converged = iter > 0 && lastDelta < 0.0001;
            deltaBadge.className = converged
              ? "badge badge-brand mono se3-delta"
              : "badge badge-warn mono se3-delta";
            deltaBadge.textContent =
              iter === 0
                ? "Khởi tạo đều 1/4 = 0.2500"
                : converged
                ? `Hội tụ ✓ (Δ = ${lastDelta.toFixed(5)})`
                : `Δmax = ${lastDelta.toFixed(5)}`;

            const pal = themePalette(helpers.isDark());

            // Build SVG with arrow markers
            let svgHtml = `
              <defs>
                <marker id="se3-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="${pal.muted}"/>
                </marker>
              </defs>
            `;

            // Draw directed edges (offset slightly for bidirectional A<->C)
            for (const u of nodes) {
              for (const v of outEdges[u]) {
                const p1 = pos[u];
                const p2 = pos[v];
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const dist = Math.hypot(dx, dy);
                const r1 = 22 + pr[u] * 42;
                const r2 = 22 + pr[v] * 42;
                const ux = dx / dist;
                const uy = dy / dist;
                // Slight perpendicular offset if reverse edge exists
                const hasRev = outEdges[v].includes(u);
                const off = hasRev ? 7 : 0;
                const px = -uy * off;
                const py = ux * off;

                const sx = p1.x + ux * r1 + px;
                const sy = p1.y + uy * r1 + py;
                const ex = p2.x - ux * (r2 + 4) + px;
                const ey = p2.y - uy * (r2 + 4) + py;

                svgHtml += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(
                  1
                )}" stroke="${pal.muted}" stroke-width="1.8" marker-end="url(#se3-arrow)"/>`;
              }
            }

            const sortedMax = Math.max(...nodes.map((u) => pr[u]));
            for (const u of nodes) {
              const p = pos[u];
              const r = 22 + pr[u] * 42;
              const isTop = pr[u] >= sortedMax - 1e-6 && iter > 0;
              const fill = isTop ? pal.brandSoft : pal.blueSoft;
              const stroke = isTop ? pal.brand : pal.blue;
              svgHtml += `<circle cx="${p.x}" cy="${p.y}" r="${r.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="2.4"/>`;
              svgHtml += `<text x="${p.x}" y="${p.y - 2}" text-anchor="middle" font-size="13" font-weight="700" fill="${pal.text}" font-family="ui-monospace,monospace">${u}</text>`;
              svgHtml += `<text x="${p.x}" y="${p.y + 13}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${stroke}" font-family="ui-monospace,monospace">${pr[
                u
              ].toFixed(3)}</text>`;
            }
            svgEl.innerHTML = svgHtml;

            // Bars
            barsEl.innerHTML = "";
            for (const u of nodes) {
              const row = document.createElement("div");
              row.className = "bar-row";
              row.innerHTML = `
                <span class="mono">Trang ${u} (out=${outEdges[u].length})</span>
                <div class="bar-track"><div class="bar-fill" style="width:${(pr[u] * 100).toFixed(1)}%;"></div></div>
                <span class="mono">${pr[u].toFixed(4)}</span>
              `;
              barsEl.appendChild(row);
            }

            // Formula trace
            const base = ((1 - d) / nodes.length).toFixed(4);
            const lines = nodes.map((u) => {
              const contribs = inEdges[u].map((v) => `${v}:${(pr[v] / outEdges[v].length).toFixed(3)}`);
              return `PR(${u}) = ${base} + ${d.toFixed(2)}·(${contribs.join(" + ") || "0"}) = ${pr[u].toFixed(4)}`;
            });
            logEl.textContent = lines.join("\n");
          }

          helpers.onThemeChange(render);
          render();
        }
      },

      {
        id: "step-4",
        num: 4,
        title: "TF-IDF → Logistic Regression — Từ chữ thành số, từ số thành xác suất",
        problem:
          "BM25 chỉ xếp hạng đoạn nào khớp câu hỏi. Còn muốn máy tự phân loại câu khách nói (đổi trả hay giao hàng?) kèm độ chắc chắn thì sao? Làm sao biến một câu chữ thành vector số, rồi học ra trọng số cho từng từ chỉ từ vài câu mẫu có nhãn?",
        theory: {
          summary: "TF-IDF biến mỗi từ thành một đặc trưng số; Logistic Regression cộng điểm có trọng số rồi nén bằng sigmoid thành xác suất",
          formula: "x_i = TF_i · IDF_i (rồi chuẩn hóa L2)  →  z = Σ wᵢ·xᵢ + b  →  p = σ(z) = 1 / (1 + e⁻ᶻ)",
          cards: [
            {
              label: "TF-IDF",
              desc: "TF = số lần từ xuất hiện / số từ của câu; IDF = ln((1+N)/(1+df)) + 1 phạt từ có mặt ở mọi câu. Từ vừa nhiều trong câu này vừa hiếm ở câu khác có điểm cao."
            },
            {
              label: "Sigmoid & Loss",
              desc: "σ(z) ép điểm z về (0,1). Loss = −ln p cho nhãn đúng: đoán chắc mà sai bị phạt rất nặng, đoán đúng thì loss gần 0."
            },
            {
              label: "Gradient Descent",
              desc: "Mỗi vòng, w_i trừ đi tốc độ học × (p − nhãn) × x_i. Từ nào xuất hiện nhiều ở nhóm 1 thì w_i tăng dần, từ nhóm 0 thì w_i âm."
            }
          ],
          steps: [
            "Bấm 'Học 1 vòng' vài lần rồi 'Học 50 vòng' để xem loss giảm và độ chính xác tăng.",
            "Quan sát thanh trọng số: cam kéo về 'đổi trả', xanh kéo về 'giao hàng'.",
            "Gõ câu mới để xem mỗi từ đóng góp bao nhiêu điểm; thử câu ngoài chủ đề để thấy mô hình vẫn ép chọn một nhóm."
          ]
        },
        points: [
          "TF-IDF là bước biến chữ thành số; BM25 trong máy tìm kiếm cũng là họ hàng của nó (thêm bão hòa TF và chuẩn hóa độ dài).",
          "Logistic Regression học trọng số w cho từng từ bằng gradient descent; đầu ra là xác suất nên đo được độ chắc chắn.",
          "Mô hình chỉ biết các nhóm đã học: câu ngoài chủ đề vẫn bị ép về một nhóm, nên hệ thống thật cần ngưỡng 'không chắc thì không trả lời'."
        ],
        quiz: {
          q: "Một câu hỏi hoàn toàn ngoài chủ đề (ví dụ 'xin chào cho tôi hỏi') vẫn được bộ phân loại 2 nhóm cho 76% là 'đổi trả'. Cách xử lý đúng trong hệ thống thật là gì?",
          options: [
            "Tin kết quả 76% vì đó là xác suất mô hình tính ra",
            "Đặt ngưỡng độ tin cậy/độ phủ từ khóa: dưới ngưỡng thì trả rỗng và chuyển nhân viên hoặc hỏi lại",
            "Tăng tốc độ học để mô hình bớt sai"
          ],
          answer: 1,
          explain:
            "Mô hình 2 nhóm buộc phải chọn một nhóm. Xác suất chỉ cho biết nó nghiêng về phía nào, không cho biết câu có thuộc phạm vi hay không, nên cần ngưỡng riêng cho trường hợp ngoài phạm vi."
        },
        mount(box, helpers) {
          const TRAIN = [
            ["tôi muốn trả hàng", 1], ["hoàn tiền cho tôi", 1], ["hàng bị lỗi tôi muốn đổi", 1], ["đổi trả trong bao lâu", 1],
            ["bao lâu thì được hoàn tiền", 1], ["sản phẩm lỗi muốn trả lại", 1], ["trả hàng mất phí không", 1], ["hàng hỏng tôi cần đổi trả", 1],
            ["phí ship bao nhiêu", 0], ["giao hàng mấy ngày", 0], ["bao giờ hàng được giao", 0], ["đơn của tôi giao chưa", 0],
            ["có giao hỏa tốc không", 0], ["giao hàng cuối tuần được không", 0], ["shipper giao tới đâu rồi", 0], ["tra cứu vận đơn ở đâu", 0]
          ];
          const words = (s) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
          const docs = TRAIN.map((t) => words(t[0]));
          const N = docs.length;
          const V = [...new Set(docs.flat())];
          const vi = Object.fromEntries(V.map((w, i) => [w, i]));
          const idf = V.map((w) => Math.log((1 + N) / (1 + docs.filter((d) => d.includes(w)).length)) + 1);
          const vec = (text) => {
            const t = words(text);
            const x = new Array(V.length).fill(0);
            t.forEach((w) => { if (w in vi) x[vi[w]] += 1; });
            for (let i = 0; i < x.length; i++) x[i] = (x[i] / (t.length || 1)) * idf[i];
            const n = Math.hypot(...x) || 1;
            return x.map((v) => v / n);
          };
          const X = TRAIN.map((t) => vec(t[0]));
          const Y = TRAIN.map((t) => t[1]);
          const sig = (z) => 1 / (1 + Math.exp(-z));
          let W, B, epochs;
          const reset = () => { W = new Array(V.length).fill(0); B = 0; epochs = 0; };
          reset();

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Học phân loại: đổi trả (1) hay giao hàng (0) — ${N} câu mẫu</span>
              <span class="badge badge-brand mono se4-badge"></span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.5rem;">
              <button class="btn se4-1">Học 1 vòng</button>
              <button class="btn se4-50">Học 50 vòng</button>
              <button class="btn se4-reset">Làm lại</button>
            </div>
            <div class="se4-weights" style="display:grid;grid-template-columns:1fr 1fr;gap:0.6rem;font-size:0.82rem;"></div>
            <div style="margin-top:0.7rem;">
              <input type="text" class="se4-in" value="tôi muốn trả hàng và hoàn tiền" style="width:100%;padding:0.45rem 0.6rem;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:inherit;" aria-label="Câu cần phân loại">
              <div class="se4-verdict mono" style="margin-top:0.4rem;font-weight:700;"></div>
              <div class="se4-contrib" style="font-size:0.82rem;margin-top:0.3rem;"></div>
            </div>
          `;
          const q = (s) => box.querySelector(s);

          function train(n) {
            for (let e = 0; e < n; e++) {
              const g = new Array(V.length).fill(0);
              let gb = 0;
              X.forEach((x, k) => {
                let z = B;
                for (let i = 0; i < x.length; i++) z += W[i] * x[i];
                const err = sig(z) - Y[k];
                for (let i = 0; i < x.length; i++) g[i] += err * x[i];
                gb += err;
              });
              for (let i = 0; i < W.length; i++) W[i] -= (3 * g[i]) / N;
              B -= (3 * gb) / N;
              epochs++;
            }
            render();
          }
          function stats() {
            let loss = 0, ok = 0;
            X.forEach((x, k) => {
              let z = B;
              for (let i = 0; i < x.length; i++) z += W[i] * x[i];
              const p = sig(z);
              loss += -(Y[k] ? Math.log(p + 1e-9) : Math.log(1 - p + 1e-9));
              ok += (p >= 0.5) === (Y[k] === 1);
            });
            return { loss: loss / N, acc: ok / N };
          }
          function bars(list, color) {
            const m = Math.max(...list.map((r) => Math.abs(r[0])), 0.01);
            return list.map(([w, i]) =>
              `<div style="display:flex;align-items:center;gap:0.4rem;margin:2px 0;"><span style="width:64px;text-align:right;">${V[i]}</span><span style="display:inline-block;height:12px;border-radius:3px;background:${color};width:${Math.round((Math.abs(w) / m) * 90)}px;"></span><span class="mono" style="color:var(--muted);">${w.toFixed(2)}</span></div>`
            ).join("");
          }
          function classify() {
            const text = q(".se4-in").value;
            const x = vec(text);
            let z = B;
            const parts = [];
            x.forEach((v, i) => { if (v > 0) { const c = W[i] * v; z += c; parts.push([V[i], c]); } });
            const p = sig(z);
            q(".se4-verdict").textContent = `p(đổi trả) = ${(p * 100).toFixed(1)}%  →  ${p >= 0.5 ? "ĐỔI TRẢ" : "GIAO HÀNG"}   (z = ${z.toFixed(2)})`;
            parts.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
            q(".se4-contrib").innerHTML = parts.length
              ? parts.map(([w, c]) => `<span style="margin-right:0.8rem;color:${c >= 0 ? "var(--warn)" : "var(--brand)"};">${w} ${c >= 0 ? "+" : ""}${c.toFixed(2)}</span>`).join("") + `<span class="mono" style="color:var(--muted);">b ${B >= 0 ? "+" : ""}${B.toFixed(2)}</span>`
              : `<span style="color:var(--muted);">Không có từ nào mô hình từng thấy, chỉ còn điểm nền b.</span>`;
          }
          function render() {
            const s = stats();
            q(".se4-badge").textContent = `vòng ${epochs} · loss ${s.loss.toFixed(3)} · đúng ${Math.round(s.acc * 100)}%`;
            const idx = W.map((w, i) => [w, i]).sort((a, b) => b[0] - a[0]);
            q(".se4-weights").innerHTML =
              `<div><b style="color:var(--warn);">Kéo về "đổi trả"</b>${bars(idx.slice(0, 6), "var(--warn)")}</div>` +
              `<div><b style="color:var(--brand);">Kéo về "giao hàng"</b>${bars(idx.slice(-6).reverse(), "var(--brand)")}</div>`;
            classify();
          }
          q(".se4-1").addEventListener("click", () => train(1));
          q(".se4-50").addEventListener("click", () => train(50));
          q(".se4-reset").addEventListener("click", () => { reset(); render(); });
          q(".se4-in").addEventListener("input", classify);
          train(1);
        }
      }
    ]
  };

  // =========================================================================
  // TOPIC 4: BLOCKCHAIN / CRYPTOCURRENCY
  // =========================================================================
  window.BYOX_LABS["blockchain-cryptocurrency"] = {
    summary:
      "Sổ cái bất biến dựa trên chuỗi hàm băm Hash Chain (chỉ cần sửa 1 bit là vỡ toàn bộ chuỗi sau), cơ chế đồng thuận Proof-of-Work ép chi phí tính toán theo hàm mũ 16^D để chống giả mạo, và cây Merkle cho phép ví nhẹ kiểm chứng giao dịch chỉ với O(log N) mã băm.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Hash Chain & Avalanche Effect — Chuỗi khối chống sửa lén",
        problem:
          "Nếu chỉ lưu lịch sử giao dịch trong file thông thường, kẻ gian có thể lén sửa số tiền của giao dịch cũ. Làm sao cơ chế móc xích mã băm (prevHash) khiến mọi chỉnh sửa dù chỉ 1 ký tự cũng làm sụp đổ toàn bộ các khối phía sau?",
        theory: {
          summary: "Liên kết móc xích prevHash & Hiệu ứng Tuyết lở (Avalanche Effect)",
          formula: "Block[i].hash = H( i || Block[i].prevHash || Block[i].data )   |   Hợp lệ ⇔ Block[i].prevHash === Block[i-1].hash",
          cards: [
            {
              label: "Hiệu ứng Tuyết lở",
              desc: "Thay đổi chỉ 1 ký tự trong Data làm hàm băm 64-bit đảo lộn hoàn toàn (~50% bit và hầu hết các ký tự hex biến đổi không thể đoán trước)."
            },
            {
              label: "Liên kết prevHash",
              desc: "Mỗi khối ghi cứng mã băm của khối liền trước vào phần đầu vào tính băm của chính nó."
            },
            {
              label: "Lan truyền lỗi về sau",
              desc: "Sửa khối #0 làm Block[0].hash mới ≠ Block[1].prevHash → khối #1 và mọi khối #2 phía sau lập tức báo ĐỎ không hợp lệ."
            }
          ],
          steps: [
            "Thử sửa chỉ 1 ký tự bất kỳ trong ô Data của Block #0 (Genesis) hoặc Block #1.",
            "Quan sát mã Hash 16 ký tự hex thay đổi hoàn toàn (hiển thị số ký tự hex bị đảo so với bản gốc).",
            "Thấy ngay các khối phía sau chuyển ĐỎ vì prevHash lưu trong chúng không còn khớp với hash mới của khối trước."
          ]
        },
        points: [
          "Hiệu ứng Tuyết lở bảo đảm không thể suy ngược hay chỉnh sửa khéo léo để giữ nguyên mã băm cũ.",
          "Liên kết prevHash biến lịch sử sổ cái thành chuỗi phụ thuộc dây chuyền: sửa một khối bắt buộc phải tính lại mọi khối sau nó.",
          "Khả năng phát hiện sửa lén diễn ra tức thì trong O(N) phép kiểm tra chuỗi mà không cần tin tưởng máy chủ lưu trữ."
        ],
        quiz: {
          q: "Trên chuỗi gồm 3 khối (#0, #1, #2), kẻ gian sửa 1 số tiền trong Data của khối #1 mà không tính lại bất kỳ prevHash nào. Khối nào báo không khớp liên kết?",
          options: [
            "Chỉ khối #0 bị lỗi vì là khối gốc",
            "Khối #1 bị đổi hash và kéo theo khối #2 (cùng mọi khối sau) hỏng liên kết vì #2.prevHash ≠ #1.hash",
            "Không khối nào hỏng nếu kẻ gian chỉ thêm 1 dấu cách"
          ],
          answer: 1,
          explain:
            "Thêm dù chỉ 1 dấu cách vào Data khối #1 cũng kích hoạt Avalanche Effect đổi hoàn toàn #1.hash, làm #2.prevHash lệch ngay lập tức."
        },
        mount(box, helpers) {
          const initialBlocks = [
            { index: 0, data: "Genesis: Khoi tao 100 coin" },
            { index: 1, data: "Alice -> Bob: 25 coin" },
            { index: 2, data: "Bob -> Carol: 10 coin" }
          ];

          function buildValidChain() {
            const out = [];
            let prev = "0000000000000000";
            for (const b of initialBlocks) {
              const h = hash64Hex(`${b.index}|${prev}|${b.data}`);
              out.push({
                index: b.index,
                data: b.data,
                storedPrevHash: prev,
                origHash: h
              });
              prev = h;
            }
            return out;
          }

          let blocks = buildValidChain();

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Chuỗi 3 khối liên kết (64-bit Hex Hash)</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip bc1-remine">Cập nhật prevHash chuỗi (Re-link)</button>
                <button type="button" class="bc1-reset">Khôi phục gốc</button>
              </div>
            </div>
            <div class="badge mono bc1-status" style="justify-content:center;padding:0.42rem;"></div>
            <div class="bc1-chain" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0.75rem;"></div>
          `;

          const statusBadge = box.querySelector(".bc1-status");
          const chainWrap = box.querySelector(".bc1-chain");
          const remineBtn = box.querySelector(".bc1-remine");
          const resetBtn = box.querySelector(".bc1-reset");

          function diffHexChars(a, b) {
            let d = 0;
            for (let i = 0; i < a.length; i++) {
              if (a[i] !== b[i]) d++;
            }
            return d;
          }

          // Build card DOM once per reset/init so typing keeps focus smoothly!
          let cardRefs = [];

          function rebuildDom() {
            chainWrap.innerHTML = "";
            cardRefs = blocks.map((blk, i) => {
              const card = document.createElement("div");
              card.className = "calc-wrap";
              card.style.padding = "0.75rem";
              card.style.display = "flex";
              card.style.flexDirection = "column";
              card.style.gap = "0.45rem";
              card.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong class="mono">Block #${blk.index} ${blk.index === 0 ? "(Genesis)" : ""}</strong>
                  <span class="badge mono bc1-b-badge"></span>
                </div>
                <label style="font-size:0.78rem;color:var(--muted);">Data:
                  <input type="text" class="lab-input mono bc1-b-input" value="${helpers.escHtml(
                    blk.data
                  )}" style="margin-top:0.2rem;font-size:0.82rem;padding:0.4rem 0.55rem;">
                </label>
                <div class="mono" style="font-size:0.74rem;word-break:break-all;">
                  <span style="color:var(--muted);">prevHash:</span> <span class="bc1-b-prev"></span>
                </div>
                <div class="mono" style="font-size:0.74rem;word-break:break-all;">
                  <span style="color:var(--muted);">hash:</span> <strong class="bc1-b-hash"></strong>
                </div>
                <div class="mono bc1-b-avalanche" style="font-size:0.72rem;color:var(--muted);"></div>
              `;
              const inp = card.querySelector(".bc1-b-input");
              inp.addEventListener("input", () => {
                blocks[i].data = inp.value;
                updateState();
              });
              chainWrap.appendChild(card);
              return {
                card,
                badge: card.querySelector(".bc1-b-badge"),
                inp,
                prevEl: card.querySelector(".bc1-b-prev"),
                hashEl: card.querySelector(".bc1-b-hash"),
                avEl: card.querySelector(".bc1-b-avalanche")
              };
            });
          }

          function updateState() {
            let brokenFrom = -1;
            const computedHashes = [];
            for (let i = 0; i < blocks.length; i++) {
              const b = blocks[i];
              const h = hash64Hex(`${b.index}|${b.storedPrevHash}|${b.data}`);
              computedHashes.push(h);
              if (i > 0 && b.storedPrevHash !== computedHashes[i - 1] && brokenFrom === -1) {
                brokenFrom = i;
              }
            }

            const anyTampered = blocks.some((b, i) => computedHashes[i] !== b.origHash);
            if (brokenFrom !== -1) {
              statusBadge.className = "badge badge-danger mono bc1-status";
              statusBadge.textContent = `CHUỖI BỊ VỠ từ Block #${brokenFrom} trở đi (prevHash không khớp!)`;
            } else if (anyTampered) {
              statusBadge.className = "badge badge-warn mono bc1-status";
              statusBadge.textContent = "Block cuối bị sửa Data (hash lệch so với bản gốc)";
            } else {
              statusBadge.className = "badge badge-brand mono bc1-status";
              statusBadge.textContent = "Chuỗi 3 khối hợp lệ 100% ✓";
            }

            blocks.forEach((b, i) => {
              const ref = cardRefs[i];
              const h = computedHashes[i];
              const prevMismatch = i > 0 && b.storedPrevHash !== computedHashes[i - 1];
              const isDownstreamBroken = brokenFrom !== -1 && i >= brokenFrom;
              const isSelfModified = h !== b.origHash;

              ref.prevEl.textContent = b.storedPrevHash;
              ref.hashEl.textContent = h;

              if (isDownstreamBroken) {
                ref.card.style.borderColor = "var(--danger)";
                ref.card.style.background = "var(--danger-soft)";
                ref.badge.className = "badge badge-danger mono bc1-b-badge";
                ref.badge.textContent = prevMismatch ? "Vỡ prevHash ✗" : "Hỏng dây chuyền ✗";
              } else if (isSelfModified) {
                ref.card.style.borderColor = "var(--warn)";
                ref.card.style.background = "var(--warn-soft)";
                ref.badge.className = "badge badge-warn mono bc1-b-badge";
                ref.badge.textContent = "Đã sửa Data!";
              } else {
                ref.card.style.borderColor = "var(--brand)";
                ref.card.style.background = "var(--surface)";
                ref.badge.className = "badge badge-brand mono bc1-b-badge";
                ref.badge.textContent = "Hợp lệ ✓";
              }

              const changedNibbles = diffHexChars(h, b.origHash);
              ref.avEl.textContent =
                changedNibbles > 0
                  ? `Avalanche: ${changedNibbles}/16 ký tự hex thay đổi (${Math.round((changedNibbles / 16) * 100)}%)`
                  : "Hash khớp nguyên bản gốc";
            });
          }

          remineBtn.addEventListener("click", () => {
            let prev = "0000000000000000";
            for (const b of blocks) {
              b.storedPrevHash = prev;
              const h = hash64Hex(`${b.index}|${prev}|${b.data}`);
              b.origHash = h;
              prev = h;
            }
            updateState();
          });

          resetBtn.addEventListener("click", () => {
            blocks = buildValidChain();
            rebuildDom();
            updateState();
          });

          rebuildDom();
          updateState();
        }
      },

      {
        id: "step-2",
        num: 2,
        title: "Proof-of-Work Mining Simulator — Đào khối & Độ khó hàm mũ 16^D",
        problem:
          "Nếu chỉ nối chuỗi hash mất vài micro-giây, kẻ gian có thể sửa khối #0 rồi tính lại cả chuỗi trong nháy mắt. Làm sao Proof-of-Work buộc ai muốn ghi khối cũng phải đốt công suất CPU tỷ lệ theo hàm mũ?",
        theory: {
          summary: "Tìm Nonce thỏa điều kiện tiền tố D số '0' hex (Hash < Target)",
          formula: "H( blockData + ':' + Nonce ) bắt đầu bằng '0'.repeat(D)   |   Kỳ vọng số lần thử = 16^D",
          cards: [
            {
              label: "Nonce (Number Used Once)",
              desc: "Số nguyên tăng dần 0, 1, 2... được ghép vào dữ liệu khối để thử vận may tìm ra mã băm thỏa mãn mục tiêu."
            },
            {
              label: "Độ khó D (1..4 chữ số '0' hex)",
              desc: "Mỗi khi tăng thêm 1 chữ số '0' ở đầu mã hex, không gian hợp lệ thu hẹp 16 lần → công sức đào tăng gấp 16 lần."
            },
            {
              label: "Bất đối xứng Đào vs Kiểm tra",
              desc: "Tìm Nonce tốn hàng chục nghìn phép băm (16^D), nhưng mọi node khác chỉ mất đúng 1 phép băm để kiểm chứng."
            }
          ],
          steps: [
            "Chọn độ khó D từ 1 (trung bình 16 lần thử) đến 4 (trung bình 65,536 lần thử).",
            "Nhấn 'Đào Block (Mine!)' để chạy vòng lặp tìm Nonce làm cho mã băm 16-hex bắt đầu bằng đúng D số '0'.",
            "So sánh số lần băm thực tế (Hashes tried) với kỳ vọng lý thuyết 16^D và nhận xét chi phí leo thang theo hàm mũ."
          ]
        },
        points: [
          "Tính bất đối xứng (khó giải, dễ kiểm tra trong O(1)) là chìa khóa giúp mọi node đồng thuận mà không cần cơ quan trung ương.",
          "Độ khó D tăng tuyến tính (+1 ký tự hex) làm chi phí tính toán tăng theo hàm mũ (×16).",
          "Muốn sửa 1 khối cũ và vượt mặt chuỗi chính, kẻ tấn công phải thực hiện lại toàn bộ công việc PoW nhanh hơn cả phần còn lại của mạng."
        ],
        quiz: {
          q: "Nếu nâng độ khó Proof-of-Work từ D = 2 ('00...') lên D = 4 ('0000...') ký tự hex '0' ở đầu mã băm, số phép thử trung bình tăng gấp bao nhiêu lần?",
          options: [
            "Gấp 2 lần (từ 32 lên 64 phép thử)",
            "Gấp 16² = 256 lần (từ ~256 lên ~65,536 phép thử)",
            "Không đổi vì chỉ cần đổi Nonce bằng 0"
          ],
          answer: 1,
          explain:
            "Mỗi chữ số hex có 16 giá trị (0..f); thêm 2 số '0' cố định ở đầu giảm xác suất trúng xuống 1 / 16² = 1/256, nên công sức tăng 256 lần."
        },
        mount(box, helpers) {
          let rafId = null;
          let mining = false;

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Trình đào khối Proof-of-Work (PoW)</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary bc2-mine">Đào Block (Mine!)</button>
                <button type="button" class="bc2-reset">Đặt lại</button>
              </div>
            </div>
            <label class="slider-row">
              <span>Độ khó D (số '0' hex):</span>
              <input type="range" class="bc2-diff" min="1" max="4" step="1" value="3">
              <span class="mono bc2-diff-val">D = 3 (16^3 = 4,096)</span>
            </label>
            <label style="font-size:0.82rem;color:var(--muted);">Nội dung Block:
              <input type="text" class="lab-input mono bc2-data" value="Tx: Alice -> Bob 15 BTC" style="margin-top:0.2rem;">
            </label>
            <div class="vote-grid bc2-stats"></div>
            <div class="calc-wrap">
              <div class="calc-head">
                <strong>Kết quả Hash đầu ra</strong>
                <span class="badge mono bc2-badge">Chưa đào</span>
              </div>
              <div class="blend-box mono bc2-hash-out" style="border-top:none;font-size:0.95rem;word-break:break-all;">—</div>
            </div>
          `;

          const diffSlider = box.querySelector(".bc2-diff");
          const diffVal = box.querySelector(".bc2-diff-val");
          const dataInput = box.querySelector(".bc2-data");
          const mineBtn = box.querySelector(".bc2-mine");
          const resetBtn = box.querySelector(".bc2-reset");
          const statsWrap = box.querySelector(".bc2-stats");
          const badge = box.querySelector(".bc2-badge");
          const hashOut = box.querySelector(".bc2-hash-out");

          function stopMining() {
            if (rafId !== null) {
              cancelAnimationFrame(rafId);
              rafId = null;
            }
            mining = false;
            mineBtn.disabled = false;
            mineBtn.textContent = "Đào Block (Mine!)";
          }

          function renderStats(d, nonce, tried, elapsedMs) {
            const expected = Math.pow(16, d);
            diffVal.textContent = `D = ${d} (16^${d} = ${expected.toLocaleString("en-US")})`;
            statsWrap.innerHTML = `
              <div class="vote-card"><div style="font-size:0.75rem;color:var(--muted);">Mục tiêu (Prefix)</div><div class="mono" style="font-weight:700;">"${"0".repeat(
                d
              )}..."</div></div>
              <div class="vote-card"><div style="font-size:0.75rem;color:var(--muted);">Nonce tìm được</div><div class="mono" style="font-weight:700;color:var(--blue);">${
                nonce !== null ? nonce.toLocaleString("en-US") : "—"
              }</div></div>
              <div class="vote-card"><div style="font-size:0.75rem;color:var(--muted);">Số hash đã thử</div><div class="mono" style="font-weight:700;">${tried.toLocaleString(
                "en-US"
              )} / ~${expected.toLocaleString("en-US")}</div></div>
              <div class="vote-card"><div style="font-size:0.75rem;color:var(--muted);">Thời gian</div><div class="mono" style="font-weight:700;">${
                elapsedMs !== null ? `${elapsedMs} ms` : "—"
              }</div></div>
            `;
          }

          diffSlider.addEventListener("input", () => {
            stopMining();
            const d = Number(diffSlider.value);
            badge.className = "badge mono bc2-badge";
            badge.textContent = "Sẵn sàng đào";
            hashOut.textContent = "—";
            renderStats(d, null, 0, null);
          });

          resetBtn.addEventListener("click", () => {
            stopMining();
            const d = Number(diffSlider.value);
            badge.className = "badge mono bc2-badge";
            badge.textContent = "Chưa đào";
            hashOut.textContent = "—";
            renderStats(d, null, 0, null);
          });

          mineBtn.addEventListener("click", () => {
            stopMining();
            const d = Number(diffSlider.value);
            const prefix = "0".repeat(d);
            const payload = dataInput.value || "empty";
            let nonce = 0;
            const maxTry = 500000;
            const t0 = performance.now();
            mining = true;
            mineBtn.disabled = true;
            mineBtn.textContent = "Đang đào...";
            badge.className = "badge badge-warn mono bc2-badge";
            badge.textContent = "Đang tìm Nonce...";

            function stepChunk() {
              if (!mining) return;
              const batch = 4000;
              for (let k = 0; k < batch; k++) {
                const h = hash64Hex(`${payload}:${nonce}`);
                if (h.startsWith(prefix)) {
                  const dt = Math.max(1, Math.round(performance.now() - t0));
                  stopMining();
                  badge.className = "badge badge-brand mono bc2-badge";
                  badge.textContent = `Đào thành công! ✓ (Nonce = ${nonce})`;
                  hashOut.innerHTML = `<span style="background:var(--brand-soft);color:var(--brand);font-weight:700;padding:0.05rem 0.25rem;border-radius:4px;">${prefix}</span>${h.slice(
                    d
                  )}`;
                  renderStats(d, nonce, nonce + 1, dt);
                  return;
                }
                nonce++;
                if (nonce >= maxTry) {
                  const dt = Math.round(performance.now() - t0);
                  stopMining();
                  badge.className = "badge badge-danger mono bc2-badge";
                  badge.textContent = `Vượt ngưỡng ${maxTry.toLocaleString("en-US")} thử`;
                  renderStats(d, null, nonce, dt);
                  return;
                }
              }
              hashOut.textContent = `${hash64Hex(`${payload}:${nonce}`)} (đang thử nonce=${nonce}...)`;
              renderStats(d, null, nonce, Math.round(performance.now() - t0));
              rafId = requestAnimationFrame(stepChunk);
            }

            rafId = requestAnimationFrame(stepChunk);
          });

          renderStats(Number(diffSlider.value), null, 0, null);
        }
      },

      {
        id: "step-3",
        num: 3,
        title: "8-Tx Merkle Tree & O(log N) SPV Proof — Ví nhẹ kiểm chứng giao dịch",
        problem:
          "Một block có thể chứa hàng nghìn giao dịch (vài MB). Làm sao chiếc điện thoại dùng ví nhẹ (SPV) chỉ tải phần Header chứa Merkle Root mà vẫn chứng minh được giao dịch Tx của mình nằm trong block với chi phí O(log N)?",
        theory: {
          summary: "Cây nhị phân băm Merkle & Đường đi xác minh log₂(N)",
          formula: "Số hash cần tải (Merkle Proof) = log₂(N)   |   Với N = 8 Tx → chỉ cần 3 sibling hashes",
          cards: [
            {
              label: "Nút lá (Tx0..Tx7)",
              desc: "Mỗi giao dịch được băm độc lập thành mã H(Tx_i) ở tầng đáy của cây nhị phân."
            },
            {
              label: "Nút cha H(L || R)",
              desc: "Cứ hai nút kề nhau lại ghép chuỗi băm tiếp thành nút cha cho tới khi chỉ còn 1 Merkle Root duy nhất trong Block Header."
            },
            {
              label: "SPV Merkle Proof",
              desc: "Để kiểm chứng 1 Tx, ví nhẹ chỉ cần xin đúng các nút anh em (sibling) dọc đường lên gốc (3 nút cho 8 Tx; 12 nút cho 4,096 Tx)."
            }
          ],
          steps: [
            "Nhấn chọn bất kỳ giao dịch Tx0..Tx7 nào trên sơ đồ SVG hoặc thanh nút bấm.",
            "Quan sát nút Tx mục tiêu (xanh dương), 3 nút Sibling Proof màu xanh lá, và đường tính ngược lên Merkle Root.",
            "Kiểm tra phép gộp từng tầng ở bảng bên dưới để xác nhận Root tái tạo khớp 100% với Block Header."
          ]
        },
        points: [
          "Cây Merkle nén hàng nghìn giao dịch thành đúng 1 mã băm Merkle Root cố định nằm trong Block Header.",
          "Chi phí chứng minh SPV giảm từ O(N) (tải cả block) xuống O(log₂ N) (chỉ tải các sibling hashes).",
          "Thay đổi dù 1 bit ở bất kỳ Tx nào cũng làm Merkle Root đổi khác ngay lập tức."
        ],
        quiz: {
          q: "Một block chứa N = 1,024 giao dịch được tổ chức thành cây Merkle nhị phân. Ví nhẹ SPV cần tải bao nhiêu sibling hashes để chứng minh 1 giao dịch có nằm trong block?",
          options: [
            "512 hashes (một nửa số giao dịch)",
            "log₂(1,024) = 10 sibling hashes",
            "1,023 hashes (tất cả giao dịch còn lại)"
          ],
          answer: 1,
          explain:
            "Mỗi tầng cây giảm số nút đi một nửa, nên từ 1,024 lá lên tới Root cần log₂(1024) = 10 bước — tức đúng 10 sibling hashes."
        },
        mount(box, helpers) {
          const txs = [
            "Tx0: A->B 5",
            "Tx1: B->C 2",
            "Tx2: C->D 8",
            "Tx3: D->E 1",
            "Tx4: E->F 4",
            "Tx5: F->G 7",
            "Tx6: G->H 3",
            "Tx7: H->A 9"
          ];

          const shortHash = (s) => hash64Hex(s).slice(0, 8);

          // Build 4-level binary tree: level[0] = 8 leaves, level[1] = 4, level[2] = 2, level[3] = 1 root
          const levels = [];
          levels[0] = txs.map((t, i) => ({ id: `L0-${i}`, label: `Tx${i}`, sub: t, hash: shortHash(t), lvl: 0, idx: i }));
          for (let lvl = 1; lvl <= 3; lvl++) {
            const prev = levels[lvl - 1];
            const cur = [];
            for (let i = 0; i < prev.length; i += 2) {
              const left = prev[i];
              const right = prev[i + 1];
              const h = shortHash(left.hash + right.hash);
              cur.push({
                id: `L${lvl}-${i / 2}`,
                label: lvl === 3 ? "Root" : `H${lvl}.${i / 2}`,
                hash: h,
                lvl,
                idx: i / 2,
                left,
                right
              });
            }
            levels[lvl] = cur;
          }

          let selectedLeaf = 2;

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Cây Merkle 8 giao dịch (Click vào Tx0..Tx7)</span>
              <span class="badge badge-brand mono bc3-badge">Proof = 3 hashes (log2(8))</span>
            </div>
            <div class="word-chips bc3-chips"></div>
            <div class="svg-panel">
              <svg class="bc3-svg" viewBox="0 0 680 265" width="680" height="265" role="img" aria-label="Cây Merkle 8 giao dịch"></svg>
            </div>
            <div class="calc-wrap">
              <div class="calc-head">
                <strong>Kiểm chứng SPV O(log N)</strong>
                <span class="mono bc3-root-chk" style="color:var(--brand);font-weight:700;"></span>
              </div>
              <div class="log-box bc3-log" style="border:none;border-radius:0;"></div>
            </div>
          `;

          const chipsWrap = box.querySelector(".bc3-chips");
          const svgEl = box.querySelector(".bc3-svg");
          const rootChk = box.querySelector(".bc3-root-chk");
          const logEl = box.querySelector(".bc3-log");

          const chipBtns = txs.map((_, i) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "word-btn mono";
            b.textContent = `Tx${i}`;
            b.addEventListener("click", () => {
              selectedLeaf = i;
              render();
            });
            chipsWrap.appendChild(b);
            return b;
          });

          function getProofAndPath(leafIdx) {
            const pathIds = new Set();
            const siblingIds = new Set();
            const proofSteps = [];

            let idx = leafIdx;
            let curHash = levels[0][idx].hash;
            pathIds.add(levels[0][idx].id);

            for (let lvl = 0; lvl < 3; lvl++) {
              const isRight = idx % 2 === 1;
              const sibIdx = isRight ? idx - 1 : idx + 1;
              const sibNode = levels[lvl][sibIdx];
              siblingIds.add(sibNode.id);

              const parentIdx = Math.floor(idx / 2);
              const parentNode = levels[lvl + 1][parentIdx];
              pathIds.add(parentNode.id);

              const combined = isRight ? sibNode.hash + curHash : curHash + sibNode.hash;
              const nextHash = shortHash(combined);
              proofSteps.push(
                `Tầng ${lvl} → ${lvl + 1}: H(${isRight ? `${sibNode.label}[${sibNode.hash}]` : `cur[${curHash}]`} + ${
                  isRight ? `cur[${curHash}]` : `${sibNode.label}[${sibNode.hash}]`
                }) = ${nextHash}`
              );
              curHash = nextHash;
              idx = parentIdx;
            }
            return { pathIds, siblingIds, proofSteps, computedRoot: curHash };
          }

          function render() {
            chipBtns.forEach((b, i) => b.setAttribute("aria-pressed", i === selectedLeaf ? "true" : "false"));

            const pal = themePalette(helpers.isDark());
            const { pathIds, siblingIds, proofSteps, computedRoot } = getProofAndPath(selectedLeaf);
            const realRoot = levels[3][0].hash;

            // Compute node coordinates
            const coords = new Map();
            const yByLvl = [225, 162, 98, 34];
            for (let lvl = 0; lvl <= 3; lvl++) {
              const arr = levels[lvl];
              const count = arr.length;
              const span = 640 / count;
              arr.forEach((node, i) => {
                coords.set(node.id, { x: 20 + span * (i + 0.5), y: yByLvl[lvl], node });
              });
            }

            let svgHtml = "";
            // Edges
            for (let lvl = 1; lvl <= 3; lvl++) {
              for (const node of levels[lvl]) {
                const p = coords.get(node.id);
                for (const child of [node.left, node.right]) {
                  const c = coords.get(child.id);
                  const active = pathIds.has(node.id) && (pathIds.has(child.id) || siblingIds.has(child.id));
                  const stroke = pathIds.has(child.id)
                    ? pal.blue
                    : siblingIds.has(child.id)
                    ? pal.brand
                    : pal.border;
                  svgHtml += `<line x1="${p.x}" y1="${p.y + 15}" x2="${c.x}" y2="${c.y - 15}" stroke="${stroke}" stroke-width="${
                    active ? 2.4 : 1.2
                  }"/>`;
                }
              }
            }

            // Nodes
            for (const { x, y, node } of coords.values()) {
              const isLeaf = node.lvl === 0;
              const isSelected = isLeaf && node.idx === selectedLeaf;
              const isSib = siblingIds.has(node.id);
              const isPath = pathIds.has(node.id);
              const w = node.lvl === 0 ? 70 : node.lvl === 1 ? 82 : 96;

              let fill = pal.bgAlt;
              let stroke = pal.border;
              if (isSelected) {
                fill = pal.blueSoft;
                stroke = pal.blue;
              } else if (isSib) {
                fill = pal.brandSoft;
                stroke = pal.brand;
              } else if (isPath) {
                fill = pal.blueSoft;
                stroke = pal.blue;
              }

              svgHtml += `<g class="bc3-node" data-leaf="${isLeaf ? node.idx : ""}" style="${
                isLeaf ? "cursor:pointer;" : ""
              }">`;
              svgHtml += `<rect x="${x - w / 2}" y="${y - 15}" width="${w}" height="30" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${
                isSelected || isSib || isPath ? 2.3 : 1.2
              }"/>`;
              svgHtml += `<text x="${x}" y="${y - 2}" text-anchor="middle" font-size="10" font-weight="700" fill="${
                isSib ? pal.brand : isPath ? pal.blue : pal.text
              }" font-family="ui-monospace,monospace">${node.label}${isSib ? " (Proof)" : ""}</text>`;
              svgHtml += `<text x="${x}" y="${y + 10}" text-anchor="middle" font-size="9.5" fill="${pal.muted}" font-family="ui-monospace,monospace">${
                node.hash
              }</text>`;
              svgHtml += `</g>`;
            }
            svgEl.innerHTML = svgHtml;

            svgEl.querySelectorAll(".bc3-node").forEach((g) => {
              const leafAttr = g.getAttribute("data-leaf");
              if (leafAttr !== "") {
                g.addEventListener("click", () => {
                  selectedLeaf = Number(leafAttr);
                  render();
                });
              }
            });

            rootChk.textContent =
              computedRoot === realRoot
                ? `Computed ${computedRoot} === Header Root ${realRoot} ✓`
                : "Root không khớp";

            logEl.textContent = [
              `Giao dịch cần xác minh: ${txs[selectedLeaf]} (Leaf hash = ${levels[0][selectedLeaf].hash})`,
              `Chỉ cần tải 3 Sibling Hashes (màu xanh lá) thay vì toàn bộ 8 Tx (tiết kiệm 62.5%; ở 4,096 Tx chỉ cần 12 hashes = 0.29%):`,
              ...proofSteps,
              `→ Khớp Merkle Root (${realRoot}) ✓`
            ].join("\n");
          }

          helpers.onThemeChange(render);
          render();
        }
      }
    ]
  };
})();
