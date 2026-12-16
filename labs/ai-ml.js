window.BYOX_LABS = window.BYOX_LABS || {};

/* ============================================================================
 * 1. NEURAL NETWORK
 * ==========================================================================*/
window.BYOX_LABS["neural-network"] = {
  summary:
    "Từ một Perceptron đơn lẻ kết hợp hàm kích hoạt phi tuyến (Bước 1), mạng neural dùng đồ thị tính toán và Chain Rule để lan truyền ngược sai số về từng trọng số (Bước 2), rồi trượt xuống đáy thung lũng hàm mất mát bằng SGD, Momentum và AdamW (Bước 3).",
  chapters: [
    /* ------------------------------------------------------------------
     * BƯỚC 1: Perceptron & Activation Functions
     * ------------------------------------------------------------------*/
    {
      id: "step-1",
      num: 1,
      title: "Perceptron & Hàm kích hoạt — Ranh giới tuyến tính và điểm mù XOR",
      problem:
        "Một neuron đơn lẻ tính tổng có trọng số z = w₁·x₁ + w₂·x₂ + b chỉ vẽ được đúng một đường thẳng trên mặt phẳng 2D. Vậy khi gặp dữ liệu chéo nhau như cổng XOR, tại sao kéo w₁, w₂, b kiểu gì cũng không tách đúng cả 4 điểm?",
      theory: {
        summary: "Tổng tuyến tính z, ranh giới quyết định w₁x₁ + w₂x₂ + b = 0 và 4 hàm kích hoạt",
        formula: "z = w₁·x₁ + w₂·x₂ + b  →  a = f(z)  |  Đường biên: w₁·x₁ + w₂·x₂ + b = 0",
        cards: [
          {
            label: "Linear & ReLU",
            desc: "Linear f(z)=z giữ nguyên giá trị; ReLU f(z)=max(0,z) giữ nửa dương và chặn nửa âm về 0 để tạo tính phi tuyến khi ghép nhiều lớp."
          },
          {
            label: "Sigmoid & Tanh",
            desc: "Sigmoid σ(z)=1/(1+e⁻ᶻ) nén z về (0,1) như xác suất (ngưỡng 0.5); Tanh(z) nén đối xứng về (−1,1) quanh gốc 0."
          },
          {
            label: "Giới hạn 1 lớp (XOR)",
            desc: "1 Perceptron chỉ cắt mặt phẳng bằng 1 đường thẳng. AND, OR, NAND phân tách tuyến tính được; XOR đặt (0,0),(1,1)=0 đối chéo (0,1),(1,0)=1 nên bất khả thi với 1 lớp."
          }
        ],
        steps: [
          "1. Tính tiền kích hoạt z = w₁·x₁ + w₂·x₂ + b cho từng hàng (0,0), (0,1), (1,0), (1,1).",
          "2. Đưa z qua hàm kích hoạt đang chọn để thu được a = f(z).",
          "3. Phân loại nhãn dự đoán ŷ: với Sigmoid là a ≥ 0.5, với ReLU là a > 0, còn Linear/Tanh là a ≥ 0 — rồi đối chiếu ŷ với Target của cổng logic."
        ]
      },
      points: [
        "Đổi w₁, w₂ làm xoay độ nghiêng pháp tuyến của đường thẳng biên; đổi b làm tịnh tiến đường thẳng ra xa hoặc lại gần gốc tọa độ.",
        "Hàm kích hoạt biến đổi đầu ra a = f(z) để tạo độ cong/gấp khúc khi xếp chồng nhiều tầng, nhưng riêng 1 neuron thì đường biên ŷ vẫn là đường thẳng z = 0.",
        "Với XOR, mọi đường thẳng đều nhận tối đa 3/4 điểm đúng — chứng minh toán học cho sự ra đời của Multi-Layer Perceptron (MLP)."
      ],
      quiz: {
        q: "Vì sao một Perceptron đơn lẻ (1 lớp) giải được AND, OR, NAND nhưng luôn thất bại với XOR?",
        options: [
          "Vì hàm Sigmoid bị bão hòa tại z = 0 nên không tính được đạo hàm.",
          "Vì 1 đường thẳng w₁·x₁ + w₂·x₂ + b = 0 chỉ chia mặt phẳng thành 2 nửa, không thể tách 2 cặp điểm đối chéo.",
          "Vì cổng XOR yêu cầu đầu vào là số thực âm thay vì nhị phân 0 và 1."
        ],
        answer: 1,
        explain:
          "Trong hình vuông đơn vị, hai cặp (0,0)-(1,1) và (0,1)-(1,0) nằm chéo nhau; bất kỳ đường thẳng nào tách (0,1) và (1,0) về một phía đều buộc phải chứa ít nhất một điểm trong cặp còn lại."
      },
      mount(box, helpers) {
        const PRESETS = {
          AND: { targets: [0, 0, 0, 1], w1: 1.2, w2: 1.2, b: -1.8 },
          OR: { targets: [0, 1, 1, 1], w1: 1.2, w2: 1.2, b: -0.6 },
          NAND: { targets: [1, 1, 1, 0], w1: -1.2, w2: -1.2, b: 1.8 },
          XOR: { targets: [0, 1, 1, 0], w1: 1.2, w2: 1.2, b: -0.6 }
        };
        const ROWS = [
          [0, 0],
          [0, 1],
          [1, 0],
          [1, 1]
        ];
        const ACTS = {
          Linear: { fn: (z) => z, pred: (a) => (a >= 0 ? 1 : 0), rule: "ŷ = 1 khi a ≥ 0" },
          ReLU: { fn: (z) => Math.max(0, z), pred: (a) => (a > 0 ? 1 : 0), rule: "ŷ = 1 khi a > 0" },
          Sigmoid: { fn: (z) => 1 / (1 + Math.exp(-z)), pred: (a) => (a >= 0.5 ? 1 : 0), rule: "ŷ = 1 khi a ≥ 0.5" },
          Tanh: { fn: (z) => Math.tanh(z), pred: (a) => (a >= 0 ? 1 : 0), rule: "ŷ = 1 khi a ≥ 0" }
        };

        let gate = "AND";
        let actName = "Sigmoid";
        let w1 = PRESETS.AND.w1;
        let w2 = PRESETS.AND.w2;
        let b = PRESETS.AND.b;

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Mô phỏng Perceptron 2D &amp; Bảng chân trị</span>
            <div class="lab-controls" data-role="gate-btns">
              <button type="button" class="btn-chip" data-gate="AND" aria-pressed="true">AND</button>
              <button type="button" class="btn-chip" data-gate="OR" aria-pressed="false">OR</button>
              <button type="button" class="btn-chip" data-gate="NAND" aria-pressed="false">NAND</button>
              <button type="button" class="btn-chip" data-gate="XOR" aria-pressed="false">XOR</button>
            </div>
          </div>

          <div class="lab-controls" style="justify-content:space-between;">
            <div class="lab-controls" data-role="act-btns">
              <span style="font-size:0.8rem;color:var(--muted);font-weight:600;">Hàm f(z):</span>
              <button type="button" class="btn-chip" data-act="Linear" aria-pressed="false">Linear</button>
              <button type="button" class="btn-chip" data-act="ReLU" aria-pressed="false">ReLU</button>
              <button type="button" class="btn-chip" data-act="Sigmoid" aria-pressed="true">Sigmoid</button>
              <button type="button" class="btn-chip" data-act="Tanh" aria-pressed="false">Tanh</button>
            </div>
            <span class="badge mono" data-role="acc-badge">4 / 4 Đúng</span>
          </div>

          <div class="split-2">
            <div class="svg-panel">
              <canvas width="360" height="320" class="grid-canvas" data-role="canvas"></canvas>
              <p class="mono" style="margin:0.45rem 0 0;font-size:0.75rem;color:var(--muted);text-align:center;" data-role="line-eq"></p>
            </div>
            <div style="display:flex;flex-direction:column;gap:0.65rem;">
              <div class="slider-row">
                <label>Trọng số w₁</label>
                <input type="range" min="-3" max="3" step="0.1" value="${w1}" data-slider="w1">
                <span class="mono" data-val="w1">${w1.toFixed(1)}</span>
              </div>
              <div class="slider-row">
                <label>Trọng số w₂</label>
                <input type="range" min="-3" max="3" step="0.1" value="${w2}" data-slider="w2">
                <span class="mono" data-val="w2">${w2.toFixed(1)}</span>
              </div>
              <div class="slider-row">
                <label>Độ lệch bias b</label>
                <input type="range" min="-3" max="3" step="0.1" value="${b}" data-slider="b">
                <span class="mono" data-val="b">${b.toFixed(1)}</span>
              </div>

              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Bảng tính trực tiếp 4 điểm</strong>
                  <span class="mono" style="color:var(--muted);" data-role="rule-txt"></span>
                </div>
                <table class="calc-table">
                  <thead>
                    <tr>
                      <th>(x₁, x₂)</th>
                      <th>z = w₁x₁+w₂x₂+b</th>
                      <th>a = f(z)</th>
                      <th>ŷ vs y</th>
                    </tr>
                  </thead>
                  <tbody data-role="tbody"></tbody>
                </table>
              </div>
            </div>
          </div>
        `;

        const canvas = box.querySelector('[data-role="canvas"]');
        const ctx = canvas.getContext("2d");
        const tbody = box.querySelector('[data-role="tbody"]');
        const accBadge = box.querySelector('[data-role="acc-badge"]');
        const lineEq = box.querySelector('[data-role="line-eq"]');
        const ruleTxt = box.querySelector('[data-role="rule-txt"]');
        const slW1 = box.querySelector('[data-slider="w1"]');
        const slW2 = box.querySelector('[data-slider="w2"]');
        const slB = box.querySelector('[data-slider="b"]');
        const valW1 = box.querySelector('[data-val="w1"]');
        const valW2 = box.querySelector('[data-val="w2"]');
        const valB = box.querySelector('[data-val="b"]');

        function mapIntensity(a) {
          if (actName === "Sigmoid") return Math.max(0, Math.min(1, a));
          if (actName === "Tanh") return Math.max(0, Math.min(1, (a + 1) / 2));
          if (actName === "ReLU") return Math.max(0, Math.min(1, a / 3));
          return Math.max(0, Math.min(1, 0.5 + a / 6));
        }

        function render() {
          const dark = helpers.isDark();
          const act = ACTS[actName];
          const targets = PRESETS[gate].targets;

          valW1.textContent = w1.toFixed(1);
          valW2.textContent = w2.toFixed(1);
          valB.textContent = b.toFixed(1);
          ruleTxt.textContent = act.rule;
          lineEq.textContent = `Biên: (${w1.toFixed(1)})·x₁ + (${w2.toFixed(1)})·x₂ + (${b.toFixed(1)}) = 0`;

          // Draw 2D decision field
          const W = canvas.width;
          const H = canvas.height;
          const pad = 34;
          const minC = -0.5;
          const maxC = 1.5;
          const toPxX = (x) => pad + ((x - minC) / (maxC - minC)) * (W - pad * 2);
          const toPxY = (y) => H - pad - ((y - minC) / (maxC - minC)) * (H - pad * 2);

          ctx.clearRect(0, 0, W, H);
          ctx.fillStyle = dark ? "#0f1722" : "#f8fafc";
          ctx.fillRect(0, 0, W, H);

          // Heatmap inside plot area
          const cols = 42;
          const rows = 38;
          const plotW = W - pad * 2;
          const plotH = H - pad * 2;
          const cw = plotW / cols;
          const ch = plotH / rows;
          for (let r = 0; r < rows; r++) {
            const x2 = maxC - ((r + 0.5) / rows) * (maxC - minC);
            for (let c = 0; c < cols; c++) {
              const x1 = minC + ((c + 0.5) / cols) * (maxC - minC);
              const z = w1 * x1 + w2 * x2 + b;
              const a = act.fn(z);
              const t = mapIntensity(a);
              const isPos = act.pred(a) === 1;
              if (isPos) {
                const alpha = 0.08 + 0.24 * Math.abs(t - 0.5) * 2;
                ctx.fillStyle = dark ? `rgba(52, 211, 153, ${alpha.toFixed(3)})` : `rgba(4, 120, 87, ${alpha.toFixed(3)})`;
              } else {
                const alpha = 0.07 + 0.20 * Math.abs(0.5 - t) * 2;
                ctx.fillStyle = dark ? `rgba(248, 113, 113, ${alpha.toFixed(3)})` : `rgba(185, 28, 28, ${alpha.toFixed(3)})`;
              }
              ctx.fillRect(pad + c * cw, pad + r * ch, cw + 0.6, ch + 0.6);
            }
          }

          // Grid & axes
          ctx.strokeStyle = dark ? "rgba(148,163,184,0.22)" : "rgba(71,85,105,0.20)";
          ctx.lineWidth = 1;
          for (const tick of [0, 0.5, 1]) {
            const px = toPxX(tick);
            const py = toPxY(tick);
            ctx.beginPath();
            ctx.moveTo(px, pad);
            ctx.lineTo(px, H - pad);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(pad, py);
            ctx.lineTo(W - pad, py);
            ctx.stroke();
          }
          ctx.strokeStyle = dark ? "#475569" : "#94a3b8";
          ctx.strokeRect(pad, pad, plotW, plotH);

          // Axis labels
          ctx.fillStyle = dark ? "#94a3b8" : "#475569";
          ctx.font = "11px ui-monospace, monospace";
          ctx.textAlign = "center";
          ctx.fillText("0", toPxX(0), H - pad + 14);
          ctx.fillText("1", toPxX(1), H - pad + 14);
          ctx.fillText("x₁", W - pad + 14, toPxY(0) + 4);
          ctx.textAlign = "right";
          ctx.fillText("0", pad - 6, toPxY(0) + 4);
          ctx.fillText("1", pad - 6, toPxY(1) + 4);
          ctx.fillText("x₂", pad - 6, pad - 6);

          // Decision boundary line w1*x1 + w2*x2 + b = 0
          ctx.save();
          ctx.beginPath();
          ctx.rect(pad, pad, plotW, plotH);
          ctx.clip();
          ctx.strokeStyle = dark ? "#60a5fa" : "#1d4ed8";
          ctx.lineWidth = 2.5;
          if (Math.abs(w2) > 1e-4) {
            const yA = -(w1 * minC + b) / w2;
            const yB = -(w1 * maxC + b) / w2;
            ctx.beginPath();
            ctx.moveTo(toPxX(minC), toPxY(yA));
            ctx.lineTo(toPxX(maxC), toPxY(yB));
            ctx.stroke();
          } else if (Math.abs(w1) > 1e-4) {
            const xConst = -b / w1;
            ctx.beginPath();
            ctx.moveTo(toPxX(xConst), toPxY(minC));
            ctx.lineTo(toPxX(xConst), toPxY(maxC));
            ctx.stroke();
          }
          ctx.restore();

          // Truth table evaluation + plot 4 points
          let right = 0;
          let html = "";
          ROWS.forEach(([x1, x2], idx) => {
            const target = targets[idx];
            const z = w1 * x1 + w2 * x2 + b;
            const a = act.fn(z);
            const pred = act.pred(a);
            const ok = pred === target;
            if (ok) right++;

            const px = toPxX(x1);
            const py = toPxY(x2);

            // Outer correctness ring
            ctx.beginPath();
            ctx.arc(px, py, 14, 0, Math.PI * 2);
            ctx.strokeStyle = ok ? (dark ? "#34d399" : "#047857") : (dark ? "#fbbf24" : "#b45309");
            ctx.lineWidth = ok ? 2.5 : 2.5;
            if (!ok) ctx.setLineDash([4, 3]);
            else ctx.setLineDash([]);
            ctx.stroke();
            ctx.setLineDash([]);

            // Inner circle by Target
            ctx.beginPath();
            ctx.arc(px, py, 9.5, 0, Math.PI * 2);
            ctx.fillStyle = target === 1 ? (dark ? "#34d399" : "#047857") : (dark ? "#f87171" : "#b91c1c");
            ctx.fill();

            ctx.fillStyle = dark ? "#0b1117" : "#ffffff";
            ctx.font = "bold 11px ui-monospace, monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(target), px, py + 0.5);

            ctx.fillStyle = dark ? "#e6edf3" : "#0f172a";
            ctx.font = "11px ui-monospace, monospace";
            ctx.textBaseline = "alphabetic";
            ctx.fillText(`(${x1},${x2})`, px, py - 18);

            html += `
              <tr class="${ok ? "is-top" : ""}">
                <td class="mono">(${x1}, ${x2})</td>
                <td class="mono">${z.toFixed(2)}</td>
                <td class="mono">${a.toFixed(3)}</td>
                <td class="mono" style="color:${ok ? "var(--brand)" : "var(--danger)"};font-weight:700;">
                  ${pred} vs ${target} ${ok ? "✓" : "✗"}
                </td>
              </tr>
            `;
          });
          tbody.innerHTML = html;

          if (gate === "XOR" && right < 4) {
            accBadge.className = "badge badge-warn mono";
            accBadge.textContent = `${right} / 4 Đúng · XOR không tách tuyến tính được!`;
          } else if (right === 4) {
            accBadge.className = "badge badge-brand mono";
            accBadge.textContent = `4 / 4 Đúng ✓`;
          } else {
            accBadge.className = "badge badge-danger mono";
            accBadge.textContent = `${right} / 4 Đúng`;
          }
        }

        box.querySelectorAll("[data-gate]").forEach((btn) => {
          btn.addEventListener("click", () => {
            gate = btn.dataset.gate;
            box.querySelectorAll("[data-gate]").forEach((b) =>
              b.setAttribute("aria-pressed", String(b === btn))
            );
            const p = PRESETS[gate];
            w1 = p.w1;
            w2 = p.w2;
            b = p.b;
            slW1.value = w1;
            slW2.value = w2;
            slB.value = b;
            render();
          });
        });

        box.querySelectorAll("[data-act]").forEach((btn) => {
          btn.addEventListener("click", () => {
            actName = btn.dataset.act;
            box.querySelectorAll("[data-act]").forEach((b) =>
              b.setAttribute("aria-pressed", String(b === btn))
            );
            render();
          });
        });

        slW1.addEventListener("input", () => { w1 = parseFloat(slW1.value); render(); });
        slW2.addEventListener("input", () => { w2 = parseFloat(slW2.value); render(); });
        slB.addEventListener("input", () => { b = parseFloat(slB.value); render(); });

        helpers.onThemeChange(render);
        render();
      }
    },

    /* ------------------------------------------------------------------
     * BƯỚC 2: Backpropagation & Chain Rule
     * ------------------------------------------------------------------*/
    {
      id: "step-2",
      num: 2,
      title: "Lan truyền ngược & Chain Rule — Gán trách nhiệm sai số",
      problem:
        "Khi dự đoán ŷ lệch khỏi nhãn thật y, làm sao mạng tính chính xác độ nhạy ∂L/∂w₁ cho trọng số nằm sâu bên trong mà không phải chạy thử từng phép nhiễu loạn?",
      theory: {
        summary: "Đồ thị tính toán 3 nút: Forward Pass từ trái sang phải, Backward Pass nhân ngược",
        formula: "∂L/∂w₁ = (∂L/∂ŷ) · (∂ŷ/∂h) · (∂h/∂w₁) = (ŷ − y) · w₂ · x",
        cards: [
          {
            label: "Forward Pass",
            desc: "Tính giá trị trung gian h = x·w₁, đầu ra ŷ = h·w₂ và hàm mất mát L = ½·(ŷ − y)²."
          },
          {
            label: "Backward Pass",
            desc: "Bắt đầu từ ∂L/∂ŷ = ŷ − y, lan truyền ngược qua nút nhân h·w₂ để tách ra ∂L/∂w₂ = (∂L/∂ŷ)·h và ∂L/∂h = (∂L/∂ŷ)·w₂."
          },
          {
            label: "Cập nhật trọng số",
            desc: "Trừ theo hướng ngược gradient: w₁' = w₁ − lr·(∂L/∂w₁) và w₂' = w₂ − lr·(∂L/∂w₂) để kéo L giảm xuống."
          }
        ],
        steps: [
          "1. Nhấn Forward: tính và khóa các giá trị h, ŷ, L trên đồ thị tính toán.",
          "2. Nhấn Backward: tính lần lượt từng đạo hàm cục bộ ∂L/∂ŷ, ∂L/∂w₂, ∂L/∂h, ∂L/∂w₁ theo Quy tắc Dây chuyền.",
          "3. Nhấn Update Weights: áp dụng bước nhảy học lr để cập nhật w₁ → w₁' và w₂ → w₂', rồi kiểm tra Loss mới giảm rõ rệt."
        ]
      },
      points: [
        "Lan truyền ngược chỉ dùng lại các giá trị đã tính ở lượt Forward (h, x, ŷ) nên độ phức tạp bằng đúng 1 lượt đi xuôi.",
        "Độ lớn ∂L/∂w₁ tỉ lệ thuận với cả sai số (ŷ − y), đầu vào x và trọng số phía sau w₂ — nếu w₂ = 0 thì gradient về w₁ bị triệt tiêu.",
        "Tốc độ học lr quá lớn có thể làm w' nhảy vọt qua điểm cực tiểu và khiến Loss tăng ngược lại."
      ],
      quiz: {
        q: "Trong chuỗi x → [w₁] → h → [w₂] → ŷ → L = ½(ŷ − y)², biểu thức nào tính đúng gradient ∂L/∂w₁?",
        options: [
          "(ŷ − y) · w₂ · x",
          "(ŷ − y) · h · x",
          "0.5 · (ŷ − y)² · w₁"
        ],
        answer: 0,
        explain:
          "Theo Chain Rule: ∂L/∂ŷ = ŷ − y, ∂ŷ/∂h = w₂, và ∂h/∂w₁ = x. Nhân ba thành phần ta được (ŷ − y) · w₂ · x."
      },
      mount(box) {
        const DEFAULTS = { x: 2.0, w1: 0.5, w2: 1.5, y: 4.0, lr: 0.08 };
        let state = { ...DEFAULTS, phase: "forward", stepNum: 0, logs: [] };

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Đồ thị tính toán 3 nút &amp; Chain Rule</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-step="forward" aria-pressed="true">1. Forward</button>
              <button type="button" class="btn-chip" data-step="backward" aria-pressed="false">2. Backward</button>
              <button type="button" class="btn-primary" data-action="update">3. Update Weights</button>
              <button type="button" data-action="reset">Reset</button>
            </div>
          </div>

          <div class="svg-panel" data-role="svg-wrap"></div>

          <div class="split-2">
            <div style="display:flex;flex-direction:column;gap:0.5rem;">
              <div class="slider-row">
                <label>Đầu vào x</label>
                <input type="range" min="-3" max="3" step="0.1" value="${state.x}" data-in="x">
                <span class="mono" data-out="x"></span>
              </div>
              <div class="slider-row">
                <label>Trọng số w₁</label>
                <input type="range" min="-3" max="3" step="0.1" value="${state.w1}" data-in="w1">
                <span class="mono" data-out="w1"></span>
              </div>
              <div class="slider-row">
                <label>Trọng số w₂</label>
                <input type="range" min="-3" max="3" step="0.1" value="${state.w2}" data-in="w2">
                <span class="mono" data-out="w2"></span>
              </div>
              <div class="slider-row">
                <label>Nhãn thật y</label>
                <input type="range" min="-5" max="5" step="0.1" value="${state.y}" data-in="y">
                <span class="mono" data-out="y"></span>
              </div>
              <div class="slider-row">
                <label>Learning rate lr</label>
                <input type="range" min="0.01" max="0.30" step="0.01" value="${state.lr}" data-in="lr">
                <span class="mono" data-out="lr"></span>
              </div>
            </div>

            <div class="calc-wrap">
              <div class="calc-head">
                <strong>Chi tiết Forward &amp; Local Gradients</strong>
                <span class="badge badge-blue mono" data-role="phase-badge">Forward</span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr>
                    <th>Đại lượng</th>
                    <th>Công thức</th>
                    <th>Giá trị</th>
                  </tr>
                </thead>
                <tbody data-role="calc-body"></tbody>
              </table>
              <div class="blend-box mono" data-role="update-preview"></div>
            </div>
          </div>

          <div class="log-box" data-role="log-box">Sẵn sàng — nhấn Forward → Backward → Update Weights để quan sát trọng số tự hiệu chỉnh.</div>
        `;

        const svgWrap = box.querySelector('[data-role="svg-wrap"]');
        const calcBody = box.querySelector('[data-role="calc-body"]');
        const updatePreview = box.querySelector('[data-role="update-preview"]');
        const phaseBadge = box.querySelector('[data-role="phase-badge"]');
        const logBox = box.querySelector('[data-role="log-box"]');

        const inputs = {
          x: box.querySelector('[data-in="x"]'),
          w1: box.querySelector('[data-in="w1"]'),
          w2: box.querySelector('[data-in="w2"]'),
          y: box.querySelector('[data-in="y"]'),
          lr: box.querySelector('[data-in="lr"]')
        };
        const outs = {
          x: box.querySelector('[data-out="x"]'),
          w1: box.querySelector('[data-out="w1"]'),
          w2: box.querySelector('[data-out="w2"]'),
          y: box.querySelector('[data-out="y"]'),
          lr: box.querySelector('[data-out="lr"]')
        };

        function compute() {
          const { x, w1, w2, y, lr } = state;
          const h = x * w1;
          const yHat = h * w2;
          const diff = yHat - y;
          const loss = 0.5 * diff * diff;
          const dL_dyHat = diff;
          const dL_dw2 = dL_dyHat * h;
          const dL_dh = dL_dyHat * w2;
          const dL_dw1 = dL_dh * x;
          const w1Next = w1 - lr * dL_dw1;
          const w2Next = w2 - lr * dL_dw2;
          const lossNext = 0.5 * Math.pow(x * w1Next * w2Next - y, 2);
          return { h, yHat, diff, loss, dL_dyHat, dL_dw2, dL_dh, dL_dw1, w1Next, w2Next, lossNext };
        }

        function render() {
          const m = compute();
          outs.x.textContent = state.x.toFixed(2);
          outs.w1.textContent = state.w1.toFixed(3);
          outs.w2.textContent = state.w2.toFixed(3);
          outs.y.textContent = state.y.toFixed(2);
          outs.lr.textContent = state.lr.toFixed(2);

          inputs.w1.value = Math.max(-3, Math.min(3, state.w1));
          inputs.w2.value = Math.max(-3, Math.min(3, state.w2));

          const showFwd = true;
          const showBwd = state.phase === "backward" || state.phase === "updated";
          const fwdStroke = showFwd ? "var(--blue)" : "var(--border)";
          const bwdStroke = showBwd ? "var(--danger)" : "var(--border)";
          const bwdOpacity = showBwd ? "1" : "0.28";

          phaseBadge.textContent =
            state.phase === "forward"
              ? "Bước 1: Forward"
              : state.phase === "backward"
              ? "Bước 2: Backward"
              : `Bước 3: Đã cập nhật (#${state.stepNum})`;
          phaseBadge.className =
            state.phase === "backward"
              ? "badge badge-danger mono"
              : state.phase === "updated"
              ? "badge badge-brand mono"
              : "badge badge-blue mono";

          box.querySelectorAll("[data-step]").forEach((b) => {
            b.setAttribute("aria-pressed", String(b.dataset.step === state.phase));
          });

          svgWrap.innerHTML = `
            <svg viewBox="0 0 720 215" width="720" height="215" role="img" aria-label="Đồ thị tính toán 3 nút">
              <defs>
                <marker id="arr-fwd-${box.id}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,1 L7,4 L0,7 Z" fill="${fwdStroke}" />
                </marker>
                <marker id="arr-bwd-${box.id}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,1 L7,4 L0,7 Z" fill="${bwdStroke}" />
                </marker>
              </defs>

              <!-- Forward arrows -->
              <line x1="112" y1="76" x2="228" y2="76" stroke="${fwdStroke}" stroke-width="2.4" marker-end="url(#arr-fwd-${box.id})" />
              <line x1="322" y1="76" x2="438" y2="76" stroke="${fwdStroke}" stroke-width="2.4" marker-end="url(#arr-fwd-${box.id})" />
              <line x1="532" y1="76" x2="608" y2="76" stroke="${fwdStroke}" stroke-width="2.4" marker-end="url(#arr-fwd-${box.id})" />

              <!-- Forward edge labels (weights) -->
              <rect x="135" y="42" width="70" height="24" rx="6" fill="var(--blue-soft)" stroke="var(--blue)" />
              <text x="170" y="58" text-anchor="middle" font-size="12" font-weight="700" class="mono" fill="var(--text)">w₁=${state.w1.toFixed(2)}</text>

              <rect x="345" y="42" width="70" height="24" rx="6" fill="var(--blue-soft)" stroke="var(--blue)" />
              <text x="380" y="58" text-anchor="middle" font-size="12" font-weight="700" class="mono" fill="var(--text)">w₂=${state.w2.toFixed(2)}</text>

              <text x="570" y="64" text-anchor="middle" font-size="11" class="mono" fill="var(--muted)">y=${state.y.toFixed(1)}</text>

              <!-- Backward arrows -->
              <g opacity="${bwdOpacity}">
                <path d="M608,120 Q570,152 532,120" fill="none" stroke="${bwdStroke}" stroke-width="2.2" stroke-dasharray="5 3" marker-end="url(#arr-bwd-${box.id})" />
                <path d="M438,120 Q380,158 322,120" fill="none" stroke="${bwdStroke}" stroke-width="2.2" stroke-dasharray="5 3" marker-end="url(#arr-bwd-${box.id})" />
                <path d="M228,120 Q170,158 112,120" fill="none" stroke="${bwdStroke}" stroke-width="2.2" stroke-dasharray="5 3" marker-end="url(#arr-bwd-${box.id})" />

                <text x="570" y="166" text-anchor="middle" font-size="11.5" font-weight="700" class="mono" fill="var(--danger)">∂L/∂ŷ=${m.dL_dyHat.toFixed(2)}</text>
                <text x="380" y="166" text-anchor="middle" font-size="11.5" font-weight="700" class="mono" fill="var(--danger)">∂L/∂h=${m.dL_dh.toFixed(2)}</text>
                <text x="380" y="186" text-anchor="middle" font-size="11.5" font-weight="700" class="mono" fill="var(--warn)">∂L/∂w₂=${m.dL_dw2.toFixed(2)}</text>
                <text x="170" y="166" text-anchor="middle" font-size="11.5" font-weight="700" class="mono" fill="var(--warn)">∂L/∂w₁=${m.dL_dw1.toFixed(2)}</text>
              </g>

              <!-- Nodes -->
              <rect x="26" y="48" width="84" height="56" rx="10" fill="var(--surface-alt)" stroke="var(--border)" stroke-width="1.8" />
              <text x="68" y="70" text-anchor="middle" font-size="12" font-weight="700" fill="var(--muted)">Input x</text>
              <text x="68" y="92" text-anchor="middle" font-size="14" font-weight="700" class="mono" fill="var(--text)">${state.x.toFixed(2)}</text>

              <rect x="230" y="48" width="90" height="56" rx="10" fill="var(--surface-alt)" stroke="var(--blue)" stroke-width="1.8" />
              <text x="275" y="70" text-anchor="middle" font-size="12" font-weight="700" fill="var(--blue)">Hidden h</text>
              <text x="275" y="92" text-anchor="middle" font-size="14" font-weight="700" class="mono" fill="var(--text)">${m.h.toFixed(3)}</text>

              <rect x="440" y="48" width="90" height="56" rx="10" fill="var(--surface-alt)" stroke="var(--brand)" stroke-width="1.8" />
              <text x="485" y="70" text-anchor="middle" font-size="12" font-weight="700" fill="var(--brand)">Output ŷ</text>
              <text x="485" y="92" text-anchor="middle" font-size="14" font-weight="700" class="mono" fill="var(--text)">${m.yHat.toFixed(3)}</text>

              <rect x="610" y="48" width="92" height="56" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.8" />
              <text x="656" y="70" text-anchor="middle" font-size="12" font-weight="700" fill="var(--danger)">Loss L</text>
              <text x="656" y="92" text-anchor="middle" font-size="14" font-weight="700" class="mono" fill="var(--text)">${m.loss.toFixed(3)}</text>
            </svg>
          `;

          calcBody.innerHTML = `
            <tr>
              <td>h (ẩn)</td>
              <td class="mono">x · w₁ = ${state.x.toFixed(2)} · ${state.w1.toFixed(3)}</td>
              <td class="mono">${m.h.toFixed(4)}</td>
            </tr>
            <tr>
              <td>ŷ (dự đoán)</td>
              <td class="mono">h · w₂ = ${m.h.toFixed(3)} · ${state.w2.toFixed(3)}</td>
              <td class="mono">${m.yHat.toFixed(4)}</td>
            </tr>
            <tr class="${state.phase === "forward" ? "is-top" : ""}">
              <td>Loss L</td>
              <td class="mono">0.5·(${m.yHat.toFixed(3)} − ${state.y.toFixed(2)})²</td>
              <td class="mono">${m.loss.toFixed(4)}</td>
            </tr>
            <tr class="${showBwd ? "" : "is-masked"}">
              <td>∂L/∂ŷ</td>
              <td class="mono">ŷ − y</td>
              <td class="mono">${m.dL_dyHat.toFixed(4)}</td>
            </tr>
            <tr class="${showBwd ? "is-top" : "is-masked"}">
              <td>∂L/∂w₂</td>
              <td class="mono">(∂L/∂ŷ) · h = ${m.dL_dyHat.toFixed(2)} · ${m.h.toFixed(2)}</td>
              <td class="mono">${m.dL_dw2.toFixed(4)}</td>
            </tr>
            <tr class="${showBwd ? "" : "is-masked"}">
              <td>∂L/∂h</td>
              <td class="mono">(∂L/∂ŷ) · w₂ = ${m.dL_dyHat.toFixed(2)} · ${state.w2.toFixed(2)}</td>
              <td class="mono">${m.dL_dh.toFixed(4)}</td>
            </tr>
            <tr class="${showBwd ? "is-top" : "is-masked"}">
              <td>∂L/∂w₁</td>
              <td class="mono">(∂L/∂h) · x = ${m.dL_dh.toFixed(2)} · ${state.x.toFixed(2)}</td>
              <td class="mono">${m.dL_dw1.toFixed(4)}</td>
            </tr>
          `;

          updatePreview.innerHTML = `
            <div><strong>Cập nhật dự kiến (lr=${state.lr.toFixed(2)}):</strong></div>
            <div>w₁' = ${state.w1.toFixed(3)} − ${state.lr.toFixed(2)}·(${m.dL_dw1.toFixed(3)}) = <strong>${m.w1Next.toFixed(4)}</strong></div>
            <div>w₂' = ${state.w2.toFixed(3)} − ${state.lr.toFixed(2)}·(${m.dL_dw2.toFixed(3)}) = <strong>${m.w2Next.toFixed(4)}</strong> &nbsp;|&nbsp; Loss sau cập nhật: <strong>${m.lossNext.toFixed(4)}</strong></div>
          `;

          if (state.logs.length > 0) {
            logBox.textContent = state.logs.slice(-6).join("\n");
          } else {
            logBox.textContent = "Sẵn sàng — nhấn 1. Forward → 2. Backward → 3. Update Weights để áp dụng bước gradient.";
          }
        }

        box.querySelectorAll("[data-step]").forEach((btn) => {
          btn.addEventListener("click", () => {
            state.phase = btn.dataset.step;
            render();
          });
        });

        box.querySelector('[data-action="update"]').addEventListener("click", () => {
          const m = compute();
          const prevL = m.loss;
          state.w1 = m.w1Next;
          state.w2 = m.w2Next;
          state.stepNum += 1;
          state.phase = "updated";
          const after = compute();
          state.logs.push(
            `Step #${state.stepNum}: w₁=${state.w1.toFixed(4)}, w₂=${state.w2.toFixed(4)} | Loss: ${prevL.toFixed(4)} → ${after.loss.toFixed(4)}`
          );
          render();
        });

        box.querySelector('[data-action="reset"]').addEventListener("click", () => {
          state = { ...DEFAULTS, phase: "forward", stepNum: 0, logs: [] };
          inputs.x.value = state.x;
          inputs.w1.value = state.w1;
          inputs.w2.value = state.w2;
          inputs.y.value = state.y;
          inputs.lr.value = state.lr;
          render();
        });

        Object.entries(inputs).forEach(([k, el]) => {
          el.addEventListener("input", () => {
            state[k] = parseFloat(el.value);
            if (state.phase === "updated") state.phase = "backward";
            render();
          });
        });

        render();
      }
    },

    /* ------------------------------------------------------------------
     * BƯỚC 3: Optimization (SGD vs Momentum vs AdamW)
     * ------------------------------------------------------------------*/
    {
      id: "step-3",
      num: 3,
      title: "Tối ưu hóa (SGD vs Momentum vs AdamW) — Vượt thung lũng dốc",
      problem:
        "Hàm mất mát L(x,y) = 0.1·x² + 2.5·y² dốc gấp 25 lần theo trục y so với trục x. Khi nâng Learning Rate để đi ngang nhanh hơn, tại sao SGD lại nhảy zíc-zắc dữ dội theo trục dọc và bộ tối ưu nào xử lý triệt để?",
      theory: {
        summary: "So sánh SGD thuần, Momentum (β=0.85) và AdamW trên thung lũng bất đẳng hướng",
        formula: "L(x, y) = 0.1·x² + 2.5·y²   ⇒   ∇L = (0.2·x, 5.0·y)",
        cards: [
          {
            label: "SGD",
            desc: "θ ← θ − η·∇L. Vì ∂L/∂y = 5y rất lớn, η > 0.2 làm y đổi dấu liên tục (giật dọc) trong khi x tiến cực chậm."
          },
          {
            label: "Momentum (β=0.85)",
            desc: "v ← β·v + ∇L; θ ← θ − η·v. Tích lũy đà ngang qua các bước, đồng thời trung bình hóa dao động dọc (dù có thể overshoot)."
          },
          {
            label: "AdamW (β₁=0.9, β₂=0.999)",
            desc: "Chia gradient đã làm mượt cho √v̂ theo từng trục riêng biệt + tách Weight Decay λ·θ, nên cả trục x thoải lẫn trục y dốc đều có bước nhảy cân xứng."
          }
        ],
        steps: [
          "1. Bật/tắt các bộ tối ưu (SGD, Momentum, AdamW) và chọn Learning Rate η (mặc định 0.35).",
          "2. Nhấn 'Từng bước' hoặc 'Chạy 25 bước' (có thể click vào bản đồ để đổi điểm xuất phát (x₀, y₀)).",
          "3. Quan sát quỹ đạo zíc-zắc của SGD, đường vòng cung quán tính của Momentum và đường tiến chéo ổn định của AdamW cùng bảng Loss."
        ]
      },
      points: [
        "Độ cong không đồng đều (ill-conditioned curvature) là trạng thái phổ biến nhất trong huấn luyện mạng neural sâu.",
        "Momentum tăng tốc dọc theo thung lũng phẳng nhờ cộng dồn gradient cùng hướng, nhưng vẫn dễ vọt lố nếu η lớn.",
        "AdamW tự động chuẩn hóa bước nhảy theo độ lớn gradient lịch sử từng tham số (adaptive per-coordinate LR) và giữ Weight Decay độc lập với gradient."
      ],
      quiz: {
        q: "Trên mặt cong L(x,y) = 0.1x² + 2.5y², vì sao AdamW không bị giật dọc mạnh như SGD ở cùng Learning Rate η = 0.35?",
        options: [
          "Vì AdamW bỏ qua hoàn toàn thành phần đạo hàm theo trục y.",
          "Vì AdamW chia trung bình gradient (m̂) cho căn bậc hai bình phương gradient (√v̂) riêng từng trục, làm bước nhảy hai trục cân bằng ~η.",
          "Vì AdamW biến hàm L(x,y) thành hàm tuyến tính trước khi cập nhật."
        ],
        answer: 1,
        explain:
          "Ở Adam/AdamW, đại lượng √v̂ theo trục y lớn gấp ~25 lần trục x nên triệt tiêu sự chênh lệch độ dốc, giúp cả hai trục đều di chuyển ổn định quanh cỡ bước η."
      },
      mount(box, helpers) {
        const START = { x: -3.6, y: 1.4 };
        let startPt = { ...START };
        let lr = 0.35;
        let enabled = { sgd: true, mom: true, adamw: true };
        let sim = null;

        function lossFn(x, y) {
          return 0.1 * x * x + 2.5 * y * y;
        }
        function gradFn(x, y) {
          return [0.2 * x, 5.0 * y];
        }

        function resetSim() {
          const p0 = { x: startPt.x, y: startPt.y, loss: lossFn(startPt.x, startPt.y) };
          sim = {
            t: 0,
            sgd: { path: [{ ...p0 }] },
            mom: { path: [{ ...p0 }], v: [0, 0] },
            adamw: { path: [{ ...p0 }], m: [0, 0], v: [0, 0] }
          };
        }

        function stepOnce() {
          const t = sim.t + 1;
          sim.t = t;

          // SGD
          const sPrev = sim.sgd.path[sim.sgd.path.length - 1];
          const gs = gradFn(sPrev.x, sPrev.y);
          const sx = sPrev.x - lr * gs[0];
          const sy = sPrev.y - lr * gs[1];
          sim.sgd.path.push({ x: sx, y: sy, loss: lossFn(sx, sy) });

          // Momentum (beta = 0.85)
          const mPrev = sim.mom.path[sim.mom.path.length - 1];
          const gm = gradFn(mPrev.x, mPrev.y);
          const beta = 0.85;
          sim.mom.v[0] = beta * sim.mom.v[0] + gm[0];
          sim.mom.v[1] = beta * sim.mom.v[1] + gm[1];
          const mx = mPrev.x - lr * sim.mom.v[0];
          const my = mPrev.y - lr * sim.mom.v[1];
          sim.mom.path.push({ x: mx, y: my, loss: lossFn(mx, my) });

          // AdamW (b1=0.9, b2=0.999, wd=0.01)
          const aPrev = sim.adamw.path[sim.adamw.path.length - 1];
          const ga = gradFn(aPrev.x, aPrev.y);
          const b1 = 0.9, b2 = 0.999, eps = 1e-8, wd = 0.01;
          const nextA = [aPrev.x, aPrev.y];
          for (let i = 0; i < 2; i++) {
            sim.adamw.m[i] = b1 * sim.adamw.m[i] + (1 - b1) * ga[i];
            sim.adamw.v[i] = b2 * sim.adamw.v[i] + (1 - b2) * ga[i] * ga[i];
            const mh = sim.adamw.m[i] / (1 - Math.pow(b1, t));
            const vh = sim.adamw.v[i] / (1 - Math.pow(b2, t));
            nextA[i] = nextA[i] * (1 - lr * wd) - lr * (mh / (Math.sqrt(vh) + eps));
          }
          sim.adamw.path.push({ x: nextA[0], y: nextA[1], loss: lossFn(nextA[0], nextA[1]) });
        }

        resetSim();

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Thung lũng hàm mất mát 2D: L(x,y) = 0.1x² + 2.5y²</span>
            <div class="lab-controls" data-role="opt-toggles">
              <button type="button" class="btn-chip" data-opt="sgd" aria-pressed="true">SGD</button>
              <button type="button" class="btn-chip" data-opt="mom" aria-pressed="true">Momentum</button>
              <button type="button" class="btn-chip" data-opt="adamw" aria-pressed="true">AdamW</button>
            </div>
          </div>

          <div class="lab-controls" style="justify-content:space-between;">
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-act="step1">Từng bước (+1)</button>
              <button type="button" class="btn-primary" data-act="run25">Chạy 25 bước</button>
              <button type="button" data-act="reset">Đặt lại</button>
            </div>
            <span class="badge mono" data-role="step-badge">Bước t = 0</span>
          </div>

          <div class="slider-row">
            <label>Learning Rate (η)</label>
            <input type="range" min="0.05" max="0.42" step="0.01" value="${lr}" data-role="lr-slider">
            <span class="mono" data-role="lr-val">${lr.toFixed(2)}</span>
          </div>

          <div class="split-2">
            <div class="svg-panel">
              <canvas width="420" height="300" class="grid-canvas" style="cursor:crosshair;" data-role="canvas"></canvas>
              <p style="margin:0.4rem 0 0;font-size:0.75rem;color:var(--muted);text-align:center;">
                Click lên đồ thị để chọn điểm xuất phát (x₀, y₀) · Đích tối ưu (0, 0) đánh dấu ✕
              </p>
            </div>

            <div class="calc-wrap">
              <div class="calc-head">
                <strong>Bảng theo dõi bước &amp; Loss</strong>
                <span class="mono" style="color:var(--muted);" data-role="start-txt"></span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr>
                    <th>Bước</th>
                    <th>SGD (Loss)</th>
                    <th>Momentum (Loss)</th>
                    <th>AdamW (Loss)</th>
                  </tr>
                </thead>
                <tbody data-role="tbody"></tbody>
              </table>
            </div>
          </div>
        `;

        const canvas = box.querySelector('[data-role="canvas"]');
        const ctx = canvas.getContext("2d");
        const tbody = box.querySelector('[data-role="tbody"]');
        const stepBadge = box.querySelector('[data-role="step-badge"]');
        const startTxt = box.querySelector('[data-role="start-txt"]');
        const lrSlider = box.querySelector('[data-role="lr-slider"]');
        const lrVal = box.querySelector('[data-role="lr-val"]');

        const X_MIN = -4.5, X_MAX = 4.5;
        const Y_MIN = -2.2, Y_MAX = 2.2;
        const PAD = 28;
        const toPxX = (x) => PAD + ((x - X_MIN) / (X_MAX - X_MIN)) * (canvas.width - PAD * 2);
        const toPxY = (y) => canvas.height - PAD - ((y - Y_MIN) / (Y_MAX - Y_MIN)) * (canvas.height - PAD * 2);
        const toCoord = (px, py) => ({
          x: X_MIN + ((px - PAD) / (canvas.width - PAD * 2)) * (X_MAX - X_MIN),
          y: Y_MAX - ((py - PAD) / (canvas.height - PAD * 2)) * (Y_MAX - Y_MIN)
        });

        function render() {
          const dark = helpers.isDark();
          const W = canvas.width;
          const H = canvas.height;
          lrVal.textContent = lr.toFixed(2);
          stepBadge.textContent = `Bước t = ${sim.t}`;
          startTxt.textContent = `Start (${startPt.x.toFixed(1)}, ${startPt.y.toFixed(1)})`;

          ctx.clearRect(0, 0, W, H);
          ctx.fillStyle = dark ? "#0f1722" : "#f8fafc";
          ctx.fillRect(0, 0, W, H);

          // Contour ellipses for L(x,y) = 0.1x^2 + 2.5y^2 = C
          const levels = [0.15, 0.5, 1.2, 2.5, 4.5, 7.5];
          const cx = toPxX(0);
          const cy = toPxY(0);
          const scaleX = (W - PAD * 2) / (X_MAX - X_MIN);
          const scaleY = (H - PAD * 2) / (Y_MAX - Y_MIN);

          ctx.save();
          ctx.beginPath();
          ctx.rect(PAD, PAD, W - PAD * 2, H - PAD * 2);
          ctx.clip();

          for (const C of levels) {
            const rx = Math.sqrt(C / 0.1) * scaleX;
            const ry = Math.sqrt(C / 2.5) * scaleY;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.strokeStyle = dark ? "rgba(148,163,184,0.22)" : "rgba(71,85,105,0.22)";
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          // Axes
          ctx.strokeStyle = dark ? "rgba(148,163,184,0.35)" : "rgba(71,85,105,0.3)";
          ctx.beginPath();
          ctx.moveTo(PAD, cy);
          ctx.lineTo(W - PAD, cy);
          ctx.moveTo(cx, PAD);
          ctx.lineTo(cx, H - PAD);
          ctx.stroke();

          // Optimum target (0,0)
          ctx.strokeStyle = dark ? "#e6edf3" : "#0f172a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - 5, cy - 5);
          ctx.lineTo(cx + 5, cy + 5);
          ctx.moveTo(cx + 5, cy - 5);
          ctx.lineTo(cx - 5, cy + 5);
          ctx.stroke();

          const COLORS = {
            sgd: dark ? "#f87171" : "#b91c1c",
            mom: dark ? "#fbbf24" : "#b45309",
            adamw: dark ? "#34d399" : "#047857"
          };

          for (const key of ["sgd", "mom", "adamw"]) {
            if (!enabled[key]) continue;
            const path = sim[key].path;
            ctx.strokeStyle = COLORS[key];
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            path.forEach((pt, i) => {
              const px = toPxX(pt.x);
              const py = toPxY(pt.y);
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.stroke();

            path.forEach((pt, i) => {
              const px = toPxX(pt.x);
              const py = toPxY(pt.y);
              ctx.beginPath();
              ctx.arc(px, py, i === path.length - 1 ? 4.8 : 2.4, 0, Math.PI * 2);
              ctx.fillStyle = COLORS[key];
              ctx.fill();
            });
          }
          ctx.restore();

          ctx.strokeStyle = dark ? "#475569" : "#94a3b8";
          ctx.lineWidth = 1;
          ctx.strokeRect(PAD, PAD, W - PAD * 2, H - PAD * 2);

          // Legend inside canvas top-left
          let lx = PAD + 8;
          ctx.font = "bold 11px system-ui, sans-serif";
          ctx.textAlign = "left";
          for (const [key, label] of [["sgd", "SGD"], ["mom", "Momentum"], ["adamw", "AdamW"]]) {
            if (!enabled[key]) continue;
            ctx.fillStyle = COLORS[key];
            ctx.fillRect(lx, PAD + 8, 10, 10);
            ctx.fillStyle = dark ? "#e6edf3" : "#0f172a";
            ctx.fillText(label, lx + 14, PAD + 17);
            lx += 78;
          }

          // Table: show key checkpoints + recent steps (max 8 rows)
          const total = sim.sgd.path.length;
          const indices = [];
          if (total <= 8) {
            for (let i = 0; i < total; i++) indices.push(i);
          } else {
            indices.push(0, 1, 2, 5, 10, 15, 20, total - 1);
          }
          const uniq = [...new Set(indices.filter((i) => i < total))].sort((a, b) => a - b);

          tbody.innerHTML = uniq
            .map((i) => {
              const s = sim.sgd.path[i];
              const m = sim.mom.path[i];
              const a = sim.adamw.path[i];
              const isLast = i === total - 1;
              return `
                <tr class="${isLast ? "is-top" : ""}">
                  <td class="mono">t=${i}</td>
                  <td class="mono ${enabled.sgd ? "" : "is-masked"}">${enabled.sgd ? `${s.loss.toFixed(3)} (${s.x.toFixed(1)},${s.y.toFixed(1)})` : "—"}</td>
                  <td class="mono ${enabled.mom ? "" : "is-masked"}">${enabled.mom ? `${m.loss.toFixed(3)} (${m.x.toFixed(1)},${m.y.toFixed(1)})` : "—"}</td>
                  <td class="mono ${enabled.adamw ? "" : "is-masked"}">${enabled.adamw ? `${a.loss.toFixed(3)} (${a.x.toFixed(1)},${a.y.toFixed(1)})` : "—"}</td>
                </tr>
              `;
            })
            .join("");
        }

        box.querySelectorAll("[data-opt]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const k = btn.dataset.opt;
            enabled[k] = !enabled[k];
            btn.setAttribute("aria-pressed", String(enabled[k]));
            render();
          });
        });

        box.querySelector('[data-act="step1"]').addEventListener("click", () => {
          stepOnce();
          render();
        });

        box.querySelector('[data-act="run25"]').addEventListener("click", () => {
          resetSim();
          for (let i = 0; i < 25; i++) stepOnce();
          render();
        });

        box.querySelector('[data-act="reset"]').addEventListener("click", () => {
          resetSim();
          render();
        });

        lrSlider.addEventListener("input", () => {
          lr = parseFloat(lrSlider.value);
          const steps = sim.t;
          resetSim();
          for (let i = 0; i < steps; i++) stepOnce();
          render();
        });

        canvas.addEventListener("click", (ev) => {
          const rect = canvas.getBoundingClientRect();
          const px = ((ev.clientX - rect.left) / rect.width) * canvas.width;
          const py = ((ev.clientY - rect.top) / rect.height) * canvas.height;
          const pt = toCoord(px, py);
          startPt = {
            x: Math.max(-4.2, Math.min(4.2, pt.x)),
            y: Math.max(-2.0, Math.min(2.0, pt.y))
          };
          resetSim();
          render();
        });

        helpers.onThemeChange(render);
        render();
      }
    }
  ]
};

/* ============================================================================
 * 2. VISUAL RECOGNITION SYSTEM
 * ==========================================================================*/
window.BYOX_LABS["visual-recognition-system"] = {
  summary:
    "Hệ thống thị giác máy tính trích xuất cạnh và kết cấu bằng bộ lọc tích chập 2D trượt trên vùng tiếp nhận (Bước 1), lọc bỏ các khung dự đoán trùng lặp bằng chỉ số IoU và NMS (Bước 2), rồi so khớp danh tính vector embedding thông qua ngưỡng Cosine Similarity cân bằng FAR/FRR (Bước 3).",
  chapters: [
    /* ------------------------------------------------------------------
     * BƯỚC 1: 2D Convolution Kernel Inspector
     * ------------------------------------------------------------------*/
    {
      id: "step-1",
      num: 1,
      title: "Tích chập 2D (Convolution Kernel) — Kính lúp trích xuất đặc trưng",
      problem:
        "Làm sao từ ma trận độ sáng điểm ảnh thô 6×6, máy tính phát hiện được cạnh dọc, cạnh ngang hay làm sắc nét vật thể bằng một phép toán cục bộ gọn nhẹ?",
      theory: {
        summary: "Cửa sổ trượt 3×3 nhân tích lũy trên trường tiếp nhận (Receptive Field)",
        formula: "Out[r, c] = ∑_{i=0..2} ∑_{j=0..2} Input[r+i, c+j] · Kernel[i, j]",
        cards: [
          {
            label: "Kích thước đầu ra",
            desc: "Ảnh 6×6 đi qua bộ lọc 3×3 (stride=1, padding=0) cho bản đồ đặc trưng (6−3)+1 = 4×4."
          },
          {
            label: "Sobel-X & Sobel-Y",
            desc: "Lấy hiệu giữa cột trái–phải (Sobel-X) hoặc hàng trên–dưới (Sobel-Y). Vùng đồng màu cho tổng bằng 0; ranh giới sáng/tối bật vọt."
          },
          {
            label: "Sharpen & Box Blur",
            desc: "Box Blur lấy trung bình 9 ô lân cận (× 1/9) để khử nhiễu; Sharpen nhấn mạnh tâm ×5 trừ 4 hàng xóm để làm nét biên."
          }
        ],
        steps: [
          "1. Chọn mẫu ảnh 6×6 (Cạnh dọc, Hình vuông, Đường chéo) hoặc click trực tiếp từng ô ảnh để đổi độ sáng.",
          "2. Chọn bộ lọc 3×3 (Edge Sobel-X, Edge Sobel-Y, Sharpen, Box Blur).",
          "3. Click vào BẤT KỲ ô nào trên bản đồ đầu ra 4×4 để tô sáng vùng tiếp nhận 3×3 tương ứng và kiểm chứng phép cộng 9 tích số."
        ]
      },
      points: [
        "Mỗi ô trên feature map 4×4 chỉ nhìn đúng một vùng 3×3 cục bộ của ảnh gốc (Receptive Field).",
        "Cùng một Kernel trượt qua mọi vị trí giúp mô hình bất biến tịnh tiến (Translation Equivariance) và tiết kiệm tham số.",
        "Giá trị tích chập có thể âm (cạnh tối→sáng ngược chiều Sobel) hoặc vượt 255 nên mạng CNN thường nối tiếp bằng ReLU/chuẩn hóa."
      ],
      quiz: {
        q: "Áp dụng bộ lọc Edge Sobel-X lên một vùng ảnh 3×3 có độ sáng đồng nhất (mọi pixel đều bằng 200) thì giá trị đầu ra bằng bao nhiêu?",
        options: [
          "1600",
          "0 — vì trọng số cột trái (−1, −2, −1) triệt tiêu cột phải (+1, +2, +1).",
          "200"
        ],
        answer: 1,
        explain:
          "Tổng các trọng số của Sobel-X bằng 0 (−1−2−1+1+2+1 = 0). Khi mọi pixel đều bằng 200, kết quả là 200 × 0 = 0 (không có cạnh)."
      },
      mount(box) {
        const INPUT_PRESETS = {
          "Cạnh dọc": [
            [20, 20, 20, 240, 240, 240],
            [20, 20, 20, 240, 240, 240],
            [20, 20, 20, 240, 240, 240],
            [20, 20, 20, 240, 240, 240],
            [20, 20, 20, 240, 240, 240],
            [20, 20, 20, 240, 240, 240]
          ],
          "Hình vuông": [
            [10, 10, 10, 10, 10, 10],
            [10, 230, 230, 230, 230, 10],
            [10, 230, 230, 230, 230, 10],
            [10, 230, 230, 230, 230, 10],
            [10, 230, 230, 230, 230, 10],
            [10, 10, 10, 10, 10, 10]
          ],
          "Đường chéo": [
            [240, 180, 30, 10, 10, 10],
            [180, 240, 180, 30, 10, 10],
            [30, 180, 240, 180, 30, 10],
            [10, 30, 180, 240, 180, 30],
            [10, 10, 30, 180, 240, 180],
            [10, 10, 10, 30, 180, 240]
          ]
        };

        const KERNELS = {
          "Edge Sobel-X": {
            m: [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]],
            fmt: (v) => String(v)
          },
          "Edge Sobel-Y": {
            m: [[-1, -2, -1], [0, 0, 0], [1, 2, 1]],
            fmt: (v) => String(v)
          },
          Sharpen: {
            m: [[0, -1, 0], [-1, 5, -1], [0, -1, 0]],
            fmt: (v) => String(v)
          },
          "Box Blur": {
            m: [[1 / 9, 1 / 9, 1 / 9], [1 / 9, 1 / 9, 1 / 9], [1 / 9, 1 / 9, 1 / 9]],
            fmt: () => "1/9"
          }
        };

        let presetName = "Cạnh dọc";
        let kernelName = "Edge Sobel-X";
        let grid = INPUT_PRESETS[presetName].map((row) => [...row]);
        let selR = 1;
        let selC = 1;

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Thanh tra Tích chập 2D (6×6 ⊛ 3×3 → 4×4)</span>
            <div class="lab-controls" data-role="preset-btns">
              <button type="button" class="btn-chip" data-preset="Cạnh dọc" aria-pressed="true">Cạnh dọc</button>
              <button type="button" class="btn-chip" data-preset="Hình vuông" aria-pressed="false">Hình vuông</button>
              <button type="button" class="btn-chip" data-preset="Đường chéo" aria-pressed="false">Đường chéo</button>
            </div>
          </div>

          <div class="lab-controls" data-role="kernel-btns">
            <span style="font-size:0.8rem;color:var(--muted);font-weight:600;">Kernel 3×3:</span>
            <button type="button" class="btn-chip" data-kernel="Edge Sobel-X" aria-pressed="true">Edge Sobel-X</button>
            <button type="button" class="btn-chip" data-kernel="Edge Sobel-Y" aria-pressed="false">Edge Sobel-Y</button>
            <button type="button" class="btn-chip" data-kernel="Sharpen" aria-pressed="false">Sharpen</button>
            <button type="button" class="btn-chip" data-kernel="Box Blur" aria-pressed="false">Box Blur</button>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:0.85rem;align-items:start;">
            <div class="svg-panel">
              <div style="font-size:0.78rem;font-weight:700;color:var(--muted);margin-bottom:0.4rem;">Input 6×6 (click ô để đổi sáng)</div>
              <div data-role="in-grid" style="display:grid;grid-template-columns:repeat(6,1fr);gap:3px;"></div>
            </div>

            <div class="svg-panel">
              <div style="font-size:0.78rem;font-weight:700;color:var(--muted);margin-bottom:0.4rem;">Kernel 3×3</div>
              <div data-role="k-grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;max-width:170px;margin:0 auto;"></div>
            </div>

            <div class="svg-panel">
              <div style="font-size:0.78rem;font-weight:700;color:var(--blue);margin-bottom:0.4rem;">Output Feature Map 4×4 (click soi)</div>
              <div data-role="out-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;"></div>
            </div>
          </div>

          <div class="log-box" data-role="mac-box"></div>
        `;

        const inGridEl = box.querySelector('[data-role="in-grid"]');
        const kGridEl = box.querySelector('[data-role="k-grid"]');
        const outGridEl = box.querySelector('[data-role="out-grid"]');
        const macBox = box.querySelector('[data-role="mac-box"]');

        function convAt(r, c, K) {
          let sum = 0;
          const terms = [];
          for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
              const px = grid[r + i][c + j];
              const w = K.m[i][j];
              sum += px * w;
              terms.push(`(${px}×${K.fmt(w)})`);
            }
          }
          return { sum, terms };
        }

        function render() {
          const K = KERNELS[kernelName];

          // Input 6x6
          inGridEl.innerHTML = "";
          for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 6; c++) {
              const val = grid[r][c];
              const inRF = r >= selR && r <= selR + 2 && c >= selC && c <= selC + 2;
              const cell = document.createElement("button");
              cell.type = "button";
              cell.className = "mono";
              cell.textContent = String(val);
              const textCol = val > 135 ? "#0f172a" : "#f8fafc";
              cell.style.cssText = `
                padding:0.32rem 0.1rem;
                justify-content:center;
                font-size:0.74rem;
                border-radius:5px;
                background:rgb(${val},${val},${val});
                color:${textCol};
                border:${inRF ? "2px solid var(--blue)" : "1px solid var(--border)"};
                box-shadow:${inRF ? "inset 0 0 0 1px var(--brand)" : "none"};
              `;
              cell.title = `Input[${r},${c}] = ${val} (Click để xoay 10 → 128 → 240)`;
              cell.addEventListener("click", () => {
                grid[r][c] = grid[r][c] < 100 ? 128 : grid[r][c] < 200 ? 240 : 10;
                render();
              });
              inGridEl.appendChild(cell);
            }
          }

          // Kernel 3x3
          kGridEl.innerHTML = "";
          for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
              const w = K.m[i][j];
              const div = document.createElement("div");
              div.className = "mono";
              div.textContent = K.fmt(w);
              const bg =
                w > 0 ? "var(--brand-soft)" : w < 0 ? "var(--danger-soft)" : "var(--surface-alt)";
              const fg = w > 0 ? "var(--brand)" : w < 0 ? "var(--danger)" : "var(--muted)";
              div.style.cssText = `
                text-align:center;
                padding:0.45rem 0.25rem;
                border-radius:6px;
                border:1px solid var(--border);
                background:${bg};
                color:${fg};
                font-size:0.8rem;
                font-weight:700;
              `;
              kGridEl.appendChild(div);
            }
          }

          // Output 4x4
          const outVals = [];
          let maxAbs = 1;
          for (let r = 0; r < 4; r++) {
            const row = [];
            for (let c = 0; c < 4; c++) {
              const { sum } = convAt(r, c, K);
              row.push(sum);
              if (Math.abs(sum) > maxAbs) maxAbs = Math.abs(sum);
            }
            outVals.push(row);
          }

          outGridEl.innerHTML = "";
          for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
              const v = outVals[r][c];
              const isSel = r === selR && c === selC;
              const btn = document.createElement("button");
              btn.type = "button";
              btn.className = "mono";
              btn.textContent = Number.isInteger(v) ? String(v) : v.toFixed(1);
              const norm = Math.min(1, Math.abs(v) / maxAbs);
              const bg =
                v > 0.01
                  ? `color-mix(in srgb, var(--brand) ${Math.round(12 + norm * 38)}%, var(--surface))`
                  : v < -0.01
                  ? `color-mix(in srgb, var(--danger) ${Math.round(12 + norm * 38)}%, var(--surface))`
                  : "var(--surface-alt)";
              btn.style.cssText = `
                padding:0.46rem 0.15rem;
                justify-content:center;
                font-size:0.78rem;
                font-weight:700;
                border-radius:6px;
                background:${bg};
                border:${isSel ? "2.5px solid var(--blue)" : "1px solid var(--border)"};
              `;
              btn.addEventListener("click", () => {
                selR = r;
                selC = c;
                render();
              });
              outGridEl.appendChild(btn);
            }
          }

          const { sum, terms } = convAt(selR, selC, K);
          const formattedSum = Number.isInteger(sum) ? String(sum) : sum.toFixed(2);
          macBox.textContent =
            `Ô chọn: Out[${selR}, ${selC}]  (Receptive Field: hàng ${selR}..${selR + 2}, cột ${selC}..${selC + 2})\n` +
            `∑(Input · Kernel) = ${terms.slice(0, 3).join(" + ")}\n` +
            `                  + ${terms.slice(3, 6).join(" + ")}\n` +
            `                  + ${terms.slice(6, 9).join(" + ")}\n` +
            `                  = ${formattedSum}`;
        }

        box.querySelectorAll("[data-preset]").forEach((btn) => {
          btn.addEventListener("click", () => {
            presetName = btn.dataset.preset;
            grid = INPUT_PRESETS[presetName].map((r) => [...r]);
            box.querySelectorAll("[data-preset]").forEach((b) =>
              b.setAttribute("aria-pressed", String(b === btn))
            );
            render();
          });
        });

        box.querySelectorAll("[data-kernel]").forEach((btn) => {
          btn.addEventListener("click", () => {
            kernelName = btn.dataset.kernel;
            box.querySelectorAll("[data-kernel]").forEach((b) =>
              b.setAttribute("aria-pressed", String(b === btn))
            );
            render();
          });
        });

        render();
      }
    },

    /* ------------------------------------------------------------------
     * BƯỚC 2: Bounding Box IoU & NMS
     * ------------------------------------------------------------------*/
    {
      id: "step-2",
      num: 2,
      title: "Bounding Box IoU & NMS — Lọc khung dự đoán chồng lấn",
      problem:
        "Bộ dò vật thể thường trả về nhiều khung hình chữ nhật chồng chéo nhau quanh cùng một người hoặc xe. Làm sao đo độ trùng khớp khách quan và loại bỏ khung dư thừa?",
      theory: {
        summary: "Intersection over Union (IoU) và quy tắc loại bỏ Non-Maximum Suppression",
        formula: "IoU(A, B) = Area(A ∩ B) / Area(A ∪ B) = Inter / (Area(A) + Area(B) − Inter)",
        cards: [
          {
            label: "Giao (A ∩ B)",
            desc: "Tìm hình chữ nhật giao nhau: x₁=max(Ax₁,Bx₁), y₁=max(Ay₁,By₁), x₂=min(Ax₂,Bx₂), y₂=min(Ay₂,By₂). Nếu x₂ ≤ x₁ hoặc y₂ ≤ y₁ thì giao = 0."
          },
          {
            label: "Hợp (A ∪ B)",
            desc: "Tổng diện tích phủ cả hai khung: Area(A) + Area(B) − Area(A ∩ B) để phần giao không bị tính hai lần."
          },
          {
            label: "Ngưỡng NMS",
            desc: "Box A (confidence cao nhất 0.95) luôn được giữ. Nếu IoU(A, B) ≥ ngưỡng NMS, Box B (conf 0.81) bị Suppress; ngược lại được Keep."
          }
        ],
        steps: [
          "1. Kéo trực tiếp Box B trên khung SVG (hoặc kéo thanh trượt x, y, size) để thay đổi vị trí và kích thước.",
          "2. Quan sát vùng tô đậm màu vàng/cam biểu diễn phần giao A ∩ B và các con số Area(A ∩ B), Area(A ∪ B), IoU tự động tính lại.",
          "3. Chỉnh ngưỡng IoU Threshold (0.30..0.80) để thấy ranh giới quyết định GIỮ hay LOẠI Box B trong thuật toán NMS."
        ]
      },
      points: [
        "IoU chuẩn hóa về đoạn [0, 1] nên bất biến với kích thước vật thể (vật lớn hay vật nhỏ đều so sánh công bằng).",
        "Đặt ngưỡng NMS quá thấp (vd 0.30) dễ xóa nhầm hai vật thể đứng sát nhau; đặt quá cao (vd 0.85) dễ sót khung trùng lặp.",
        "Quy trình NMS chuẩn sắp xếp các khung giảm dần theo confidence rồi lặp tham lam: chọn khung đỉnh → loại các khung trùng IoU ≥ ngưỡng."
      ],
      quiz: {
        q: "Box A và Box B đều có diện tích 100 px², phần giao nhau của chúng là 25 px². Hỏi IoU(A, B) bằng bao nhiêu?",
        options: [
          "0.25",
          "25 / (100 + 100 − 25) = 25 / 175 ≈ 0.143",
          "25 / 200 = 0.125"
        ],
        answer: 1,
        explain:
          "Theo công thức Hợp hai tập hợp: Area(A ∪ B) = Area(A) + Area(B) − Area(A ∩ B) = 100 + 100 − 25 = 175, nên IoU = 25 / 175 ≈ 0.143."
      },
      mount(box) {
        const BOX_A = { x: 105, y: 65, w: 150, h: 140, conf: 0.95 };
        let boxB = { x: 165, y: 95, size: 130, conf: 0.81 };
        let iouThresh = 0.50;

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Tương tác Bounding Box IoU &amp; NMS</span>
            <span class="badge mono" data-role="nms-badge">LOẠI BOX B</span>
          </div>

          <div class="split-2">
            <div class="svg-panel">
              <svg viewBox="0 0 440 280" width="440" height="280" style="touch-action:none;user-select:none;" data-role="svg">
                <defs>
                  <pattern id="grid-iou-${box.id}" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--border)" stroke-width="0.6" />
                  </pattern>
                </defs>
                <rect width="440" height="280" fill="url(#grid-iou-${box.id})" />

                <!-- Box A (Fixed Top Confidence) -->
                <rect x="${BOX_A.x}" y="${BOX_A.y}" width="${BOX_A.w}" height="${BOX_A.h}"
                  fill="color-mix(in srgb, var(--brand) 16%, transparent)"
                  stroke="var(--brand)" stroke-width="2.5" rx="4" />
                <text x="${BOX_A.x + 6}" y="${BOX_A.y - 6}" font-size="11.5" font-weight="700" class="mono" fill="var(--brand)">
                  Box A (Top · conf=${BOX_A.conf.toFixed(2)})
                </text>

                <!-- Intersection region -->
                <rect data-role="inter-rect" x="0" y="0" width="0" height="0"
                  fill="color-mix(in srgb, var(--warn) 38%, transparent)"
                  stroke="var(--warn)" stroke-width="1.5" stroke-dasharray="4 3" />

                <!-- Box B (Draggable) -->
                <rect data-role="box-b" x="${boxB.x}" y="${boxB.y}" width="${boxB.size}" height="${boxB.size}"
                  fill="color-mix(in srgb, var(--blue) 16%, transparent)"
                  stroke="var(--blue)" stroke-width="2.5" rx="4" style="cursor:grab;" />
                <text data-role="box-b-lbl" x="${boxB.x + 6}" y="${boxB.y + 16}" font-size="11.5" font-weight="700" class="mono" fill="var(--blue)" style="pointer-events:none;">
                  Box B (kéo tôi · conf=${boxB.conf.toFixed(2)})
                </text>
              </svg>
              <p style="margin:0.35rem 0 0;font-size:0.75rem;color:var(--muted);text-align:center;">
                Kéo khung xanh lam Box B trực tiếp trên hình hoặc dùng các thanh trượt bên cạnh
              </p>
            </div>

            <div style="display:flex;flex-direction:column;gap:0.55rem;">
              <div class="slider-row">
                <label>Box B tọa độ X</label>
                <input type="range" min="10" max="300" step="1" value="${boxB.x}" data-in="x">
                <span class="mono" data-out="x"></span>
              </div>
              <div class="slider-row">
                <label>Box B tọa độ Y</label>
                <input type="range" min="15" max="170" step="1" value="${boxB.y}" data-in="y">
                <span class="mono" data-out="y"></span>
              </div>
              <div class="slider-row">
                <label>Box B kích thước</label>
                <input type="range" min="60" max="170" step="2" value="${boxB.size}" data-in="size">
                <span class="mono" data-out="size"></span>
              </div>
              <div class="slider-row">
                <label>Ngưỡng IoU (NMS)</label>
                <input type="range" min="0.30" max="0.80" step="0.01" value="${iouThresh}" data-in="thresh">
                <span class="mono" data-out="thresh"></span>
              </div>

              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Phép đo hình học &amp; Quyết định NMS</strong>
                  <span class="mono" style="font-weight:700;" data-role="iou-pct"></span>
                </div>
                <table class="calc-table">
                  <tbody data-role="metrics-body"></tbody>
                </table>
                <div class="blend-box">
                  <div class="bar-track">
                    <div class="bar-fill" data-role="iou-bar" style="width:0%;"></div>
                  </div>
                  <span class="mono" style="font-size:0.78rem;" data-role="nms-explain"></span>
                </div>
              </div>
            </div>
          </div>
        `;

        const svg = box.querySelector('[data-role="svg"]');
        const rectB = box.querySelector('[data-role="box-b"]');
        const lblB = box.querySelector('[data-role="box-b-lbl"]');
        const interRect = box.querySelector('[data-role="inter-rect"]');
        const nmsBadge = box.querySelector('[data-role="nms-badge"]');
        const iouPct = box.querySelector('[data-role="iou-pct"]');
        const metricsBody = box.querySelector('[data-role="metrics-body"]');
        const iouBar = box.querySelector('[data-role="iou-bar"]');
        const nmsExplain = box.querySelector('[data-role="nms-explain"]');

        const ins = {
          x: box.querySelector('[data-in="x"]'),
          y: box.querySelector('[data-in="y"]'),
          size: box.querySelector('[data-in="size"]'),
          thresh: box.querySelector('[data-in="thresh"]')
        };
        const outs = {
          x: box.querySelector('[data-out="x"]'),
          y: box.querySelector('[data-out="y"]'),
          size: box.querySelector('[data-out="size"]'),
          thresh: box.querySelector('[data-out="thresh"]')
        };

        function render() {
          const ax1 = BOX_A.x, ay1 = BOX_A.y, ax2 = BOX_A.x + BOX_A.w, ay2 = BOX_A.y + BOX_A.h;
          const bx1 = boxB.x, by1 = boxB.y, bx2 = boxB.x + boxB.size, by2 = boxB.y + boxB.size;

          const ix1 = Math.max(ax1, bx1);
          const iy1 = Math.max(ay1, by1);
          const ix2 = Math.min(ax2, bx2);
          const iy2 = Math.min(ay2, by2);
          const iw = Math.max(0, ix2 - ix1);
          const ih = Math.max(0, iy2 - iy1);
          const inter = iw * ih;
          const areaA = BOX_A.w * BOX_A.h;
          const areaB = boxB.size * boxB.size;
          const union = areaA + areaB - inter;
          const iou = union > 0 ? inter / union : 0;
          const suppressed = iou >= iouThresh;

          rectB.setAttribute("x", boxB.x);
          rectB.setAttribute("y", boxB.y);
          rectB.setAttribute("width", boxB.size);
          rectB.setAttribute("height", boxB.size);
          rectB.setAttribute("stroke", suppressed ? "var(--danger)" : "var(--blue)");
          rectB.setAttribute("stroke-dasharray", suppressed ? "6 4" : "none");
          lblB.setAttribute("x", boxB.x + 6);
          lblB.setAttribute("y", boxB.y + 16);
          lblB.setAttribute("fill", suppressed ? "var(--danger)" : "var(--blue)");
          lblB.textContent = suppressed ? `Box B (BỊ LOẠI · 0.81)` : `Box B (GIỮ · 0.81)`;

          interRect.setAttribute("x", ix1);
          interRect.setAttribute("y", iy1);
          interRect.setAttribute("width", iw);
          interRect.setAttribute("height", ih);
          interRect.style.display = inter > 0 ? "block" : "none";

          ins.x.value = boxB.x;
          ins.y.value = boxB.y;
          ins.size.value = boxB.size;
          outs.x.textContent = `${Math.round(boxB.x)} px`;
          outs.y.textContent = `${Math.round(boxB.y)} px`;
          outs.size.textContent = `${Math.round(boxB.size)} px`;
          outs.thresh.textContent = iouThresh.toFixed(2);

          iouPct.textContent = `IoU = ${iou.toFixed(3)} (${(iou * 100).toFixed(1)}%)`;
          iouBar.style.width = `${(iou * 100).toFixed(1)}%`;
          iouBar.style.background = suppressed ? "var(--danger)" : "var(--brand)";

          nmsBadge.className = suppressed ? "badge badge-danger mono" : "badge badge-brand mono";
          nmsBadge.textContent = suppressed
            ? `LOẠI BOX B (IoU ${iou.toFixed(2)} ≥ ${iouThresh.toFixed(2)})`
            : `GIỮ BOX B (IoU ${iou.toFixed(2)} < ${iouThresh.toFixed(2)})`;

          metricsBody.innerHTML = `
            <tr><td>Area(Box A)</td><td class="mono">${BOX_A.w} × ${BOX_A.h} = ${areaA} px²</td></tr>
            <tr><td>Area(Box B)</td><td class="mono">${boxB.size} × ${boxB.size} = ${areaB} px²</td></tr>
            <tr class="is-top"><td>Area(A ∩ B) — Giao</td><td class="mono">${iw} × ${ih} = ${inter} px²</td></tr>
            <tr><td>Area(A ∪ B) — Hợp</td><td class="mono">${areaA} + ${areaB} − ${inter} = ${union} px²</td></tr>
            <tr class="is-top"><td>IoU = Giao / Hợp</td><td class="mono">${inter} / ${union} = <strong>${iou.toFixed(4)}</strong></td></tr>
          `;

          nmsExplain.textContent = suppressed
            ? `Kết luận NMS: IoU ≥ ${iouThresh.toFixed(2)} ⇒ Box B trùng vật thể với Box A nên bị loại (Suppress).`
            : `Kết luận NMS: IoU < ${iouThresh.toFixed(2)} ⇒ Box B đủ tách biệt để giữ lại (Keep).`;
        }

        // Pointer drag on SVG for Box B
        let drag = null;
        function svgPoint(ev) {
          const rect = svg.getBoundingClientRect();
          return {
            x: ((ev.clientX - rect.left) / rect.width) * 440,
            y: ((ev.clientY - rect.top) / rect.height) * 280
          };
        }
        rectB.addEventListener("pointerdown", (ev) => {
          const p = svgPoint(ev);
          drag = { dx: p.x - boxB.x, dy: p.y - boxB.y };
          rectB.setPointerCapture(ev.pointerId);
          rectB.style.cursor = "grabbing";
        });
        rectB.addEventListener("pointermove", (ev) => {
          if (!drag) return;
          const p = svgPoint(ev);
          boxB.x = Math.round(Math.max(5, Math.min(435 - boxB.size, p.x - drag.dx)));
          boxB.y = Math.round(Math.max(5, Math.min(275 - boxB.size, p.y - drag.dy)));
          render();
        });
        const stopDrag = () => {
          drag = null;
          rectB.style.cursor = "grab";
        };
        rectB.addEventListener("pointerup", stopDrag);
        rectB.addEventListener("pointercancel", stopDrag);

        ins.x.addEventListener("input", () => { boxB.x = parseInt(ins.x.value, 10); render(); });
        ins.y.addEventListener("input", () => { boxB.y = parseInt(ins.y.value, 10); render(); });
        ins.size.addEventListener("input", () => { boxB.size = parseInt(ins.size.value, 10); render(); });
        ins.thresh.addEventListener("input", () => { iouThresh = parseFloat(ins.thresh.value); render(); });

        render();
      }
    },

    /* ------------------------------------------------------------------
     * BƯỚC 3: Metric Learning & Cosine Similarity Threshold
     * ------------------------------------------------------------------*/
    {
      id: "step-3",
      num: 3,
      title: "Metric Learning & Ngưỡng Cosine Similarity — Cân bằng FAR và FRR",
      problem:
        "Trong hệ thống nhận diện danh tính 1-vs-N, ngay cả hai ảnh cùng một người cũng cho vector đặc trưng hơi khác nhau. Đặt ngưỡng tương đồng Cosine quá thấp sẽ cho người lạ lọt qua (FAR tăng), đặt quá cao lại chặn nhầm chính chủ (FRR tăng).",
      theory: {
        summary: "So khớp embedding bằng Cosine Similarity và đánh đổi bảo mật (FAR) vs trải nghiệm (FRR)",
        formula: "cos(u, v) = (u · v) / (‖u‖ · ‖v‖)   |   FAR = FP / (FP + TN)   |   FRR = FN / (TP + FN)",
        cards: [
          {
            label: "Cosine Similarity",
            desc: "Đo góc giữa hai vector đặc trưng trên mặt cầu đơn vị: +1 là trùng hướng hoàn toàn, 0 là trực giao, bất biến độ sáng tỉ lệ."
          },
          {
            label: "FAR (False Acceptance Rate)",
            desc: "Tỉ lệ nhận nhầm người lạ: số cặp Khác người bị đoán trùng (FP) chia cho tổng số cặp Khác người (FP + TN)."
          },
          {
            label: "FRR (False Rejection Rate)",
            desc: "Tỉ lệ từ chối nhầm chính chủ: số cặp Cùng người bị đoán trượt (FN) chia cho tổng số cặp Cùng người (TP + FN)."
          }
        ],
        steps: [
          "1. Tính cos(u, v) từ tích vô hướng và chuẩn L2 thực tế của 6 cặp embedding (3 Cùng người, 3 Khác người).",
          "2. Kéo thanh ngưỡng Similarity Threshold τ (0.50 .. 0.95): cặp nào có cos(u, v) ≥ τ sẽ được hệ thống Accept (Khớp).",
          "3. Theo dõi ma trận TP/FP/TN/FN và hai thanh tỉ lệ FAR / FRR biến thiên ngược chiều nhau."
        ]
      },
      points: [
        "Metric Learning (Triplet Loss, ArcFace) huấn luyện mạng sao cho khoảng cách góc cùng danh tính thu hẹp và khác danh tính đẩy ra xa.",
        "FAR và FRR luôn đánh đổi nhau khi dịch chuyển ngưỡng τ; giao điểm FAR = FRR gọi là Equal Error Rate (EER).",
        "Hệ thống ngân hàng/mở khóa ưu tiên FAR ≈ 0 (chấp nhận tăng nhẹ FRR); hệ thống gợi ý/điểm danh nới τ để giảm FRR."
      ],
      quiz: {
        q: "Khi tăng ngưỡng Cosine Similarity τ từ 0.70 lên 0.88 để tăng bảo mật, điều gì xảy ra với FAR và FRR?",
        options: [
          "Cả FAR và FRR đều giảm về 0%.",
          "FAR (nhận nhầm người lạ) giảm xuống, nhưng FRR (từ chối nhầm chính chủ) tăng lên.",
          "FAR tăng lên và FRR giảm xuống."
        ],
        answer: 1,
        explain:
          "Ngưỡng τ càng cao thì hệ thống càng khắt khe: kẻ lạ khó vượt ngưỡng hơn (FAR giảm), nhưng ảnh chính chủ trong điều kiện ánh sáng xấu cũng dễ bị loại hơn (FRR tăng)."
      },
      mount(box) {
        const PAIRS = [
          {
            id: "P1",
            label: "Minh A (chính diện ↔ chuẩn sáng)",
            same: true,
            u: [0.80, 0.45, -0.25, 0.30],
            v: [0.78, 0.40, 0.05, 0.47]
          },
          {
            id: "P2",
            label: "Lan B (thẳng ↔ nghiêng 15°)",
            same: true,
            u: [0.70, -0.50, 0.35, 0.36],
            v: [0.52, -0.15, 0.65, 0.52]
          },
          {
            id: "P3",
            label: "Hùng C (không kính ↔ đeo kính)",
            same: true,
            u: [0.60, 0.55, 0.45, -0.36],
            v: [0.90, 0.10, 0.02, -0.42]
          },
          {
            id: "P4",
            label: "Minh A ↔ Tuấn D (anh em giống nét)",
            same: false,
            u: [0.80, 0.45, -0.25, 0.30],
            v: [0.62, 0.40, 0.32, 0.59]
          },
          {
            id: "P5",
            label: "Lan B ↔ Hà E (cùng kiểu tóc)",
            same: false,
            u: [0.70, -0.50, 0.35, 0.36],
            v: [0.45, -0.10, 0.75, -0.12]
          },
          {
            id: "P6",
            label: "Hùng C ↔ Khanh F (khác biệt rõ)",
            same: false,
            u: [0.60, 0.55, 0.45, -0.36],
            v: [0.15, 0.68, 0.55, 0.41]
          }
        ];

        function cosine(u, v) {
          let dot = 0, nu = 0, nv = 0;
          for (let i = 0; i < u.length; i++) {
            dot += u[i] * v[i];
            nu += u[i] * u[i];
            nv += v[i] * v[i];
          }
          return dot / (Math.sqrt(nu) * Math.sqrt(nv));
        }

        const COMPUTED = PAIRS.map((p) => ({ ...p, cos: cosine(p.u, p.v) }));
        let thresh = 0.77;

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Bộ so khớp danh tính 1-vs-N (Cosine Similarity)</span>
            <span class="badge badge-blue mono" data-role="acc-badge">Accuracy: —</span>
          </div>

          <div class="slider-row">
            <label>Ngưỡng Cosine τ</label>
            <input type="range" min="0.50" max="0.95" step="0.01" value="${thresh}" data-role="thresh">
            <span class="mono" data-role="thresh-val">${thresh.toFixed(2)}</span>
          </div>

          <div class="svg-panel">
            <svg viewBox="0 0 640 105" width="640" height="105" data-role="axis-svg"></svg>
          </div>

          <div class="split-2">
            <div class="calc-wrap">
              <div class="calc-head">
                <strong>6 cặp Embedding thực tế (4D vectors)</strong>
                <span class="mono" style="color:var(--muted);">cos ≥ τ ⇒ Accept</span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr>
                    <th>Cặp mẫu</th>
                    <th>Thật</th>
                    <th>cos(u,v)</th>
                    <th>Kết quả</th>
                  </tr>
                </thead>
                <tbody data-role="pair-body"></tbody>
              </table>
            </div>

            <div style="display:flex;flex-direction:column;gap:0.65rem;">
              <div class="vote-grid" data-role="cm-grid"></div>

              <div class="svg-panel" style="display:flex;flex-direction:column;gap:0.55rem;">
                <div style="font-size:0.8rem;font-weight:700;color:var(--muted);">Đánh đổi sai số theo ngưỡng τ</div>
                <div class="attn-bars" data-role="err-bars"></div>
              </div>
            </div>
          </div>
        `;

        const threshIn = box.querySelector('[data-role="thresh"]');
        const threshVal = box.querySelector('[data-role="thresh-val"]');
        const accBadge = box.querySelector('[data-role="acc-badge"]');
        const axisSvg = box.querySelector('[data-role="axis-svg"]');
        const pairBody = box.querySelector('[data-role="pair-body"]');
        const cmGrid = box.querySelector('[data-role="cm-grid"]');
        const errBars = box.querySelector('[data-role="err-bars"]');

        function render() {
          threshVal.textContent = thresh.toFixed(2);
          let tp = 0, fp = 0, tn = 0, fn = 0;

          pairBody.innerHTML = COMPUTED.map((p) => {
            const accept = p.cos >= thresh;
            let tag = "";
            let cls = "";
            if (p.same && accept) { tp++; tag = "TP ✓ Đúng"; cls = "is-top"; }
            else if (p.same && !accept) { fn++; tag = "FN ✗ Từ chối nhầm"; }
            else if (!p.same && accept) { fp++; tag = "FP ✗ Nhận nhầm lạ"; }
            else { tn++; tag = "TN ✓ Chặn đúng"; cls = "is-top"; }

            const color = (p.same && accept) || (!p.same && !accept) ? "var(--brand)" : "var(--danger)";
            return `
              <tr class="${cls}">
                <td>${p.label}</td>
                <td class="mono">${p.same ? "Cùng" : "Khác"}</td>
                <td class="mono">${p.cos.toFixed(3)}</td>
                <td class="mono" style="color:${color};font-weight:700;">${tag}</td>
              </tr>
            `;
          }).join("");

          const far = fp / (fp + tn);
          const frr = fn / (tp + fn);
          const acc = (tp + tn) / COMPUTED.length;

          accBadge.textContent = `Độ chính xác: ${tp + tn}/6 (${(acc * 100).toFixed(0)}%)`;
          accBadge.className =
            acc === 1 ? "badge badge-brand mono" : acc >= 0.8 ? "badge badge-blue mono" : "badge badge-warn mono";

          cmGrid.innerHTML = `
            <div class="vote-card ${tp > 0 ? "is-right" : ""}">
              <div style="color:var(--muted);font-size:0.75rem;">TP (Cùng → Accept)</div>
              <div class="mono" style="font-size:1.15rem;font-weight:700;">${tp} / 3</div>
            </div>
            <div class="vote-card ${fp > 0 ? "is-wrong" : ""}">
              <div style="color:var(--muted);font-size:0.75rem;">FP (Khác → Accept)</div>
              <div class="mono" style="font-size:1.15rem;font-weight:700;">${fp} / 3</div>
            </div>
            <div class="vote-card ${tn > 0 ? "is-right" : ""}">
              <div style="color:var(--muted);font-size:0.75rem;">TN (Khác → Reject)</div>
              <div class="mono" style="font-size:1.15rem;font-weight:700;">${tn} / 3</div>
            </div>
            <div class="vote-card ${fn > 0 ? "is-wrong" : ""}">
              <div style="color:var(--muted);font-size:0.75rem;">FN (Cùng → Reject)</div>
              <div class="mono" style="font-size:1.15rem;font-weight:700;">${fn} / 3</div>
            </div>
          `;

          errBars.innerHTML = `
            <div class="bar-row">
              <span title="False Acceptance Rate">FAR (Nhận nhầm)</span>
              <div class="bar-track"><div class="bar-fill" style="width:${(far * 100).toFixed(1)}%;background:var(--danger);"></div></div>
              <span class="mono">${(far * 100).toFixed(1)}%</span>
            </div>
            <div class="bar-row">
              <span title="False Rejection Rate">FRR (Chặn nhầm)</span>
              <div class="bar-track"><div class="bar-fill" style="width:${(frr * 100).toFixed(1)}%;background:var(--warn);"></div></div>
              <span class="mono">${(frr * 100).toFixed(1)}%</span>
            </div>
          `;

          // Number line plot [0.45 .. 1.00]
          const xMin = 0.45, xMax = 1.00, padL = 36, padR = 24;
          const mapX = (v) => padL + ((v - xMin) / (xMax - xMin)) * (640 - padL - padR);
          const tx = mapX(thresh);
          const dots = COMPUTED.map((p) => {
            const cx = mapX(p.cos);
            const cy = p.same ? 34 : 66;
            const col = p.same ? "var(--brand)" : "var(--danger)";
            return `
              <circle cx="${cx.toFixed(1)}" cy="${cy}" r="7" fill="${col}" stroke="var(--surface)" stroke-width="1.5" />
              <text x="${cx.toFixed(1)}" y="${cy - 11}" text-anchor="middle" font-size="10" class="mono" fill="var(--text)">${p.id} (${p.cos.toFixed(2)})</text>
            `;
          }).join("");

          axisSvg.innerHTML = `
            <rect x="${padL}" y="14" width="${(tx - padL).toFixed(1)}" height="70" fill="color-mix(in srgb, var(--danger) 8%, transparent)" />
            <rect x="${tx.toFixed(1)}" y="14" width="${(640 - padR - tx).toFixed(1)}" height="70" fill="color-mix(in srgb, var(--brand) 9%, transparent)" />
            <line x1="${padL}" y1="50" x2="${640 - padR}" y2="50" stroke="var(--border)" stroke-width="2" />
            <line x1="${tx.toFixed(1)}" y1="10" x2="${tx.toFixed(1)}" y2="88" stroke="var(--blue)" stroke-width="2.5" stroke-dasharray="4 3" />
            <text x="${tx.toFixed(1)}" y="99" text-anchor="middle" font-size="11" font-weight="700" class="mono" fill="var(--blue)">τ=${thresh.toFixed(2)}</text>
            <text x="${padL}" y="99" font-size="10" class="mono" fill="var(--muted)">0.45 (Reject)</text>
            <text x="${640 - padR}" y="99" text-anchor="end" font-size="10" class="mono" fill="var(--muted)">1.00 (Accept)</text>
            ${dots}
          `;
        }

        threshIn.addEventListener("input", () => {
          thresh = parseFloat(threshIn.value);
          render();
        });

        render();
      }
    }
  ]
};
