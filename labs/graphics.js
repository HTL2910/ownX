window.BYOX_LABS = window.BYOX_LABS || {};

(function () {
  "use strict";

  function themePalette(isDark) {
    return isDark
      ? {
          bg: "#0b1117",
          surface: "#131b24",
          surfaceAlt: "#192430",
          border: "#2d3b4d",
          text: "#e6edf3",
          muted: "#94a3b8",
          brand: "#34d399",
          blue: "#60a5fa",
          warn: "#fbbf24",
          danger: "#f87171",
          grid: "rgba(148, 163, 184, 0.16)",
          axis: "rgba(148, 163, 184, 0.45)"
        }
      : {
          bg: "#f8fafc",
          surface: "#ffffff",
          surfaceAlt: "#f1f5f9",
          border: "#cbd5e1",
          text: "#0f172a",
          muted: "#475569",
          brand: "#047857",
          blue: "#1d4ed8",
          warn: "#b45309",
          danger: "#b91c1c",
          grid: "rgba(71, 85, 105, 0.14)",
          axis: "rgba(71, 85, 105, 0.45)"
        };
  }

  function solveLinearSystem(A, b) {
    const n = b.length;
    const M = A.map((row, i) => row.slice().concat([b[i]]));
    for (let col = 0; col < n; col++) {
      let maxRow = col;
      for (let r = col + 1; r < n; r++) {
        if (Math.abs(M[r][col]) > Math.abs(M[maxRow][col])) maxRow = r;
      }
      const tmp = M[col];
      M[col] = M[maxRow];
      M[maxRow] = tmp;
      const piv = M[col][col];
      if (Math.abs(piv) < 1e-10) continue;
      for (let j = col; j <= n; j++) M[col][j] /= piv;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = M[r][col];
        for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j];
      }
    }
    return M.map((row) => row[n]);
  }

  // =========================================================================
  // 1. 3D RENDERER
  // =========================================================================
  window.BYOX_LABS["3d-renderer"] = {
    summary:
      "Pipeline đồ họa 3D biến hình học không gian thành điểm ảnh qua 3 chặng liên hoàn: dùng ma trận xoay + phép chia phối cảnh để chiếu đỉnh 3D xuống mặt phẳng ảnh (Bước 1), nội suy thuộc tính màu/độ sâu trong tam giác bằng tọa độ Barycentric (Bước 2), và quyết định tam giác nào nằm trước ở từng pixel bằng Z-Buffer (Bước 3).",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Phép chiếu phối cảnh — Ma trận xoay & chia Z (Yaw, Pitch, FOV)",
        problem:
          "Làm thế nào để biến các đỉnh (x, y, z) trong không gian 3D thành tọa độ (x', y') trên màn hình phẳng 2D sao cho vật ở xa trông nhỏ đi đúng quy luật thị giác?",
        theory: {
          summary: "Ma trận xoay Euler (Ry · Rx) & Perspective Division",
          formula: "f = (H / 2) / tan(FOV / 2)   |   x' = cx + (x · f) / z   |   y' = cy − (y · f) / z",
          cards: [
            {
              label: "Rotation (Yaw/Pitch)",
              desc: "Xoay các đỉnh quanh trục X (Pitch) và trục Y (Yaw) trước khi dịch ra trước camera."
            },
            {
              label: "Focal Length (f)",
              desc: "Tiêu cự ảo tính từ góc mở FOV: FOV hẹp phóng to vật (telephoto), FOV rộng tạo góc siêu rộng."
            },
            {
              label: "Perspective Divide",
              desc: "Chia x, y cho độ sâu z sau khi dịch camera: z càng lớn thì tọa độ chiếu càng co về tâm."
            }
          ],
          steps: [
            "Xoay đỉnh p = (x0, y0, z0) quanh trục X góc Pitch, rồi quanh trục Y góc Yaw để được tọa độ trong không gian View.",
            "Dịch trục Z thêm khoảng cách camera Z_cam sao cho toàn bộ hình lập phương nằm trước mặt phẳng chiếu (z > 0.2).",
            "Tính tiêu cự f = (H / 2) / tan(FOV / 2) rồi chiếu từng đỉnh: x' = cx + (x·f)/z, y' = cy - (y·f)/z."
          ]
        },
        points: [
          "Phép chia cho z (Perspective Divide) là điểm khác biệt cốt lõi giữa chiếu phối cảnh 3D và chiếu trực giao (orthographic).",
          "Nếu FOV tăng lên, tan(FOV/2) tăng làm tiêu cự f giảm: vật trông nhỏ lại và biến dạng phối cảnh mạnh hơn.",
          "Khi khoảng cách Z nhỏ hơn hoặc bằng 0, đỉnh nằm sau lưng camera nên pipeline thực phải cắt bỏ (Near-Plane Clipping)."
        ],
        quiz: {
          q: "Trong phép chiếu phối cảnh x' = (x · f) / z, nếu giữ nguyên x và FOV nhưng tăng khoảng cách z lên gấp đôi thì kích thước biểu kiến của cạnh hình lập phương sẽ thay đổi thế nào?",
          options: [
            "Giảm đi một nửa (tỉ lệ nghịch với z)",
            "Tăng lên gấp đôi",
            "Không đổi vì f không đổi"
          ],
          answer: 0,
          explain: "Vì x' tỉ lệ nghịch với z, khi z tăng gấp đôi thì hình chiếu co lại còn 1/2."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">3D Cube Perspective Projection</span>
              <div class="lab-controls">
                <span class="badge badge-brand mono" data-role="f-badge">f = 0</span>
                <button type="button" data-role="reset">Đặt lại góc nhìn</button>
              </div>
            </div>
            <div class="split-2">
              <div class="svg-panel">
                <canvas width="360" height="270" style="width:100%;max-width:360px;"></canvas>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="slider-row">
                  <span>Yaw (trục Y)</span>
                  <input type="range" min="-180" max="180" step="1" value="32" data-ctrl="yaw">
                  <span class="mono" data-val="yaw">32°</span>
                </div>
                <div class="slider-row">
                  <span>Pitch (trục X)</span>
                  <input type="range" min="-85" max="85" step="1" value="22" data-ctrl="pitch">
                  <span class="mono" data-val="pitch">22°</span>
                </div>
                <div class="slider-row">
                  <span>Khoảng cách Z</span>
                  <input type="range" min="2.4" max="8.0" step="0.1" value="4.2" data-ctrl="z">
                  <span class="mono" data-val="z">4.2</span>
                </div>
                <div class="slider-row">
                  <span>FOV (góc nhìn)</span>
                  <input type="range" min="35" max="110" step="1" value="65" data-ctrl="fov">
                  <span class="mono" data-val="fov">65°</span>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head">
                    <strong>Đỉnh #0 (-1, -1, -1) sau biến đổi</strong>
                    <span class="badge badge-blue mono">Corner 0</span>
                  </div>
                  <div class="blend-box mono" data-role="readout"></div>
                </div>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const yawIn = box.querySelector('[data-ctrl="yaw"]');
          const pitchIn = box.querySelector('[data-ctrl="pitch"]');
          const zIn = box.querySelector('[data-ctrl="z"]');
          const fovIn = box.querySelector('[data-ctrl="fov"]');
          const fBadge = box.querySelector('[data-role="f-badge"]');
          const readout = box.querySelector('[data-role="readout"]');

          const verts = [
            [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
            [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
          ];
          const edges = [
            [0, 1], [1, 2], [2, 3], [3, 0],
            [4, 5], [5, 6], [6, 7], [7, 4],
            [0, 4], [1, 5], [2, 6], [3, 7]
          ];

          function render() {
            const pal = themePalette(helpers.isDark());
            const yaw = (Number(yawIn.value) * Math.PI) / 180;
            const pitch = (Number(pitchIn.value) * Math.PI) / 180;
            const camZ = Number(zIn.value);
            const fovDeg = Number(fovIn.value);
            const fovRad = (fovDeg * Math.PI) / 180;

            box.querySelector('[data-val="yaw"]').textContent = `${yawIn.value}°`;
            box.querySelector('[data-val="pitch"]').textContent = `${pitchIn.value}°`;
            box.querySelector('[data-val="z"]').textContent = helpers.fmtNum(camZ, 1);
            box.querySelector('[data-val="fov"]').textContent = `${fovDeg}°`;

            const W = canvas.width;
            const H = canvas.height;
            const cx = W / 2;
            const cy = H / 2;
            const f = (H / 2) / Math.tan(fovRad / 2);
            fBadge.textContent = `f = ${helpers.fmtNum(f, 1)} px`;

            const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
            const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

            const viewVerts = verts.map(([x, y, z]) => {
              // Pitch around X
              const y1 = y * cosP - z * sinP;
              const z1 = y * sinP + z * cosP;
              const x1 = x;
              // Yaw around Y
              const x2 = x1 * cosY + z1 * sinY;
              const z2 = -x1 * sinY + z1 * cosY + camZ;
              const y2 = y1;
              const safeZ = Math.max(0.15, z2);
              const px = cx + (x2 * f) / safeZ;
              const py = cy - (y2 * f) / safeZ;
              return { x: x2, y: y2, z: z2, px, py };
            });

            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, W, H);

            // Center crosshair & subtle perspective grid
            ctx.strokeStyle = pal.grid;
            ctx.lineWidth = 1;
            for (let gx = 0; gx < W; gx += 30) {
              ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
            }
            for (let gy = 0; gy < H; gy += 30) {
              ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
            }
            ctx.strokeStyle = pal.axis;
            ctx.beginPath(); ctx.moveTo(cx - 8, cy); ctx.lineTo(cx + 8, cy); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy + 8); ctx.stroke();

            // Draw edges sorted back-to-front by average z
            const sortedEdges = edges
              .map(([a, b]) => ({
                a,
                b,
                avgZ: (viewVerts[a].z + viewVerts[b].z) * 0.5
              }))
              .sort((u, v) => v.avgZ - u.avgZ);

            for (const e of sortedEdges) {
              const p1 = viewVerts[e.a];
              const p2 = viewVerts[e.b];
              const isCorner0Edge = e.a === 0 || e.b === 0;
              ctx.strokeStyle = isCorner0Edge ? pal.warn : pal.blue;
              ctx.lineWidth = isCorner0Edge ? 2.4 : 1.7;
              ctx.beginPath();
              ctx.moveTo(p1.px, p1.py);
              ctx.lineTo(p2.px, p2.py);
              ctx.stroke();
            }

            // Draw vertices
            viewVerts.forEach((v, idx) => {
              ctx.beginPath();
              ctx.arc(v.px, v.py, idx === 0 ? 6 : 3.5, 0, Math.PI * 2);
              ctx.fillStyle = idx === 0 ? pal.danger : pal.brand;
              ctx.fill();
              if (idx === 0) {
                ctx.strokeStyle = pal.surface;
                ctx.lineWidth = 1.5;
                ctx.stroke();
                ctx.fillStyle = pal.text;
                ctx.font = "bold 11px ui-monospace, monospace";
                ctx.fillText("C0", v.px + 8, v.py - 6);
              }
            });

            const c0 = viewVerts[0];
            readout.innerHTML =
              `<div>View Space: x = ${helpers.fmtNum(c0.x, 3)}, y = ${helpers.fmtNum(c0.y, 3)}, z = ${helpers.fmtNum(c0.z, 3)}</div>` +
              `<div>x' = 180 + (${helpers.fmtNum(c0.x, 2)} · ${helpers.fmtNum(f, 1)}) / ${helpers.fmtNum(c0.z, 2)} = <strong>${helpers.fmtNum(c0.px, 1)} px</strong></div>` +
              `<div>y' = 135 − (${helpers.fmtNum(c0.y, 2)} · ${helpers.fmtNum(f, 1)}) / ${helpers.fmtNum(c0.z, 2)} = <strong>${helpers.fmtNum(c0.py, 1)} px</strong></div>`;
          }

          [yawIn, pitchIn, zIn, fovIn].forEach((el) => el.addEventListener("input", render));
          box.querySelector('[data-role="reset"]').addEventListener("click", () => {
            yawIn.value = 32;
            pitchIn.value = 22;
            zIn.value = 4.2;
            fovIn.value = 65;
            render();
          });
          helpers.onThemeChange(render);
          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Nội suy tam giác — Tọa độ Barycentric (α, β, γ)",
        problem:
          "GPU chỉ biết 3 màu ở 3 đỉnh tam giác. Làm sao nó tô màu mượt mà và tính độ sâu z cho hàng nghìn pixel nằm lọt bên trong tam giác đó?",
        theory: {
          summary: "Tỉ lệ diện tích tam giác con có dấu (Signed Area Ratio)",
          formula: "α = S(P,B,C) / S(A,B,C)   |   β = S(A,P,C) / S(A,B,C)   |   γ = 1 − α − β   |   Color(P) = α·CA + β·CB + γ·CC",
          cards: [
            {
              label: "Edge Function",
              desc: "Tích có hướng 2D (B−A)×(P−A) cho biết điểm P nằm bên trái hay phải cạnh AB và tỉ lệ với 2× diện tích."
            },
            {
              label: "Inside / Outside",
              desc: "P nằm trong tam giác ABC khi và chỉ khi cả ba trọng số α, β, γ đều ≥ 0 (cùng dấu)."
            },
            {
              label: "Thuộc tính nội suy",
              desc: "Bộ (α, β, γ) dùng chung để nội suy cả màu RGB, tọa độ UV texture, pháp tuyến và độ sâu z."
            }
          ],
          steps: [
            "Tính 2× diện tích có dấu toàn tam giác: D = (Bx − Ax)(Cy − Ay) − (By − Ay)(Cx − Ax).",
            "Thay lần lượt A, B, C bằng điểm dò P để tính α = Edge(B,C,P)/D, β = Edge(C,A,P)/D, γ = Edge(A,B,P)/D.",
            "Kiểm tra α ≥ 0 ∧ β ≥ 0 ∧ γ ≥ 0; nếu đúng, pha màu tại P = α·Đỏ + β·Lục + γ·Lam."
          ]
        },
        points: [
          "Tổng α + β + γ luôn bằng 1.00 tại mọi điểm trên mặt phẳng, kể cả khi điểm P trượt ra ngoài tam giác (lúc đó có ít nhất 1 trọng số âm).",
          "Rasterizer chỉ cần kiểm tra 3 hàm cạnh (Edge Function) là quyết định được một pixel có thuộc tam giác hay không.",
          "Khi P trùng đúng một đỉnh (ví dụ đỉnh A), trọng số tương ứng α = 1.00 và β = γ = 0.00."
        ],
        quiz: {
          q: "Nếu tại điểm P ta đo được tọa độ Barycentric là α = 0.50, β = 0.70, γ = −0.20 thì kết luận nào chính xác?",
          options: [
            "P nằm ngoài tam giác ABC (về phía đối diện đỉnh C) vì γ < 0",
            "P nằm đúng trên trọng tâm tam giác ABC",
            "Phép tính bị sai vì tổng α + β + γ khác 1"
          ],
          answer: 0,
          explain: "Tổng 0.50 + 0.70 - 0.20 vẫn bằng 1.00, nhưng vì γ < 0 nên P nằm bên ngoài cạnh AB."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Barycentric Coordinates & RGB Rasterizer</span>
              <div class="lab-controls">
                <button type="button" data-preset="center">Tâm tam giác</button>
                <button type="button" data-preset="edge">Trên cạnh</button>
                <button type="button" data-preset="outside">Ngoài tam giác</button>
              </div>
            </div>
            <div class="split-2">
              <div class="svg-panel">
                <canvas width="320" height="250" style="width:100%;max-width:320px;cursor:crosshair;"></canvas>
                <div style="font-size:0.78rem;color:var(--muted);text-align:center;margin-top:0.35rem;">Chạm hoặc kéo điểm P trên khung vẽ</div>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.6rem;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                  <span class="badge mono" data-role="inside-badge">INSIDE</span>
                  <span class="mono" style="font-size:0.82rem;" data-role="sum-read">α+β+γ = 1.00</span>
                </div>
                <div class="attn-bars">
                  <div class="bar-row">
                    <span>α (Đỉnh A - Đỏ)</span>
                    <div class="bar-track"><div class="bar-fill" data-bar="a" style="background:#ef4444;"></div></div>
                    <span class="mono" data-num="a">0.33</span>
                  </div>
                  <div class="bar-row">
                    <span>β (Đỉnh B - Lục)</span>
                    <div class="bar-track"><div class="bar-fill" data-bar="b" style="background:#22c55e;"></div></div>
                    <span class="mono" data-num="b">0.33</span>
                  </div>
                  <div class="bar-row">
                    <span>γ (Đỉnh C - Lam)</span>
                    <div class="bar-track"><div class="bar-fill" data-bar="c" style="background:#3b82f6;"></div></div>
                    <span class="mono" data-num="c">0.33</span>
                  </div>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head">
                    <strong>Màu nội suy tại P</strong>
                    <span data-role="swatch" style="display:inline-block;width:28px;height:16px;border-radius:4px;border:1px solid var(--border);"></span>
                  </div>
                  <div class="blend-box mono" data-role="rgb-read"></div>
                </div>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const W = canvas.width;
          const H = canvas.height;

          const A = { x: 160, y: 28, r: 239, g: 68, b: 68, lbl: "A" };
          const B = { x: 42, y: 218, r: 34, g: 197, b: 94, lbl: "B" };
          const C = { x: 278, y: 218, r: 59, g: 130, b: 246, lbl: "C" };
          const P = { x: 160, y: 154 };

          function edgeFn(u, v, p) {
            return (v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x);
          }

          // Pre-render the static RGB interpolated triangle once per theme
          const triCanvas = document.createElement("canvas");
          triCanvas.width = W;
          triCanvas.height = H;
          const triCtx = triCanvas.getContext("2d");
          const areaABC = edgeFn(A, B, C);

          function buildTriangleLayer() {
            const pal = themePalette(helpers.isDark());
            triCtx.fillStyle = pal.surface;
            triCtx.fillRect(0, 0, W, H);
            const img = triCtx.getImageData(0, 0, W, H);
            const data = img.data;
            const minX = Math.max(0, Math.floor(Math.min(A.x, B.x, C.x)));
            const maxX = Math.min(W - 1, Math.ceil(Math.max(A.x, B.x, C.x)));
            const minY = Math.max(0, Math.floor(Math.min(A.y, B.y, C.y)));
            const maxY = Math.min(H - 1, Math.ceil(Math.max(A.y, B.y, C.y)));

            for (let y = minY; y <= maxY; y++) {
              for (let x = minX; x <= maxX; x++) {
                const pt = { x: x + 0.5, y: y + 0.5 };
                const w0 = edgeFn(B, C, pt) / areaABC;
                const w1 = edgeFn(C, A, pt) / areaABC;
                const w2 = edgeFn(A, B, pt) / areaABC;
                if (w0 >= 0 && w1 >= 0 && w2 >= 0) {
                  const idx = (y * W + x) * 4;
                  data[idx] = Math.round(w0 * A.r + w1 * B.r + w2 * C.r);
                  data[idx + 1] = Math.round(w0 * A.g + w1 * B.g + w2 * C.g);
                  data[idx + 2] = Math.round(w0 * A.b + w1 * B.b + w2 * C.b);
                  data[idx + 3] = 255;
                }
              }
            }
            triCtx.putImageData(img, 0, 0);
          }

          function render() {
            const pal = themePalette(helpers.isDark());
            ctx.drawImage(triCanvas, 0, 0);

            const alpha = edgeFn(B, C, P) / areaABC;
            const beta = edgeFn(C, A, P) / areaABC;
            const gamma = edgeFn(A, B, P) / areaABC;
            const inside = alpha >= 0 && beta >= 0 && gamma >= 0;

            // Sub-triangle lines from P to A, B, C
            ctx.strokeStyle = pal.text;
            ctx.lineWidth = 1.3;
            ctx.setLineDash([4, 3]);
            for (const v of [A, B, C]) {
              ctx.beginPath();
              ctx.moveTo(P.x, P.y);
              ctx.lineTo(v.x, v.y);
              ctx.stroke();
            }
            ctx.setLineDash([]);

            // Outer triangle outline
            ctx.strokeStyle = pal.text;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(A.x, A.y);
            ctx.lineTo(B.x, B.y);
            ctx.lineTo(C.x, C.y);
            ctx.closePath();
            ctx.stroke();

            // Vertices labels
            for (const v of [A, B, C]) {
              ctx.beginPath();
              ctx.arc(v.x, v.y, 5, 0, Math.PI * 2);
              ctx.fillStyle = `rgb(${v.r},${v.g},${v.b})`;
              ctx.fill();
              ctx.strokeStyle = pal.surface;
              ctx.lineWidth = 1.5;
              ctx.stroke();
              ctx.fillStyle = pal.text;
              ctx.font = "bold 12px ui-monospace, monospace";
              ctx.fillText(v.lbl, v.x + (v === B ? -16 : v === C ? 8 : 8), v.y + (v === A ? -6 : 4));
            }

            // Probe point P
            ctx.beginPath();
            ctx.arc(P.x, P.y, 6.5, 0, Math.PI * 2);
            ctx.fillStyle = inside ? "#ffffff" : pal.danger;
            ctx.fill();
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = pal.text;
            ctx.font = "bold 12px ui-monospace, monospace";
            ctx.fillText("P", P.x + 9, P.y - 8);

            const badge = box.querySelector('[data-role="inside-badge"]');
            badge.textContent = inside ? "INSIDE (α,β,γ ≥ 0)" : "OUTSIDE (có trọng số < 0)";
            badge.className = inside ? "badge badge-brand mono" : "badge badge-danger mono";

            box.querySelector('[data-role="sum-read"]').textContent =
              `α+β+γ = ${helpers.fmtNum(alpha + beta + gamma, 2)}`;

            const setBar = (k, val) => {
              const pct = Math.max(0, Math.min(100, val * 100));
              box.querySelector(`[data-bar="${k}"]`).style.width = `${pct}%`;
              box.querySelector(`[data-num="${k}"]`).textContent = helpers.fmtNum(val, 2);
            };
            setBar("a", alpha);
            setBar("b", beta);
            setBar("c", gamma);

            const clampByte = (x) => Math.max(0, Math.min(255, Math.round(x)));
            const rr = clampByte(alpha * A.r + beta * B.r + gamma * C.r);
            const gg = clampByte(alpha * A.g + beta * B.g + gamma * C.g);
            const bb = clampByte(alpha * A.b + beta * B.b + gamma * C.b);
            box.querySelector('[data-role="swatch"]').style.background = inside
              ? `rgb(${rr},${gg},${bb})`
              : "repeating-linear-gradient(45deg,#94a3b8,#94a3b8 4px,transparent 4px,transparent 8px)";
            box.querySelector('[data-role="rgb-read"]').innerHTML = inside
              ? `<div>P = (${Math.round(P.x)}, ${Math.round(P.y)})</div><div>RGB = (${rr}, ${gg}, ${bb})</div>`
              : `<div>P = (${Math.round(P.x)}, ${Math.round(P.y)})</div><div style="color:var(--danger);">Bị loại ở bước kiểm tra cạnh</div>`;
          }

          function moveProbe(e) {
            const rect = canvas.getBoundingClientRect();
            const sx = W / rect.width;
            const sy = H / rect.height;
            P.x = Math.max(8, Math.min(W - 8, (e.clientX - rect.left) * sx));
            P.y = Math.max(8, Math.min(H - 8, (e.clientY - rect.top) * sy));
            render();
          }

          let dragging = false;
          canvas.addEventListener("pointerdown", (e) => {
            dragging = true;
            canvas.setPointerCapture(e.pointerId);
            moveProbe(e);
          });
          canvas.addEventListener("pointermove", (e) => {
            if (dragging) moveProbe(e);
          });
          canvas.addEventListener("pointerup", () => { dragging = false; });
          canvas.addEventListener("pointercancel", () => { dragging = false; });

          box.querySelector('[data-preset="center"]').addEventListener("click", () => {
            P.x = (A.x + B.x + C.x) / 3;
            P.y = (A.y + B.y + C.y) / 3;
            render();
          });
          box.querySelector('[data-preset="edge"]').addEventListener("click", () => {
            P.x = (A.x + C.x) * 0.5;
            P.y = (A.y + C.y) * 0.5;
            render();
          });
          box.querySelector('[data-preset="outside"]').addEventListener("click", () => {
            P.x = 64;
            P.y = 82;
            render();
          });

          helpers.onThemeChange(() => {
            buildTriangleLayer();
            render();
          });
          buildTriangleLayer();
          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Kiểm tra độ sâu — Z-Buffer vs Painter's Algorithm",
        problem:
          "Khi hai tam giác nghiêng cắt xuyên qua nhau trong không gian 3D, sắp xếp thứ tự vẽ từng tam giác (Painter's Algorithm) luôn thất bại. GPU giải quyết dứt điểm bằng cách nào?",
        theory: {
          summary: "So sánh độ sâu từng pixel bằng bộ đệm Z-Buffer",
          formula: "z(P) = α·z0 + β·z1 + γ·z2   |   if (z(P) < zBuf[pixel]) { zBuf[pixel] = z(P); frameBuf[pixel] = color; }",
          cards: [
            {
              label: "Painter's Algorithm",
              desc: "Vẽ tam giác xa trước, gần sau; bất lực khi hai tam giác nghiêng xuyên cắt nhau hoặc chồng vòng."
            },
            {
              label: "Z-Buffer Array",
              desc: "Mảng Float32 cùng kích thước màn hình, khởi tạo bằng +∞ trước mỗi khung hình."
            },
            {
              label: "Per-Pixel Test",
              desc: "Nội suy z tại đúng từng pixel rồi chỉ ghi đè khi pixel mới gần camera hơn (z nhỏ hơn)."
            }
          ],
          steps: [
            "Khởi tạo mảng zBuf[W·H] = +Infinity cho mọi pixel trước khi rasterize.",
            "Với mỗi pixel thuộc tam giác, nội suy độ sâu z = α·z0 + β·z1 + γ·z2 từ 3 đỉnh.",
            "Khi Z-Buffer BẬT: chỉ cập nhật màu và zBuf[idx] nếu z < zBuf[idx]. Khi TẮT: tam giác vẽ sau luôn đè bẹp tam giác vẽ trước."
          ]
        },
        points: [
          "Z-Buffer chuyển bài toán sắp xếp độ sâu ở cấp độ đa giác (thất bại khi cắt nhau) về so sánh số thực ở cấp độ từng pixel.",
          "Khi Z-Buffer TẮT, thứ tự gọi draw(A) rồi draw(B) quyết định hoàn toàn ai đè ai, gây lỗi xuyên thấu sai vật lý.",
          "Độ chính xác của Z-Buffer giảm theo 1/z ở khoảng cách xa — nguyên nhân gây hiện tượng Z-fighting khi hai mặt phẳng quá sát nhau."
        ],
        quiz: {
          q: "Tại sao Painter's Algorithm không thể vẽ đúng hai tam giác nghiêng đang cắt chéo xuyên qua nhau?",
          options: [
            "Vì một phần tam giác A gần hơn B, nhưng phần khác lại xa hơn B nên không tồn tại thứ tự vẽ tam giác nào đúng hoàn toàn",
            "Vì Painter's Algorithm không hỗ trợ màu RGB",
            "Vì Z-Buffer bắt buộc tam giác phải song song với màn hình"
          ],
          answer: 0,
          explain: "Khi hai tam giác cắt nhau, quan hệ 'trước-sau' thay đổi theo từng pixel; chỉ Z-Buffer kiểm tra theo từng pixel mới xử lý đúng đường giao."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Software Z-Buffer Depth Testing</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" aria-pressed="true" data-role="z-toggle">Z-Buffer: BẬT</button>
                <button type="button" class="btn-chip" aria-pressed="true" data-role="order-btn">Thứ tự vẽ: Xanh trước → Cam sau</button>
              </div>
            </div>
            <div class="split-2">
              <div class="svg-panel">
                <canvas width="240" height="180" style="width:100%;max-width:300px;image-rendering:pixelated;"></canvas>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="slider-row">
                  <span>Độ sâu ΔZ (Cam)</span>
                  <input type="range" min="-1.0" max="1.0" step="0.05" value="0.0" data-ctrl="dz">
                  <span class="mono" data-val="dz">0.00</span>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head">
                    <strong>Trạng thái kiểm tra độ sâu</strong>
                    <span class="badge mono" data-role="status-badge">PER-PIXEL</span>
                  </div>
                  <div class="blend-box mono" data-role="info"></div>
                </div>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const W = canvas.width;
          const H = canvas.height;
          const zBtn = box.querySelector('[data-role="z-toggle"]');
          const orderBtn = box.querySelector('[data-role="order-btn"]');
          const dzIn = box.querySelector('[data-ctrl="dz"]');
          const statusBadge = box.querySelector('[data-role="status-badge"]');
          const infoBox = box.querySelector('[data-role="info"]');

          let zEnabled = true;
          let greenFirst = true;

          function edgeFn(ax, ay, bx, by, px, py) {
            return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
          }

          function render() {
            const pal = themePalette(helpers.isDark());
            const dz = Number(dzIn.value);
            box.querySelector('[data-val="dz"]').textContent = helpers.fmtNum(dz, 2);

            // Triangle A (Emerald/Teal) tilted left-near to right-far
            const triA = {
              name: "Xanh",
              v: [
                { x: 26, y: 34, z: 2.0, c: [16, 185, 129] },
                { x: 208, y: 66, z: 4.4, c: [6, 182, 212] },
                { x: 52, y: 158, z: 2.4, c: [5, 150, 105] }
              ]
            };
            // Triangle B (Amber/Red) tilted opposite + shifted by dz
            const triB = {
              name: "Cam",
              v: [
                { x: 214, y: 26, z: 2.1 + dz, c: [245, 158, 11] },
                { x: 34, y: 112, z: 4.3 + dz, c: [239, 68, 68] },
                { x: 192, y: 158, z: 2.3 + dz, c: [249, 115, 22] }
              ]
            };

            const img = ctx.createImageData(W, H);
            const data = img.data;
            // Fill background color
            const bgRgb = helpers.isDark() ? [19, 27, 36] : [255, 255, 255];
            for (let i = 0; i < W * H; i++) {
              data[i * 4] = bgRgb[0];
              data[i * 4 + 1] = bgRgb[1];
              data[i * 4 + 2] = bgRgb[2];
              data[i * 4 + 3] = 255;
            }

            const zBuf = new Float32Array(W * H);
            zBuf.fill(Infinity);
            let zPassCount = 0;
            let zRejectCount = 0;

            function rasterize(tri) {
              const [v0, v1, v2] = tri.v;
              const area = edgeFn(v0.x, v0.y, v1.x, v1.y, v2.x, v2.y);
              if (Math.abs(area) < 1e-4) return;
              const sign = area > 0 ? 1 : -1;
              const minX = Math.max(0, Math.floor(Math.min(v0.x, v1.x, v2.x)));
              const maxX = Math.min(W - 1, Math.ceil(Math.max(v0.x, v1.x, v2.x)));
              const minY = Math.max(0, Math.floor(Math.min(v0.y, v1.y, v2.y)));
              const maxY = Math.min(H - 1, Math.ceil(Math.max(v0.y, v1.y, v2.y)));

              for (let y = minY; y <= maxY; y++) {
                for (let x = minX; x <= maxX; x++) {
                  const px = x + 0.5;
                  const py = y + 0.5;
                  const w0 = (edgeFn(v1.x, v1.y, v2.x, v2.y, px, py) * sign) / Math.abs(area);
                  const w1 = (edgeFn(v2.x, v2.y, v0.x, v0.y, px, py) * sign) / Math.abs(area);
                  const w2 = (edgeFn(v0.x, v0.y, v1.x, v1.y, px, py) * sign) / Math.abs(area);
                  if (w0 >= 0 && w1 >= 0 && w2 >= 0) {
                    const z = w0 * v0.z + w1 * v1.z + w2 * v2.z;
                    const idx = y * W + x;
                    if (!zEnabled || z < zBuf[idx]) {
                      zBuf[idx] = z;
                      zPassCount++;
                      const p = idx * 4;
                      data[p] = Math.round(w0 * v0.c[0] + w1 * v1.c[0] + w2 * v2.c[0]);
                      data[p + 1] = Math.round(w0 * v0.c[1] + w1 * v1.c[1] + w2 * v2.c[1]);
                      data[p + 2] = Math.round(w0 * v0.c[2] + w1 * v1.c[2] + w2 * v2.c[2]);
                    } else {
                      zRejectCount++;
                    }
                  }
                }
              }
            }

            const list = greenFirst ? [triA, triB] : [triB, triA];
            rasterize(list[0]);
            rasterize(list[1]);
            ctx.putImageData(img, 0, 0);

            // Overlay subtle crisp triangle edges
            ctx.lineWidth = 1;
            ctx.strokeStyle = pal.border;
            for (const tri of [triA, triB]) {
              ctx.beginPath();
              ctx.moveTo(tri.v[0].x, tri.v[0].y);
              ctx.lineTo(tri.v[1].x, tri.v[1].y);
              ctx.lineTo(tri.v[2].x, tri.v[2].y);
              ctx.closePath();
              ctx.stroke();
            }

            zBtn.setAttribute("aria-pressed", String(zEnabled));
            zBtn.textContent = zEnabled ? "Z-Buffer: BẬT" : "Z-Buffer: TẮT";
            orderBtn.textContent = greenFirst
              ? "Thứ tự vẽ: Xanh → Cam"
              : "Thứ tự vẽ: Cam → Xanh";

            statusBadge.textContent = zEnabled ? "CHUẨN XÁC (z < zBuf)" : "PAINTER'S BUG";
            statusBadge.className = zEnabled ? "badge badge-brand mono" : "badge badge-danger mono";

            infoBox.innerHTML = zEnabled
              ? `<div>Pixel ghi nhận: <strong>${zPassCount}</strong> | Bị loại do bị che: <strong>${zRejectCount}</strong></div>` +
                `<div>Đảo thứ tự vẽ không làm sai đường giao nhau.</div>`
              : `<div>Mọi pixel vẽ sau đều ghi đè vô điều kiện (bị loại = <strong>0</strong>).</div>` +
                `<div>Thử đảo thứ tự vẽ để thấy tam giác sau luôn đè bẹp tam giác trước!</div>`;
          }

          zBtn.addEventListener("click", () => {
            zEnabled = !zEnabled;
            render();
          });
          orderBtn.addEventListener("click", () => {
            greenFirst = !greenFirst;
            render();
          });
          dzIn.addEventListener("input", render);
          helpers.onThemeChange(render);
          render();
        }
      }
    ]
  };

  // =========================================================================
  // 2. PHYSICS ENGINE
  // =========================================================================
  window.BYOX_LABS["physics-engine"] = {
    summary:
      "Một Physics Engine ổn định gồm 3 tầng: bộ tích phân Semi-Implicit Euler giữ năng lượng hệ dao động không bị nổ ở bước thời gian dt rời rạc (Bước 1), phân vùng không gian Uniform Grid cắt giảm cặp kiểm tra va chạm từ O(N²) (Bước 2), và giải xung lực đàn hồi bảo toàn động lượng chính xác khi hai vật va nhau (Bước 3).",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Bộ tích phân chuyển động — Semi-Implicit vs Explicit Euler",
        problem:
          "Tại sao chỉ đảo thứ tự 2 dòng code cập nhật vận tốc và vị trí lại quyết định hệ lò xo chạy êm hay bùng nổ năng lượng tới vô cực?",
        theory: {
          summary: "Symplectic (Semi-Implicit) Euler bảo toàn năng lượng rời rạc tốt hơn Explicit Euler",
          formula: "Explicit: y += v·dt; v += a·dt   |   Semi-Implicit: v += a·dt; y += v·dt",
          cards: [
            {
              label: "Explicit Euler",
              desc: "Dùng vận tốc cũ v(t) để đẩy vị trí y(t+dt), vô tình bơm thêm năng lượng ΔE ∝ dt² vào mỗi bước."
            },
            {
              label: "Semi-Implicit Euler",
              desc: "Cập nhật vận tốc v(t+dt) trước rồi mới dùng v mới đẩy vị trí; sai số năng lượng dao động quanh hằng số."
            },
            {
              label: "Năng lượng E(t)",
              desc: "E = ½·k·y² + ½·m·v². Hệ dao động chuẩn phải giữ E(t)/E₀ ≈ 1.00 qua hàng trăm bước."
            }
          ],
          steps: [
            "Khởi tạo con lắc lò xo: m = 1, y₀ = 1.0, v₀ = 0, năng lượng chuẩn E₀ = 0.5 · k · y₀².",
            "Chạy đồng thời 60 bước với Explicit Euler và Semi-Implicit Euler ở cùng bước thời gian dt.",
            "So sánh biên độ y(t) và tỉ lệ năng lượng E₆₀ / E₀ để thấy Explicit Euler phình to theo cấp số nhân khi dt tăng."
          ]
        },
        points: [
          "Explicit Euler luôn không ổn định với hệ dao động điều hòa (lò xo/con lắc) ở mọi dt > 0 vì biên độ tăng theo hệ số √(1 + k·dt²).",
          "Semi-Implicit Euler (còn gọi là Symplectic Euler) chỉ tốn đúng bằng số phép tính nhưng giữ năng lượng ổn định miễn là dt < 2/√k.",
          "Hầu hết game physics engine (Box2D, Bullet, PhysX) đều dùng Semi-Implicit Euler làm bộ tích phân mặc định."
        ],
        quiz: {
          q: "Trong công thức Semi-Implicit Euler cho gia tốc a = F/m, thao tác nào phải thực hiện TRƯỚC?",
          options: [
            "Cập nhật vận tốc mới v ← v + a·dt trước, sau đó mới cập nhật vị trí x ← x + v·dt",
            "Cập nhật vị trí x ← x + v·dt trước, rồi mới tính v ← v + a·dt",
            "Chia đôi dt cho vị trí và nhân đôi dt cho vận tốc"
          ],
          answer: 0,
          explain: "Cập nhật vận tốc trước rồi dùng chính vận tốc mới đó cập nhật vị trí tạo nên tính chất symplectic giữ ổn định năng lượng."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Harmonic Spring Integrator (60 Steps)</span>
              <div class="lab-controls">
                <span class="badge badge-brand mono" data-role="semi-e">Semi E/E₀: 1.00</span>
                <span class="badge badge-danger mono" data-role="exp-e">Explicit E/E₀: 1.00</span>
              </div>
            </div>
            <div class="svg-panel">
              <canvas width="520" height="220" style="width:100%;max-width:560px;"></canvas>
            </div>
            <div class="split-2">
              <div class="slider-row">
                <span>Timestep dt</span>
                <input type="range" min="0.01" max="0.18" step="0.005" value="0.08" data-ctrl="dt">
                <span class="mono" data-val="dt">0.080s</span>
              </div>
              <div class="slider-row">
                <span>Độ cứng lò xo k</span>
                <input type="range" min="8" max="32" step="1" value="18" data-ctrl="k">
                <span class="mono" data-val="k">18</span>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const dtIn = box.querySelector('[data-ctrl="dt"]');
          const kIn = box.querySelector('[data-ctrl="k"]');
          const semiBadge = box.querySelector('[data-role="semi-e"]');
          const expBadge = box.querySelector('[data-role="exp-e"]');

          function render() {
            const pal = themePalette(helpers.isDark());
            const dt = Number(dtIn.value);
            const k = Number(kIn.value);
            box.querySelector('[data-val="dt"]').textContent = `${helpers.fmtNum(dt, 3)}s`;
            box.querySelector('[data-val="k"]').textContent = String(k);

            const steps = 60;
            const E0 = 0.5 * k * 1.0;

            let yExp = 1.0, vExp = 0.0;
            let ySemi = 1.0, vSemi = 0.0;
            const expY = [yExp], semiY = [ySemi];
            const expE = [1.0], semiE = [1.0];

            for (let i = 0; i < steps; i++) {
              // Explicit Euler
              const aExp = -k * yExp;
              yExp = yExp + vExp * dt;
              vExp = vExp + aExp * dt;
              expY.push(yExp);
              expE.push((0.5 * k * yExp * yExp + 0.5 * vExp * vExp) / E0);

              // Semi-Implicit Euler
              const aSemi = -k * ySemi;
              vSemi = vSemi + aSemi * dt;
              ySemi = ySemi + vSemi * dt;
              semiY.push(ySemi);
              semiE.push((0.5 * k * ySemi * ySemi + 0.5 * vSemi * vSemi) / E0);
            }

            const W = canvas.width;
            const H = canvas.height;
            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, W, H);

            const padL = 44, padR = 14, padT = 18, padB = 22;
            const plotW = W - padL - padR;
            const plotH = H - padT - padB;
            const midY = padT + plotH * 0.5;

            ctx.strokeStyle = pal.grid;
            ctx.lineWidth = 1;
            for (let i = 0; i <= 4; i++) {
              const yy = padT + (plotH * i) / 4;
              ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(W - padR, yy); ctx.stroke();
            }
            ctx.strokeStyle = pal.axis;
            ctx.beginPath(); ctx.moveTo(padL, midY); ctx.lineTo(W - padR, midY); ctx.stroke();

            // Clamp display range so explosion is clearly visible without breaking canvas
            const maxAmp = Math.max(2.2, Math.min(8.0, Math.max(...expY.map(Math.abs))));

            const drawCurve = (arr, color, dashed) => {
              ctx.strokeStyle = color;
              ctx.lineWidth = 2.2;
              if (dashed) ctx.setLineDash([5, 4]);
              ctx.beginPath();
              for (let i = 0; i <= steps; i++) {
                const x = padL + (i / steps) * plotW;
                const clamped = Math.max(-maxAmp, Math.min(maxAmp, arr[i]));
                const y = midY - (clamped / maxAmp) * (plotH * 0.45);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.stroke();
              ctx.setLineDash([]);
            };

            drawCurve(expY, pal.danger, true);
            drawCurve(semiY, pal.brand, false);

            ctx.fillStyle = pal.muted;
            ctx.font = "11px ui-monospace, monospace";
            ctx.fillText(`+${helpers.fmtNum(maxAmp, 1)}`, 6, padT + 10);
            ctx.fillText("0.0", 14, midY + 4);
            ctx.fillText(`-${helpers.fmtNum(maxAmp, 1)}`, 6, H - padB);
            ctx.fillText("Bước 0 → 60", W - 92, H - 6);

            // Legend
            ctx.fillStyle = pal.brand;
            ctx.fillText("━━ Semi-Implicit", padL + 8, padT + 10);
            ctx.fillStyle = pal.danger;
            ctx.fillText("┅┅ Explicit (Nổ năng lượng)", padL + 145, padT + 10);

            const lastSemiE = semiE[steps];
            const lastExpE = expE[steps];
            semiBadge.textContent = `Semi E₆₀/E₀: ${helpers.fmtNum(lastSemiE, 2)}×`;
            semiBadge.className = lastSemiE < 2.5 ? "badge badge-brand mono" : "badge badge-warn mono";
            expBadge.textContent = `Explicit E₆₀/E₀: ${lastExpE > 999 ? ">999" : helpers.fmtNum(lastExpE, 2)}×`;
          }

          dtIn.addEventListener("input", render);
          kIn.addEventListener("input", render);
          helpers.onThemeChange(render);
          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Phát hiện va chạm Broad Phase — Uniform Spatial Grid vs O(N²)",
        problem:
          "Kiểm tra từng cặp trong N vật thể tốn N(N−1)/2 phép thử — với 120 vật là 7,140 cặp mỗi khung hình. Làm sao loại bỏ ngay các cặp ở xa nhau trước khi kiểm tra va chạm chi tiết?",
        theory: {
          summary: "Băm không gian thành lưới ô vuông (Uniform Grid) để chỉ xét cặp cùng ô",
          formula: "Brute Force = N·(N − 1) / 2   |   Grid = ∑_{cell} k_c·(k_c − 1) / 2 (lọc trùng cặp)",
          cards: [
            {
              label: "Brute Force O(N²)",
              desc: "Thử mọi cặp (i, j) bất kể vật ở góc trái trên và vật ở góc phải dưới cách xa hàng mét."
            },
            {
              label: "Spatial Grid (8×6)",
              desc: "Chia màn hình thành các ô lưới cố định; mỗi vật chỉ đăng ký vào các ô mà hình tròn của nó chạm tới."
            },
            {
              label: "Narrow Phase Savings",
              desc: "Chỉ kiểm tra khoảng cách d < r₁ + r₂ giữa những cặp cùng nằm trong ít nhất một ô lưới."
            }
          ],
          steps: [
            "Xóa danh sách hạt của 8×6 ô lưới, sau đó chèn mỗi hạt i vào toàn bộ các ô giao với bounding box [x−r, x+r] × [y−r, y+r].",
            "Duyệt từng ô có ≥ 2 hạt, thu thập các cặp ứng viên duy nhất (dùng cặp chỉ số i < j để không kiểm tra lặp).",
            "So sánh tổng số cặp Broad-Phase Grid phải kiểm tra với N(N−1)/2 của Brute Force."
          ]
        },
        points: [
          "Broad Phase không kết luận ngay va chạm, mà dùng cấu trúc không gian rẻ tiền để loại 80–95% cặp chắc chắn không thể chạm nhau.",
          "Một hạt nằm ngay vạch biên ô phải được đăng ký vào tất cả các ô mà nó gối lên để không bỏ sót va chạm xuyên biên.",
          "Uniform Grid chạy trong O(N) khi mật độ hạt phân bố đều, phù hợp cho hạt kích thước tương đồng."
        ],
        quiz: {
          q: "Với N = 100 vật thể phân bố rải rác trên lưới 8×6 (48 ô), tại sao Broad Phase bằng Uniform Grid nhanh hơn hẳn Brute Force?",
          options: [
            "Vì mỗi vật chỉ so sánh với vài vật nằm cùng ô lân cận thay vì 99 vật còn lại trên toàn bản đồ",
            "Vì Uniform Grid bỏ qua bán kính r của mọi vật thể",
            "Vì nó chỉ kiểm tra vật đầu tiên với vật cuối cùng"
          ],
          answer: 0,
          explain: "Chia nhỏ không gian giúp thu hẹp tập ứng viên về các hàng xóm cục bộ, giảm chi phí từ N(N-1)/2 xuống gần tuyến tính."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Broad Phase Spatial Partitioning (8×6 Grid)</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary" data-role="step">Chạy bước mới</button>
                <button type="button" class="btn-chip" aria-pressed="true" data-role="grid-btn">Hiện lưới Grid</button>
              </div>
            </div>
            <div class="split-2">
              <div class="svg-panel">
                <canvas width="360" height="270" style="width:100%;max-width:360px;"></canvas>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="slider-row">
                  <span>Số hạt N</span>
                  <input type="range" min="12" max="120" step="4" value="48" data-ctrl="count">
                  <span class="mono" data-val="count">48</span>
                </div>
                <div class="attn-bars">
                  <div class="bar-row">
                    <span>Brute Force</span>
                    <div class="bar-track"><div class="bar-fill" style="width:100%;background:var(--danger);"></div></div>
                    <span class="mono" data-num="bf">1128</span>
                  </div>
                  <div class="bar-row">
                    <span>Uniform Grid</span>
                    <div class="bar-track"><div class="bar-fill" data-bar="grid" style="background:var(--brand);"></div></div>
                    <span class="mono" data-num="grid">0</span>
                  </div>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head">
                    <strong>Thống kê cặp kiểm tra</strong>
                    <span class="badge badge-brand mono" data-role="save-badge">Tiết kiệm 0%</span>
                  </div>
                  <div class="blend-box mono" data-role="stats"></div>
                </div>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const countIn = box.querySelector('[data-ctrl="count"]');
          const gridBtn = box.querySelector('[data-role="grid-btn"]');
          const W = canvas.width;
          const H = canvas.height;
          const COLS = 8, ROWS = 6;
          const cellW = W / COLS, cellH = H / ROWS;

          let showGrid = true;
          let seed = 17;
          function nextRand() {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
          }

          let particles = [];
          function regenerate(n) {
            particles = [];
            for (let i = 0; i < n; i++) {
              const r = 6 + nextRand() * 4;
              particles.push({
                x: r + nextRand() * (W - 2 * r),
                y: r + nextRand() * (H - 2 * r),
                vx: (nextRand() - 0.5) * 26,
                vy: (nextRand() - 0.5) * 26,
                r
              });
            }
          }

          function stepParticles() {
            for (const p of particles) {
              p.x += p.vx;
              p.y += p.vy;
              if (p.x < p.r) { p.x = p.r; p.vx *= -1; }
              if (p.x > W - p.r) { p.x = W - p.r; p.vx *= -1; }
              if (p.y < p.r) { p.y = p.r; p.vy *= -1; }
              if (p.y > H - p.r) { p.y = H - p.r; p.vy *= -1; }
            }
          }

          function render() {
            const pal = themePalette(helpers.isDark());
            const N = particles.length;
            box.querySelector('[data-val="count"]').textContent = String(N);

            // Populate Uniform Grid
            const cells = Array.from({ length: COLS * ROWS }, () => []);
            for (let i = 0; i < N; i++) {
              const p = particles[i];
              const c0 = Math.max(0, Math.floor((p.x - p.r) / cellW));
              const c1 = Math.min(COLS - 1, Math.floor((p.x + p.r) / cellW));
              const r0 = Math.max(0, Math.floor((p.y - p.r) / cellH));
              const r1 = Math.min(ROWS - 1, Math.floor((p.y + p.r) / cellH));
              for (let r = r0; r <= r1; r++) {
                for (let c = c0; c <= c1; c++) {
                  cells[r * COLS + c].push(i);
                }
              }
            }

            const candidateSet = new Set();
            const collisions = [];
            const collidingParticles = new Set();

            for (const bucket of cells) {
              for (let a = 0; a < bucket.length; a++) {
                for (let b = a + 1; b < bucket.length; b++) {
                  const i = Math.min(bucket[a], bucket[b]);
                  const j = Math.max(bucket[a], bucket[b]);
                  const key = i * N + j;
                  if (candidateSet.has(key)) continue;
                  candidateSet.add(key);

                  const p1 = particles[i], p2 = particles[j];
                  const dx = p2.x - p1.x, dy = p2.y - p1.y;
                  const rr = p1.r + p2.r;
                  if (dx * dx + dy * dy <= rr * rr) {
                    collisions.push([i, j]);
                    collidingParticles.add(i);
                    collidingParticles.add(j);
                  }
                }
              }
            }

            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, W, H);

            if (showGrid) {
              for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                  const cnt = cells[r * COLS + c].length;
                  if (cnt >= 2) {
                    ctx.fillStyle = helpers.isDark() ? "rgba(52, 211, 153, 0.10)" : "rgba(4, 120, 87, 0.08)";
                    ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
                  }
                }
              }
              ctx.strokeStyle = pal.grid;
              ctx.lineWidth = 1;
              for (let c = 1; c < COLS; c++) {
                ctx.beginPath(); ctx.moveTo(c * cellW, 0); ctx.lineTo(c * cellW, H); ctx.stroke();
              }
              for (let r = 1; r < ROWS; r++) {
                ctx.beginPath(); ctx.moveTo(0, r * cellH); ctx.lineTo(W, r * cellH); ctx.stroke();
              }
            }

            // Candidate check lines (subtle)
            ctx.strokeStyle = helpers.isDark() ? "rgba(96, 165, 250, 0.28)" : "rgba(29, 78, 216, 0.22)";
            ctx.lineWidth = 1;
            for (const key of candidateSet) {
              const i = Math.floor(key / N);
              const j = key % N;
              ctx.beginPath();
              ctx.moveTo(particles[i].x, particles[i].y);
              ctx.lineTo(particles[j].x, particles[j].y);
              ctx.stroke();
            }

            // Actual colliding pair lines
            ctx.strokeStyle = pal.danger;
            ctx.lineWidth = 2;
            for (const [i, j] of collisions) {
              ctx.beginPath();
              ctx.moveTo(particles[i].x, particles[i].y);
              ctx.lineTo(particles[j].x, particles[j].y);
              ctx.stroke();
            }

            // Draw particles
            particles.forEach((p, idx) => {
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              ctx.fillStyle = collidingParticles.has(idx) ? pal.danger : pal.blue;
              ctx.fill();
            });

            const brute = (N * (N - 1)) / 2;
            const gridChecks = candidateSet.size;
            const savedPct = brute > 0 ? ((brute - gridChecks) / brute) * 100 : 0;

            box.querySelector('[data-num="bf"]').textContent = String(brute);
            box.querySelector('[data-num="grid"]').textContent = String(gridChecks);
            box.querySelector('[data-bar="grid"]').style.width = `${brute > 0 ? (gridChecks / brute) * 100 : 0}%`;
            box.querySelector('[data-role="save-badge"]').textContent = `Giảm ${helpers.fmtNum(savedPct, 1)}%`;
            box.querySelector('[data-role="stats"]').innerHTML =
              `<div>Brute Force O(N²): <strong>${brute}</strong> cặp</div>` +
              `<div>Uniform Grid: <strong>${gridChecks}</strong> cặp ứng viên</div>` +
              `<div>Va chạm thực sự: <strong style="color:var(--danger);">${collisions.length}</strong> cặp</div>`;
          }

          countIn.addEventListener("input", () => {
            regenerate(Number(countIn.value));
            render();
          });
          box.querySelector('[data-role="step"]').addEventListener("click", () => {
            stepParticles();
            render();
          });
          gridBtn.addEventListener("click", () => {
            showGrid = !showGrid;
            gridBtn.setAttribute("aria-pressed", String(showGrid));
            render();
          });
          helpers.onThemeChange(render);
          regenerate(Number(countIn.value));
          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Giải va chạm vật rắn — Xung lực (Impulse) & Bảo toàn động lượng",
        problem:
          "Khi hai quả cầu có khối lượng m₁, m₂ khác nhau lao vào nhau, làm sao tính chính xác vận tốc bật ra v₁', v₂' với mọi mức đàn hồi e mà tổng động lượng không sai lệch một bit?",
        theory: {
          summary: "Phương trình xung lực (Impulse Resolution) trên trục pháp tuyến va chạm",
          formula: "j = −(1 + e) · (v₂ − v₁) / (1/m₁ + 1/m₂)   |   v₁' = v₁ − j/m₁   |   v₂' = v₂ + j/m₂",
          cards: [
            {
              label: "Hệ số đàn hồi e",
              desc: "e = 1.0: va chạm đàn hồi hoàn toàn (bảo toàn cả động năng). e = 0.0: dính chặt nhau sau va chạm."
            },
            {
              label: "Nghịch đảo khối lượng",
              desc: "1/m quyết định vật nào nhẹ hơn sẽ nhận biến thiên vận tốc lớn hơn từ cùng một xung lực j."
            },
            {
              label: "Định luật bảo toàn",
              desc: "Tổng động lượng p = m₁v₁ + m₂v₂ luôn bằng nhau trước và sau va chạm bất kể giá trị e."
            }
          ],
          steps: [
            "Tính vận tốc tương đối v_rel = v₂ − v₁; chỉ giải xung lực khi hai vật đang tiến lại gần nhau (v_rel < 0).",
            "Tính độ lớn xung lực j = −(1 + e) · v_rel / (1/m₁ + 1/m₂).",
            "Cập nhật v₁' = v₁ − j/m₁ và v₂' = v₂ + j/m₂ rồi kiểm chứng p_trước === p_sau."
          ]
        },
        points: [
          "Động lượng p = m₁v₁ + m₂v₂ luôn được bảo toàn tuyệt đối ở mọi giá trị restitution e ∈ [0, 1].",
          "Động năng KE = ½mv² chỉ bảo toàn khi e = 1; khi e < 1 phần chênh lệch ΔKE tiêu hao thành biến dạng/nhiệt.",
          "Khi vật m₂ quá nặng (m₂ → ∞ như bức tường), 1/m₂ → 0 nên vật nhẹ bật ngược lại với vận tốc −e·v₁."
        ],
        quiz: {
          q: "Hai quả cầu khối lượng bằng nhau m₁ = m₂ = 2kg va chạm trực diện với e = 0 (va chạm mềm hoàn toàn), v₁ = +4 m/s, v₂ = 0 m/s. Vận tốc chung sau va chạm là bao nhiêu?",
          options: [
            "v₁' = v₂' = +2.0 m/s (tổng động lượng 2×4 = 8 được giữ nguyên)",
            "v₁' = 0 m/s, v₂' = +4.0 m/s",
            "Cả hai dừng hẳn ở 0 m/s"
          ],
          answer: 0,
          explain: "j = -(1+0)*(0-4)/(0.5+0.5) = 4, nên v1' = 4 - 4/2 = 2 m/s và v2' = 0 + 4/2 = 2 m/s; p_after = 2*2 + 2*2 = 8."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">1D Elastic / Inelastic Impulse Solver</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary" data-role="play">Chạy mô phỏng</button>
                <button type="button" data-role="step">Bước +1</button>
                <button type="button" data-role="reset">Đặt lại</button>
              </div>
            </div>
            <div class="svg-panel">
              <canvas width="520" height="145" style="width:100%;max-width:560px;"></canvas>
            </div>
            <div class="split-2">
              <div style="display:flex;flex-direction:column;gap:0.5rem;">
                <div class="slider-row">
                  <span>Khối lượng m₁</span>
                  <input type="range" min="1" max="10" step="1" value="4" data-ctrl="m1">
                  <span class="mono" data-val="m1">4 kg</span>
                </div>
                <div class="slider-row">
                  <span>Khối lượng m₂</span>
                  <input type="range" min="1" max="10" step="1" value="2" data-ctrl="m2">
                  <span class="mono" data-val="m2">2 kg</span>
                </div>
                <div class="slider-row">
                  <span>Đàn hồi e</span>
                  <input type="range" min="0" max="1" step="0.05" value="0.90" data-ctrl="e">
                  <span class="mono" data-val="e">0.90</span>
                </div>
              </div>
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Xung lực & Bảo toàn động lượng</strong>
                  <span class="badge badge-brand mono" data-role="coll-badge">Chờ va chạm</span>
                </div>
                <div class="blend-box mono" data-role="readout"></div>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const m1In = box.querySelector('[data-ctrl="m1"]');
          const m2In = box.querySelector('[data-ctrl="m2"]');
          const eIn = box.querySelector('[data-ctrl="e"]');
          const playBtn = box.querySelector('[data-role="play"]');
          const collBadge = box.querySelector('[data-role="coll-badge"]');
          const readout = box.querySelector('[data-role="readout"]');

          const W = canvas.width;
          const H = canvas.height;
          let rafId = null;
          let playing = false;

          const state = {
            x1: 110, x2: 400,
            v1: 3.2, v2: -1.8,
            collided: false,
            j: 0,
            pBefore: 0,
            pAfter: 0,
            keBefore: 0,
            keAfter: 0
          };

          function radiusOf(m) {
            return 14 + m * 1.9;
          }

          function resetSim() {
            playing = false;
            if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
            playBtn.textContent = "Chạy mô phỏng";
            const m1 = Number(m1In.value);
            const m2 = Number(m2In.value);
            state.x1 = 105;
            state.x2 = 410;
            state.v1 = 3.2;
            state.v2 = -1.8;
            state.collided = false;
            state.j = 0;
            state.pBefore = m1 * state.v1 + m2 * state.v2;
            state.pAfter = state.pBefore;
            state.keBefore = 0.5 * m1 * state.v1 * state.v1 + 0.5 * m2 * state.v2 * state.v2;
            state.keAfter = state.keBefore;
            render();
          }

          function stepSim(dtScale) {
            const m1 = Number(m1In.value);
            const m2 = Number(m2In.value);
            const e = Number(eIn.value);
            const r1 = radiusOf(m1);
            const r2 = radiusOf(m2);

            state.x1 += state.v1 * dtScale;
            state.x2 += state.v2 * dtScale;

            // Ball-to-ball collision
            const dist = state.x2 - state.x1;
            const minDist = r1 + r2;
            if (dist <= minDist) {
              const overlap = minDist - dist;
              const invM1 = 1 / m1, invM2 = 1 / m2;
              const totalInv = invM1 + invM2;
              state.x1 -= overlap * (invM1 / totalInv);
              state.x2 += overlap * (invM2 / totalInv);

              const vRel = state.v2 - state.v1;
              if (vRel < 0) {
                const j = (-(1 + e) * vRel) / totalInv;
                state.v1 -= j * invM1;
                state.v2 += j * invM2;
                state.j = j;
                state.collided = true;
                state.pAfter = m1 * state.v1 + m2 * state.v2;
                state.keAfter = 0.5 * m1 * state.v1 * state.v1 + 0.5 * m2 * state.v2 * state.v2;
              }
            }

            // Wall bounce guard
            if (state.x1 < r1 + 10) { state.x1 = r1 + 10; state.v1 = Math.abs(state.v1); }
            if (state.x2 > W - r2 - 10) { state.x2 = W - r2 - 10; state.v2 = -Math.abs(state.v2); }
          }

          function render() {
            const pal = themePalette(helpers.isDark());
            const m1 = Number(m1In.value);
            const m2 = Number(m2In.value);
            const e = Number(eIn.value);
            box.querySelector('[data-val="m1"]').textContent = `${m1} kg`;
            box.querySelector('[data-val="m2"]').textContent = `${m2} kg`;
            box.querySelector('[data-val="e"]').textContent = helpers.fmtNum(e, 2);

            const r1 = radiusOf(m1);
            const r2 = radiusOf(m2);
            const cy = H * 0.55;

            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, W, H);

            // Track line
            ctx.strokeStyle = pal.border;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(10, cy + 36); ctx.lineTo(W - 10, cy + 36); ctx.stroke();

            const drawBall = (x, r, v, m, color, label) => {
              ctx.beginPath();
              ctx.arc(x, cy, r, 0, Math.PI * 2);
              ctx.fillStyle = color;
              ctx.fill();
              ctx.fillStyle = "#ffffff";
              ctx.font = "bold 11px ui-monospace, monospace";
              ctx.textAlign = "center";
              ctx.fillText(`${label}:${m}kg`, x, cy + 4);
              // Velocity arrow
              if (Math.abs(v) > 0.05) {
                const len = Math.max(-65, Math.min(65, v * 16));
                ctx.strokeStyle = pal.text;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x, cy - r - 10);
                ctx.lineTo(x + len, cy - r - 10);
                ctx.stroke();
                ctx.fillStyle = pal.text;
                ctx.fillText(`v=${helpers.fmtNum(v, 2)}`, x + len * 0.5, cy - r - 16);
              }
              ctx.textAlign = "left";
            };

            drawBall(state.x1, r1, state.v1, m1, pal.blue, "m1");
            drawBall(state.x2, r2, state.v2, m2, pal.warn, "m2");

            // Theoretical analytic post-collision preview
            const vRel0 = -1.8 - 3.2;
            const jTheo = (-(1 + e) * vRel0) / (1 / m1 + 1 / m2);
            const v1Theo = 3.2 - jTheo / m1;
            const v2Theo = -1.8 + jTheo / m2;
            const pBefore = m1 * 3.2 + m2 * -1.8;
            const pAfter = m1 * v1Theo + m2 * v2Theo;
            const ke0 = 0.5 * m1 * 3.2 * 3.2 + 0.5 * m2 * 1.8 * 1.8;
            const ke1 = 0.5 * m1 * v1Theo * v1Theo + 0.5 * m2 * v2Theo * v2Theo;

            collBadge.textContent = state.collided ? `Đã va chạm (j = ${helpers.fmtNum(state.j, 2)})` : "Chưa va chạm";
            collBadge.className = state.collided ? "badge badge-brand mono" : "badge badge-blue mono";

            readout.innerHTML =
              `<div>Xung lực lý thuyết j = ${helpers.fmtNum(jTheo, 2)} N·s</div>` +
              `<div>v₁' = ${helpers.fmtNum(v1Theo, 2)} m/s, v₂' = ${helpers.fmtNum(v2Theo, 2)} m/s</div>` +
              `<div>Động lượng: p_trước = ${helpers.fmtNum(pBefore, 2)} === p_sau = ${helpers.fmtNum(pAfter, 2)}</div>` +
              `<div>Động năng: KE₀ = ${helpers.fmtNum(ke0, 1)}J → KE₁ = ${helpers.fmtNum(ke1, 1)}J (mất ${helpers.fmtNum(((ke0 - ke1) / ke0) * 100, 1)}%)</div>`;
          }

          function tick() {
            if (!playing) return;
            stepSim(1.0);
            render();
            rafId = requestAnimationFrame(tick);
          }

          playBtn.addEventListener("click", () => {
            playing = !playing;
            playBtn.textContent = playing ? "Tạm dừng" : "Chạy mô phỏng";
            if (playing) rafId = requestAnimationFrame(tick);
            else if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
          });
          box.querySelector('[data-role="step"]').addEventListener("click", () => {
            stepSim(4.0);
            render();
          });
          box.querySelector('[data-role="reset"]').addEventListener("click", resetSim);
          [m1In, m2In, eIn].forEach((el) => el.addEventListener("input", resetSim));
          helpers.onThemeChange(render);
          resetSim();
        }
      }
    ]
  };

  // =========================================================================
  // 3. VOXEL ENGINE
  // =========================================================================
  window.BYOX_LABS["voxel-engine"] = {
    summary:
      "Voxel Engine nén thế giới hàng triệu khối lập phương qua 3 bước: loại bỏ các mặt bị khối đặc hàng xóm che khuất bằng Face Culling (Bước 1), gộp nhiều mặt kề nhau cùng loại thành một hình chữ nhật lớn bằng Greedy Meshing (Bước 2), và sinh địa hình tự nhiên bằng Multi-Octave Value Noise (Bước 3).",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Loại bỏ mặt khuất — Hidden Face Culling (3×3×3 Chunk)",
        problem:
          "Một chunk đặc 3×3×3 có 27 khối lập phương = 162 mặt vuông, nhưng mắt người chỉ nhìn thấy vỏ ngoài. Làm sao không gửi các mặt ẩn nằm sâu bên trong lên GPU?",
        theory: {
          summary: "Chỉ sinh hình học khi ô hàng xóm theo 6 hướng là Không khí (Air)",
          formula: "Naive Faces = N_solid × 6   |   Culled Faces = ∑_{(x,y,z)∈Solid} ∑_{d∈6 hướng} [isAir(p + d)]",
          cards: [
            {
              label: "Naive Mesh",
              desc: "Mỗi khối đặc sinh đủ 6 mặt (12 tam giác) bất chấp xung quanh bị bịt kín."
            },
            {
              label: "6-Neighbor Culling",
              desc: "Kiểm tra ±X, ±Y, ±Z: nếu ô kế bên cũng là khối đặc thì hai mặt áp lưng vào nhau tự triệt tiêu."
            },
            {
              label: "Đục rỗng tạo mặt mới",
              desc: "Khi đào 1 khối trên mặt ngoài, ô không khí mới mở ra làm các khối bên dưới đột ngột lộ mặt!"
            }
          ],
          steps: [
            "Duyệt từng tọa độ (x, y, z) trong chunk 3×3×3; bỏ qua nếu là Không khí.",
            "Kiểm tra 6 láng giềng xung quanh: chỉ đếm và phát sinh mặt hướng d nếu ô (p + d) rỗng hoặc nằm ngoài biên chunk.",
            "So sánh tổng số mặt Naive vs Culled khi chunk đặc (162 → 54) và khi đục khối."
          ]
        },
        points: [
          "Với khối đặc 3×3×3, Face Culling cắt ngay từ 162 mặt xuống còn 54 mặt (giảm 66.7%), còn ở chunk 16×16×16 mức giảm vượt 93%.",
          "Khi đục một khối trên vỏ ngoài, số khối giảm đi nhưng tổng số mặt lộ thiên có thể TĂNG lên vì làm lộ 5 mặt vách hố bên trong.",
          "Khối nằm ở tâm (1,1,1) nếu bị đục rỗng nhưng vỏ ngoài kín bưng vẫn làm tăng thêm 6 mặt nội thất hướng vào tâm."
        ],
        quiz: {
          q: "Một chunk đặc 3×3×3 đang có 54 mặt lộ ra ngoài. Nếu bạn đục bỏ đúng 1 khối ở chính giữa mặt trên (1, 2, 1), số mặt lộ ra sau Face Culling sẽ là bao nhiêu?",
          options: [
            "58 mặt (mất 1 mặt đỉnh cũ, nhưng lộ ra 5 mặt thành & đáy hố → +4 mặt)",
            "48 mặt (giảm đi 6 mặt của khối bị xóa)",
            "54 mặt (không đổi)"
          ],
          answer: 0,
          explain: "Khối giữa mặt trên vốn có 1 mặt lộ trời (bị xóa) và 5 mặt áp sát vào các khối bên trong; khi xóa nó, cả 5 mặt bên trong kia trở thành mặt lộ thiên (-1 + 5 = +4 → 58 mặt)."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">3×3×3 Chunk Face Culling</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" aria-pressed="true" data-mode="solid">Khối đặc 3×3×3</button>
                <button type="button" class="btn-chip" aria-pressed="false" data-mode="hollow">Đục rỗng tâm (1,1,1)</button>
                <button type="button" class="btn-chip" aria-pressed="false" data-mode="pit">Đục 1 khối đỉnh (1,2,1)</button>
                <button type="button" class="btn-chip" aria-pressed="false" data-mode="cross">Đục xuyên tâm</button>
              </div>
            </div>
            <div class="split-2">
              <div class="svg-panel">
                <svg viewBox="0 0 340 245" width="340" height="245"></svg>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="lab-controls">
                  <button type="button" class="btn-chip" aria-pressed="true" data-layer="all">Cả 3 tầng</button>
                  <button type="button" class="btn-chip" aria-pressed="false" data-layer="0">Tầng y=0</button>
                  <button type="button" class="btn-chip" aria-pressed="false" data-layer="1">Tầng y=1</button>
                  <button type="button" class="btn-chip" aria-pressed="false" data-layer="2">Tầng y=2</button>
                </div>
                <div class="attn-bars">
                  <div class="bar-row">
                    <span>Naive (N×6)</span>
                    <div class="bar-track"><div class="bar-fill" data-bar="naive" style="width:100%;background:var(--danger);"></div></div>
                    <span class="mono" data-num="naive">162</span>
                  </div>
                  <div class="bar-row">
                    <span>Face Culling</span>
                    <div class="bar-track"><div class="bar-fill" data-bar="culled" style="background:var(--brand);"></div></div>
                    <span class="mono" data-num="culled">54</span>
                  </div>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head">
                    <strong>Phân tích hình học</strong>
                    <span class="badge badge-brand mono" data-role="pct-badge">-66.7%</span>
                  </div>
                  <div class="blend-box mono" data-role="stats"></div>
                </div>
              </div>
            </div>
          `;

          const svg = box.querySelector("svg");
          let mode = "solid";
          let layerFilter = "all";

          function buildVoxels() {
            const g = Array.from({ length: 3 }, () =>
              Array.from({ length: 3 }, () => [true, true, true])
            );
            if (mode === "hollow") {
              g[1][1][1] = false;
            } else if (mode === "pit") {
              g[1][2][1] = false;
            } else if (mode === "cross") {
              g[1][1][1] = false;
              g[1][2][1] = false;
              g[1][0][1] = false;
              g[0][1][1] = false;
              g[2][1][1] = false;
            }
            return g;
          }

          function render() {
            const pal = themePalette(helpers.isDark());
            const grid = buildVoxels();
            const isSolid = (x, y, z) =>
              x >= 0 && x < 3 && y >= 0 && y < 3 && z >= 0 && z < 3 ? grid[x][y][z] : false;

            let solidCount = 0;
            let exposedTotal = 0;
            let interiorExposed = 0;
            const dirs = [
              [1, 0, 0], [-1, 0, 0],
              [0, 1, 0], [0, -1, 0],
              [0, 0, 1], [0, 0, -1]
            ];

            for (let x = 0; x < 3; x++) {
              for (let y = 0; y < 3; y++) {
                for (let z = 0; z < 3; z++) {
                  if (!grid[x][y][z]) continue;
                  solidCount++;
                  for (const [dx, dy, dz] of dirs) {
                    const nx = x + dx, ny = y + dy, nz = z + dz;
                    if (!isSolid(nx, ny, nz)) {
                      exposedTotal++;
                      const onOuterBoundary =
                        nx < 0 || nx > 2 || ny < 0 || ny > 2 || nz < 0 || nz > 2;
                      if (!onOuterBoundary) interiorExposed++;
                    }
                  }
                }
              }
            }

            // Draw Isometric projection back-to-front (painter order: x+z ascending, y ascending)
            const ox = 170, oy = 165;
            const tileW = 30, tileH = 16, blockH = 26;
            const iso = (x, y, z) => ({
              px: ox + (x - z) * tileW,
              py: oy + (x + z) * tileH - y * blockH
            });

            const drawOrder = [];
            for (let y = 0; y < 3; y++) {
              if (layerFilter !== "all" && Number(layerFilter) !== y) continue;
              for (let x = 0; x < 3; x++) {
                for (let z = 0; z < 3; z++) {
                  if (grid[x][y][z]) drawOrder.push({ x, y, z });
                }
              }
            }
            drawOrder.sort((a, b) => (a.y - b.y) || (a.x + a.z - (b.x + b.z)));

            let svgHtml = "";
            for (const { x, y, z } of drawOrder) {
              const pTop = iso(x, y + 1, z);
              const pRight = iso(x + 1, y + 1, z);
              const pFront = iso(x + 1, y + 1, z + 1);
              const pLeft = iso(x, y + 1, z + 1);

              const pRightBot = iso(x + 1, y, z);
              const pFrontBot = iso(x + 1, y, z + 1);
              const pLeftBot = iso(x, y, z + 1);

              const topExposed = !isSolid(x, y + 1, z);
              const rightExposed = !isSolid(x + 1, y, z);
              const frontExposed = !isSolid(x, y, z + 1);

              const poly = (pts, fill) =>
                `<polygon points="${pts.map((p) => `${p.px},${p.py}`).join(" ")}" fill="${fill}" stroke="${pal.border}" stroke-width="1.2"/>`;

              const isInnerTop = topExposed && y < 2;
              const isInnerRight = rightExposed && x < 2;
              const isInnerLeft = frontExposed && z < 2;

              if (topExposed || layerFilter !== "all") {
                svgHtml += poly([pTop, pRight, pFront, pLeft], isInnerTop ? pal.warn : pal.brand);
              }
              if (frontExposed || layerFilter !== "all") {
                svgHtml += poly([pLeft, pFront, pFrontBot, pLeftBot], isInnerLeft ? pal.warn : pal.blue);
              }
              if (rightExposed || layerFilter !== "all") {
                const darkBlue = helpers.isDark() ? "#2563eb" : "#1e40af";
                svgHtml += poly([pFront, pRight, pRightBot, pFrontBot], isInnerRight ? pal.warn : darkBlue);
              }
            }

            if (mode === "hollow" && layerFilter === "all") {
              svgHtml += `<text x="14" y="24" fill="${pal.warn}" font-size="11" font-family="ui-monospace,monospace">Gợi ý: chọn Tầng y=1 để thấy 6 mặt nội thất lộ bên trong tâm!</text>`;
            }
            svg.innerHTML = svgHtml;

            const naiveFaces = solidCount * 6;
            const savedPct = naiveFaces > 0 ? ((naiveFaces - exposedTotal) / naiveFaces) * 100 : 0;

            box.querySelector('[data-num="naive"]').textContent = String(naiveFaces);
            box.querySelector('[data-num="culled"]').textContent = String(exposedTotal);
            box.querySelector('[data-bar="culled"]').style.width = `${naiveFaces > 0 ? (exposedTotal / naiveFaces) * 100 : 0}%`;
            box.querySelector('[data-role="pct-badge"]').textContent = `Giảm ${helpers.fmtNum(savedPct, 1)}%`;
            box.querySelector('[data-role="stats"]').innerHTML =
              `<div>Số khối đặc: <strong>${solidCount}/27</strong></div>` +
              `<div>Naive (N×6): <strong>${naiveFaces}</strong> mặt | Culled: <strong>${exposedTotal}</strong> mặt</div>` +
              `<div>Mặt nội thất mới lộ (vàng): <strong style="color:var(--warn);">${interiorExposed}</strong></div>`;
          }

          box.querySelectorAll("[data-mode]").forEach((btn) => {
            btn.addEventListener("click", () => {
              mode = btn.dataset.mode;
              box.querySelectorAll("[data-mode]").forEach((b) =>
                b.setAttribute("aria-pressed", String(b === btn))
              );
              render();
            });
          });
          box.querySelectorAll("[data-layer]").forEach((btn) => {
            btn.addEventListener("click", () => {
              layerFilter = btn.dataset.layer;
              box.querySelectorAll("[data-layer]").forEach((b) =>
                b.setAttribute("aria-pressed", String(b === btn))
              );
              render();
            });
          });
          helpers.onThemeChange(render);
          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Gộp lưới tham lam — 2D Greedy Meshing (8×8 Slice)",
        problem:
          "Sau Face Culling, một bức tường đá phẳng 8×8 vẫn tốn tới 64 hình vuông (128 tam giác). Làm sao gộp các ô cùng loại liền kề thành số lượng hình chữ nhật ít nhất?",
        theory: {
          summary: "Quét ngang tối đa (Width) rồi mở rộng dọc (Height) cho từng dải đồng nhất",
          formula: "Greedy Quads ≤ Naive Quads   |   Mỗi Quad (x, y, w, h) thay thế w·h ô đơn lẻ",
          cards: [
            {
              label: "Bước 1: Mở rộng ngang",
              desc: "Tại ô (x, y) chưa duyệt, kéo dài chiều rộng w sang phải chừng nào các ô còn cùng loại và chưa được gộp."
            },
            {
              label: "Bước 2: Mở rộng dọc",
              desc: "Kiểm tra hàng y+1..y+h: nếu toàn bộ đoạn [x..x+w−1] đều cùng loại và chưa duyệt thì gộp luôn hàng đó."
            },
            {
              label: "Trường hợp xấu nhất",
              desc: "Bàn cờ xen kẽ (Grass/Stone) không gộp được ô nào nên Greedy Quads = Naive Quads."
            }
          ],
          steps: [
            "Khởi tạo mảng visited[8][8] = false; duyệt lần lượt y = 0..7, x = 0..7.",
            "Nếu ô (x, y) không phải Air và chưa visited: tìm chiều rộng w tối đa trên hàng y, rồi mở rộng chiều cao h xuống dưới.",
            "Đánh dấu toàn bộ vùng w×h là visited và phát sinh 1 Quad duy nhất thay cho w·h Quad."
          ]
        },
        points: [
          "Greedy Meshing chỉ cần 1 hình chữ nhật duy nhất (2 tam giác) cho một mảng tường đồng chất 8×8 thay vì 64 hình vuông.",
          "Khi bề mặt xen kẽ nhiều loại vật liệu (bàn cờ), hiệu quả gộp bằng 0% — cho thấy thuật toán phụ thuộc tính đồng nhất cục bộ.",
          "Sau khi gộp quad lớn, GPU vẫn cần Texture Tiling (lặp UV theo kích thước w×h) trong Fragment Shader để vân đá không bị kéo giãn."
        ],
        quiz: {
          q: "Trên lát cắt 8×8, một mảng Cỏ hình chữ nhật kích thước 4×3 nằm liền nhau sẽ được Greedy Meshing gộp thành bao nhiêu Quad?",
          options: [
            "1 Quad duy nhất kích thước 4×3 (2 tam giác thay vì 24 tam giác)",
            "3 Quad kích thước 4×1",
            "12 Quad kích thước 1×1"
          ],
          answer: 0,
          explain: "Greedy Meshing kéo ngang w = 4 ở hàng đầu, sau đó kiểm tra 2 hàng dưới cũng khớp cả đoạn dài 4 nên gộp thành 1 Quad 4×3."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">2D Greedy Meshing (8×8 Voxel Slice)</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" aria-pressed="true" data-preset="terrain">Địa hình bậc thang</button>
                <button type="button" class="btn-chip" aria-pressed="false" data-preset="solid">Khối đồng chất</button>
                <button type="button" class="btn-chip" aria-pressed="false" data-preset="checker">Bàn cờ xen kẽ</button>
              </div>
            </div>
            <div class="split-2">
              <div class="svg-panel">
                <canvas width="288" height="288" style="width:100%;max-width:288px;cursor:pointer;"></canvas>
                <div style="font-size:0.78rem;color:var(--muted);text-align:center;margin-top:0.35rem;">Nhấp vào ô bất kỳ để đổi: Air → Grass → Stone</div>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="attn-bars">
                  <div class="bar-row">
                    <span>Naive (1/ô)</span>
                    <div class="bar-track"><div class="bar-fill" style="width:100%;background:var(--danger);"></div></div>
                    <span class="mono" data-num="naive">0</span>
                  </div>
                  <div class="bar-row">
                    <span>Greedy Quads</span>
                    <div class="bar-track"><div class="bar-fill" data-bar="greedy" style="background:var(--brand);"></div></div>
                    <span class="mono" data-num="greedy">0</span>
                  </div>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head">
                    <strong>Danh sách Quad đã gộp</strong>
                    <span class="badge badge-brand mono" data-role="red-badge">Giảm 0%</span>
                  </div>
                  <div class="log-box mono" style="max-height:165px;" data-role="quad-list"></div>
                </div>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const N = 8;
          const CELL = canvas.width / N;
          // 0 = Air, 1 = Grass, 2 = Stone
          let grid = Array.from({ length: N }, () => new Array(N).fill(0));

          function loadPreset(name) {
            for (let y = 0; y < N; y++) {
              for (let x = 0; x < N; x++) {
                if (name === "solid") {
                  grid[y][x] = y < 2 ? 0 : y < 4 ? 1 : 2;
                } else if (name === "checker") {
                  grid[y][x] = (x + y) % 2 === 0 ? 1 : 2;
                } else {
                  const h = x < 3 ? 4 : x < 6 ? 2 : 5;
                  if (y < h) grid[y][x] = 0;
                  else if (y === h) grid[y][x] = 1;
                  else grid[y][x] = 2;
                }
              }
            }
          }

          function greedyMesh() {
            const visited = Array.from({ length: N }, () => new Array(N).fill(false));
            const quads = [];
            let naiveCount = 0;
            for (let y = 0; y < N; y++) {
              for (let x = 0; x < N; x++) {
                const t = grid[y][x];
                if (t !== 0) naiveCount++;
                if (t === 0 || visited[y][x]) continue;

                let w = 1;
                while (x + w < N && grid[y][x + w] === t && !visited[y][x + w]) w++;

                let h = 1;
                outer: while (y + h < N) {
                  for (let k = 0; k < w; k++) {
                    if (grid[y + h][x + k] !== t || visited[y + h][x + k]) break outer;
                  }
                  h++;
                }

                for (let dy = 0; dy < h; dy++) {
                  for (let dx = 0; dx < w; dx++) {
                    visited[y + dy][x + dx] = true;
                  }
                }
                quads.push({ x, y, w, h, t });
              }
            }
            return { quads, naiveCount };
          }

          function render() {
            const pal = themePalette(helpers.isDark());
            const { quads, naiveCount } = greedyMesh();

            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Base cells
            for (let y = 0; y < N; y++) {
              for (let x = 0; x < N; x++) {
                const t = grid[y][x];
                if (t === 1) ctx.fillStyle = helpers.isDark() ? "rgba(52, 211, 153, 0.30)" : "rgba(16, 185, 129, 0.25)";
                else if (t === 2) ctx.fillStyle = helpers.isDark() ? "rgba(96, 165, 250, 0.30)" : "rgba(59, 130, 246, 0.22)";
                else ctx.fillStyle = pal.surface;
                ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
              }
            }

            // Grid lines
            ctx.strokeStyle = pal.grid;
            ctx.lineWidth = 1;
            for (let i = 0; i <= N; i++) {
              ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, N * CELL); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(N * CELL, i * CELL); ctx.stroke();
            }

            // Merged quads
            quads.forEach((q, idx) => {
              const rx = q.x * CELL + 2;
              const ry = q.y * CELL + 2;
              const rw = q.w * CELL - 4;
              const rh = q.h * CELL - 4;
              ctx.strokeStyle = q.t === 1 ? pal.brand : pal.blue;
              ctx.lineWidth = 2.4;
              ctx.strokeRect(rx, ry, rw, rh);
              ctx.fillStyle = pal.text;
              ctx.font = "bold 10px ui-monospace, monospace";
              ctx.fillText(`#${idx + 1} ${q.w}×${q.h}`, rx + 4, ry + 13);
            });

            const redPct = naiveCount > 0 ? ((naiveCount - quads.length) / naiveCount) * 100 : 0;
            box.querySelector('[data-num="naive"]').textContent = String(naiveCount);
            box.querySelector('[data-num="greedy"]').textContent = String(quads.length);
            box.querySelector('[data-bar="greedy"]').style.width = `${naiveCount > 0 ? (quads.length / naiveCount) * 100 : 0}%`;
            box.querySelector('[data-role="red-badge"]').textContent = `Giảm ${helpers.fmtNum(redPct, 1)}%`;

            const names = ["Air", "Grass", "Stone"];
            box.querySelector('[data-role="quad-list"]').textContent =
              quads.length === 0
                ? "(Không có khối đặc nào)"
                : quads
                    .map((q, i) => `Quad #${i + 1}: [${names[q.t]}] tại (${q.x},${q.y}) kích thước ${q.w}×${q.h} (${q.w * q.h} ô)`)
                    .join("\n");
          }

          canvas.addEventListener("click", (e) => {
            const rect = canvas.getBoundingClientRect();
            const x = Math.floor(((e.clientX - rect.left) / rect.width) * N);
            const y = Math.floor(((e.clientY - rect.top) / rect.height) * N);
            if (x >= 0 && x < N && y >= 0 && y < N) {
              grid[y][x] = (grid[y][x] + 1) % 3;
              render();
            }
          });

          box.querySelectorAll("[data-preset]").forEach((btn) => {
            btn.addEventListener("click", () => {
              box.querySelectorAll("[data-preset]").forEach((b) =>
                b.setAttribute("aria-pressed", String(b === btn))
              );
              loadPreset(btn.dataset.preset);
              render();
            });
          });

          helpers.onThemeChange(render);
          loadPreset("terrain");
          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Sinh địa hình thủ tục — Multi-Octave Value Noise (FBM)",
        problem:
          "Một hàm sin hay một lớp nhiễu đơn lẻ tạo ra đồi núi trơn tuột giả tạo. Làm sao sinh địa hình vô tận vừa có dãy núi lớn vừa có gờ đá lởm chởm mà Seed giống nhau luôn cho ra cùng thế giới?",
        theory: {
          summary: "Cộng chồng nhiều tầng nhiễu (Octaves) với tần số tăng gấp đôi và biên độ giảm dần",
          formula: "H(x, y) = ∑_{i=0}^{Oct-1} (p^i · ValueNoise(x · f · 2^i, y · f · 2^i, seed + i)) / ∑ p^i",
          cards: [
            {
              label: "Hash tất định",
              desc: "Hàm băm số nguyên (ix, iy, seed) → [0, 1] giúp tọa độ giống nhau luôn cho độ cao giống nhau 100%."
            },
            {
              label: "Smoothstep + Bilinear",
              desc: "Nội suy s(t) = 3t² − 2t³ giữa 4 góc ô lưới để triệt tiêu các vệt gãy vuông góc."
            },
            {
              label: "Octaves (FBM)",
              desc: "Octave 1 vẽ hình dáng lục địa lớn; Octave 2–4 nhân tần số 2×, 4×, 8× để thêm chi tiết vách đá."
            }
          ],
          steps: [
            "Tại điểm (x, y), tính tọa độ ô nguyên (ix, iy) và phần lẻ (fx, fy) rồi làm trơn bằng smoothstep.",
            "Nội suy song tuyến tính 4 giá trị băm từ 4 góc ô lưới để thu được 1 lớp Value Noise mượt trong [0, 1].",
            "Lặp qua số Octaves (1..4): mỗi tầng nhân đôi Frequency và nhân biên độ với Persistence (0.5) rồi chuẩn hóa."
          ]
        },
        points: [
          "Tăng Frequency làm các ngọn núi co sát lại gần nhau; tăng Octaves không đổi vị trí núi chính mà đắp thêm độ gồ ghề vi mô.",
          "Dùng hàm hash tất định theo (x, y, seed) cho phép Voxel Engine sinh từng Chunk độc lập theo yêu cầu mà không phải lưu toàn bản đồ lên đĩa.",
          "Độ cao chuẩn hóa [0, 1] ánh xạ trực tiếp sang tầng sinh thái: Nước (< 0.35), Cát (< 0.42), Cỏ (< 0.66), Đá (< 0.82), Tuyết."
        ],
        quiz: {
          q: "Khi tăng tham số Octaves từ 1 lên 4 trong thuật toán Fractal Value Noise (FBM), bản đồ độ cao thay đổi thế nào?",
          options: [
            "Khung sườn núi chính giữ nguyên nhưng bề mặt có thêm nhiều gờ đá và chi tiết nhỏ ở tần số cao",
            "Toàn bộ bản đồ biến thành nhiễu trắng ngẫu nhiên không liên kết",
            "Mực nước biển tăng lên 4 lần"
          ],
          answer: 0,
          explain: "Các octave sau có tần số gấp 2^i lần nhưng biên độ giảm theo p^i nên chúng chỉ khắc thêm chi tiết nhỏ lên hình khối chính của octave 1."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Multi-Octave Value Noise Heightmap & Cross-Section</span>
              <div class="lab-controls">
                <span class="badge badge-brand mono" data-role="range-badge">H: 0.00..1.00</span>
              </div>
            </div>
            <div class="split-2">
              <div class="svg-panel">
                <canvas width="260" height="230" style="width:100%;max-width:280px;"></canvas>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="slider-row">
                  <span>Frequency</span>
                  <input type="range" min="0.03" max="0.22" step="0.01" value="0.08" data-ctrl="freq">
                  <span class="mono" data-val="freq">0.08</span>
                </div>
                <div class="slider-row">
                  <span>Octaves (1..4)</span>
                  <input type="range" min="1" max="4" step="1" value="3" data-ctrl="oct">
                  <span class="mono" data-val="oct">3</span>
                </div>
                <div class="slider-row">
                  <span>Seed</span>
                  <input type="range" min="1" max="99" step="1" value="42" data-ctrl="seed">
                  <span class="mono" data-val="seed">42</span>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head">
                    <strong>Phân bố tầng sinh thái</strong>
                  </div>
                  <div class="blend-box mono" data-role="biomes"></div>
                </div>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const freqIn = box.querySelector('[data-ctrl="freq"]');
          const octIn = box.querySelector('[data-ctrl="oct"]');
          const seedIn = box.querySelector('[data-ctrl="seed"]');
          const rangeBadge = box.querySelector('[data-role="range-badge"]');
          const biomesBox = box.querySelector('[data-role="biomes"]');

          function hash2(ix, iy, seed) {
            let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
            h = (h ^ (h >>> 13)) >>> 0;
            h = Math.imul(h, 1274126177) >>> 0;
            return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
          }

          function smooth(t) {
            return t * t * (3 - 2 * t);
          }

          function valueNoise(x, y, seed) {
            const ix = Math.floor(x);
            const iy = Math.floor(y);
            const fx = smooth(x - ix);
            const fy = smooth(y - iy);
            const a = hash2(ix, iy, seed);
            const b = hash2(ix + 1, iy, seed);
            const c = hash2(ix, iy + 1, seed);
            const d = hash2(ix + 1, iy + 1, seed);
            const u = a + (b - a) * fx;
            const v = c + (d - c) * fx;
            return u + (v - u) * fy;
          }

          function fbm(x, y, baseFreq, octaves, seed) {
            let sum = 0;
            let amp = 1.0;
            let ampSum = 0;
            let freq = baseFreq;
            for (let o = 0; o < octaves; o++) {
              sum += valueNoise(x * freq, y * freq, seed + o * 19) * amp;
              ampSum += amp;
              freq *= 2.0;
              amp *= 0.5;
            }
            return sum / ampSum;
          }

          function biomeColor(h) {
            if (h < 0.36) return [29, 78, 216];      // Water
            if (h < 0.43) return [234, 179, 8];      // Sand
            if (h < 0.64) return [16, 185, 129];     // Grass
            if (h < 0.78) return [100, 116, 139];    // Stone
            return [241, 245, 249];                  // Snow
          }

          function render() {
            const pal = themePalette(helpers.isDark());
            const freq = Number(freqIn.value);
            const oct = Number(octIn.value);
            const seed = Number(seedIn.value);

            box.querySelector('[data-val="freq"]').textContent = helpers.fmtNum(freq, 2);
            box.querySelector('[data-val="oct"]').textContent = String(oct);
            box.querySelector('[data-val="seed"]').textContent = String(seed);

            const W = canvas.width;
            const mapH = 152;
            const profTop = 162;
            const profH = 60;

            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, W, canvas.height);

            const img = ctx.createImageData(W, mapH);
            const data = img.data;
            let minH = 1, maxH = 0;
            let water = 0, land = 0, peak = 0;
            const sliceRow = Math.floor(mapH / 2);
            const sliceProfile = new Float32Array(W);

            for (let y = 0; y < mapH; y++) {
              for (let x = 0; x < W; x++) {
                const h = fbm(x, y, freq, oct, seed);
                if (h < minH) minH = h;
                if (h > maxH) maxH = h;
                if (y === sliceRow) sliceProfile[x] = h;
                if (h < 0.36) water++;
                else if (h < 0.78) land++;
                else peak++;

                const [r, g, b] = biomeColor(h);
                const idx = (y * W + x) * 4;
                // Highlight cross-section line subtly
                const tint = y === sliceRow ? 0.65 : 1.0;
                data[idx] = Math.round(r * tint);
                data[idx + 1] = Math.round(g * tint);
                data[idx + 2] = Math.round(b * tint);
                data[idx + 3] = 255;
              }
            }
            ctx.putImageData(img, 0, 0);

            // Cross-section dashed marker
            ctx.strokeStyle = "#ef4444";
            ctx.lineWidth = 1.2;
            ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.moveTo(0, sliceRow); ctx.lineTo(W, sliceRow); ctx.stroke();
            ctx.setLineDash([]);

            // Profile curve below map
            ctx.fillStyle = pal.surfaceAlt;
            ctx.fillRect(0, profTop, W, profH);
            ctx.strokeStyle = pal.border;
            ctx.strokeRect(0.5, profTop + 0.5, W - 1, profH - 1);

            ctx.fillStyle = helpers.isDark() ? "rgba(52, 211, 153, 0.25)" : "rgba(4, 120, 87, 0.2)";
            ctx.strokeStyle = pal.brand;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(0, profTop + profH);
            for (let x = 0; x < W; x++) {
              const py = profTop + profH - sliceProfile[x] * (profH - 10) - 4;
              ctx.lineTo(x, py);
            }
            ctx.lineTo(W, profTop + profH);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            for (let x = 0; x < W; x++) {
              const py = profTop + profH - sliceProfile[x] * (profH - 10) - 4;
              if (x === 0) ctx.moveTo(x, py);
              else ctx.lineTo(x, py);
            }
            ctx.stroke();

            ctx.fillStyle = pal.muted;
            ctx.font = "10px ui-monospace, monospace";
            ctx.fillText("Mặt cắt độ cao (đường đỏ)", 6, profTop + 12);

            const total = W * mapH;
            rangeBadge.textContent = `H: ${helpers.fmtNum(minH, 2)}..${helpers.fmtNum(maxH, 2)}`;
            biomesBox.innerHTML =
              `<div>Nước (&lt;0.36): <strong>${helpers.fmtNum((water / total) * 100, 1)}%</strong></div>` +
              `<div>Đồng bằng &amp; Đá: <strong>${helpers.fmtNum((land / total) * 100, 1)}%</strong></div>` +
              `<div>Đỉnh tuyết (&ge;0.78): <strong>${helpers.fmtNum((peak / total) * 100, 1)}%</strong></div>`;
          }

          [freqIn, octIn, seedIn].forEach((el) => el.addEventListener("input", render));
          helpers.onThemeChange(render);
          render();
        }
      }
    ]
  };

  // =========================================================================
  // 4. GAME ENGINE
  // =========================================================================
  window.BYOX_LABS["game"] = {
    summary:
      "Kiến trúc Game Engine chạy mượt ở mọi tốc độ khung hình nhờ tách vòng lặp tích lũy thời gian cố định Fixed-Timestep Accumulator (Bước 1), dẫn đường AI thông minh bằng thuật toán Heuristic A* thay cho vét cạn BFS (Bước 2), và tổ chức bộ nhớ hướng dữ liệu ECS để tối ưu CPU Cache (Bước 3).",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Vòng lặp trò chơi — Fixed-Timestep Accumulator & Interpolation α",
        problem:
          "Màn hình 60Hz, 144Hz và máy bị giật lag có độ dài khung hình thay đổi thất thường. Nếu gắn thẳng vật lý vào frameTime, nhân vật sẽ nhảy xa hơn hoặc xuyên tường khi máy lag!",
        theory: {
          summary: "Cộng dồn thời gian vào Accumulator và tiêu thụ theo lát cắt cố định dt = 16.67ms",
          formula: "accum += min(frameLag, 250ms);  while (accum >= dt) { stepPhysics(dt); accum -= dt; }  α = accum / dt",
          cards: [
            {
              label: "Fixed dt (16.67ms)",
              desc: "Vật lý và logic va chạm luôn chạy đúng nhịp 60Hz bất kể GPU render 30fps hay 144fps."
            },
            {
              label: "Accumulator Sawtooth",
              desc: "Phần dư thời gian chưa đủ 1 bước vật lý được tích lại sang frame tiếp theo, không bao giờ bị thất thoát."
            },
            {
              label: "Blend α = accum / dt",
              desc: "Renderer nội suy pos = prev·(1−α) + curr·α giúp chuyển động mịn trên màn hình 120–144Hz."
            }
          ],
          steps: [
            "Đo frameTime thực tế từ lần vẽ trước (kẹp trần max 250ms để chống vòng xoáy tử thần Spiral of Death).",
            "Cộng frameTime vào accumulator; chạy vòng lặp while (accumulator >= 16.67ms) để thực thi 0, 1, 2... Physics Sub-steps.",
            "Tính α = accumulator / 16.67ms rồi vẽ trạng thái nội suy giữa bước vật lý trước và bước hiện tại."
          ]
        },
        points: [
          "Khi máy chạy nhanh 120fps (frameLag ≈ 8.3ms), có những frame không chạy Physics Sub-step nào (0 step) nhưng hình vẫn mượt nhờ nội suy α.",
          "Khi máy bị khựng 50ms, vòng lặp tự động chạy bù đúng 3 Physics Sub-steps (3 × 16.67ms = 50ms) để vật lý không bị chậm nhịp thời gian thực.",
          "Giới hạn trần maxFrameTime (clamping) ngăn game rơi vào Spiral of Death nếu thời gian tính 1 frame vật lý lớn hơn chính dt."
        ],
        quiz: {
          q: "Giả sử Fixed dt = 16.67ms và accumulator đang có 5.00ms. Nếu một khung hình bị lag tốn 40.00ms vừa kết thúc, vòng lặp sẽ chạy bao nhiêu Physics Sub-step và phần dư còn lại là bao nhiêu?",
          options: [
            "Chạy 2 sub-steps (33.34ms), còn dư accumulator = 11.66ms (α ≈ 0.70)",
            "Chạy 1 sub-step rồi xóa accumulator về 0",
            "Chạy 4 sub-steps vì 40ms làm tròn lên"
          ],
          answer: 0,
          explain: "accumulator = 5.00 + 40.00 = 45.00ms. Trừ 2 lần 16.67ms (33.34ms) còn lại 11.66ms < 16.67ms, tương ứng α = 11.66 / 16.67 ≈ 0.70."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Fixed-Timestep Accumulator (dt = 16.67ms / 60Hz)</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary" data-role="step1">+1 Render Frame</button>
                <button type="button" data-role="step5">+5 Frames</button>
                <button type="button" data-role="jitter">+1 Frame Lag ngẫu nhiên</button>
                <button type="button" data-role="reset">Đặt lại</button>
              </div>
            </div>
            <div class="slider-row">
              <span>Frame Lag mô phỏng</span>
              <input type="range" min="8" max="80" step="0.5" value="22" data-ctrl="lag">
              <span class="mono" data-val="lag">22.0 ms</span>
            </div>
            <div class="svg-panel">
              <canvas width="520" height="175" style="width:100%;max-width:560px;"></canvas>
            </div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Trạng thái Accumulator & α</strong>
                  <span class="badge badge-brand mono" data-role="alpha-badge">α = 0.00</span>
                </div>
                <div class="blend-box mono" data-role="readout"></div>
              </div>
              <div class="log-box mono" style="max-height:118px;" data-role="log"></div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const lagIn = box.querySelector('[data-ctrl="lag"]');
          const alphaBadge = box.querySelector('[data-role="alpha-badge"]');
          const readout = box.querySelector('[data-role="readout"]');
          const logBox = box.querySelector('[data-role="log"]');

          const DT = 1000 / 60; // 16.6667 ms
          let frameCount = 0;
          let accum = 0;
          let totalSubSteps = 0;
          let prevPos = 0;
          let currPos = 0;
          let history = [];
          let logs = [];

          function runFrame(lagMs) {
            frameCount++;
            accum += Math.min(lagMs, 250);
            let subSteps = 0;
            while (accum >= DT) {
              prevPos = currPos;
              currPos = (currPos + 14) % 440;
              accum -= DT;
              subSteps++;
              totalSubSteps++;
            }
            const alpha = accum / DT;
            history.push({ frame: frameCount, lagMs, subSteps, accum, alpha });
            if (history.length > 18) history.shift();
            logs.unshift(`F#${frameCount}: +${helpers.fmtNum(lagMs, 1)}ms → ${subSteps} sub-steps | dư=${helpers.fmtNum(accum, 2)}ms (α=${helpers.fmtNum(alpha, 2)})`);
            if (logs.length > 8) logs.pop();
          }

          function render() {
            const pal = themePalette(helpers.isDark());
            const lag = Number(lagIn.value);
            box.querySelector('[data-val="lag"]').textContent = `${helpers.fmtNum(lag, 1)} ms`;

            const W = canvas.width;
            const H = canvas.height;
            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, W, H);

            // Top strip: accumulator bar & interpolation visual
            const alpha = accum / DT;
            const interpPos = currPos < prevPos ? currPos : prevPos + (currPos - prevPos) * alpha;
            ctx.fillStyle = pal.surfaceAlt;
            ctx.fillRect(14, 12, W - 28, 36);
            ctx.strokeStyle = pal.border;
            ctx.strokeRect(14, 12, W - 28, 36);

            // Ghost prevPos vs currPos vs interpolated
            ctx.beginPath();
            ctx.arc(38 + prevPos, 30, 7, 0, Math.PI * 2);
            ctx.strokeStyle = pal.muted;
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(38 + interpPos, 30, 8.5, 0, Math.PI * 2);
            ctx.fillStyle = pal.brand;
            ctx.fill();

            ctx.fillStyle = pal.muted;
            ctx.font = "11px ui-monospace, monospace";
            ctx.fillText("Nội suy Render = lerp(prev, curr, α)", 18, 63);

            // Bottom: bar chart of sub-steps & accumulator sawtooth
            const chartTop = 76;
            const chartH = 82;
            ctx.strokeStyle = pal.grid;
            ctx.beginPath(); ctx.moveTo(14, chartTop + chartH); ctx.lineTo(W - 14, chartTop + chartH); ctx.stroke();

            const slotW = (W - 36) / 18;
            history.forEach((h, i) => {
              const bx = 18 + i * slotW;
              // Bar for subSteps
              const barH = Math.min(chartH - 14, h.subSteps * 15);
              ctx.fillStyle = h.subSteps === 0 ? pal.muted : h.subSteps === 1 ? pal.blue : pal.warn;
              ctx.fillRect(bx + 2, chartTop + chartH - barH, slotW - 8, Math.max(3, barH));

              ctx.fillStyle = pal.text;
              ctx.font = "bold 10px ui-monospace, monospace";
              ctx.fillText(String(h.subSteps), bx + 6, chartTop + chartH - barH - 4);
            });

            // Sawtooth line for accumulator
            if (history.length > 1) {
              ctx.strokeStyle = pal.brand;
              ctx.lineWidth = 2;
              ctx.beginPath();
              history.forEach((h, i) => {
                const px = 18 + i * slotW + slotW * 0.4;
                const py = chartTop + chartH - (h.accum / DT) * (chartH - 18);
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              });
              ctx.stroke();
            }

            alphaBadge.textContent = `α = ${helpers.fmtNum(alpha, 2)}`;
            readout.innerHTML =
              `<div>Render Frames: <strong>${frameCount}</strong> | Physics Ticks: <strong>${totalSubSteps}</strong></div>` +
              `<div>Accumulator hiện tại: <strong>${helpers.fmtNum(accum, 2)} / 16.67 ms</strong></div>`;
            logBox.textContent = logs.length ? logs.join("\n") : "Nhấn '+1 Render Frame' để mô phỏng từng nhịp.";
          }

          box.querySelector('[data-role="step1"]').addEventListener("click", () => {
            runFrame(Number(lagIn.value));
            render();
          });
          box.querySelector('[data-role="step5"]').addEventListener("click", () => {
            const v = Number(lagIn.value);
            for (let i = 0; i < 5; i++) runFrame(v);
            render();
          });
          box.querySelector('[data-role="jitter"]').addEventListener("click", () => {
            const jitterLag = 8 + ((frameCount * 29 + 13) % 68);
            lagIn.value = jitterLag;
            runFrame(jitterLag);
            render();
          });
          box.querySelector('[data-role="reset"]').addEventListener("click", () => {
            frameCount = 0; accum = 0; totalSubSteps = 0; prevPos = 0; currPos = 0;
            history = []; logs = [];
            render();
          });
          lagIn.addEventListener("input", render);
          helpers.onThemeChange(render);
          runFrame(Number(lagIn.value));
          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Tìm đường AI — BFS mù quáng vs A* Heuristic (12×8 Grid)",
        problem:
          "Thuật toán tìm đường theo chiều rộng BFS loang đều ra mọi hướng như vết dầu loang, tốn hàng nghìn bước vô ích. Làm sao dẫn AI đi thẳng về đích mà vẫn đảm bảo đường ngắn nhất?",
        theory: {
          summary: "Hàm đánh giá f(n) = g(n) + h(n) ưu tiên mở rộng những ô tiến gần đích nhất",
          formula: "BFS: h(n) = 0   |   A*: f(n) = g(n) + h(n)   với   h(n) = |x_n − x_G| + |y_n − y_G| (Manhattan)",
          cards: [
            {
              label: "g(n): Chi phí thực",
              desc: "Số bước đi thực tế đã tiêu tốn tính từ điểm xuất phát S đến ô hiện tại n."
            },
            {
              label: "h(n): Heuristic ước lượng",
              desc: "Khoảng cách Manhattan tới đích G; vì không bao giờ ước lượng lố (admissible), A* giữ nguyên tính tối ưu."
            },
            {
              label: "Số ô đã duyệt",
              desc: "A* cắt mạnh vùng tìm kiếm so với BFS dù cả hai tìm ra cùng độ dài đường đi ngắn nhất."
            }
          ],
          steps: [
            "Khởi tạo hàng đợi ưu tiên từ nút S với g(S) = 0, f(S) = h(S).",
            "Mỗi bước lấy ô có f(n) nhỏ nhất ra kiểm tra; nếu là đích G thì lần ngược parent để dựng đường đi.",
            "Cập nhật 4 ô láng giềng (không phải tường) nếu tìm thấy g(next) nhỏ hơn, rồi so sánh số ô đã duyệt giữa BFS và A*."
          ]
        },
        points: [
          "BFS thực chất là trường hợp đặc biệt của A* khi tắt hàm ước lượng h(n) = 0 — dẫn đến phải loang tròn đều cả về phía ngược đích.",
          "Khi h(n) ≤ khoảng cách thực tế (admissible), A* đảm bảo tìm ra đường ngắn nhất tương đương BFS nhưng duyệt ít ô hơn hẳn.",
          "Nếu gặp chướng ngại vật hình chữ U chắn trước mặt, A* vẫn có thể vòng qua chính xác nhờ g(n) tăng dần khi đi vào ngõ cụt."
        ],
        quiz: {
          q: "Trên lưới 4 hướng đi (chi phí mỗi bước = 1), tại sao khoảng cách Manhattan h = |dx| + |dy| lại giúp A* tìm đúng đường ngắn nhất?",
          options: [
            "Vì h không bao giờ lớn hơn số bước thực tế tối thiểu cần để tới đích (tính chấp nhận được - admissible)",
            "Vì Manhattan luôn lớn gấp đôi đường đi thực tế",
            "Vì A* không cần kiểm tra tường cản"
          ],
          answer: 0,
          explain: "Không có đường đi 4 hướng nào ngắn hơn |dx| + |dy|, nên h(n) luôn ≤ chi phí thật, đảm bảo A* không bỏ sót lời giải tối ưu."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Pathfinding Grid (12×8): BFS vs A*</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" aria-pressed="false" data-algo="bfs">BFS (h = 0)</button>
                <button type="button" class="btn-chip" aria-pressed="true" data-algo="astar">A* (Manhattan)</button>
                <button type="button" class="btn-primary" data-role="run">Chạy tìm đường</button>
                <button type="button" data-role="maze">Tạo tường U</button>
                <button type="button" data-role="clear">Xóa tường</button>
              </div>
            </div>
            <div class="split-2">
              <div class="svg-panel">
                <canvas width="360" height="240" style="width:100%;max-width:360px;cursor:pointer;"></canvas>
                <div style="font-size:0.78rem;color:var(--muted);text-align:center;margin-top:0.35rem;">Nhấp ô lưới để đặt/gỡ tường (S = Start, G = Goal)</div>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="attn-bars">
                  <div class="bar-row">
                    <span>Ô đã duyệt</span>
                    <div class="bar-track"><div class="bar-fill" data-bar="vis" style="background:var(--blue);"></div></div>
                    <span class="mono" data-num="vis">0</span>
                  </div>
                  <div class="bar-row">
                    <span>Độ dài đường</span>
                    <div class="bar-track"><div class="bar-fill" data-bar="len" style="background:var(--brand);"></div></div>
                    <span class="mono" data-num="len">0</span>
                  </div>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head">
                    <strong>Đối chiếu BFS vs A* trên cùng bản đồ</strong>
                    <span class="badge badge-brand mono" data-role="cmp-badge">A*</span>
                  </div>
                  <div class="blend-box mono" data-role="stats"></div>
                </div>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const COLS = 12, ROWS = 8;
          const CELL = 30;
          const START = { x: 1, y: 4 };
          const GOAL = { x: 10, y: 3 };
          let algo = "astar";
          let walls = Array.from({ length: ROWS }, () => new Array(COLS).fill(false));

          function setUWall() {
            walls = Array.from({ length: ROWS }, () => new Array(COLS).fill(false));
            for (let y = 1; y <= 6; y++) walls[y][6] = true;
            walls[1][4] = true; walls[1][5] = true;
            walls[6][4] = true; walls[6][5] = true;
          }
          setUWall();

          function solve(mode) {
            const key = (x, y) => `${x},${y}`;
            const startKey = key(START.x, START.y);
            const goalKey = key(GOAL.x, GOAL.y);
            const open = [{ x: START.x, y: START.y, g: 0, h: Math.abs(GOAL.x - START.x) + Math.abs(GOAL.y - START.y) }];
            const gScore = new Map([[startKey, 0]]);
            const parent = new Map();
            const closed = new Set();
            const visitedOrder = [];
            let found = false;

            while (open.length > 0) {
              if (mode === "astar") {
                open.sort((a, b) => (a.g + a.h) - (b.g + b.h) || a.h - b.h);
              }
              const cur = open.shift();
              const ck = key(cur.x, cur.y);
              if (closed.has(ck)) continue;
              closed.add(ck);
              visitedOrder.push({ x: cur.x, y: cur.y });

              if (ck === goalKey) {
                found = true;
                break;
              }

              const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
              for (const [dx, dy] of dirs) {
                const nx = cur.x + dx;
                const ny = cur.y + dy;
                if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
                if (walls[ny][nx]) continue;
                const nk = key(nx, ny);
                if (closed.has(nk)) continue;
                const ng = cur.g + 1;
                if (!gScore.has(nk) || ng < gScore.get(nk)) {
                  gScore.set(nk, ng);
                  parent.set(nk, ck);
                  const h = mode === "astar" ? Math.abs(GOAL.x - nx) + Math.abs(GOAL.y - ny) : 0;
                  open.push({ x: nx, y: ny, g: ng, h });
                }
              }
            }

            const path = [];
            if (found) {
              let k = goalKey;
              while (k) {
                const [px, py] = k.split(",").map(Number);
                path.unshift({ x: px, y: py });
                k = parent.get(k);
              }
            }
            return { visitedOrder, path, found };
          }

          function render() {
            const pal = themePalette(helpers.isDark());
            const res = solve(algo);
            const resBfs = solve("bfs");
            const resAstar = solve("astar");

            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Visited nodes
            res.visitedOrder.forEach((n, idx) => {
              const t = idx / Math.max(1, res.visitedOrder.length);
              ctx.fillStyle = helpers.isDark()
                ? `rgba(96, 165, 250, ${0.15 + 0.25 * (1 - t)})`
                : `rgba(29, 78, 216, ${0.12 + 0.22 * (1 - t)})`;
              ctx.fillRect(n.x * CELL + 1, n.y * CELL + 1, CELL - 2, CELL - 2);
            });

            // Path
            for (const p of res.path) {
              ctx.fillStyle = helpers.isDark() ? "rgba(52, 211, 153, 0.45)" : "rgba(4, 120, 87, 0.35)";
              ctx.fillRect(p.x * CELL + 2, p.y * CELL + 2, CELL - 4, CELL - 4);
            }
            if (res.path.length > 1) {
              ctx.strokeStyle = pal.brand;
              ctx.lineWidth = 3;
              ctx.beginPath();
              res.path.forEach((p, idx) => {
                const cx = p.x * CELL + CELL / 2;
                const cy = p.y * CELL + CELL / 2;
                if (idx === 0) ctx.moveTo(cx, cy);
                else ctx.lineTo(cx, cy);
              });
              ctx.stroke();
            }

            // Walls + Start + Goal
            for (let y = 0; y < ROWS; y++) {
              for (let x = 0; x < COLS; x++) {
                if (walls[y][x]) {
                  ctx.fillStyle = pal.muted;
                  ctx.fillRect(x * CELL + 2, y * CELL + 2, CELL - 4, CELL - 4);
                }
              }
            }

            const drawPin = (pt, lbl, color) => {
              ctx.fillStyle = color;
              ctx.fillRect(pt.x * CELL + 3, pt.y * CELL + 3, CELL - 6, CELL - 6);
              ctx.fillStyle = "#ffffff";
              ctx.font = "bold 13px ui-monospace, monospace";
              ctx.textAlign = "center";
              ctx.fillText(lbl, pt.x * CELL + CELL / 2, pt.y * CELL + 20);
              ctx.textAlign = "left";
            };
            drawPin(START, "S", pal.blue);
            drawPin(GOAL, "G", pal.danger);

            ctx.strokeStyle = pal.grid;
            ctx.lineWidth = 1;
            for (let c = 0; c <= COLS; c++) {
              ctx.beginPath(); ctx.moveTo(c * CELL, 0); ctx.lineTo(c * CELL, ROWS * CELL); ctx.stroke();
            }
            for (let r = 0; r <= ROWS; r++) {
              ctx.beginPath(); ctx.moveTo(0, r * CELL); ctx.lineTo(COLS * CELL, r * CELL); ctx.stroke();
            }

            const visCnt = res.visitedOrder.length;
            const pathLen = res.found ? res.path.length - 1 : 0;
            box.querySelector('[data-num="vis"]').textContent = `${visCnt}/96`;
            box.querySelector('[data-bar="vis"]').style.width = `${(visCnt / 96) * 100}%`;
            box.querySelector('[data-num="len"]').textContent = res.found ? `${pathLen} bước` : "Bị chặn";
            box.querySelector('[data-bar="len"]').style.width = `${Math.min(100, (pathLen / 24) * 100)}%`;

            const cmpBadge = box.querySelector('[data-role="cmp-badge"]');
            cmpBadge.textContent = algo === "astar" ? "Đang chọn: A*" : "Đang chọn: BFS";
            cmpBadge.className = algo === "astar" ? "badge badge-brand mono" : "badge badge-blue mono";

            box.querySelector('[data-role="stats"]').innerHTML =
              `<div>BFS duyệt: <strong>${resBfs.visitedOrder.length} ô</strong> (đường ${resBfs.found ? resBfs.path.length - 1 : "∞"})</div>` +
              `<div>A* duyệt: <strong>${resAstar.visitedOrder.length} ô</strong> (đường ${resAstar.found ? resAstar.path.length - 1 : "∞"})</div>` +
              `<div>A* tiết kiệm duyệt: <strong style="color:var(--brand);">${helpers.fmtNum(((resBfs.visitedOrder.length - resAstar.visitedOrder.length) / Math.max(1, resBfs.visitedOrder.length)) * 100, 1)}%</strong></div>`;
          }

          canvas.addEventListener("click", (e) => {
            const rect = canvas.getBoundingClientRect();
            const x = Math.floor(((e.clientX - rect.left) / rect.width) * COLS);
            const y = Math.floor(((e.clientY - rect.top) / rect.height) * ROWS);
            if ((x === START.x && y === START.y) || (x === GOAL.x && y === GOAL.y)) return;
            if (x >= 0 && x < COLS && y >= 0 && y < ROWS) {
              walls[y][x] = !walls[y][x];
              render();
            }
          });

          box.querySelectorAll("[data-algo]").forEach((btn) => {
            btn.addEventListener("click", () => {
              algo = btn.dataset.algo;
              box.querySelectorAll("[data-algo]").forEach((b) =>
                b.setAttribute("aria-pressed", String(b === btn))
              );
              render();
            });
          });
          box.querySelector('[data-role="run"]').addEventListener("click", render);
          box.querySelector('[data-role="maze"]').addEventListener("click", () => {
            setUWall();
            render();
          });
          box.querySelector('[data-role="clear"]').addEventListener("click", () => {
            walls = Array.from({ length: ROWS }, () => new Array(COLS).fill(false));
            render();
          });
          helpers.onThemeChange(render);
          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Kiến trúc dữ liệu — OOP Inheritance vs ECS Contiguous Arrays",
        problem:
          "Khi game có hàng nghìn viên đạn, quái vật và đá tảng, tại sao cây kế thừa OOP (mỗi object nằm rải rác trên Heap) lại gây nghẽn CPU Cache dù phép tính cộng tọa độ cực kỳ đơn giản?",
        theory: {
          summary: "Data-Oriented Design: Gom từng Component thành mảng liên tục để tận dụng CPU Cache Line (64B)",
          formula: "OOP Cache Misses ∝ N_all_entities   |   ECS Cache Lines = ⌈N_matching × Size(Pos+Vel) / 64B⌉",
          cards: [
            {
              label: "OOP Heap Scattering",
              desc: "Mỗi Entity (96B) mang đủ vtable + Pos + Vel + Health nằm rải rác trên RAM; đọc 1 Pos phải nạp cả Cache Line 64B thừa thãi."
            },
            {
              label: "ECS Component Arrays",
              desc: "Tách thành các mảng phẳng [Pos], [Vel], [Health]. Hệ thống MovementSystem chỉ quét đúng mảng Pos (16B) & Vel (16B)."
            },
            {
              label: "Archetype Filtering",
              desc: "Đá tảng (Rock) chỉ có Pos mà không có Vel nên tự động bị loại khỏi vòng lặp Movement, không tốn 1 lần nhảy con trỏ."
            }
          ],
          steps: [
            "Bật/tắt các loại thực thể đang hoạt động trong cảnh: Player (1), Rock (4), Enemy (3), Bullet (8).",
            "So sánh hệ thống Movement (Pos += Vel·dt): OOP phải duyệt tất cả N thực thể qua con trỏ Heap và kiểm tra xem vật có biết di chuyển không.",
            "ECS đóng gói 4 Pos (64B/16B) vào 1 CPU Cache Line liên tục và bỏ qua hoàn toàn Rock và Health."
          ]
        },
        points: [
          "CPU hiện đại đọc RAM theo từng khối Cache Line 64 byte, không đọc lẻ từng biến; dữ liệu càng nằm sát nhau (ECS) thì bộ nạp trước (Hardware Prefetcher) càng chạy hết công suất.",
          "Trong OOP truyền thống, việc kế thừa sâu vừa tạo cây lớp cứng nhắc vừa kéo theo hàng loạt trường dữ liệu không dùng tới vào bộ nhớ đệm.",
          "ECS tách rời dữ liệu (Component) khỏi hành vi (System), giúp thêm loại thực thể mới chỉ bằng cách ghép các Component có sẵn."
        ],
        quiz: {
          q: "Trong một khung hình cập nhật hệ thống Movement (chỉ dùng Position và Velocity), tại sao kiến trúc ECS nạp ít CPU Cache Line hơn hẳn OOP?",
          options: [
            "Vì Position và Velocity được xếp liên tục trong mảng riêng (không dính Health hay vtable), đóng gói nhiều thực thể vào cùng một Cache Line 64B",
            "Vì ECS lưu dữ liệu trên GPU thay vì RAM",
            "Vì ECS bỏ qua phép nhân vận tốc với dt"
          ],
          answer: 0,
          explain: "Mảng SoA/Archetype liên tục giúp mỗi Cache Line 64B chứa được nhiều Position (16B/item) thay vì kéo theo vtable và các trường dư thừa."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">MovementSystem Memory Layout: OOP vs ECS</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" aria-pressed="false" data-arch="oop">OOP Heap Objects</button>
                <button type="button" class="btn-chip" aria-pressed="true" data-arch="ecs">ECS Contiguous Arrays</button>
              </div>
            </div>
            <div class="word-chips" data-role="toggles">
              <button type="button" class="word-btn" aria-pressed="true" data-ent="player">Player ×1 (Pos,Vel,HP)</button>
              <button type="button" class="word-btn" aria-pressed="true" data-ent="rock">Rock ×4 (Pos)</button>
              <button type="button" class="word-btn" aria-pressed="true" data-ent="enemy">Enemy ×3 (Pos,Vel,HP)</button>
              <button type="button" class="word-btn" aria-pressed="true" data-ent="bullet">Bullet ×8 (Pos,Vel)</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:0.45rem;" data-role="mem-vis"></div>
            <div class="split-2">
              <div class="attn-bars">
                <div class="bar-row">
                  <span>Cache Lines (64B)</span>
                  <div class="bar-track"><div class="bar-fill" data-bar="cl" style="background:var(--brand);"></div></div>
                  <span class="mono" data-num="cl">0</span>
                </div>
                <div class="bar-row">
                  <span>Hiệu dụng dữ liệu</span>
                  <div class="bar-track"><div class="bar-fill" data-bar="util" style="background:var(--blue);"></div></div>
                  <span class="mono" data-num="util">0%</span>
                </div>
              </div>
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Báo cáo CPU Cache (MovementSystem)</strong>
                  <span class="badge mono" data-role="mode-badge">ECS</span>
                </div>
                <div class="blend-box mono" data-role="stats"></div>
              </div>
            </div>
          `;

          const CATALOG = {
            player: { label: "Player", count: 1, comps: ["Pos", "Vel", "HP"], color: "var(--brand-soft)" },
            rock: { label: "Rock", count: 4, comps: ["Pos"], color: "var(--warn-soft)" },
            enemy: { label: "Enemy", count: 3, comps: ["Pos", "Vel", "HP"], color: "var(--danger-soft)" },
            bullet: { label: "Bullet", count: 8, comps: ["Pos", "Vel"], color: "var(--blue-soft)" }
          };

          const active = { player: true, rock: true, enemy: true, bullet: true };
          let arch = "ecs";

          function render() {
            const memVis = box.querySelector('[data-role="mem-vis"]');
            const enabledKeys = Object.keys(CATALOG).filter((k) => active[k]);

            let totalEntities = 0;
            let movableEntities = 0;
            const posList = [];
            const velList = [];
            const hpList = [];
            const oopBlocks = [];

            for (const k of enabledKeys) {
              const item = CATALOG[k];
              totalEntities += item.count;
              const isMovable = item.comps.includes("Vel");
              if (isMovable) movableEntities += item.count;

              for (let i = 0; i < item.count; i++) {
                const tag = `${item.label[0]}${i + 1}`;
                if (item.comps.includes("Pos")) posList.push({ tag, movable: isMovable, color: item.color });
                if (item.comps.includes("Vel")) velList.push({ tag, color: item.color });
                if (item.comps.includes("HP")) hpList.push({ tag, color: item.color });
                oopBlocks.push({ tag, label: item.label, comps: item.comps, movable: isMovable, color: item.color });
              }
            }

            // Useful bytes for MovementSystem: 16B (Pos) + 16B (Vel) per movable entity = 32B
            const usefulBytes = movableEntities * 32;
            let cacheLines = 0;
            let bytesLoaded = 0;
            let pointerJumps = 0;

            if (arch === "oop") {
              // Each scattered heap object (96B) spans 2 cache lines when touched, all N entities visited
              cacheLines = totalEntities * 2;
              bytesLoaded = totalEntities * 96;
              pointerJumps = totalEntities;
            } else {
              // ECS contiguous arrays: 16B per Pos, 16B per Vel, only movable entities touched
              const posLines = movableEntities > 0 ? Math.ceil((movableEntities * 16) / 64) : 0;
              const velLines = movableEntities > 0 ? Math.ceil((movableEntities * 16) / 64) : 0;
              cacheLines = posLines + velLines;
              bytesLoaded = cacheLines * 64;
              pointerJumps = movableEntities > 0 ? 2 : 0;
            }

            const utilPct = bytesLoaded > 0 ? Math.min(100, (usefulBytes / bytesLoaded) * 100) : 0;

            if (arch === "oop") {
              memVis.innerHTML =
                `<div style="font-size:0.78rem;color:var(--muted);">Heap phân mảnh (mỗi Object 96B gồm vtable + Pos + Vel + HP + padding):</div>` +
                `<div class="mem-bar" style="flex-wrap:wrap;height:auto;">` +
                (oopBlocks.length
                  ? oopBlocks
                      .map(
                        (b) =>
                          `<div class="mem-seg" style="flex:1 1 85px;background:${b.color};opacity:${b.movable ? 1 : 0.55};">${b.tag}[${b.comps.join(",")}]</div>`
                      )
                      .join("")
                  : `<div class="mem-seg" style="width:100%;">Trống</div>`) +
                `</div>`;
            } else {
              const row = (name, arr, touched) =>
                `<div style="font-size:0.76rem;color:${touched ? "var(--text)" : "var(--muted)"};">${name} (${arr.length} phần tử × 16B ${touched ? "— Đang quét" : "— Bỏ qua"})</div>` +
                `<div class="mem-bar" style="opacity:${touched ? 1 : 0.4};">` +
                (arr.length
                  ? arr.map((x) => `<div class="mem-seg" style="flex:1 1 0;background:${x.color};">${x.tag}</div>`).join("")
                  : `<div class="mem-seg" style="width:100%;">Rỗng</div>`) +
                `</div>`;
              memVis.innerHTML =
                row("Array [Position]", posList.filter((p) => p.movable), true) +
                row("Array [Velocity]", velList, true) +
                row("Array [Health]", hpList, false);
            }

            const maxRefLines = Math.max(1, totalEntities * 2);
            box.querySelector('[data-num="cl"]').textContent = `${cacheLines} lines`;
            box.querySelector('[data-bar="cl"]').style.width = `${Math.min(100, (cacheLines / maxRefLines) * 100)}%`;
            box.querySelector('[data-bar="cl"]').style.background = arch === "ecs" ? "var(--brand)" : "var(--danger)";
            box.querySelector('[data-num="util"]').textContent = `${helpers.fmtNum(utilPct, 1)}%`;
            box.querySelector('[data-bar="util"]').style.width = `${utilPct}%`;

            const badge = box.querySelector('[data-role="mode-badge"]');
            badge.textContent = arch === "ecs" ? "ECS Contiguous" : "OOP Scattered";
            badge.className = arch === "ecs" ? "badge badge-brand mono" : "badge badge-danger mono";

            box.querySelector('[data-role="stats"]').innerHTML =
              `<div>Thực thể di chuyển: <strong>${movableEntities}/${totalEntities}</strong></div>` +
              `<div>Cache Lines nạp: <strong>${cacheLines}</strong> | Pointer Jumps: <strong>${pointerJumps}</strong></div>` +
              `<div>Dữ liệu có ích: <strong>${usefulBytes}B / ${bytesLoaded}B</strong> (${helpers.fmtNum(utilPct, 1)}%)</div>`;
          }

          box.querySelectorAll("[data-arch]").forEach((btn) => {
            btn.addEventListener("click", () => {
              arch = btn.dataset.arch;
              box.querySelectorAll("[data-arch]").forEach((b) =>
                b.setAttribute("aria-pressed", String(b === btn))
              );
              render();
            });
          });
          box.querySelectorAll("[data-ent]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const k = btn.dataset.ent;
              active[k] = !active[k];
              btn.setAttribute("aria-pressed", String(active[k]));
              render();
            });
          });
          render();
        }
      }
    ]
  };

  // =========================================================================
  // 5. AUGMENTED REALITY
  // =========================================================================
  window.BYOX_LABS["augmented-reality"] = {
    summary:
      "AR giải bài toán ngược của đồ họa 3D: tách biên marker chuẩn xác dưới ánh sáng bóng đổ không đều bằng Adaptive Thresholding (Bước 1), tính ma trận Homography từ 4 góc phẳng để neo khung lập phương 3D lên marker nghiêng (Bước 2), và hợp nhất Gia tốc + Con quay hồi chuyển bằng Bộ lọc bù để giữ góc quay vừa mượt vừa không trôi (Bước 3).",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Phát hiện Marker dưới ánh sáng lệch — Adaptive vs Global Threshold",
        problem:
          "Nếu dùng một ngưỡng sáng cố định (Global Threshold) để nhị phân hóa ảnh camera, nửa marker nằm trong bóng râm sẽ đen kịt toàn bộ khiến hệ thống không đọc được mã nhận diện.",
        theory: {
          summary: "So sánh từng pixel với trung bình độ sáng cục bộ xung quanh nó (Adaptive Local Mean)",
          formula: "Global: B(x,y) = I(x,y) > T   |   Adaptive: B(x,y) = I(x,y) > (Mean_{w×w}(x,y) − C)",
          cards: [
            {
              label: "Global Threshold T",
              desc: "Áp một ngưỡng T chung cho toàn ảnh; thất bại hoàn toàn khi có bóng râm hoặc đèn chiếu lệch một bên."
            },
            {
              label: "Adaptive Local Mean",
              desc: "Tính độ sáng trung bình trong cửa sổ lân cận 15×15 quanh pixel để tự động hạ ngưỡng ở vùng tối."
            },
            {
              label: "Integral Image (SAT)",
              desc: "Bảng tổng cộng dồn giúp tính trung bình vùng w×w trong O(1) mỗi pixel, đủ nhanh cho 60fps trên điện thoại."
            }
          ],
          steps: [
            "Tạo ảnh marker bàn cờ 6×6 và nhân với dải bóng đổ giảm sáng từ trái sang phải.",
            "Nếu chọn Global Threshold: so sánh trực tiếp cường độ pixel với ngưỡng T cố định.",
            "Nếu chọn Adaptive Local Mean: dựng Integral Image để lấy trung bình 15×15 trừ đi hằng số C, khôi phục trọn vẹn nửa tối."
          ]
        },
        points: [
          "Ánh sáng ngoài đời thực hiếm khi đồng đều; một vùng bóng đổ nhẹ cũng đủ làm các ô trắng trong vùng tối tối hơn cả ô đen ngoài nắng.",
          "Adaptive Thresholding biến ngưỡng quyết định thành mặt cong thích nghi theo nền sáng cục bộ, tách được ô đen-trắng kể cả khi độ tương phản giảm mạnh.",
          "Trong OpenCV/ARCore, bước tách nhị phân sạch là điều kiện tiên quyết để tìm đường viền đa giác 4 góc (Quad Contour)."
        ],
        quiz: {
          q: "Tại sao Global Threshold T = 128 thất bại khi một nửa marker AR nằm trong bóng râm có độ sáng nền giảm còn 70?",
          options: [
            "Vì cả ô trắng (sáng ~65) lẫn ô đen (sáng ~15) trong bóng râm đều nhỏ hơn 128 nên bị biến thành màu đen hết",
            "Vì Global Threshold chỉ hoạt động trên ảnh màu RGB",
            "Vì bóng râm làm xoay ngược ma trận Homography"
          ],
          answer: 0,
          explain: "Khi độ sáng vùng tối tụt xuống dưới T, ngay cả các ô trắng trong vùng tối cũng không vượt nổi ngưỡng T cố định và bị gộp thành đen."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Uneven Lighting Marker Binarization</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" aria-pressed="false" data-mode="global">Global Threshold</button>
                <button type="button" class="btn-chip" aria-pressed="true" data-mode="adaptive">Adaptive Local Mean (15×15)</button>
              </div>
            </div>
            <div class="split-2">
              <div class="svg-panel" style="display:flex;justify-content:space-around;align-items:center;gap:0.5rem;">
                <div style="text-align:center;">
                  <canvas data-role="src" width="120" height="120" style="width:132px;height:132px;border:1px solid var(--border);border-radius:6px;"></canvas>
                  <div style="font-size:0.74rem;color:var(--muted);margin-top:0.25rem;">Ảnh Camera (Bóng đổ)</div>
                </div>
                <div style="text-align:center;">
                  <canvas data-role="bin" width="120" height="120" style="width:132px;height:132px;border:1px solid var(--border);border-radius:6px;"></canvas>
                  <div style="font-size:0.74rem;color:var(--muted);margin-top:0.25rem;">Kết quả Nhị phân</div>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="slider-row">
                  <span>Độ gắt bóng đổ</span>
                  <input type="range" min="0" max="88" step="2" value="76" data-ctrl="shadow">
                  <span class="mono" data-val="shadow">76%</span>
                </div>
                <div class="slider-row" data-row="global">
                  <span>Global T</span>
                  <input type="range" min="30" max="220" step="5" value="125" data-ctrl="gt">
                  <span class="mono" data-val="gt">125</span>
                </div>
                <div class="slider-row" data-row="adaptive">
                  <span>Offset C</span>
                  <input type="range" min="-15" max="30" step="1" value="6" data-ctrl="ac">
                  <span class="mono" data-val="ac">6</span>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head">
                    <strong>Độ chính xác đọc 36 ô Marker</strong>
                    <span class="badge badge-brand mono" data-role="acc-badge">100%</span>
                  </div>
                  <div class="blend-box mono" data-role="info"></div>
                </div>
              </div>
            </div>
          `;

          const srcCanvas = box.querySelector('[data-role="src"]');
          const binCanvas = box.querySelector('[data-role="bin"]');
          const srcCtx = srcCanvas.getContext("2d");
          const binCtx = binCanvas.getContext("2d");
          const W = 120, H = 120;

          const shadowIn = box.querySelector('[data-ctrl="shadow"]');
          const gtIn = box.querySelector('[data-ctrl="gt"]');
          const acIn = box.querySelector('[data-ctrl="ac"]');
          const accBadge = box.querySelector('[data-role="acc-badge"]');
          const infoBox = box.querySelector('[data-role="info"]');

          let mode = "adaptive";

          // 6x6 ArUco-like pattern (1 = white, 0 = black)
          const PATTERN = [
            [0, 0, 0, 0, 0, 0],
            [0, 1, 0, 1, 1, 0],
            [0, 0, 1, 1, 0, 0],
            [0, 1, 1, 0, 1, 0],
            [0, 1, 0, 0, 1, 0],
            [0, 0, 0, 0, 0, 0]
          ];

          function render() {
            const shadowPct = Number(shadowIn.value) / 100;
            const globalT = Number(gtIn.value);
            const offsetC = Number(acIn.value);

            box.querySelector('[data-val="shadow"]').textContent = `${shadowIn.value}%`;
            box.querySelector('[data-val="gt"]').textContent = String(globalT);
            box.querySelector('[data-val="ac"]').textContent = String(offsetC);
            box.querySelector('[data-row="global"]').style.opacity = mode === "global" ? "1" : "0.45";
            box.querySelector('[data-row="adaptive"]').style.opacity = mode === "adaptive" ? "1" : "0.45";

            const gray = new Float32Array(W * H);
            const srcImg = srcCtx.createImageData(W, H);
            const binImg = binCtx.createImageData(W, H);

            for (let y = 0; y < H; y++) {
              for (let x = 0; x < W; x++) {
                const gy = Math.floor((y / H) * 6);
                const gx = Math.floor((x / W) * 6);
                const base = PATTERN[gy][gx] === 1 ? 235 : 28;
                const light = 1.0 - shadowPct * (x / (W - 1));
                const val = Math.max(0, Math.min(255, base * light));
                gray[y * W + x] = val;
                const p = (y * W + x) * 4;
                srcImg.data[p] = srcImg.data[p + 1] = srcImg.data[p + 2] = Math.round(val);
                srcImg.data[p + 3] = 255;
              }
            }
            srcCtx.putImageData(srcImg, 0, 0);

            // Build Integral Image for O(1) 15x15 local mean
            const sat = new Float64Array((W + 1) * (H + 1));
            for (let y = 1; y <= H; y++) {
              let rowSum = 0;
              for (let x = 1; x <= W; x++) {
                rowSum += gray[(y - 1) * W + (x - 1)];
                sat[y * (W + 1) + x] = sat[(y - 1) * (W + 1) + x] + rowSum;
              }
            }

            const rad = 7;
            const binGrid = new Uint8Array(W * H);
            for (let y = 0; y < H; y++) {
              for (let x = 0; x < W; x++) {
                const v = gray[y * W + x];
                let isWhite = false;
                if (mode === "global") {
                  isWhite = v > globalT;
                } else {
                  const x0 = Math.max(0, x - rad), x1 = Math.min(W - 1, x + rad);
                  const y0 = Math.max(0, y - rad), y1 = Math.min(H - 1, y + rad);
                  const area = (x1 - x0 + 1) * (y1 - y0 + 1);
                  const sum =
                    sat[(y1 + 1) * (W + 1) + (x1 + 1)] -
                    sat[y0 * (W + 1) + (x1 + 1)] -
                    sat[(y1 + 1) * (W + 1) + x0] +
                    sat[y0 * (W + 1) + x0];
                  const localMean = sum / area;
                  isWhite = v > localMean - offsetC;
                }
                binGrid[y * W + x] = isWhite ? 1 : 0;
                const p = (y * W + x) * 4;
                const out = isWhite ? 255 : 0;
                binImg.data[p] = binImg.data[p + 1] = binImg.data[p + 2] = out;
                binImg.data[p + 3] = 255;
              }
            }
            binCtx.putImageData(binImg, 0, 0);

            // Evaluate 6x6 cell center decoding accuracy
            let correctCells = 0;
            for (let gy = 0; gy < 6; gy++) {
              for (let gx = 0; gx < 6; gx++) {
                const cx = Math.floor((gx + 0.5) * (W / 6));
                const cy = Math.floor((gy + 0.5) * (H / 6));
                if (binGrid[cy * W + cx] === PATTERN[gy][gx]) correctCells++;
              }
            }
            const acc = (correctCells / 36) * 100;
            accBadge.textContent = `${correctCells}/36 ô (${helpers.fmtNum(acc, 0)}%)`;
            accBadge.className = acc >= 95 ? "badge badge-brand mono" : acc >= 75 ? "badge badge-warn mono" : "badge badge-danger mono";

            infoBox.innerHTML = mode === "global"
              ? `<div>Chế độ: <strong>Global Threshold (T = ${globalT})</strong></div>` +
                `<div>Vùng tối (phải) tụt dưới ngưỡng T làm mất bit trắng!</div>`
              : `<div>Chế độ: <strong>Adaptive Mean 15×15 (C = ${offsetC})</strong></div>` +
                `<div>Tự động thích nghi theo nền sáng cục bộ ở cả vùng sáng lẫn vùng tối.</div>`;
          }

          box.querySelectorAll("[data-mode]").forEach((btn) => {
            btn.addEventListener("click", () => {
              mode = btn.dataset.mode;
              box.querySelectorAll("[data-mode]").forEach((b) =>
                b.setAttribute("aria-pressed", String(b === btn))
              );
              render();
            });
          });
          [shadowIn, gtIn, acIn].forEach((el) => el.addEventListener("input", render));
          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Neo vật thể lên mặt phẳng nghiêng — 4-Point Planar Homography",
        problem:
          "Từ 4 góc 2D (uᵢ, vᵢ) của tấm thẻ AR đang bị nghiêng trên ảnh camera, làm sao tính ra phép biến đổi phối cảnh để dựng mô hình lập phương 3D bám dính chuẩn xác lên tấm thẻ?",
        theory: {
          summary: "Giải hệ phương trình 8 ẩn tìm ma trận Homography H (3×3) ánh xạ mặt phẳng thực → ảnh 2D",
          formula: "[u'  v'  w']ᵀ = H · [X  Y  1]ᵀ   |   u = u' / w' ,  v = v' / w'   (8 bậc tự do, 4 cặp điểm)",
          cards: [
            {
              label: "4 Điểm (8 phương trình)",
              desc: "Mỗi cặp góc (Xᵢ, Yᵢ) ↔ (uᵢ, vᵢ) cho 2 phương trình tuyến tính; 4 góc vừa khít giải 8 ẩn h₁..h₈ (với h₉ = 1)."
            },
            {
              label: "Tách Pose (R, t)",
              desc: "Hai cột đầu của K⁻¹·H chứa vector trục X, Y của mặt marker; tích có hướng X × Y cho ra trục Z dựng đứng."
            },
            {
              label: "Neo Cube 3D",
              desc: "Mặt đáy lập phương chiếu trực tiếp qua H, 4 đỉnh trên cao nhô ra theo trục pháp tuyến Z của marker."
            }
          ],
          steps: [
            "Chiếu 4 góc marker chuẩn [±1, ±1, 0] theo góc nghiêng Pitch, Roll xuống tọa độ ảnh 2D (uᵢ, vᵢ).",
            "Thiết lập hệ 8×8 phương trình DLT từ 4 cặp điểm để giải chính xác ma trận Homography H (3×3).",
            "Dùng trục pháp tuyến Z = (X × Y) tách từ H để nhô 4 đỉnh trên của khối lập phương 3D bám chặt mặt thẻ."
          ]
        },
        points: [
          "Ma trận Homography 3×3 có 8 bậc tự do (chuẩn hóa h₉ = 1), nên tối thiểu phải biết đúng 4 điểm không có 3 điểm nào thẳng hàng.",
          "Khác với phép biến đổi Affine giữ nguyên đường song song, Homography có hàng đáy (h₇, h₈, 1) làm hai cạnh đối của tấm thẻ hội tụ về điểm tụ phối cảnh.",
          "Khi tấm thẻ bị nghiêng quá gắt (gần 90°), định thức của H co lại và sai số góc Z tăng nhanh."
        ],
        quiz: {
          q: "Tại sao cần tối thiểu 4 cặp điểm tương ứng (không thẳng hàng) để tính được ma trận Planar Homography 3×3?",
          options: [
            "Vì H có 8 bậc tự do độc lập, và mỗi cặp điểm 2D cung cấp 2 phương trình (u và v)",
            "Vì không gian 3D có 4 chiều",
            "Vì ma trận 3×3 luôn có định thức bằng 4"
          ],
          answer: 0,
          explain: "Ma trận 3×3 có 9 phần tử nhưng bất biến theo tỉ lệ (chia cho h₉ = 1) nên còn 8 ẩn; mỗi điểm cho 2 ràng buộc → 4 × 2 = 8 phương trình."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">4-Point Planar Homography & AR Wireframe Cube</span>
              <div class="lab-controls">
                <button type="button" data-preset="flat">Nhìn thẳng (0°, 0°)</button>
                <button type="button" data-preset="tilt">Nghiêng chéo (35°, -24°)</button>
              </div>
            </div>
            <div class="split-2">
              <div class="svg-panel">
                <canvas width="330" height="250" style="width:100%;max-width:330px;"></canvas>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="slider-row">
                  <span>Nghiêng Pitch</span>
                  <input type="range" min="-55" max="55" step="1" value="35" data-ctrl="pitch">
                  <span class="mono" data-val="pitch">35°</span>
                </div>
                <div class="slider-row">
                  <span>Xoay Roll</span>
                  <input type="range" min="-55" max="55" step="1" value="-24" data-ctrl="roll">
                  <span class="mono" data-val="roll">-24°</span>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head">
                    <strong>Ma trận Homography H (3×3) giải từ 4 góc</strong>
                    <span class="badge badge-blue mono">8×8 DLT</span>
                  </div>
                  <div class="blend-box mono" style="font-size:0.75rem;" data-role="h-mat"></div>
                </div>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const pitchIn = box.querySelector('[data-ctrl="pitch"]');
          const rollIn = box.querySelector('[data-ctrl="roll"]');
          const hMatBox = box.querySelector('[data-role="h-mat"]');

          function computeHomography(srcPts, dstPts) {
            // 8x8 linear system: u = (h0*x + h1*y + h2) / (h6*x + h7*y + 1)
            const A = [];
            const b = [];
            for (let i = 0; i < 4; i++) {
              const x = srcPts[i][0], y = srcPts[i][1];
              const u = dstPts[i][0], v = dstPts[i][1];
              A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
              b.push(u);
              A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
              b.push(v);
            }
            const h = solveLinearSystem(A, b);
            return [
              [h[0], h[1], h[2]],
              [h[3], h[4], h[5]],
              [h[6], h[7], 1.0]
            ];
          }

          function applyH(H, x, y) {
            const w = H[2][0] * x + H[2][1] * y + H[2][2];
            return [
              (H[0][0] * x + H[0][1] * y + H[0][2]) / w,
              (H[1][0] * x + H[1][1] * y + H[1][2]) / w
            ];
          }

          function render() {
            const pal = themePalette(helpers.isDark());
            const pitch = (Number(pitchIn.value) * Math.PI) / 180;
            const roll = (Number(rollIn.value) * Math.PI) / 180;
            box.querySelector('[data-val="pitch"]').textContent = `${pitchIn.value}°`;
            box.querySelector('[data-val="roll"]').textContent = `${rollIn.value}°`;

            const W = canvas.width;
            const Hh = canvas.height;
            const cx = W / 2;
            const cy = Hh / 2 + 22;
            const f = 270;
            const camZ = 4.0;

            const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
            const cosR = Math.cos(roll), sinR = Math.sin(roll);

            // Project 3D point in marker frame (X, Y on plane, Z height upward)
            function projectMarker3D(X, Y, Z) {
              // Z up maps to negative camera Y before tilt
              const x0 = X;
              const y0 = Y;
              const z0 = -Z;
              // Rotate Pitch around X
              const y1 = y0 * cosP - z0 * sinP;
              const z1 = y0 * sinP + z0 * cosP;
              // Rotate Roll around Y
              const x2 = x0 * cosR + z1 * sinR;
              const z2 = -x0 * sinR + z1 * cosR + camZ;
              return [cx + (x2 * f) / z2, cy + (y1 * f) / z2, z2];
            }

            const canonical = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
            const dstCorners = canonical.map(([x, y]) => projectMarker3D(x, y, 0));

            // Solve true 3x3 Homography from canonical [-1,1]^2 -> dstCorners
            const Hmat = computeHomography(canonical, dstCorners);

            // Recover Pose columns (K^-1 * H) to prove AR anchoring from H
            const normCol = (c) => Math.hypot(c[0], c[1], c[2]) || 1;
            const c1 = [
              (Hmat[0][0] - cx * Hmat[2][0]) / f,
              (Hmat[1][0] - cy * Hmat[2][0]) / f,
              Hmat[2][0]
            ];
            const c2 = [
              (Hmat[0][1] - cx * Hmat[2][1]) / f,
              (Hmat[1][1] - cy * Hmat[2][1]) / f,
              Hmat[2][1]
            ];
            const tvec = [
              (Hmat[0][2] - cx * Hmat[2][2]) / f,
              (Hmat[1][2] - cy * Hmat[2][2]) / f,
              Hmat[2][2]
            ];
            const scale = (normCol(c1) + normCol(c2)) * 0.5;
            const r1 = c1.map((v) => v / scale);
            const r2 = c2.map((v) => v / scale);
            const t = tvec.map((v) => v / scale);
            // r3 = r1 x r2 (marker normal pointing out of plane toward camera)
            const r3 = [
              r1[1] * r2[2] - r1[2] * r2[1],
              r1[2] * r2[0] - r1[0] * r2[2],
              r1[0] * r2[1] - r1[1] * r2[0]
            ];

            function projectFromHomographyPose(X, Y, Z) {
              // Ensure normal points toward camera side
              const sign = r3[2] > 0 ? -1 : 1;
              const px = r1[0] * X + r2[0] * Y + sign * r3[0] * Z + t[0];
              const py = r1[1] * X + r2[1] * Y + sign * r3[1] * Z + t[1];
              const pz = r1[2] * X + r2[2] * Y + sign * r3[2] * Z + t[2];
              return [cx + (px * f) / pz, cy + (py * f) / pz];
            }

            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, W, Hh);

            // Draw warped 4x4 chessboard inside marker via Homography H
            for (let gy = 0; gy < 4; gy++) {
              for (let gx = 0; gx < 4; gx++) {
                const x0 = -1 + gx * 0.5, x1 = x0 + 0.5;
                const y0 = -1 + gy * 0.5, y1 = y0 + 0.5;
                const p0 = applyH(Hmat, x0, y0);
                const p1 = applyH(Hmat, x1, y0);
                const p2 = applyH(Hmat, x1, y1);
                const p3 = applyH(Hmat, x0, y1);
                ctx.beginPath();
                ctx.moveTo(p0[0], p0[1]);
                ctx.lineTo(p1[0], p1[1]);
                ctx.lineTo(p2[0], p2[1]);
                ctx.lineTo(p3[0], p3[1]);
                ctx.closePath();
                ctx.fillStyle = (gx + gy) % 2 === 0
                  ? (helpers.isDark() ? "#1e293b" : "#334155")
                  : (helpers.isDark() ? "#475569" : "#e2e8f0");
                ctx.fill();
              }
            }

            // Marker border & 4 corner badges
            ctx.strokeStyle = pal.warn;
            ctx.lineWidth = 2;
            ctx.beginPath();
            dstCorners.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
            ctx.closePath();
            ctx.stroke();

            dstCorners.forEach((p, idx) => {
              ctx.beginPath();
              ctx.arc(p[0], p[1], 4, 0, Math.PI * 2);
              ctx.fillStyle = pal.warn;
              ctx.fill();
              ctx.fillStyle = pal.text;
              ctx.font = "bold 10px ui-monospace, monospace";
              ctx.fillText(`C${idx}`, p[0] + 6, p[1] - 4);
            });

            // Project 3D AR cube (size 0.65 half-width, height 1.2) using decomposed H pose
            const s = 0.62;
            const hCube = 1.2;
            const basePts = [
              applyH(Hmat, -s, -s),
              applyH(Hmat, s, -s),
              applyH(Hmat, s, s),
              applyH(Hmat, -s, s)
            ];
            const topPts = [
              projectFromHomographyPose(-s, -s, hCube),
              projectFromHomographyPose(s, -s, hCube),
              projectFromHomographyPose(s, s, hCube),
              projectFromHomographyPose(-s, s, hCube)
            ];

            ctx.strokeStyle = pal.brand;
            ctx.lineWidth = 2.4;
            for (let i = 0; i < 4; i++) {
              const j = (i + 1) % 4;
              // Base
              ctx.beginPath(); ctx.moveTo(basePts[i][0], basePts[i][1]); ctx.lineTo(basePts[j][0], basePts[j][1]); ctx.stroke();
              // Pillars
              ctx.beginPath(); ctx.moveTo(basePts[i][0], basePts[i][1]); ctx.lineTo(topPts[i][0], topPts[i][1]); ctx.stroke();
              // Top
              ctx.beginPath(); ctx.moveTo(topPts[i][0], topPts[i][1]); ctx.lineTo(topPts[j][0], topPts[j][1]); ctx.stroke();
            }

            const fRow = (row) => `[ ${row.map((v) => helpers.fmtNum(v, 2).padStart(7, " ")).join(", ")} ]`;
            hMatBox.innerHTML =
              `<div>${fRow(Hmat[0])}</div>` +
              `<div>${fRow(Hmat[1])}</div>` +
              `<div>${fRow(Hmat[2])}</div>`;
          }

          box.querySelector('[data-preset="flat"]').addEventListener("click", () => {
            pitchIn.value = 0; rollIn.value = 0; render();
          });
          box.querySelector('[data-preset="tilt"]').addEventListener("click", () => {
            pitchIn.value = 35; rollIn.value = -24; render();
          });
          [pitchIn, rollIn].forEach((el) => el.addEventListener("input", render));
          helpers.onThemeChange(render);
          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Hợp nhất cảm biến — IMU Complementary Filter (Accel + Gyro)",
        problem:
          "Gia tốc kế (Accelerometer) bị rung nhiễu dữ dội khi tay rung, còn con quay hồi chuyển (Gyroscope) rất mượt nhưng lại bị trôi góc theo thời gian. Làm sao gộp cả hai để có góc nghiêng chính xác?",
        theory: {
          summary: "Bộ lọc bù kết hợp thông cao của Gyroscope và thông thấp của Accelerometer",
          formula: "θ_fused(t) = α · (θ_fused(t−1) + ω_gyro · dt) + (1 − α) · θ_accel(t)",
          cards: [
            {
              label: "Gyroscope (α)",
              desc: "Đo vận tốc góc ω mượt tức thì (high-pass), nhưng tích phân sai số nhỏ lâu ngày sẽ trôi (drift)."
            },
            {
              label: "Accelerometer (1−α)",
              desc: "Đo hướng trọng lực nên không bao giờ trôi dài hạn (low-pass), nhưng rất nhạy với rung động tức thời."
            },
            {
              label: "Trọng số α (0..1)",
              desc: "α ≈ 0.92–0.96 tin vào Gyro trong ngắn hạn để mượt, nhưng trích 4–8% Accel mỗi nhịp để kéo góc về đúng trọng lực."
            }
          ],
          steps: [
            "Tích phân góc tạm thời từ Gyroscope: θ_pred = θ_prev + ω_gyro · dt.",
            "Đo góc tức thời θ_accel từ gia tốc kế (chứa nhiễu rung cao tần).",
            "Trộn tuyến tính θ_fused = α·θ_pred + (1 − α)·θ_accel rồi đo sai số RMSE so với góc thật."
          ]
        },
        points: [
          "Đặt α = 1.00 đồng nghĩa dùng thuần Gyroscope: đường cong mượt hoàn hảo nhưng trôi lệch dần theo thời gian (Drift).",
          "Đặt α = 0.00 đồng nghĩa dùng thuần Accelerometer: không trôi dài hạn nhưng giật rung dữ dội theo từng chuyển động tay.",
          "Với α quanh 0.94, Complementary Filter triệt tiêu cả nhiễu cao tần của Accel lẫn độ trôi tích lũy của Gyro chỉ bằng 2 phép nhân."
        ],
        quiz: {
          q: "Nếu bạn tăng hệ số α lên quá sát 1.00 (ví dụ α = 0.999) trong bộ lọc bù θ = α·(θ + ω·dt) + (1−α)·θ_accel, nhược điểm nào sẽ lộ rõ nhất?",
          options: [
            "Góc ước lượng sẽ bị trôi lệch dần theo sai số bias của Gyroscope vì phần bù từ Accelerometer quá yếu",
            "Góc ước lượng sẽ bị rung giật dữ dội theo gia tốc kế",
            "Cảm biến sẽ ngừng cập nhật góc quay"
          ],
          answer: 0,
          explain: "Khi α gần 1, (1−α) gần 0 khiến lực kéo chỉnh từ gia tốc kế quá nhỏ, không kịp bù lại sai số trôi tích phân của con quay hồi chuyển."
        },
        mount(box, helpers) {
          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">IMU Complementary Filter (6 Seconds, dt = 0.05s)</span>
              <div class="lab-controls">
                <span class="badge badge-brand mono" data-role="rmse-badge">Fused RMSE: 0.0°</span>
              </div>
            </div>
            <div class="svg-panel">
              <canvas width="520" height="215" style="width:100%;max-width:560px;"></canvas>
            </div>
            <div class="split-2">
              <div style="display:flex;flex-direction:column;gap:0.5rem;">
                <div class="slider-row">
                  <span>Trọng số α (Gyro)</span>
                  <input type="range" min="0" max="1" step="0.02" value="0.92" data-ctrl="alpha">
                  <span class="mono" data-val="alpha">0.92</span>
                </div>
                <div class="slider-row">
                  <span>Nhiễu Accel</span>
                  <input type="range" min="0" max="24" step="1" value="12" data-ctrl="noise">
                  <span class="mono" data-val="noise">±12°</span>
                </div>
                <div class="slider-row">
                  <span>Trôi Gyro (°/s)</span>
                  <input type="range" min="0" max="6" step="0.5" value="3.0" data-ctrl="drift">
                  <span class="mono" data-val="drift">3.0°/s</span>
                </div>
              </div>
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Sai số so với góc thật</strong>
                  <span class="badge badge-blue mono">120 mẫu</span>
                </div>
                <div class="blend-box mono" data-role="stats"></div>
              </div>
            </div>
          `;

          const canvas = box.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const alphaIn = box.querySelector('[data-ctrl="alpha"]');
          const noiseIn = box.querySelector('[data-ctrl="noise"]');
          const driftIn = box.querySelector('[data-ctrl="drift"]');
          const rmseBadge = box.querySelector('[data-role="rmse-badge"]');
          const statsBox = box.querySelector('[data-role="stats"]');

          function render() {
            const pal = themePalette(helpers.isDark());
            const alpha = Number(alphaIn.value);
            const noiseAmp = Number(noiseIn.value);
            const driftRate = Number(driftIn.value);

            box.querySelector('[data-val="alpha"]').textContent = helpers.fmtNum(alpha, 2);
            box.querySelector('[data-val="noise"]').textContent = `±${noiseAmp}°`;
            box.querySelector('[data-val="drift"]').textContent = `${helpers.fmtNum(driftRate, 1)}°/s`;

            const N = 120;
            const dt = 0.05;
            const trueArr = [];
            const accelArr = [];
            const gyroArr = [];
            const fusedArr = [];

            let gyroAngle = 0;
            let fusedAngle = 0;
            let errAccel2 = 0, errGyro2 = 0, errFused2 = 0;

            for (let i = 0; i < N; i++) {
              const t = i * dt;
              const trueAngle = 28 * Math.sin(t * 1.15) + (t > 2.2 ? 15 : 0);
              const prevTrue = i === 0 ? trueAngle : trueArr[i - 1];
              const trueRate = i === 0 ? 0 : (trueAngle - prevTrue) / dt;

              // Deterministic high-frequency sensor jitter
              const jitter =
                noiseAmp *
                (0.58 * Math.sin(i * 1.93) + 0.42 * Math.cos(i * 3.41));
              const accelMeas = trueAngle + jitter;
              const gyroRateMeas = trueRate + driftRate;

              if (i === 0) {
                gyroAngle = trueAngle;
                fusedAngle = trueAngle;
              } else {
                gyroAngle = gyroAngle + gyroRateMeas * dt;
                fusedAngle = alpha * (fusedAngle + gyroRateMeas * dt) + (1 - alpha) * accelMeas;
              }

              trueArr.push(trueAngle);
              accelArr.push(accelMeas);
              gyroArr.push(gyroAngle);
              fusedArr.push(fusedAngle);

              errAccel2 += (accelMeas - trueAngle) ** 2;
              errGyro2 += (gyroAngle - trueAngle) ** 2;
              errFused2 += (fusedAngle - trueAngle) ** 2;
            }

            const W = canvas.width;
            const H = canvas.height;
            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, W, H);

            const padL = 40, padR = 14, padT = 22, padB = 22;
            const plotW = W - padL - padR;
            const plotH = H - padT - padB;
            const minDeg = -45, maxDeg = 70;
            const mapX = (i) => padL + (i / (N - 1)) * plotW;
            const mapY = (d) => padT + plotH - ((Math.max(minDeg, Math.min(maxDeg, d)) - minDeg) / (maxDeg - minDeg)) * plotH;

            ctx.strokeStyle = pal.grid;
            ctx.lineWidth = 1;
            for (const deg of [-30, 0, 30, 60]) {
              const yy = mapY(deg);
              ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(W - padR, yy); ctx.stroke();
              ctx.fillStyle = pal.muted;
              ctx.font = "10px ui-monospace, monospace";
              ctx.fillText(`${deg}°`, 6, yy + 3);
            }

            const drawLine = (arr, color, width, dash) => {
              ctx.strokeStyle = color;
              ctx.lineWidth = width;
              ctx.setLineDash(dash || []);
              ctx.beginPath();
              for (let i = 0; i < N; i++) {
                const x = mapX(i), y = mapY(arr[i]);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.stroke();
              ctx.setLineDash([]);
            };

            drawLine(accelArr, helpers.isDark() ? "rgba(96,165,250,0.45)" : "rgba(29,78,216,0.35)", 1.2);
            drawLine(gyroArr, pal.danger, 1.7, [5, 4]);
            drawLine(trueArr, pal.muted, 1.8, [3, 3]);
            drawLine(fusedArr, pal.brand, 2.5);

            ctx.font = "11px ui-monospace, monospace";
            ctx.fillStyle = pal.muted; ctx.fillText("┅ Góc thật", padL + 4, 13);
            ctx.fillStyle = pal.blue; ctx.fillText("━ Accel (Nhiễu)", padL + 84, 13);
            ctx.fillStyle = pal.danger; ctx.fillText("┅ Gyro (Trôi)", padL + 206, 13);
            ctx.fillStyle = pal.brand; ctx.fillText("━━ Fused", padL + 318, 13);

            const rmseAccel = Math.sqrt(errAccel2 / N);
            const rmseGyro = Math.sqrt(errGyro2 / N);
            const rmseFused = Math.sqrt(errFused2 / N);
            const finalDrift = Math.abs(fusedArr[N - 1] - trueArr[N - 1]);

            rmseBadge.textContent = `Fused RMSE: ${helpers.fmtNum(rmseFused, 2)}°`;
            rmseBadge.className = rmseFused < Math.min(rmseAccel, rmseGyro)
              ? "badge badge-brand mono"
              : "badge badge-warn mono";

            statsBox.innerHTML =
              `<div>Accel RMSE: <strong>${helpers.fmtNum(rmseAccel, 2)}°</strong> (nhiễu cao tần)</div>` +
              `<div>Gyro RMSE: <strong>${helpers.fmtNum(rmseGyro, 2)}°</strong> (trôi ở cuối: ${helpers.fmtNum(Math.abs(gyroArr[N - 1] - trueArr[N - 1]), 1)}°)</div>` +
              `<div>Complementary RMSE: <strong style="color:var(--brand);">${helpers.fmtNum(rmseFused, 2)}°</strong> (lệch cuối: ${helpers.fmtNum(finalDrift, 1)}°)</div>`;
          }

          [alphaIn, noiseIn, driftIn].forEach((el) => el.addEventListener("input", render));
          helpers.onThemeChange(render);
          render();
        }
      }
    ]
  };
})();
