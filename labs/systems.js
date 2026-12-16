window.BYOX_LABS = window.BYOX_LABS || {};

(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k === "html") node.innerHTML = v;
      else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, String(v));
    }
    for (const c of children) {
      if (c != null) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return node;
  }

  function svgEl(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "text") node.textContent = v;
      else node.setAttribute(k, String(v));
    }
    for (const c of children) {
      if (c != null) node.appendChild(c);
    }
    return node;
  }

  function hex(n, width = 2) {
    return "0x" + (n >>> 0).toString(16).toUpperCase().padStart(width, "0");
  }

  function bin(n, width = 4) {
    return (n >>> 0).toString(2).padStart(width, "0");
  }

  function palette(helpers) {
    const dark = helpers.isDark();
    return {
      dark,
      bg: dark ? "#0b1117" : "#f8fafc",
      surface: dark ? "#131b24" : "#ffffff",
      surfaceAlt: dark ? "#192430" : "#f1f5f9",
      border: dark ? "#263445" : "#cbd5e1",
      text: dark ? "#e6edf3" : "#0f172a",
      muted: dark ? "#94a3b8" : "#475569",
      brand: dark ? "#34d399" : "#047857",
      brandSoft: dark ? "#0c2b22" : "#ecfdf5",
      blue: dark ? "#60a5fa" : "#1d4ed8",
      blueSoft: dark ? "#0f2038" : "#eff6ff",
      warn: dark ? "#fbbf24" : "#b45309",
      warnSoft: dark ? "#2b1e08" : "#fffbeb",
      danger: dark ? "#f87171" : "#b91c1c",
      dangerSoft: dark ? "#321216" : "#fef2f2"
    };
  }

  // =========================================================================
  // 1. PROCESSOR
  // =========================================================================
  window.BYOX_LABS["processor"] = {
    summary:
      "Một bộ vi xử lý đi từ cổng logic cộng từng bit (Full Adder 4-bit), đến vòng lặp điều khiển Fetch → Decode → Execute trong CPU, và cuối cùng dùng bộ nhớ đệm L1 Cache ánh xạ trực tiếp để rút ngắn độ trễ truy xuất RAM hàng trăm chu kỳ.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "4-Bit Binary Full Adder — Chuỗi Cộng Ripple-Carry",
        problem:
          "CPU không hiểu số thập phân; mọi phép cộng số nguyên bắt đầu từ việc nối các bộ cộng toàn phần 1-bit (Full Adder) sao cho bit nhớ Cout của hàng thấp truyền vào Cin của hàng kế tiếp.",
        theory: {
          summary: "Logic tổ hợp 1-Bit Full Adder & Lan truyền bit nhớ (Ripple-Carry)",
          formula: "Sum = A ⊕ B ⊕ Cin   |   Cout = (A & B) | (Cin & (A ⊕ B))",
          cards: [
            { label: "Half vs Full Adder", desc: "Half Adder chỉ cộng A + B; Full Adder nhận thêm Cin từ bit thấp hơn nên mới ghép thành bộ cộng N-bit được." },
            { label: "Ripple-Carry Delay", desc: "Bit tổng S[3] ở hàng cao nhất phải đợi bit nhớ C[1] → C[2] → C[3] lan truyền tuần tự qua cả 4 tầng." },
            { label: "Overflow 4-bit", desc: "Khi phép cộng không dấu vượt quá 15 (2^4 - 1), cờ Carry Out (C4 = 1) bật lên báo tràn 4-bit." }
          ],
          steps: [
            "Với mỗi vị trí bit i (từ 0 đến 3), tính nửa tổng p_i = A[i] ⊕ B[i] và bit sinh nhớ g_i = A[i] & B[i].",
            "Tổng đầu ra tại bit i là Sum[i] = p_i ⊕ Cin[i]; bit nhớ ra là Cout[i] = g_i | (Cin[i] & p_i).",
            "Nối dây Cout[i] vào Cin[i+1]; kết quả 4-bit là {Cout[3], Sum[3..0]}."
          ]
        },
        points: [
          "Phép XOR (⊕) tạo bit tổng còn phép AND (&) + OR (|) sinh bit nhớ truyền lên tầng cao hơn.",
          "Dây nhớ C1 → C2 → C3 → C4 tạo thành nút thắt độ trễ tuyến tính O(n) trên mạch Ripple-Carry.",
          "Nếu C4 = 1, kết quả vượt quá 15 (0b1111) và gây tràn thanh ghi 4-bit không dấu."
        ],
        quiz: {
          q: "Tại một bộ Full Adder 1-bit với A=1, B=1, Cin=1, cặp (Sum, Cout) nhận giá trị nào?",
          options: ["Sum = 0, Cout = 1", "Sum = 1, Cout = 1", "Sum = 1, Cout = 0"],
          answer: 1,
          explain: "1 + 1 + 1 = 3 trong hệ nhị phân là 11₂, nên Sum = 1⊕1⊕1 = 1 và Cout = (1&1)|(1&(1⊕1)) = 1."
        },
        mount(box, helpers) {
          const state = {
            a: [1, 0, 1, 0], // A[0..3], A3 là MSB -> 0b0101 = 5
            b: [1, 1, 0, 0], // B[0..3] -> 0b0011 = 3
            cin: 0
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: Bộ Cộng Nhị Phân 4-Bit (Ripple-Carry)</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" data-preset="5,3,0">5 + 3</button>
                <button type="button" class="btn-chip" data-preset="9,6,0">9 + 6</button>
                <button type="button" class="btn-chip" data-preset="15,1,0">15 + 1 (Tràn)</button>
                <button type="button" class="btn-chip" data-preset="7,8,1">7 + 8 + Cin</button>
              </div>
            </div>
            <div class="split-2">
              <div class="lab-controls" style="background:var(--surface);padding:0.65rem;border:1px solid var(--border);border-radius:10px;justify-content:space-between;">
                <div>
                  <div style="font-size:0.78rem;color:var(--muted);margin-bottom:0.35rem;">Thanh ghi A (MSB → LSB)</div>
                  <div class="word-chips" data-bits="a"></div>
                </div>
                <div class="mono" style="font-size:1rem;font-weight:700;" data-dec-a></div>
              </div>
              <div class="lab-controls" style="background:var(--surface);padding:0.65rem;border:1px solid var(--border);border-radius:10px;justify-content:space-between;">
                <div>
                  <div style="font-size:0.78rem;color:var(--muted);margin-bottom:0.35rem;">Thanh ghi B (MSB → LSB) + Cin</div>
                  <div class="word-chips" data-bits="b"></div>
                </div>
                <div class="mono" style="font-size:1rem;font-weight:700;" data-dec-b></div>
              </div>
            </div>
            <div class="svg-panel" data-svg-wrap></div>
            <div class="calc-wrap">
              <div class="calc-head">
                <span class="mono" style="font-weight:700;" data-summary></span>
                <span class="badge" data-ovf-badge></span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr>
                    <th>Bit i</th>
                    <th>A[i]</th>
                    <th>B[i]</th>
                    <th>Cin[i]</th>
                    <th>p = A⊕B</th>
                    <th>Sum = p⊕Cin</th>
                    <th>Cout = (A&amp;B)|(Cin&amp;p)</th>
                  </tr>
                </thead>
                <tbody data-tbody></tbody>
              </table>
            </div>
          `;

          const bitsA = box.querySelector('[data-bits="a"]');
          const bitsB = box.querySelector('[data-bits="b"]');
          const decAEl = box.querySelector("[data-dec-a]");
          const decBEl = box.querySelector("[data-dec-b]");
          const svgWrap = box.querySelector("[data-svg-wrap]");
          const summaryEl = box.querySelector("[data-summary]");
          const ovfBadge = box.querySelector("[data-ovf-badge]");
          const tbody = box.querySelector("[data-tbody]");

          box.querySelectorAll("[data-preset]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const [va, vb, vc] = btn.dataset.preset.split(",").map(Number);
              for (let i = 0; i < 4; i++) {
                state.a[i] = (va >> i) & 1;
                state.b[i] = (vb >> i) & 1;
              }
              state.cin = vc;
              render();
            });
          });

          function compute() {
            const rows = [];
            let c = state.cin;
            let sumVal = 0;
            for (let i = 0; i < 4; i++) {
              const a = state.a[i];
              const b = state.b[i];
              const p = a ^ b;
              const sum = p ^ c;
              const cout = (a & b) | (c & p);
              rows.push({ i, a, b, cin: c, p, sum, cout });
              sumVal |= sum << i;
              c = cout;
            }
            const decA = state.a.reduce((acc, v, i) => acc | (v << i), 0);
            const decB = state.b.reduce((acc, v, i) => acc | (v << i), 0);
            return { rows, sumVal, cout4: c, total: sumVal + (c << 4), decA, decB };
          }

          function render() {
            const pal = palette(helpers);
            const res = compute();

            bitsA.innerHTML = "";
            bitsB.innerHTML = "";
            for (let i = 3; i >= 0; i--) {
              const ba = el("button", {
                type: "button",
                class: "btn-chip mono",
                "aria-pressed": state.a[i] ? "true" : "false",
                text: `A${i}:${state.a[i]}`,
                onClick: () => { state.a[i] ^= 1; render(); }
              });
              bitsA.appendChild(ba);

              const bb = el("button", {
                type: "button",
                class: "btn-chip mono",
                "aria-pressed": state.b[i] ? "true" : "false",
                text: `B${i}:${state.b[i]}`,
                onClick: () => { state.b[i] ^= 1; render(); }
              });
              bitsB.appendChild(bb);
            }
            bitsB.appendChild(el("button", {
              type: "button",
              class: "btn-chip mono",
              "aria-pressed": state.cin ? "true" : "false",
              text: `Cin:${state.cin}`,
              onClick: () => { state.cin ^= 1; render(); }
            }));

            decAEl.textContent = `A = ${res.decA} (0b${bin(res.decA, 4)})`;
            decBEl.textContent = `B = ${res.decB} (0b${bin(res.decB, 4)})`;

            // Draw SVG Ripple-Carry Chain (FA3 on left .. FA0 on right so bit order matches MSB->LSB)
            svgWrap.innerHTML = "";
            const svg = svgEl("svg", { viewBox: "0 0 700 185", width: "700", height: "185", role: "img", "aria-label": "Mạch cộng 4-bit ripple carry" });

            // Final Cout line on far left
            const c4Color = res.cout4 ? pal.danger : pal.border;
            svg.appendChild(svgEl("line", { x1: 68, y1: 92, x2: 28, y2: 92, stroke: c4Color, "stroke-width": res.cout4 ? 3 : 2 }));
            svg.appendChild(svgEl("text", { x: 12, y: 82, fill: res.cout4 ? pal.danger : pal.muted, "font-size": 12, "font-family": "monospace", "font-weight": 700, text: `C4=${res.cout4}` }));

            for (let idx = 0; idx < 4; idx++) {
              const bit = 3 - idx; // 3, 2, 1, 0 left to right
              const r = res.rows[bit];
              const x = 75 + idx * 145;
              const y = 55;
              const w = 104;
              const h = 72;

              // Inputs A[bit], B[bit] from top
              svg.appendChild(svgEl("line", { x1: x + 32, y1: 22, x2: x + 32, y2: y, stroke: r.a ? pal.blue : pal.border, "stroke-width": r.a ? 2.5 : 1.5 }));
              svg.appendChild(svgEl("text", { x: x + 22, y: 16, fill: r.a ? pal.blue : pal.muted, "font-size": 12, "font-family": "monospace", "font-weight": 700, text: `A${bit}=${r.a}` }));

              svg.appendChild(svgEl("line", { x1: x + 74, y1: 22, x2: x + 74, y2: y, stroke: r.b ? pal.blue : pal.border, "stroke-width": r.b ? 2.5 : 1.5 }));
              svg.appendChild(svgEl("text", { x: x + 64, y: 16, fill: r.b ? pal.blue : pal.muted, "font-size": 12, "font-family": "monospace", "font-weight": 700, text: `B${bit}=${r.b}` }));

              // Box
              const activeBox = r.sum || r.cout;
              svg.appendChild(svgEl("rect", {
                x, y, width: w, height: h, rx: 10,
                fill: activeBox ? pal.brandSoft : pal.surfaceAlt,
                stroke: activeBox ? pal.brand : pal.border,
                "stroke-width": 2
              }));
              svg.appendChild(svgEl("text", { x: x + w / 2, y: y + 26, "text-anchor": "middle", fill: pal.text, "font-size": 13, "font-weight": 700, "font-family": "monospace", text: `FA${bit}` }));
              svg.appendChild(svgEl("text", { x: x + w / 2, y: y + 46, "text-anchor": "middle", fill: pal.muted, "font-size": 11, "font-family": "monospace", text: `p=${r.p} c=${r.cin}` }));
              svg.appendChild(svgEl("text", { x: x + w / 2, y: y + 62, "text-anchor": "middle", fill: r.cout ? pal.warn : pal.muted, "font-size": 11, "font-family": "monospace", text: `Cout=${r.cout}` }));

              // Carry wire from right (bit-1) into this box, or Cin0 on rightmost
              if (bit > 0) {
                const prevRow = res.rows[bit - 1];
                const wireColor = prevRow.cout ? pal.warn : pal.border;
                svg.appendChild(svgEl("line", { x1: x + w + 41, y1: 92, x2: x + w, y2: 92, stroke: wireColor, "stroke-width": prevRow.cout ? 3 : 1.8 }));
                svg.appendChild(svgEl("text", { x: x + w + 10, y: 84, fill: prevRow.cout ? pal.warn : pal.muted, "font-size": 11, "font-family": "monospace", "font-weight": 700, text: `C${bit}=${prevRow.cout}` }));
              } else {
                const cinColor = state.cin ? pal.warn : pal.border;
                svg.appendChild(svgEl("line", { x1: x + w + 46, y1: 92, x2: x + w, y2: 92, stroke: cinColor, "stroke-width": state.cin ? 3 : 1.8 }));
                svg.appendChild(svgEl("text", { x: x + w + 6, y: 84, fill: state.cin ? pal.warn : pal.muted, "font-size": 11, "font-family": "monospace", "font-weight": 700, text: `Cin=${state.cin}` }));
              }

              // Output Sum[bit] downward
              svg.appendChild(svgEl("line", { x1: x + w / 2, y1: y + h, x2: x + w / 2, y2: 158, stroke: r.sum ? pal.brand : pal.border, "stroke-width": r.sum ? 3 : 1.5 }));
              svg.appendChild(svgEl("text", { x: x + w / 2, y: 174, "text-anchor": "middle", fill: r.sum ? pal.brand : pal.muted, "font-size": 13, "font-family": "monospace", "font-weight": 700, text: `S${bit}=${r.sum}` }));
            }
            svgWrap.appendChild(svg);

            summaryEl.textContent = `${res.decA} + ${res.decB}${state.cin ? " + 1" : ""} = ${res.total}  |  4-bit Sum = 0b${bin(res.sumVal, 4)} (${res.sumVal})`;
            ovfBadge.className = res.cout4 ? "badge badge-danger" : "badge badge-brand";
            ovfBadge.textContent = res.cout4 ? "OVERFLOW 4-BIT (C4 = 1)" : "Trong phạm vi 4-bit (C4 = 0)";

            tbody.innerHTML = "";
            for (const r of [...res.rows].reverse()) {
              const tr = el("tr", { class: r.sum || r.cout ? "is-top" : "" }, [
                el("td", { class: "mono", text: `Bit ${r.i}` }),
                el("td", { class: "mono", text: String(r.a) }),
                el("td", { class: "mono", text: String(r.b) }),
                el("td", { class: "mono", text: String(r.cin) }),
                el("td", { class: "mono", text: String(r.p) }),
                el("td", { class: "mono", text: String(r.sum) }),
                el("td", { class: "mono", text: String(r.cout) })
              ]);
              tbody.appendChild(tr);
            }
          }

          helpers.onThemeChange(render);
          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Fetch → Decode → Execute — Chu Trình Máy Tính Mini-CPU",
        problem:
          "CPU không biết trước cả chương trình; nó chỉ lặp đi lặp lại 3 nhịp đồng hồ: nạp mã máy tại địa chỉ PC (Fetch), tách Opcode & Toán hạng (Decode), rồi thực thi vào ALU/RAM (Execute).",
        theory: {
          summary: "Chu trình điều khiển Von Neumann & Thanh ghi PC / IR / R0",
          formula: "Fetch: IR ← RAM[PC], PC ← PC + 1   →   Decode: (op, addr) ← IR   →   Execute: R0 / RAM",
          cards: [
            { label: "PC (Program Counter)", desc: "Giữ địa chỉ lệnh kế tiếp trong RAM. Tự động tăng +1 ngay khi Fetch xong." },
            { label: "IR (Instruction Register)", desc: "Lưu từ lệnh 16-bit vừa nạp để bộ giải mã cắt 4-bit cao (Opcode) và 12-bit thấp (Địa chỉ)." },
            { label: "Kiến trúc Von Neumann", desc: "Lệnh (RAM[0..3]) và Dữ liệu (RAM[4..7]) nằm chung trong một không gian địa chỉ bộ nhớ." }
          ],
          steps: [
            "FETCH: Đọc 16-bit từ RAM[PC] đưa vào thanh ghi IR, sau đó tăng PC += 1.",
            "DECODE: Cắt Opcode = (IR >> 12) & 0xF (1=LOAD, 2=ADD, 3=STORE, F=HALT) và Addr = IR & 0xFFF.",
            "EXECUTE: Thực hiện LOAD R0←RAM[Addr], ADD R0+=RAM[Addr], STORE RAM[Addr]←R0 hoặc dừng CPU (HALT)."
          ]
        },
        points: [
          "Lệnh và dữ liệu cùng nằm trong RAM dạng các con số 16-bit; chỉ ngữ cảnh PC mới biến RAM[0..3] thành lệnh.",
          "Thanh ghi IR giữ nguyên mã nhị phân 16-bit suốt pha Decode và Execute để mạch điều khiển không phải đọc lại RAM.",
          "Lệnh STORE ghi ngược kết quả từ thanh ghi R0 về lại RAM[6], hoàn tất một vòng xử lý dữ liệu."
        ],
        quiz: {
          q: "Nếu trước lệnh LOAD ở địa chỉ PC=0 ta thực hiện pha Fetch, giá trị PC ngay sau pha Fetch là bao nhiêu?",
          options: ["Vẫn bằng 0 cho tới khi Execute xong", "Tăng lên 1 để trỏ tới lệnh tiếp theo", "Nhảy thẳng tới địa chỉ dữ liệu [4]"],
          answer: 1,
          explain: "Ở pha Fetch, CPU nạp RAM[PC] vào IR và tăng PC lên PC + 1 ngay để chuẩn bị cho chu kỳ tiếp theo."
        },
        mount(box) {
          const OPS = {
            0x1: { name: "LOAD", asm: (a) => `LOAD R0, [${a}]` },
            0x2: { name: "ADD", asm: (a) => `ADD R0, [${a}]` },
            0x3: { name: "STORE", asm: (a) => `STORE R0, [${a}]` },
            0xF: { name: "HALT", asm: () => "HALT" }
          };

          const state = {
            pc: 0,
            ir: 0,
            r0: 0,
            stage: "READY_FETCH", // READY_FETCH | READY_DECODE | READY_EXECUTE | HALTED
            decoded: null,
            data4: 12,
            data5: 30,
            ram6: 0,
            ram7: 0,
            lastFetchedAddr: null,
            lastDataAddr: null,
            log: ["CPU khởi động: PC=0, chờ pha Fetch."]
          };

          function getRam() {
            return [
              { addr: 0, val: 0x1004, kind: "CODE", note: "LOAD R0, [4]" },
              { addr: 1, val: 0x2005, kind: "CODE", note: "ADD R0, [5]" },
              { addr: 2, val: 0x3006, kind: "CODE", note: "STORE R0, [6]" },
              { addr: 3, val: 0xF000, kind: "CODE", note: "HALT" },
              { addr: 4, val: state.data4, kind: "DATA", note: "Toán hạng A" },
              { addr: 5, val: state.data5, kind: "DATA", note: "Toán hạng B" },
              { addr: 6, val: state.ram6, kind: "DATA", note: "Kết quả đầu ra" },
              { addr: 7, val: state.ram7, kind: "DATA", note: "Dự phòng" }
            ];
          }

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: Mini-CPU (Fetch → Decode → Execute)</span>
              <div class="lab-controls">
                <button type="button" data-btn="fetch">1. Fetch</button>
                <button type="button" data-btn="decode">2. Decode</button>
                <button type="button" data-btn="execute">3. Execute</button>
                <button type="button" class="btn-danger" data-btn="reset">Reset</button>
              </div>
            </div>
            <div class="agent-steps" data-stages>
              <div class="agent-step" data-st="FETCH">1. FETCH<br><span style="font-size:0.74rem;color:var(--muted);">IR ← RAM[PC]; PC++</span></div>
              <div class="agent-step" data-st="DECODE">2. DECODE<br><span style="font-size:0.74rem;color:var(--muted);">Tách Opcode &amp; Addr</span></div>
              <div class="agent-step" data-st="EXECUTE">3. EXECUTE<br><span style="font-size:0.74rem;color:var(--muted);">ALU / Đọc-Ghi RAM</span></div>
            </div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Thanh ghi CPU (Registers)</strong>
                  <span class="badge badge-blue mono" data-stage-badge></span>
                </div>
                <div style="padding:0.7rem;display:flex;flex-direction:column;gap:0.55rem;">
                  <div class="vote-grid">
                    <div class="vote-card"><div style="font-size:0.72rem;color:var(--muted);">PC</div><div class="mono" style="font-size:1.15rem;font-weight:700;" data-reg-pc></div></div>
                    <div class="vote-card"><div style="font-size:0.72rem;color:var(--muted);">R0 (Accumulator)</div><div class="mono" style="font-size:1.15rem;font-weight:700;" data-reg-r0></div></div>
                  </div>
                  <div class="vote-card">
                    <div style="font-size:0.72rem;color:var(--muted);">IR (16-bit Instruction Register)</div>
                    <div class="mono" style="font-size:0.95rem;font-weight:700;" data-reg-ir></div>
                    <div class="mono" style="font-size:0.78rem;color:var(--blue);margin-top:0.2rem;" data-dec-view></div>
                  </div>
                  <div class="split-2">
                    <label style="font-size:0.78rem;display:flex;flex-direction:column;gap:0.25rem;">
                      <span>Sửa RAM[4] (0..255):</span>
                      <input type="number" class="lab-input mono" min="0" max="255" data-edit="4" value="12">
                    </label>
                    <label style="font-size:0.78rem;display:flex;flex-direction:column;gap:0.25rem;">
                      <span>Sửa RAM[5] (0..255):</span>
                      <input type="number" class="lab-input mono" min="0" max="255" data-edit="5" value="30">
                    </label>
                  </div>
                </div>
              </div>
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Bộ nhớ RAM (8 ô × 16-bit)</strong>
                  <span style="font-size:0.74rem;color:var(--muted);">[0..3] Mã lệnh · [4..7] Dữ liệu</span>
                </div>
                <table class="calc-table">
                  <thead><tr><th>Địa chỉ</th><th>Loại</th><th>Giá trị (Hex / Dec)</th><th>Ý nghĩa</th></tr></thead>
                  <tbody data-ram-body></tbody>
                </table>
              </div>
            </div>
            <div class="log-box" data-log></div>
          `;

          const btnFetch = box.querySelector('[data-btn="fetch"]');
          const btnDecode = box.querySelector('[data-btn="decode"]');
          const btnExecute = box.querySelector('[data-btn="execute"]');
          const btnReset = box.querySelector('[data-btn="reset"]');
          const in4 = box.querySelector('[data-edit="4"]');
          const in5 = box.querySelector('[data-edit="5"]');

          function doFetch() {
            if (state.stage !== "READY_FETCH") return;
            const ram = getRam();
            const word = ram[state.pc].val;
            state.lastFetchedAddr = state.pc;
            state.lastDataAddr = null;
            state.ir = word;
            state.decoded = null;
            state.log.unshift(`[FETCH] Nạp RAM[${state.pc}] = ${hex(word, 4)} vào IR; tăng PC: ${state.pc} → ${state.pc + 1}.`);
            state.pc = (state.pc + 1) & 0x7;
            state.stage = "READY_DECODE";
            render();
          }

          function doDecode() {
            if (state.stage !== "READY_DECODE") return;
            const op = (state.ir >> 12) & 0xF;
            const addr = state.ir & 0x0FFF;
            const info = OPS[op] || { name: "NOP", asm: () => "NOP" };
            state.decoded = { op, addr, asm: info.asm(addr) };
            state.log.unshift(`[DECODE] IR=${hex(state.ir, 4)} → Opcode=${hex(op, 1)} (${info.name}), Addr=${addr}.`);
            state.stage = "READY_EXECUTE";
            render();
          }

          function doExecute() {
            if (state.stage !== "READY_EXECUTE" || !state.decoded) return;
            const ram = getRam();
            const { op, addr } = state.decoded;
            state.lastDataAddr = addr < 8 ? addr : null;
            if (op === 0x1) {
              state.r0 = ram[addr].val;
              state.log.unshift(`[EXECUTE] LOAD: R0 ← RAM[${addr}] (${state.r0}).`);
              state.stage = "READY_FETCH";
            } else if (op === 0x2) {
              const prev = state.r0;
              state.r0 = prev + ram[addr].val;
              state.log.unshift(`[EXECUTE] ADD: R0 = ${prev} + RAM[${addr}] (${ram[addr].val}) = ${state.r0}.`);
              state.stage = "READY_FETCH";
            } else if (op === 0x3) {
              if (addr === 6) state.ram6 = state.r0;
              else if (addr === 7) state.ram7 = state.r0;
              state.log.unshift(`[EXECUTE] STORE: RAM[${addr}] ← R0 (${state.r0}).`);
              state.stage = "READY_FETCH";
            } else if (op === 0xF) {
              state.log.unshift(`[EXECUTE] HALT: Dừng chu trình CPU. RAM[6] = ${state.ram6}.`);
              state.stage = "HALTED";
            }
            render();
          }

          function doReset() {
            state.pc = 0;
            state.ir = 0;
            state.r0 = 0;
            state.ram6 = 0;
            state.ram7 = 0;
            state.decoded = null;
            state.lastFetchedAddr = null;
            state.lastDataAddr = null;
            state.stage = "READY_FETCH";
            state.log = ["CPU reset: PC=0, R0=0, RAM[6]=0."];
            render();
          }

          btnFetch.addEventListener("click", doFetch);
          btnDecode.addEventListener("click", doDecode);
          btnExecute.addEventListener("click", doExecute);
          btnReset.addEventListener("click", doReset);

          in4.addEventListener("input", () => {
            const v = Math.max(0, Math.min(255, parseInt(in4.value, 10) || 0));
            state.data4 = v;
            render();
          });
          in5.addEventListener("input", () => {
            const v = Math.max(0, Math.min(255, parseInt(in5.value, 10) || 0));
            state.data5 = v;
            render();
          });

          function render() {
            btnFetch.disabled = state.stage !== "READY_FETCH";
            btnDecode.disabled = state.stage !== "READY_DECODE";
            btnExecute.disabled = state.stage !== "READY_EXECUTE";

            btnFetch.className = state.stage === "READY_FETCH" ? "btn-primary" : "";
            btnDecode.className = state.stage === "READY_DECODE" ? "btn-primary" : "";
            btnExecute.className = state.stage === "READY_EXECUTE" ? "btn-primary" : "";

            box.querySelectorAll("[data-st]").forEach((s) => {
              s.classList.remove("is-active", "is-done");
              const k = s.dataset.st;
              if ((k === "FETCH" && state.stage === "READY_DECODE") ||
                  (k === "DECODE" && state.stage === "READY_EXECUTE") ||
                  (k === "EXECUTE" && state.stage === "HALTED")) {
                s.classList.add("is-done");
              } else if ((k === "FETCH" && state.stage === "READY_FETCH") ||
                         (k === "DECODE" && state.stage === "READY_DECODE") ||
                         (k === "EXECUTE" && state.stage === "READY_EXECUTE")) {
                s.classList.add("is-active");
              }
            });

            const badge = box.querySelector("[data-stage-badge]");
            badge.textContent = state.stage === "HALTED" ? "HALTED" : state.stage.replace("READY_", "CHỜ ");
            badge.className = state.stage === "HALTED" ? "badge badge-brand mono" : "badge badge-blue mono";

            box.querySelector("[data-reg-pc]").textContent = `${state.pc} (0b${bin(state.pc, 3)})`;
            box.querySelector("[data-reg-r0]").textContent = `${state.r0} (${hex(state.r0, 2)})`;

            const b16 = bin(state.ir, 16).replace(/(.{4})/g, "$1 ").trim();
            box.querySelector("[data-reg-ir]").textContent = `${hex(state.ir, 4)}  |  ${b16}`;
            box.querySelector("[data-dec-view]").textContent = state.decoded
              ? `Giải mã: ${state.decoded.asm} (Op=${hex(state.decoded.op, 1)}, Addr=${state.decoded.addr})`
              : "Giải mã: (chờ pha Decode)";

            const ramBody = box.querySelector("[data-ram-body]");
            ramBody.innerHTML = "";
            for (const cell of getRam()) {
              const isPc = cell.addr === state.pc && state.stage !== "HALTED";
              const isHit = cell.addr === state.lastDataAddr || cell.addr === state.lastFetchedAddr;
              const tr = el("tr", { class: isPc || isHit ? "is-top" : "" }, [
                el("td", { class: "mono", text: `[${cell.addr}]${isPc ? " ◄ PC" : ""}` }),
                el("td", {}, [el("span", { class: `badge ${cell.kind === "CODE" ? "badge-blue" : "badge-warn"}`, text: cell.kind })]),
                el("td", { class: "mono", text: `${hex(cell.val, 4)} (${cell.val})` }),
                el("td", { text: cell.note })
              ]);
              ramBody.appendChild(tr);
            }

            box.querySelector("[data-log]").textContent = state.log.slice(0, 8).join("\n");
          }

          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Direct-Mapped L1 Cache (4 Lines) — Ánh Xạ & Đụng Độ",
        problem:
          "RAM chậm hơn CPU hàng trăm lần; nếu mỗi lần LOAD đều đợi RAM (~100 cycles), CPU sẽ ngồi không 99% thời gian. L1 Cache giải quyết bằng một bảng băm phần cứng cực nhanh dùng bitmask.",
        theory: {
          summary: "Chia địa chỉ bộ nhớ thành Tag | Index | Offset",
          formula: "Index = (addr >> 2) & 3   |   Tag = addr >> 4   |   Offset = addr & 3",
          cards: [
            { label: "Index (2 bit)", desc: "4 dòng cache (Line 0..3) tương ứng 2 bit chỉ mục: quyết định địa chỉ bắt buộc phải đậu ở dòng nào." },
            { label: "Tag (bit cao)", desc: "Phân biệt các địa chỉ khác nhau cùng rơi vào một Index (ví dụ 0x00 và 0x10 đều có Index = 0)." },
            { label: "Hit vs Miss", desc: "Hit (Valid=1 và Tag khớp) chỉ tốn 1 cycle; Miss phải xuống RAM nạp lại tốn 100 cycles." }
          ],
          steps: [
            "Tách bit: bỏ 2 bit Offset cuối (4 byte/word), lấy 2 bit kế làm Index = (addr >> 2) & 3.",
            "Lấy các bit còn lại làm Tag = addr >> 4 để kiểm tra danh tính khối nhớ đang nằm ở Cache[Index].",
            "Nếu Valid==1 và Cache[Index].tag == Tag → CACHE HIT (1 cycle); ngược lại → CACHE MISS (100 cycles) và ghi đè dòng đó."
          ]
        },
        points: [
          "Ánh xạ trực tiếp (Direct-Mapped) cực nhanh vì không cần tìm kiếm: chỉ cần kiểm tra đúng 1 dòng ở vị trí Index.",
          "Hai địa chỉ cách nhau đúng kích thước cache (ví dụ 0x00 và 0x10 với cache 16B) có cùng Index nên sẽ đá nhau (Conflict Miss).",
          "Chỉ cần một tỷ lệ Cache Hit cao nhờ tính cục bộ (Locality) sẽ giảm tổng số chu kỳ đi hàng chục lần."
        ],
        quiz: {
          q: "Với Cache 4 dòng (Index = (addr >> 2) & 3, Tag = addr >> 4), hai địa chỉ nào bị xung đột cùng rơi vào Line 1?",
          options: ["0x00 và 0x04", "0x04 và 0x14", "0x04 và 0x08"],
          answer: 1,
          explain: "0x04 >> 2 = 1 (&3 = 1, Tag=0) và 0x14 >> 2 = 5 (&3 = 1, Tag=1). Cả hai cùng Index = 1 nên đụng độ nhau."
        },
        mount(box) {
          const STREAM = [0x00, 0x04, 0x08, 0x10, 0x14, 0x00, 0x04, 0x10];
          const ADDRS = [0x00, 0x04, 0x08, 0x0C, 0x10, 0x14, 0x18, 0x1C, 0x20, 0x24];

          const state = {
            lines: Array.from({ length: 4 }, () => ({ valid: 0, tag: 0, data: "--", addr: null })),
            hits: 0,
            misses: 0,
            cycles: 0,
            lastEvent: null,
            streamIdx: 0,
            log: []
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: Direct-Mapped L1 Cache (4 lines × 4B)</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary" data-step-stream>Chạy bước kế trong chuỗi mẫu</button>
                <button type="button" class="btn-danger" data-reset>Reset Cache</button>
              </div>
            </div>
            <div style="font-size:0.8rem;color:var(--muted);">Chuỗi mẫu minh họa Conflict Miss: <span class="mono" data-stream-view></span></div>
            <div>
              <div style="font-size:0.78rem;color:var(--muted);margin-bottom:0.35rem;">Hoặc bấm truy xuất địa chỉ bất kỳ:</div>
              <div class="word-chips" data-addr-btns></div>
            </div>
            <div class="vote-grid">
              <div class="vote-card" data-verdict-card>
                <div style="font-size:0.72rem;color:var(--muted);">Trạng thái vừa truy xuất</div>
                <div class="mono" style="font-weight:700;" data-verdict>Chưa truy xuất</div>
              </div>
              <div class="vote-card">
                <div style="font-size:0.72rem;color:var(--muted);">Hit / Miss &amp; Hit Rate</div>
                <div class="mono" style="font-weight:700;" data-rate>0 / 0 (0%)</div>
              </div>
              <div class="vote-card">
                <div style="font-size:0.72rem;color:var(--muted);">Tổng số chu kỳ (Cycles)</div>
                <div class="mono" style="font-weight:700;" data-cycles>0 cycles</div>
              </div>
            </div>
            <div class="calc-wrap">
              <div class="calc-head">
                <strong>Bảng 4 dòng L1 Cache</strong>
                <span class="mono" data-decode-line>Index = (addr &gt;&gt; 2) &amp; 3 · Tag = addr &gt;&gt; 4</span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr>
                    <th>Line (Index)</th>
                    <th>Valid</th>
                    <th>Tag</th>
                    <th>Data (RAM Block)</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody data-cache-body></tbody>
              </table>
            </div>
            <div class="log-box" data-log></div>
          `;

          const addrWrap = box.querySelector("[data-addr-btns]");
          ADDRS.forEach((a) => {
            addrWrap.appendChild(el("button", {
              type: "button",
              class: "word-btn mono",
              text: hex(a, 2),
              onClick: () => access(a)
            }));
          });

          box.querySelector("[data-step-stream]").addEventListener("click", () => {
            const addr = STREAM[state.streamIdx];
            state.streamIdx = (state.streamIdx + 1) % STREAM.length;
            access(addr);
          });

          box.querySelector("[data-reset]").addEventListener("click", () => {
            state.lines = Array.from({ length: 4 }, () => ({ valid: 0, tag: 0, data: "--", addr: null }));
            state.hits = 0;
            state.misses = 0;
            state.cycles = 0;
            state.lastEvent = null;
            state.streamIdx = 0;
            state.log = [];
            render();
          });

          function access(addr) {
            const index = (addr >> 2) & 3;
            const tag = addr >> 4;
            const line = state.lines[index];
            const isHit = line.valid === 1 && line.tag === tag;

            if (isHit) {
              state.hits++;
              state.cycles += 1;
              state.lastEvent = { addr, index, tag, hit: true };
              state.log.unshift(`READ ${hex(addr, 2)} → idx=${index}, tag=${tag} → HIT! (+1 cycle)`);
            } else {
              state.misses++;
              state.cycles += 100;
              const prevTag = line.valid ? `thay thế Tag=${line.tag}` : "ô trống";
              line.valid = 1;
              line.tag = tag;
              line.addr = addr;
              line.data = `Mem[${hex(addr, 2)}..${hex(addr + 3, 2)}]`;
              state.lastEvent = { addr, index, tag, hit: false };
              state.log.unshift(`READ ${hex(addr, 2)} → idx=${index}, tag=${tag} → MISS (${prevTag}) → nạp RAM (+100 cycles)`);
            }
            render();
          }

          function render() {
            const streamView = box.querySelector("[data-stream-view]");
            streamView.innerHTML = "";
            STREAM.forEach((a, i) => {
              const span = el("span", {
                text: (i > 0 ? " → " : "") + hex(a, 2),
                style: i === state.streamIdx ? { color: "var(--brand)", fontWeight: "700", textDecoration: "underline" } : {}
              });
              streamView.appendChild(span);
            });

            const vCard = box.querySelector("[data-verdict-card]");
            const vEl = box.querySelector("[data-verdict]");
            vCard.classList.remove("is-right", "is-wrong");
            if (!state.lastEvent) {
              vEl.textContent = "Chưa truy xuất";
            } else {
              vCard.classList.add(state.lastEvent.hit ? "is-right" : "is-wrong");
              vEl.textContent = state.lastEvent.hit
                ? `HIT ${hex(state.lastEvent.addr, 2)} (+1 cycle)`
                : `MISS ${hex(state.lastEvent.addr, 2)} (+100 cycles)`;
              box.querySelector("[data-decode-line]").textContent =
                `Addr ${hex(state.lastEvent.addr, 2)} (0b${bin(state.lastEvent.addr, 6)}) → Tag=${state.lastEvent.tag} | Index=${state.lastEvent.index}`;
            }

            const total = state.hits + state.misses;
            const pct = total ? ((state.hits / total) * 100).toFixed(1) : "0.0";
            box.querySelector("[data-rate]").textContent = `${state.hits} Hit / ${state.misses} Miss (${pct}%)`;
            box.querySelector("[data-cycles]").textContent = `${state.cycles} cycles`;

            const tbody = box.querySelector("[data-cache-body]");
            tbody.innerHTML = "";
            state.lines.forEach((ln, idx) => {
              const touched = state.lastEvent && state.lastEvent.index === idx;
              const tr = el("tr", { class: touched ? "is-top" : "" }, [
                el("td", { class: "mono", text: `Line ${idx} (0b${bin(idx, 2)})` }),
                el("td", { class: "mono", text: String(ln.valid) }),
                el("td", { class: "mono", text: ln.valid ? `${ln.tag} (0b${bin(ln.tag, 2)})` : "-" }),
                el("td", { class: "mono", text: ln.data }),
                el("td", {}, [
                  touched
                    ? el("span", {
                        class: `badge ${state.lastEvent.hit ? "badge-brand" : "badge-danger"}`,
                        text: state.lastEvent.hit ? "HIT (1c)" : "MISS → Nạp (100c)"
                      })
                    : el("span", { class: "badge", text: ln.valid ? "Cached" : "Empty" })
                ])
              ]);
              tbody.appendChild(tr);
            });

            box.querySelector("[data-log]").textContent = state.log.length ? state.log.slice(0, 8).join("\n") : "Nhấn địa chỉ hoặc chạy chuỗi mẫu để xem lịch sử Hit/Miss.";
          }

          render();
        }
      }
    ]
  };

  // =========================================================================
  // 2. OPERATING SYSTEM
  // =========================================================================
  window.BYOX_LABS["operating-system"] = {
    summary:
      "Hệ điều hành biến một CPU vật lý thành hàng chục máy tính ảo mượt mà bằng cách lập lịch chia thời gian (Scheduler), cô lập và dịch địa chỉ qua Page Table (MMU), và ngăn chặn bế tắc khóa chéo (Deadlock).",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "CPU Scheduling — FCFS vs SJF vs Round Robin",
        problem:
          "Khi nhiều tiến trình cùng sẵn sàng chạy trên một lõi CPU, chọn sai thuật toán khiến các tác vụ nhỏ bị kẹt sau tác vụ nặng (Convoy Effect) hoặc tăng vọt số lần chuyển ngữ cảnh (Context Switch).",
        theory: {
          summary: "Đánh đổi giữa Waiting Time trung bình và độ phản hồi (Responsiveness)",
          formula: "Turnaround = Completion − Arrival   |   Waiting = Turnaround − Burst",
          cards: [
            { label: "FCFS (First-Come First-Served)", desc: "Chạy theo thứ tự đến, không ngắt ngang. Rất dễ dính Convoy Effect nếu P1 quá dài." },
            { label: "SJF (Shortest Job First)", desc: "Ưu tiên việc có Burst nhỏ nhất trong hàng đợi sẵn sàng. Tối ưu hóa Waiting Time trung bình." },
            { label: "Round Robin (Quantum q)", desc: "Mỗi tiến trình chạy tối đa q ticks rồi nhường CPU, tạo độ phản hồi cao nhưng phát sinh Context Switch." }
          ],
          steps: [
            "Tại mỗi mốc thời gian t, đưa mọi tiến trình có Arrival <= t vào hàng đợi sẵn sàng (Ready Queue).",
            "Chọn tiến trình theo FCFS / SJF / RR. Nếu RR hết Quantum mà Burst còn dư > 0, đẩy về cuối Ready Queue.",
            "Tính Completion, Turnaround, Waiting cho từng tiến trình và đếm số lần đổi tiến trình đang chạy (Context Switches)."
          ]
        },
        points: [
          "SJF tối thiểu hóa thời gian chờ trung bình nhưng có nguy cơ bỏ đói (Starvation) tiến trình dài nếu việc ngắn liên tục tới.",
          "Round Robin đảm bảo công bằng và phản hồi nhanh cho ứng dụng tương tác, nhưng Quantum quá nhỏ làm tốn nhiều Context Switch.",
          "Turnaround đo tổng thời gian từ lúc vào hệ thống đến lúc xong; Waiting chỉ tính thời gian nằm chờ trong hàng đợi."
        ],
        quiz: {
          q: "Nếu đặt Quantum của Round Robin rất lớn (lớn hơn Burst time của mọi tiến trình), hành vi của nó sẽ giống thuật toán nào?",
          options: ["SJF (Shortest Job First)", "FCFS (First-Come First-Served)", "Priority Preemptive"],
          answer: 1,
          explain: "Không tiến trình nào bị ngắt giữa chừng vì hết Quantum, nên chúng chạy lần lượt từ đầu đến cuối theo đúng thứ tự đến (FCFS)."
        },
        mount(box) {
          const state = {
            algo: "RR", // FCFS | SJF | RR
            quantum: 2,
            procs: [
              { id: "P1", arrival: 0, burst: 6, color: "var(--blue)" },
              { id: "P2", arrival: 1, burst: 3, color: "var(--brand)" },
              { id: "P3", arrival: 2, burst: 8, color: "var(--warn)" },
              { id: "P4", arrival: 3, burst: 2, color: "var(--danger)" }
            ]
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: CPU Scheduler &amp; Biểu đồ Gantt</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" data-algo="FCFS" aria-pressed="false">FCFS</button>
                <button type="button" class="btn-chip" data-algo="SJF" aria-pressed="false">SJF</button>
                <button type="button" class="btn-chip" data-algo="RR" aria-pressed="true">Round Robin</button>
              </div>
            </div>
            <div class="slider-row" data-q-row>
              <label for="rr-q-slider">Time Quantum (RR):</label>
              <input type="range" min="1" max="4" step="1" value="2" data-q-slider>
              <span class="mono" style="font-weight:700;text-align:right;" data-q-val>2 ticks</span>
            </div>
            <div class="vote-grid" data-burst-inputs></div>
            <div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:0.75rem;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.45rem;font-size:0.8rem;">
                <strong>Biểu đồ Gantt (tỉ lệ theo thời gian thực)</strong>
                <span class="badge badge-blue mono" data-ctx-badge></span>
              </div>
              <div class="mem-bar" style="min-height:42px;" data-gantt></div>
              <div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--muted);margin-top:0.28rem;" class="mono" data-ticks></div>
            </div>
            <div class="calc-wrap">
              <div class="calc-head">
                <strong>Bảng thống kê hiệu năng</strong>
                <span class="mono" style="font-weight:700;" data-avgs></span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr>
                    <th>Tiến trình</th>
                    <th>Arrival</th>
                    <th>Burst</th>
                    <th>Completion</th>
                    <th>Turnaround</th>
                    <th>Waiting</th>
                  </tr>
                </thead>
                <tbody data-tbody></tbody>
              </table>
            </div>
          `;

          const qRow = box.querySelector("[data-q-row]");
          const qSlider = box.querySelector("[data-q-slider]");
          const qVal = box.querySelector("[data-q-val]");
          const burstWrap = box.querySelector("[data-burst-inputs]");

          box.querySelectorAll("[data-algo]").forEach((btn) => {
            btn.addEventListener("click", () => {
              state.algo = btn.dataset.algo;
              box.querySelectorAll("[data-algo]").forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
              render();
            });
          });

          qSlider.addEventListener("input", () => {
            state.quantum = Number(qSlider.value);
            qVal.textContent = `${state.quantum} tick${state.quantum > 1 ? "s" : ""}`;
            render();
          });

          // Render editable burst sliders/inputs for P1..P4
          state.procs.forEach((p, idx) => {
            const card = el("div", { class: "vote-card" }, [
              el("div", { style: { display: "flex", justifyContent: "space-between", fontSize: "0.78rem", marginBottom: "0.25rem" } }, [
                el("strong", { text: `${p.id} (AT=${p.arrival})` }),
                el("span", { class: "mono", "data-bval": String(idx), text: `BT=${p.burst}` })
              ]),
              el("input", {
                type: "range",
                min: "1",
                max: "10",
                value: String(p.burst),
                style: { width: "100%" },
                onInput: (e) => {
                  state.procs[idx].burst = Number(e.target.value);
                  card.querySelector(`[data-bval="${idx}"]`).textContent = `BT=${state.procs[idx].burst}`;
                  render();
                }
              })
            ]);
            burstWrap.appendChild(card);
          });

          function simulate() {
            const list = state.procs.map((p) => ({ ...p, rem: p.burst, completion: 0 }));
            const timeline = [];
            let t = 0;

            if (state.algo === "FCFS") {
              const sorted = [...list].sort((a, b) => a.arrival - b.arrival);
              for (const p of sorted) {
                if (t < p.arrival) {
                  timeline.push({ id: "IDLE", start: t, end: p.arrival, color: "var(--muted)" });
                  t = p.arrival;
                }
                const start = t;
                t += p.burst;
                p.completion = t;
                timeline.push({ id: p.id, start, end: t, color: p.color });
              }
            } else if (state.algo === "SJF") {
              let done = 0;
              const n = list.length;
              while (done < n) {
                const avail = list.filter((p) => p.rem > 0 && p.arrival <= t).sort((a, b) => a.burst - b.burst || a.arrival - b.arrival);
                if (!avail.length) {
                  const nextAt = Math.min(...list.filter((p) => p.rem > 0).map((p) => p.arrival));
                  timeline.push({ id: "IDLE", start: t, end: nextAt, color: "var(--muted)" });
                  t = nextAt;
                  continue;
                }
                const p = avail[0];
                const start = t;
                t += p.rem;
                p.rem = 0;
                p.completion = t;
                done++;
                timeline.push({ id: p.id, start, end: t, color: p.color });
              }
            } else {
              // Round Robin
              const q = state.quantum;
              const queue = [];
              const inQ = new Set();
              const ordered = [...list].sort((a, b) => a.arrival - b.arrival);
              let done = 0;

              function enqueueArrivals(upTo) {
                for (const p of ordered) {
                  if (p.rem > 0 && p.arrival <= upTo && !inQ.has(p.id)) {
                    queue.push(p);
                    inQ.add(p.id);
                  }
                }
              }

              enqueueArrivals(0);
              while (done < list.length) {
                if (!queue.length) {
                  const nextAt = Math.min(...list.filter((p) => p.rem > 0).map((p) => p.arrival));
                  timeline.push({ id: "IDLE", start: t, end: nextAt, color: "var(--muted)" });
                  t = nextAt;
                  enqueueArrivals(t);
                  continue;
                }
                const p = queue.shift();
                const run = Math.min(q, p.rem);
                const start = t;
                t += run;
                p.rem -= run;
                timeline.push({ id: p.id, start, end: t, color: p.color });
                enqueueArrivals(t);
                if (p.rem > 0) {
                  queue.push(p);
                } else {
                  p.completion = t;
                  done++;
                }
              }
            }

            // Merge contiguous same-process segments for clean display & count switches
            const merged = [];
            for (const seg of timeline) {
              const prev = merged[merged.length - 1];
              if (prev && prev.id === seg.id) prev.end = seg.end;
              else merged.push({ ...seg });
            }
            const execSegs = merged.filter((s) => s.id !== "IDLE");
            const ctxSwitches = Math.max(0, execSegs.length - 1);
            return { list, merged, totalTime: t, ctxSwitches };
          }

          function render() {
            qRow.style.opacity = state.algo === "RR" ? "1" : "0.45";
            qSlider.disabled = state.algo !== "RR";

            const { list, merged, totalTime, ctxSwitches } = simulate();
            const gantt = box.querySelector("[data-gantt]");
            const ticks = box.querySelector("[data-ticks]");
            gantt.innerHTML = "";
            ticks.innerHTML = "";

            for (const seg of merged) {
              const dur = seg.end - seg.start;
              const pct = (dur / totalTime) * 100;
              const block = el("div", {
                class: "mem-seg",
                style: {
                  width: `${pct}%`,
                  background: seg.color,
                  color: "#ffffff",
                  fontWeight: "700"
                },
                title: `${seg.id}: [${seg.start} → ${seg.end}] (${dur} ticks)`,
                text: `${seg.id} (${dur})`
              });
              gantt.appendChild(block);
            }

            ticks.appendChild(el("span", { text: "t = 0" }));
            ticks.appendChild(el("span", { text: `Tổng thời gian: ${totalTime} ticks` }));

            box.querySelector("[data-ctx-badge]").textContent = `Context Switches: ${ctxSwitches}`;

            const tbody = box.querySelector("[data-tbody]");
            tbody.innerHTML = "";
            let sumTat = 0;
            let sumWait = 0;
            for (const p of list) {
              const tat = p.completion - p.arrival;
              const wait = tat - p.burst;
              sumTat += tat;
              sumWait += wait;
              tbody.appendChild(el("tr", {}, [
                el("td", { class: "mono", style: { fontWeight: "700" }, text: p.id }),
                el("td", { class: "mono", text: String(p.arrival) }),
                el("td", { class: "mono", text: String(p.burst) }),
                el("td", { class: "mono", text: String(p.completion) }),
                el("td", { class: "mono", text: String(tat) }),
                el("td", { class: "mono", text: String(wait) })
              ]));
            }
            box.querySelector("[data-avgs]").textContent =
              `Avg Turnaround = ${(sumTat / list.length).toFixed(2)}  |  Avg Waiting = ${(sumWait / list.length).toFixed(2)}`;
          }

          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Virtual Memory & Page Table — Dịch Địa Chỉ Ảo (MMU)",
        problem:
          "Mỗi tiến trình tin rằng mình sở hữu một dải RAM liên tục từ 0x000, dù thực tế các khung trang (Frame) bị xé lẻ khắp RAM vật lý hoặc chưa nạp từ đĩa lên (Page Fault).",
        theory: {
          summary: "Phép tách Page# | Offset và Tra bảng Page Table trong phần cứng MMU",
          formula: "Page# = VA >> 8   |   Offset = VA & 0xFF   |   PA = (Frame# << 8) | Offset",
          cards: [
            { label: "Page# (4 bit cao)", desc: "Với không gian 12-bit (4KB) và trang 256B, 4 bit cao chọn 1 trong 16 dòng trong Page Table." },
            { label: "Offset (8 bit thấp)", desc: "Vị trí byte bên trong trang — luôn giữ nguyên không đổi khi dịch từ địa chỉ ảo sang địa chỉ vật lý." },
            { label: "Bit Valid (V=1 / V=0)", desc: "V=1 nghĩa là trang đang có mặt trong RAM; V=0 kích hoạt ngắt Page Fault để OS nạp trang từ ổ đĩa." }
          ],
          steps: [
            "Nhận địa chỉ ảo 12-bit VA (0x000..0xFFF). Tách Page# = (VA >> 8) & 0xF và Offset = VA & 0xFF.",
            "Tra cứu PageTable[Page#]: kiểm tra bit Valid.",
            "Nếu Valid = 1 → ghép Frame# với Offset thành địa chỉ vật lý PA. Nếu Valid = 0 → báo PAGE FAULT!"
          ]
        },
        points: [
          "Offset không bao giờ thay đổi qua MMU; chỉ phần Page# được ánh xạ sang Frame# vật lý bất kỳ.",
          "Khi Valid = 0, phần cứng dừng lệnh ngay lập tức và ném ngoại lệ Page Fault cho nhân OS xử lý nạp trang từ đĩa.",
          "Hai tiến trình khác nhau có bảng Page Table riêng nên dùng chung địa chỉ ảo 0x100 mà không đè lên nhau."
        ],
        quiz: {
          q: "Với kích thước trang 256B (8-bit offset), địa chỉ ảo VA = 0x3A5 ánh xạ tới Frame# = 0x9 (Valid=1) sẽ cho Physical Address là bao nhiêu?",
          options: ["0x93A", "0x9A5", "0x395"],
          answer: 1,
          explain: "Offset = VA & 0xFF = 0xA5 được giữ nguyên; Frame# = 0x9 đặt lên 4 bit cao → PA = (0x9 << 8) | 0xA5 = 0x9A5."
        },
        mount(box) {
          const table = [
            { page: 0, valid: 1, frame: 0x3 },
            { page: 1, valid: 1, frame: 0x7 },
            { page: 2, valid: 0, frame: 0x1 },
            { page: 3, valid: 1, frame: 0x5 },
            { page: 4, valid: 1, frame: 0x0 },
            { page: 5, valid: 0, frame: 0x6 },
            { page: 6, valid: 1, frame: 0x2 },
            { page: 7, valid: 1, frame: 0x4 }
          ];

          let va = 0x1A4;

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: MMU Page Table Translator (12-bit VA · 256B/page)</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip mono" data-va="0x02F">0x02F</button>
                <button type="button" class="btn-chip mono" data-va="0x1A4">0x1A4</button>
                <button type="button" class="btn-chip mono" data-va="0x210">0x210 (Fault)</button>
                <button type="button" class="btn-chip mono" data-va="0x5FF">0x5FF (Fault)</button>
              </div>
            </div>
            <div class="split-2">
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="slider-row">
                  <label for="va-hex-in">Virtual Address (0x000..0x7FF):</label>
                  <input type="range" min="0" max="2047" step="1" value="420" data-va-slider>
                  <input type="text" class="lab-input mono" value="0x1A4" data-va-input style="padding:0.35rem 0.5rem;">
                </div>
                <div class="vote-card" data-pipeline></div>
                <div class="vote-card" data-result-card>
                  <div style="font-size:0.74rem;color:var(--muted);">Kết quả dịch địa chỉ (MMU Output)</div>
                  <div class="mono" style="font-size:1.05rem;font-weight:700;margin-top:0.2rem;" data-result-text></div>
                  <div style="margin-top:0.45rem;" data-fault-action></div>
                </div>
              </div>
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Page Table (Bấm cột Valid để bật/tắt lỗi trang)</strong>
                </div>
                <table class="calc-table">
                  <thead>
                    <tr>
                      <th>Page #</th>
                      <th>Valid Bit (Toggle)</th>
                      <th>Frame # (RAM)</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody data-pt-body></tbody>
                </table>
              </div>
            </div>
          `;

          const slider = box.querySelector("[data-va-slider]");
          const hexIn = box.querySelector("[data-va-input]");

          box.querySelectorAll("[data-va]").forEach((btn) => {
            btn.addEventListener("click", () => {
              va = parseInt(btn.dataset.va, 16) & 0x7FF;
              render();
            });
          });

          slider.addEventListener("input", () => {
            va = Number(slider.value) & 0x7FF;
            render();
          });

          hexIn.addEventListener("change", () => {
            const parsed = parseInt(hexIn.value.trim(), 16);
            if (!Number.isNaN(parsed)) va = Math.max(0, Math.min(0x7FF, parsed));
            render();
          });

          function render() {
            slider.value = String(va);
            hexIn.value = hex(va, 3);

            const pageNum = (va >> 8) & 0x7;
            const offset = va & 0xFF;
            const entry = table[pageNum];

            box.querySelector("[data-pipeline]").innerHTML = `
              <div style="font-size:0.74rem;color:var(--muted);margin-bottom:0.3rem;">Tách bit địa chỉ ảo ${hex(va, 3)} (12-bit: <span class="mono">${bin(va, 12)}</span>)</div>
              <div class="mem-bar">
                <div class="mem-seg" style="width:35%;background:var(--blue-soft);color:var(--blue);font-weight:700;">Page# = ${pageNum} (${hex(pageNum, 1)})</div>
                <div class="mem-seg" style="width:65%;background:var(--surface-alt);color:var(--text);">Offset = ${offset} (${hex(offset, 2)})</div>
              </div>
            `;

            const rCard = box.querySelector("[data-result-card]");
            const rText = box.querySelector("[data-result-text]");
            const fAct = box.querySelector("[data-fault-action]");
            rCard.classList.remove("is-right", "is-wrong");
            fAct.innerHTML = "";

            if (entry.valid === 1) {
              const pa = (entry.frame << 8) | offset;
              rCard.classList.add("is-right");
              rText.textContent = `HIT! PA = (${hex(entry.frame, 1)} << 8) | ${hex(offset, 2)} = ${hex(pa, 3)}`;
            } else {
              rCard.classList.add("is-wrong");
              rText.textContent = `PAGE FAULT! Page #${pageNum} có Valid = 0 (nằm trên Disk)`;
              fAct.appendChild(el("button", {
                type: "button",
                class: "btn-primary",
                text: `OS Swap-in: Nạp Page #${pageNum} vào Frame #${entry.frame}`,
                onClick: () => {
                  entry.valid = 1;
                  render();
                }
              }));
            }

            const tbody = box.querySelector("[data-pt-body]");
            tbody.innerHTML = "";
            for (const row of table) {
              const isSelected = row.page === pageNum;
              const tr = el("tr", { class: isSelected ? "is-top" : "" }, [
                el("td", { class: "mono", text: `Page ${row.page} (${hex(row.page, 1)})` }),
                el("td", {}, [
                  el("button", {
                    type: "button",
                    class: "btn-chip mono",
                    "aria-pressed": row.valid ? "true" : "false",
                    text: `V = ${row.valid}`,
                    onClick: () => { row.valid ^= 1; render(); }
                  })
                ]),
                el("td", { class: "mono", text: row.valid ? `Frame ${hex(row.frame, 1)}` : "(Trên Disk)" }),
                el("td", {}, [
                  el("span", {
                    class: `badge ${row.valid ? "badge-brand" : "badge-danger"}`,
                    text: row.valid ? "Resident" : "Page Fault"
                  })
                ])
              ]);
              tbody.appendChild(tr);
            }
          }

          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Deadlock Resource Allocation Graph — Khóa Chéo & Phá Vỡ Chu Trình",
        problem:
          "Hai luồng T1 và T2 cùng cần 2 khóa Mutex A và Mutex B; nếu chúng xin khóa theo thứ tự ngược chiều nhau, cả hai sẽ treo vĩnh viễn trong trạng thái chờ vòng tròn (Circular Wait).",
        theory: {
          summary: "Đồ thị cấp phát tài nguyên (RAG) & 4 điều kiện Coffman",
          formula: "Deadlock ⟺ Mutual Exclusion ∧ Hold & Wait ∧ No Preemption ∧ Circular Wait",
          cards: [
            { label: "Cạnh Cấp phát (R → T)", desc: "Mũi tên từ Mutex R trỏ tới Thread T: T đang nắm giữ độc quyền khóa R." },
            { label: "Cạnh Yêu cầu (T → R)", desc: "Mũi tên từ Thread T trỏ tới Mutex R: T đang ngủ chờ xin khóa R." },
            { label: "Lock Ordering (A < B)", desc: "Quy ước mọi luồng luôn xin khóa theo thứ tự tăng dần ID (A trước B) → phá vỡ điều kiện Circular Wait." }
          ],
          steps: [
            "Bước 1: Hai luồng xin khóa đầu tiên theo kịch bản (Khóa chéo: T1 lấy A, T2 lấy B; Lock Ordering: cả hai cùng tranh A).",
            "Bước 2: Luồng cần khóa thứ 2. Với khóa chéo, T1 xin B (đang bị T2 giữ) và T2 xin A (đang bị T1 giữ) → tạo chu trình kín.",
            "Với Lock Ordering A < B, ai thắng A sẽ lấy tiếp được B và nhả cả hai, luồng còn lại chạy tiếp an toàn."
          ]
        },
        points: [
          "Trong đồ thị chỉ có 1 bản sao mỗi tài nguyên (Mutex), sự tồn tại của chu trình kín là điều kiện cần và đủ của Deadlock.",
          "Phá vỡ chỉ 1 trong 4 điều kiện Coffman (dễ nhất là Circular Wait bằng Lock Ordering) đủ để loại bỏ hoàn toàn Deadlock.",
          "Khi đã rơi vào Deadlock, cả 2 luồng giữ trạng thái Blocked vĩnh viễn cho đến khi bị OS giết."
        ],
        quiz: {
          q: "Kỹ thuật bắt mọi luồng đều phải acquire Mutex A trước khi acquire Mutex B phá vỡ trực tiếp điều kiện nào của Coffman?",
          options: ["Mutual Exclusion", "No Preemption", "Circular Wait (Chờ vòng tròn)"],
          answer: 2,
          explain: "Áp đặt thứ tự toàn phần A < B làm đồ thị yêu cầu trở thành đồ thị có hướng không chu trình (DAG), triệt tiêu Circular Wait."
        },
        mount(box, helpers) {
          const state = {
            mode: "DEADLOCK", // DEADLOCK | SAFE
            step: 0 // 0..4
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: Đồ thị Cấp Phát Tài Nguyên (T1, T2 &amp; Mutex A, B)</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" data-mode="DEADLOCK" aria-pressed="true">Khóa chéo → Deadlock!</button>
                <button type="button" class="btn-chip" data-mode="SAFE" aria-pressed="false">Lock Ordering A &lt; B → An toàn</button>
              </div>
            </div>
            <div class="lab-controls">
              <button type="button" class="btn-primary" data-step>Bước tiếp theo (Step)</button>
              <button type="button" class="btn-danger" data-reset>Reset</button>
              <span class="badge mono" data-step-badge></span>
            </div>
            <div class="split-2">
              <div class="svg-panel" data-svg-wrap></div>
              <div style="display:flex;flex-direction:column;gap:0.55rem;">
                <div class="vote-card" data-status-card>
                  <div style="font-size:0.74rem;color:var(--muted);">Trạng thái hiện tại</div>
                  <div style="font-weight:700;margin-top:0.2rem;" data-status-text></div>
                </div>
                <div class="calc-wrap">
                  <div class="calc-head"><strong>4 Điều kiện Coffman</strong></div>
                  <table class="calc-table">
                    <tbody data-coffman></tbody>
                  </table>
                </div>
              </div>
            </div>
            <div class="log-box" data-log></div>
          `;

          box.querySelectorAll("[data-mode]").forEach((b) => {
            b.addEventListener("click", () => {
              state.mode = b.dataset.mode;
              state.step = 0;
              box.querySelectorAll("[data-mode]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
              render();
            });
          });

          box.querySelector("[data-step]").addEventListener("click", () => {
            const maxStep = state.mode === "DEADLOCK" ? 3 : 4;
            if (state.step < maxStep) state.step++;
            render();
          });

          box.querySelector("[data-reset]").addEventListener("click", () => {
            state.step = 0;
            render();
          });

          function getScenario() {
            if (state.mode === "DEADLOCK") {
              const frames = [
                { holdA: null, holdB: null, reqT1: null, reqT2: null, t1: "READY", t2: "READY", msg: "t=0: Cả T1 (xin A→B) và T2 (xin B→A) bắt đầu.", dead: false },
                { holdA: "T1", holdB: "T2", reqT1: null, reqT2: null, t1: "HOLD A", t2: "HOLD B", msg: "t=1: T1 khóa thành công Mutex A; T2 khóa thành công Mutex B.", dead: false },
                { holdA: "T1", holdB: "T2", reqT1: "B", reqT2: "A", t1: "WAIT B", t2: "WAIT A", msg: "t=2: T1 yêu cầu B (bị T2 giữ); T2 yêu cầu A (bị T1 giữ).", dead: true },
                { holdA: "T1", holdB: "T2", reqT1: "B", reqT2: "A", t1: "DEADLOCK", t2: "DEADLOCK", msg: "t=3: DEADLOCK! Chu trình kín T1 → B → T2 → A → T1 khóa cứng hệ thống.", dead: true }
              ];
              return frames[state.step];
            }
            const frames = [
              { holdA: null, holdB: null, reqT1: null, reqT2: null, t1: "READY", t2: "READY", msg: "t=0: Quy ước A < B: cả T1 và T2 đều phải xin Mutex A trước Mutex B.", dead: false },
              { holdA: "T1", holdB: null, reqT1: null, reqT2: "A", t1: "HOLD A", t2: "WAIT A", msg: "t=1: T1 thắng Mutex A; T2 phải chờ Mutex A (chưa được phép động vào B).", dead: false },
              { holdA: "T1", holdB: "T1", reqT1: null, reqT2: "A", t1: "HOLD A+B", t2: "WAIT A", msg: "t=2: T1 lấy tiếp được Mutex B vì không ai giữ B! Không có chu trình.", dead: false },
              { holdA: "T2", holdB: "T2", reqT1: null, reqT2: null, t1: "DONE", t2: "HOLD A+B", msg: "t=3: T1 chạy xong và nhả A+B; T2 nhận A rồi lấy tiếp B mượt mà.", dead: false },
              { holdA: null, holdB: null, reqT1: null, reqT2: null, t1: "DONE", t2: "DONE", msg: "t=4: AN TOÀN! Cả T1 và T2 hoàn thành không bao giờ Deadlock.", dead: false }
            ];
            return frames[state.step];
          }

          function drawArrow(svg, x1, y1, x2, y2, color, dashed = false, markerId) {
            const attrs = {
              x1, y1, x2, y2,
              stroke: color,
              "stroke-width": 2.6,
              "marker-end": `url(#${markerId})`
            };
            if (dashed) attrs["stroke-dasharray"] = "6,4";
            svg.appendChild(svgEl("line", attrs));
          }

          function render() {
            const pal = palette(helpers);
            const sc = getScenario();
            const maxStep = state.mode === "DEADLOCK" ? 3 : 4;

            box.querySelector("[data-step]").disabled = state.step >= maxStep;
            box.querySelector("[data-step-badge]").textContent = `Step ${state.step} / ${maxStep}`;

            const svgWrap = box.querySelector("[data-svg-wrap]");
            svgWrap.innerHTML = "";
            const svg = svgEl("svg", { viewBox: "0 0 360 250", width: "360", height: "250", role: "img", "aria-label": "Resource Allocation Graph" });

            const defs = svgEl("defs");
            const mk = (id, color) =>
              svgEl("marker", { id, viewBox: "0 0 10 10", refX: "8", refY: "5", markerWidth: "6", markerHeight: "6", orient: "auto-start-reverse" }, [
                svgEl("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: color })
              ]);
            defs.appendChild(mk("arr-hold", pal.brand));
            defs.appendChild(mk("arr-req", pal.warn));
            defs.appendChild(mk("arr-dead", pal.danger));
            svg.appendChild(defs);

            // Coordinates: T1(80, 60), T2(280, 190), A(280, 60), B(80, 190)
            // Edges first
            if (sc.holdA === "T1") drawArrow(svg, 240, 52, 118, 52, sc.dead ? pal.danger : pal.brand, false, sc.dead ? "arr-dead" : "arr-hold");
            if (sc.holdA === "T2") drawArrow(svg, 288, 92, 288, 152, sc.dead ? pal.danger : pal.brand, false, sc.dead ? "arr-dead" : "arr-hold");
            if (sc.holdB === "T1") drawArrow(svg, 72, 158, 72, 96, pal.brand, false, "arr-hold");
            if (sc.holdB === "T2") drawArrow(svg, 120, 182, 242, 182, sc.dead ? pal.danger : pal.brand, false, sc.dead ? "arr-dead" : "arr-hold");

            if (sc.reqT1 === "B") drawArrow(svg, 88, 96, 88, 156, sc.dead ? pal.danger : pal.warn, true, sc.dead ? "arr-dead" : "arr-req");
            if (sc.reqT2 === "A") drawArrow(svg, 272, 152, 272, 92, sc.dead ? pal.danger : pal.warn, true, sc.dead ? "arr-dead" : "arr-req");

            // Draw T1 & T2 circles
            const drawThread = (cx, cy, label, status) => {
              const stroke = status === "DEADLOCK" ? pal.danger : status === "DONE" ? pal.brand : pal.blue;
              const fill = status === "DEADLOCK" ? pal.dangerSoft : status === "DONE" ? pal.brandSoft : pal.blueSoft;
              svg.appendChild(svgEl("circle", { cx, cy, r: 34, fill, stroke, "stroke-width": 2.4 }));
              svg.appendChild(svgEl("text", { x: cx, y: cy - 3, "text-anchor": "middle", fill: pal.text, "font-size": 14, "font-weight": 700, "font-family": "monospace", text: label }));
              svg.appendChild(svgEl("text", { x: cx, y: cy + 14, "text-anchor": "middle", fill: stroke, "font-size": 10, "font-weight": 700, "font-family": "monospace", text: status }));
            };
            const drawMutex = (x, y, label, holder) => {
              svg.appendChild(svgEl("rect", { x, y, width: 76, height: 56, rx: 8, fill: pal.surfaceAlt, stroke: holder ? pal.warn : pal.border, "stroke-width": 2 }));
              svg.appendChild(svgEl("text", { x: x + 38, y: y + 24, "text-anchor": "middle", fill: pal.text, "font-size": 12, "font-weight": 700, "font-family": "monospace", text: label }));
              svg.appendChild(svgEl("text", { x: x + 38, y: y + 42, "text-anchor": "middle", fill: pal.muted, "font-size": 10, "font-family": "monospace", text: holder ? `Held: ${holder}` : "Free" }));
            };

            drawThread(80, 60, "T1", sc.t1);
            drawMutex(242, 32, "Mutex A", sc.holdA);
            drawMutex(42, 162, "Mutex B", sc.holdB);
            drawThread(280, 190, "T2", sc.t2);

            svgWrap.appendChild(svg);

            const stCard = box.querySelector("[data-status-card]");
            stCard.classList.remove("is-right", "is-wrong");
            if (sc.dead) stCard.classList.add("is-wrong");
            else if (sc.t1 === "DONE" && sc.t2 === "DONE") stCard.classList.add("is-right");
            box.querySelector("[data-status-text]").textContent = sc.msg;

            const coff = box.querySelector("[data-coffman]");
            const conds = [
              ["1. Mutual Exclusion", "Có (Mutex độc quyền)"],
              ["2. Hold & Wait", sc.dead || (state.mode === "DEADLOCK" && state.step >= 1) ? "Có (Giữ 1, đợi 1)" : "Không giữ chéo"],
              ["3. No Preemption", "Có (OS không tự tước Mutex)"],
              ["4. Circular Wait", sc.dead ? "CÓ! Chu trình kín T1↔T2" : state.mode === "SAFE" ? "Bị phá vỡ bởi A < B" : "Chưa hình thành"]
            ];
            coff.innerHTML = "";
            for (const [k, v] of conds) {
              coff.appendChild(el("tr", { class: k.startsWith("4") && sc.dead ? "is-top" : "" }, [
                el("td", { text: k }),
                el("td", { class: "mono", text: v })
              ]));
            }

            box.querySelector("[data-log]").textContent =
              `Mũi tên nét liền: Mutex → Thread (Đang giữ)\nMũi tên nét đứt: Thread → Mutex (Đang chờ xin)\n${sc.msg}`;
          }

          helpers.onThemeChange(render);
          render();
        }
      }
    ]
  };

  // =========================================================================
  // 3. MEMORY ALLOCATOR
  // =========================================================================
  window.BYOX_LABS["memory-allocator"] = {
    summary:
      "Bộ cấp phát bộ nhớ (malloc/free) quản lý một dải Heap thô bằng cách tìm khe trống đủ lớn (First-Fit / Best-Fit), hợp nhất ngay các khe trống liền kề nhờ Boundary Tags để chống phân mảnh, và làm tròn kích thước theo ranh giới 8-byte bằng phép toán bit.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "64-Byte Heap & Fragmentation — First-Fit vs Best-Fit",
        problem:
          "Dù tổng bộ nhớ trống còn dư 16B, yêu cầu malloc(12) vẫn thất bại hoàn toàn nếu 16B đó bị chia làm hai mảnh 8B không nằm cạnh nhau — đó là Phân mảnh ngoài (External Fragmentation).",
        theory: {
          summary: "Thuật toán tìm khe trống và Hệ số phân mảnh ngoài",
          formula: "External Frag = 1 − (Max Contiguous Free Block / Total Free Bytes)",
          cards: [
            { label: "First-Fit", desc: "Duyệt từ đầu Heap và chọn ngay lỗ trống đầu tiên có size >= yêu cầu. Nhanh O(k) nhưng dễ làm vụn đầu Heap." },
            { label: "Best-Fit", desc: "Quét toàn bộ Heap để chọn lỗ trống vừa khít nhất (size - req nhỏ nhất). Giữ lại lỗ to, nhưng hay sinh ra các mẩu vụn siêu nhỏ." },
            { label: "External Fragmentation", desc: "Bộ nhớ trống bị kẹp giữa các khối đang cấp phát, khiến malloc kích thước vừa vẫn trả về NULL." }
          ],
          steps: [
            "Quét danh sách khối nhớ từ 0..64B để tìm các khối free có size >= req.",
            "First-Fit lấy khối đầu tiên thỏa mãn; Best-Fit lấy khối có size nhỏ nhất >= req; tách phần dư thành khối free mới.",
            "Khi người dùng bấm vào một khối đang cấp phát để free(), nó trả lại thành Free (và tự ghép nếu hai ô trống kề nhau)."
          ]
        },
        points: [
          "Tổng dung lượng trống (Total Free) không quyết định malloc() thành công; kích thước lỗ trống liên tiếp lớn nhất mới quyết định.",
          "First-Fit nhanh hơn vì dừng ngay khi gặp lỗ đủ dùng; Best-Fit tiết kiệm lỗ lớn cho tương lai nhưng tạo nhiều mảnh dư vụn.",
          "Khi hệ số External Fragmentation tiến tới 100%, Heap còn trống nhiều nhưng không cấp phát nổi khối trung bình."
        ],
        quiz: {
          q: "Heap 64B đang có 2 lỗ trống không liền kề kích thước 8B và 12B. Khi gọi malloc(10), Best-Fit sẽ chọn lỗ nào?",
          options: ["Lỗ 8B vì nhỏ hơn", "Lỗ 12B vì là lỗ nhỏ nhất >= 10B", "Trả về NULL vì cả 2 đều khác 10B"],
          answer: 1,
          explain: "Best-Fit chỉ xét các lỗ trống đủ chứa (>= 10B), nên lỗ 8B bị loại và lỗ 12B được chọn (dư 2B)."
        },
        mount(box) {
          let nextId = 1;
          const state = {
            strategy: "FIRST", // FIRST | BEST
            blocks: [{ id: null, size: 64, free: true }],
            lastMsg: "Heap 64B sẵn sàng. Thử bấm 'Tạo mẫu phân mảnh' hoặc tự malloc/free."
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: 64-Byte Heap &amp; External Fragmentation</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" data-strat="FIRST" aria-pressed="true">First-Fit</button>
                <button type="button" class="btn-chip" data-strat="BEST" aria-pressed="false">Best-Fit</button>
              </div>
            </div>
            <div class="lab-controls">
              <label style="font-size:0.82rem;">Kích thước malloc:</label>
              <select class="lab-select mono" data-size style="width:auto;">
                <option value="4">4B</option>
                <option value="8" selected>8B</option>
                <option value="12">12B</option>
                <option value="16">16B</option>
                <option value="24">24B</option>
              </select>
              <button type="button" class="btn-primary" data-malloc>malloc(size)</button>
              <button type="button" data-seed>Tạo mẫu phân mảnh (2 lỗ 8B)</button>
              <button type="button" class="btn-danger" data-reset>Reset Heap</button>
            </div>
            <div style="font-size:0.78rem;color:var(--muted);">Bấm trực tiếp lên bất kỳ khối màu xanh/vàng nào trên thanh Heap để gọi <code>free()</code>:</div>
            <div class="mem-bar" style="min-height:48px;" data-heap-bar></div>
            <div class="vote-grid">
              <div class="vote-card"><div style="font-size:0.72rem;color:var(--muted);">Tổng trống (Total Free)</div><div class="mono" style="font-weight:700;" data-tot-free></div></div>
              <div class="vote-card"><div style="font-size:0.72rem;color:var(--muted);">Lỗ liên tiếp lớn nhất</div><div class="mono" style="font-weight:700;" data-max-free></div></div>
              <div class="vote-card"><div style="font-size:0.72rem;color:var(--muted);">External Fragmentation</div><div class="mono" style="font-weight:700;" data-frag></div></div>
            </div>
            <div class="log-box" data-log></div>
          `;

          box.querySelectorAll("[data-strat]").forEach((b) => {
            b.addEventListener("click", () => {
              state.strategy = b.dataset.strat;
              box.querySelectorAll("[data-strat]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
              render();
            });
          });

          function coalesce() {
            const out = [];
            for (const blk of state.blocks) {
              const prev = out[out.length - 1];
              if (prev && prev.free && blk.free) prev.size += blk.size;
              else out.push({ ...blk });
            }
            state.blocks = out;
          }

          function doMalloc(sz) {
            let pickIdx = -1;
            if (state.strategy === "FIRST") {
              pickIdx = state.blocks.findIndex((b) => b.free && b.size >= sz);
            } else {
              let bestSize = Infinity;
              state.blocks.forEach((b, i) => {
                if (b.free && b.size >= sz && b.size < bestSize) {
                  bestSize = b.size;
                  pickIdx = i;
                }
              });
            }

            if (pickIdx === -1) {
              const totalFree = state.blocks.filter((b) => b.free).reduce((s, b) => s + b.size, 0);
              state.lastMsg = totalFree >= sz
                ? `NULL! malloc(${sz}) THẤT BẠI do External Fragmentation: Tổng trống = ${totalFree}B nhưng không có lỗ nào đủ ${sz}B liên tiếp!`
                : `NULL! Out of Memory: Chỉ còn tổng ${totalFree}B trống < ${sz}B.`;
              render();
              return;
            }

            const target = state.blocks[pickIdx];
            const id = nextId++;
            const rem = target.size - sz;
            const replacement = [{ id, size: sz, free: false }];
            if (rem > 0) replacement.push({ id: null, size: rem, free: true });
            state.blocks.splice(pickIdx, 1, ...replacement);
            state.lastMsg = `${state.strategy === "FIRST" ? "First-Fit" : "Best-Fit"}: Cấp phát P${id} (${sz}B)${rem > 0 ? `, dư lỗ ${rem}B` : ""}.`;
            render();
          }

          box.querySelector("[data-malloc]").addEventListener("click", () => {
            const sz = Number(box.querySelector("[data-size]").value);
            doMalloc(sz);
          });

          box.querySelector("[data-seed]").addEventListener("click", () => {
            nextId = 6;
            state.blocks = [
              { id: 1, size: 16, free: false },
              { id: null, size: 8, free: true },
              { id: 3, size: 16, free: false },
              { id: null, size: 8, free: true },
              { id: 5, size: 16, free: false }
            ];
            state.lastMsg = "Đã tạo Heap phân mảnh: Tổng trống = 16B (hai lỗ 8B tách rời). Hãy thử gọi malloc(12)!";
            box.querySelector("[data-size]").value = "12";
            render();
          });

          box.querySelector("[data-reset]").addEventListener("click", () => {
            nextId = 1;
            state.blocks = [{ id: null, size: 64, free: true }];
            state.lastMsg = "Heap 64B đã được đặt lại nguyên vẹn.";
            render();
          });

          function render() {
            const bar = box.querySelector("[data-heap-bar]");
            bar.innerHTML = "";
            let offset = 0;
            state.blocks.forEach((blk, idx) => {
              const seg = el("div", {
                class: "mem-seg",
                style: {
                  width: `${(blk.size / 64) * 100}%`,
                  background: blk.free ? "var(--surface-alt)" : (blk.id % 2 === 0 ? "var(--blue)" : "var(--brand)"),
                  color: blk.free ? "var(--muted)" : "#ffffff",
                  cursor: blk.free ? "default" : "pointer",
                  fontWeight: blk.free ? "500" : "700"
                },
                title: blk.free ? `Free ${blk.size}B @ +${offset}` : `P${blk.id}: ${blk.size}B @ +${offset} (Bấm để free)`,
                text: blk.free ? `Free ${blk.size}B` : `P${blk.id} (${blk.size}B)`
              });
              if (!blk.free) {
                seg.addEventListener("click", () => {
                  const freedId = blk.id;
                  const freedSize = blk.size;
                  state.blocks[idx].free = true;
                  state.blocks[idx].id = null;
                  coalesce();
                  state.lastMsg = `free(P${freedId}): Giải phóng ${freedSize}B và gộp khe trống kề nếu có.`;
                  render();
                });
              }
              bar.appendChild(seg);
              offset += blk.size;
            });

            const freeSizes = state.blocks.filter((b) => b.free).map((b) => b.size);
            const totalFree = freeSizes.reduce((s, v) => s + v, 0);
            const maxFree = freeSizes.length ? Math.max(...freeSizes) : 0;
            const frag = totalFree > 0 ? (1 - maxFree / totalFree) * 100 : 0;

            box.querySelector("[data-tot-free]").textContent = `${totalFree} / 64 B`;
            box.querySelector("[data-max-free]").textContent = `${maxFree} B`;
            box.querySelector("[data-frag]").textContent = `${frag.toFixed(1)}%`;
            box.querySelector("[data-log]").textContent = state.lastMsg;
          }

          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Coalescing & Boundary Tags — Hợp Nhất Khối Trống Liền Kề",
        problem:
          "Nếu giải phóng bộ nhớ mà không gộp các khối trống đứng cạnh nhau, Heap sẽ bị chia cắt thành hàng trăm mảnh nhỏ không dùng lại được; nhưng nếu không có Footer tag, allocator không thể biết khối đứng ngay trước mình dài bao nhiêu để lùi con trỏ.",
        theory: {
          summary: "Cấu trúc Header + Footer (Boundary Tags) của Knuth cho phép gộp O(1)",
          formula: "Tag = [ size | alloc_bit ]   |   prev_footer = *(curr_header - 4B)",
          cards: [
            { label: "Header & Footer đối xứng", desc: "Cả đầu khối và cuối khối đều ghi [size|alloc]. Nhờ Footer ở cuối khối trước, khối hiện tại chỉ cần đọc lùi 1 word là biết kích thước khối trước." },
            { label: "4 Trường hợp Coalescing", desc: "Khi free(B): (1) Trước & Sau đều bận; (2) Sau trống → gộp phải; (3) Trước trống → gộp trái; (4) Cả hai trống → gộp 3 khối thành 1." }
          ],
          steps: [
            "Đọc Footer của khối bên trái (addr - 1 word) và Header của khối bên phải (addr + size) để lấy bit alloc.",
            "Nếu Coalescing BẬT và khối lân cận có alloc = 0, cộng dồn size các khối trống lại thành một khối lớn.",
            "Cập nhật lại Header ở đầu khối mới và Footer ở cuối khối mới bằng tổng size | 0."
          ]
        },
        points: [
          "Boundary Tag biến thao tác hợp nhất trái/phải từ O(n) duyệt danh sách thành O(1) chỉ bằng phép cộng trừ con trỏ.",
          "Khi giải phóng Alloc B nằm kẹp giữa hai lỗ trống 16B, Coalescing gộp cả 3 thành một lỗ khổng lồ 48B.",
          "Nếu tắt Coalescing, 3 lỗ 16B đứng sát nhau vẫn bị xem là tách biệt và không chứa nổi malloc(32)."
        ],
        quiz: {
          q: "Vì sao trình cấp phát (như dlmalloc) cần đặt thêm Boundary Tag (Footer) ở cuối mỗi khối thay vì chỉ có Header ở đầu khối?",
          options: [
            "Để kiểm tra nhanh trạng thái & kích thước khối đứng ngay trước khi hợp nhất trái trong O(1)",
            "Để tăng gấp đôi dung lượng dữ liệu người dùng có thể ghi",
            "Để ngăn CPU dùng cache L1 trên Heap"
          ],
          answer: 0,
          explain: "Từ con trỏ của khối hiện tại, ta dễ dàng nhảy tới khối sau (+size), nhưng muốn lùi về Header của khối trước trong O(1) thì phải đọc kích thước từ Footer nằm ngay sát trước nó."
        },
        mount(box) {
          const INITIAL = () => [
            { name: "Alloc A", size: 16, alloc: 1 },
            { name: "Free", size: 16, alloc: 0 },
            { name: "Alloc B", size: 16, alloc: 1 },
            { name: "Free", size: 16, alloc: 0 }
          ];

          const state = {
            coalesce: true,
            blocks: INITIAL(),
            log: "Heap khởi tạo: [Alloc A 16B] [Free 16B] [Alloc B 16B] [Free 16B]. Hãy bấm 'free(Alloc B)' để quan sát!"
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: Boundary Tags [size|alloc] &amp; Coalescing</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" data-coal="on" aria-pressed="true">Coalescing: BẬT</button>
                <button type="button" class="btn-chip" data-coal="off" aria-pressed="false">Coalescing: TẮT</button>
                <button type="button" class="btn-danger" data-reset>Reset mẫu</button>
              </div>
            </div>
            <div class="lab-controls" data-block-btns></div>
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem;" data-tags-view></div>
            <div class="vote-grid">
              <div class="vote-card"><div style="font-size:0.72rem;color:var(--muted);">Số khối trong danh sách</div><div class="mono" style="font-weight:700;" data-cnt></div></div>
              <div class="vote-card"><div style="font-size:0.72rem;color:var(--muted);">Khối trống lớn nhất</div><div class="mono" style="font-weight:700;" data-max></div></div>
            </div>
            <div class="log-box" data-log></div>
          `;

          box.querySelectorAll("[data-coal]").forEach((btn) => {
            btn.addEventListener("click", () => {
              state.coalesce = btn.dataset.coal === "on";
              box.querySelectorAll("[data-coal]").forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
              if (state.coalesce) {
                const merged = mergeAdjacent(state.blocks);
                if (merged.length !== state.blocks.length) {
                  state.blocks = merged;
                  state.log = "Bật Coalescing → Các khối trống liền kề lập tức được hợp nhất!";
                }
              }
              render();
            });
          });

          box.querySelector("[data-reset]").addEventListener("click", () => {
            state.blocks = INITIAL();
            state.log = "Đã khôi phục mẫu ban đầu [Alloc A 16B][Free 16B][Alloc B 16B][Free 16B].";
            render();
          });

          function mergeAdjacent(list) {
            const out = [];
            for (const b of list) {
              const prev = out[out.length - 1];
              if (prev && prev.alloc === 0 && b.alloc === 0) {
                prev.size += b.size;
              } else {
                out.push({ ...b });
              }
            }
            return out;
          }

          function freeBlock(idx) {
            const target = state.blocks[idx];
            if (!target || target.alloc === 0) return;
            const prev = state.blocks[idx - 1];
            const next = state.blocks[idx + 1];
            const prevFree = prev && prev.alloc === 0;
            const nextFree = next && next.alloc === 0;
            const name = target.name;

            target.alloc = 0;
            target.name = "Free";

            if (state.coalesce) {
              const prevTag = prev ? `[${prev.size}|${prev.alloc}]` : "không có";
              const nextTag = next ? `[${next.size}|${next.alloc}]` : "không có";
              state.blocks = mergeAdjacent(state.blocks);
              state.log =
                `free(${name}): Đọc Footer trái=${prevTag}, Header phải=${nextTag}.\n` +
                (prevFree && nextFree
                  ? `→ Cả trái & phải đều trống (alloc=0)! Hợp nhất 3 khối thành 1 khối Free ${prev.size + target.size + next.size}B [${prev.size + target.size + next.size}|0].`
                  : prevFree || nextFree
                    ? "→ Hợp nhất với khối trống liền kề thành khối mới."
                    : "→ Hai bên đều đang bận (alloc=1), chỉ đổi tag thành [16|0].");
            } else {
              state.log = `free(${name}) với Coalescing TẮT: Đổi tag thành [${target.size}|0], KHÔNG gộp với các khối trống bên cạnh!`;
            }
            render();
          }

          function render() {
            const btnWrap = box.querySelector("[data-block-btns]");
            btnWrap.innerHTML = "";
            state.blocks.forEach((b, i) => {
              if (b.alloc === 1) {
                btnWrap.appendChild(el("button", {
                  type: "button",
                  class: "btn-primary",
                  text: `free(${b.name})`,
                  onClick: () => freeBlock(i)
                }));
              }
            });
            if (!btnWrap.children.length) {
              btnWrap.appendChild(el("span", { class: "badge badge-brand", text: "Toàn bộ Heap đã được giải phóng!" }));
            }

            const tagsView = box.querySelector("[data-tags-view]");
            tagsView.innerHTML = "";
            for (const b of state.blocks) {
              const card = el("div", {
                style: {
                  flex: `${b.size} 1 0`,
                  minWidth: "120px",
                  border: `2px solid ${b.alloc ? "var(--blue)" : "var(--brand)"}`,
                  background: b.alloc ? "var(--blue-soft)" : "var(--brand-soft)",
                  borderRadius: "10px",
                  padding: "0.45rem 0.55rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.25rem",
                  cursor: b.alloc ? "pointer" : "default"
                }
              }, [
                el("div", { style: { display: "flex", justifyContent: "space-between", fontSize: "0.7rem" }, class: "mono" }, [
                  el("span", { text: `H:[${b.size}|${b.alloc}]` }),
                  el("span", { text: b.alloc ? "ALLOC" : "FREE" })
                ]),
                el("div", { style: { textAlign: "center", fontWeight: "700", fontSize: "0.84rem" }, text: `${b.name} (${b.size}B)` }),
                el("div", { style: { textAlign: "right", fontSize: "0.7rem", color: "var(--muted)" }, class: "mono", text: `F:[${b.size}|${b.alloc}]` })
              ]);
              if (b.alloc === 1) {
                const idx = state.blocks.indexOf(b);
                card.addEventListener("click", () => freeBlock(idx));
              }
              tagsView.appendChild(card);
            }

            const freeBlocks = state.blocks.filter((b) => b.alloc === 0);
            const maxFree = freeBlocks.length ? Math.max(...freeBlocks.map((b) => b.size)) : 0;
            box.querySelector("[data-cnt]").textContent = `${state.blocks.length} khối`;
            box.querySelector("[data-max]").textContent = `${maxFree} B`;
            box.querySelector("[data-log]").textContent = state.log;
          }

          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "8-Byte Alignment & Bitmath — Căn Lề & Hao Phí Nội",
        problem:
          "CPU 64-bit đọc bộ nhớ hiệu quả nhất tại địa chỉ chia hết cho 8 và cần giữ trống 3 bit thấp của kích thước khối để nhét cờ alloc/prev_alloc; nếu chỉ cộng thẳng kích thước người dùng xin, con trỏ sẽ bị lệch (unaligned).",
        theory: {
          summary: "Làm tròn lên bội số của 8 bằng phép cộng bù + xóa 3 bit cuối",
          formula: "aligned = (req + 7) & ~7   |   total = aligned + 8B Header",
          cards: [
            { label: "Tại sao cộng 7?", desc: "Nếu req đã chia hết cho 8 (ví dụ 8), 8 + 7 = 15, xóa 3 bit cuối vẫn ra 8. Nếu là 9, 9 + 7 = 16, xóa 3 bit cuối nhảy lên 16." },
            { label: "Bitmask ~7 (0b...111000)", desc: "Số 7 là 0b0111, đảo bit ~7 là 0b...111000 — phép AND xóa sạch 3 bit thấp để ép giá trị luôn chia hết cho 8." },
            { label: "Internal Fragmentation", desc: "Phần Padding (aligned - req) + 8B Header là hao phí nằm bên trong chính khối được cấp phát." }
          ],
          steps: [
            "Nhận kích thước người dùng yêu cầu req (1..64 bytes).",
            "Tính bước 1: temp = req + 7; bước 2: aligned = temp & ~7 (xóa 3 bit thấp về 000).",
            "Cộng thêm 8B Header quản lý của Allocator để ra tổng kích thước chiếm dụng trên Heap và % hiệu suất sử dụng."
          ]
        },
        points: [
          "Biểu thức (req + (A - 1)) & ~(A - 1) là mẫu bitmath chuẩn công nghiệp để căn lề bất kỳ lũy thừa của 2 nào (8, 16, 4096).",
          "Vì mọi khối đều là bội số của 8, 3 bit thấp nhất của kích thước luôn bằng 0 và được tái sử dụng làm cờ trạng thái (Allocated, Prev_Alloc).",
          "Xin malloc(1) cực kỳ lãng phí: 8B Header + 7B Padding = chiếm 16B trên Heap chỉ để chứa 1 byte dữ liệu (hiệu suất 6.25%)."
        ],
        quiz: {
          q: "Khi gọi malloc(17) trên hệ thống căn lề 8-byte kèm Header 8B, công thức (req + 7) & ~7 cho phần payload căn lề là bao nhiêu?",
          options: ["16 bytes", "24 bytes", "32 bytes"],
          answer: 1,
          explain: "17 + 7 = 24 (0b00011000); xóa 3 bit cuối (& ~7) giữ nguyên 24 bytes (padding = 7 bytes)."
        },
        mount(box) {
          let req = 13;

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: 8-Byte Alignment Bitmath &amp; Hao phí nội</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip mono" data-req="1">malloc(1)</button>
                <button type="button" class="btn-chip mono" data-req="8">malloc(8)</button>
                <button type="button" class="btn-chip mono" data-req="13">malloc(13)</button>
                <button type="button" class="btn-chip mono" data-req="25">malloc(25)</button>
              </div>
            </div>
            <div class="slider-row">
              <label for="align-slider">Requested payload (req):</label>
              <input type="range" min="1" max="64" step="1" value="13" data-req-slider>
              <span class="mono" style="font-weight:700;text-align:right;" data-req-val>13 B</span>
            </div>
            <div class="mem-bar" style="min-height:44px;" data-mem-bar></div>
            <div class="calc-wrap">
              <div class="calc-head">
                <strong>Tính toán Bitmath từng bước</strong>
                <span class="badge mono" data-eff-badge></span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr><th>Bước</th><th>Thập phân</th><th>Nhị phân (8-bit)</th><th>Giải thích</th></tr>
                </thead>
                <tbody data-tbody></tbody>
              </table>
            </div>
          `;

          const slider = box.querySelector("[data-req-slider]");
          slider.addEventListener("input", () => {
            req = Number(slider.value);
            render();
          });

          box.querySelectorAll("[data-req]").forEach((b) => {
            b.addEventListener("click", () => {
              req = Number(b.dataset.req);
              render();
            });
          });

          function render() {
            slider.value = String(req);
            box.querySelector("[data-req-val]").textContent = `${req} B`;

            const temp = req + 7;
            const aligned = temp & ~7;
            const header = 8;
            const padding = aligned - req;
            const total = aligned + header;
            const eff = (req / total) * 100;

            const bar = box.querySelector("[data-mem-bar]");
            bar.innerHTML = "";
            bar.appendChild(el("div", {
              class: "mem-seg",
              style: { width: `${(header / total) * 100}%`, background: "var(--blue)", color: "#fff", fontWeight: "700" },
              text: `Header (${header}B)`
            }));
            bar.appendChild(el("div", {
              class: "mem-seg",
              style: { width: `${(req / total) * 100}%`, background: "var(--brand)", color: "#fff", fontWeight: "700" },
              text: `Payload (${req}B)`
            }));
            if (padding > 0) {
              bar.appendChild(el("div", {
                class: "mem-seg",
                style: { width: `${(padding / total) * 100}%`, background: "var(--warn)", color: "#fff", fontWeight: "700" },
                text: `Pad (${padding}B)`
              }));
            }

            const effBadge = box.querySelector("[data-eff-badge]");
            effBadge.textContent = `Hiệu suất: ${eff.toFixed(1)}% (${req}B / ${total}B)`;
            effBadge.className = `badge mono ${eff >= 70 ? "badge-brand" : eff >= 45 ? "badge-warn" : "badge-danger"}`;

            const tbody = box.querySelector("[data-tbody]");
            tbody.innerHTML = "";
            const rows = [
              ["1. req", `${req} B`, bin(req, 8), "Kích thước dữ liệu chương trình xin"],
              ["2. req + 7", `${temp} B`, bin(temp, 8), "Cộng bù (8 - 1) để đẩy vượt ngưỡng nếu lẻ"],
              ["3. & ~7 (0xF8)", `${aligned} B`, bin(aligned, 8), "Xóa 3 bit thấp về 000 → chia hết cho 8"],
              ["4. Padding nội", `${padding} B`, bin(padding, 8), `Lãng phí căn lề = ${aligned} − ${req}`],
              ["5. Tổng chiếm Heap", `${total} B`, bin(total, 8), `Bao gồm +${header}B Header [size|alloc]`]
            ];
            for (const [step, dec, bStr, note] of rows) {
              tbody.appendChild(el("tr", { class: step.startsWith("3.") ? "is-top" : "" }, [
                el("td", { class: "mono", text: step }),
                el("td", { class: "mono", text: dec }),
                el("td", { class: "mono", text: bStr }),
                el("td", { text: note })
              ]));
            }
          }

          render();
        }
      }
    ]
  };

  // =========================================================================
  // 4. EMULATOR / VIRTUAL MACHINE
  // =========================================================================
  window.BYOX_LABS["emulator-virtual-machine"] = {
    summary:
      "Xây dựng trình giả lập hay máy ảo (VM) đòi hỏi nắm 3 mảnh ghép: tách các trường bit từ mã lệnh 16-bit bằng Bitmask (CHIP-8), chọn mô hình thực thi Stack VM hay Register VM, và ánh xạ phép toán XOR trực tiếp lên lưới pixel màn hình.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "16-bit CHIP-8 Opcode Decoder — Giải Mã Nibble Bằng Bitmask",
        problem:
          "Một lệnh máy CHIP-8 nén cả mã thao tác lẫn nhiều tham số vào đúng 2 byte (16 bit); trình giả lập phải dùng phép & và >> để bóc tách từng nibble 4-bit mà không dùng xử lý chuỗi chậm chạp.",
        theory: {
          summary: "Bóc tách 4 nibbles từ từ lệnh 16-bit (Big-Endian)",
          formula: "op = (op & 0xF000)>>12  |  X = (op & 0x0F00)>>8  |  Y = (op & 0x00F0)>>4  |  NNN = op & 0x0FFF",
          cards: [
            { label: "Nibble là gì?", desc: "1 chữ số hệ 16 (Hex) tương ứng đúng 4 bit. Một lệnh 16-bit gồm 4 nibbles ghép lại." },
            { label: "Mask & Shift", desc: "Phép AND (&) giữ lại các bit cần đọc và xóa phần thừa về 0; phép dịch phải (>>) kéo giá trị về đúng vị trí đơn vị." },
            { label: "Chồng lấn tham số", desc: "Cùng 12 bit cuối có thể được đọc là 1 địa chỉ nhảy NNN (0x1200) hoặc tách thành X, Y, N cho lệnh vẽ Sprite (0xD125)." }
          ],
          steps: [
            "Ghép 4 nibbles thành số nguyên 16-bit không dấu: op = (n3 << 12) | (n2 << 8) | (n1 << 4) | n0.",
            "Tách nhóm lệnh chính bằng (op & 0xF000) >> 12 (nibble cao nhất).",
            "Dựa vào nhóm lệnh để chọn đọc X, Y, N (4-bit), NN (8-bit) hoặc NNN (12-bit) tương ứng."
          ]
        },
        points: [
          "Mọi trình giả lập (CHIP-8, GameBoy, NES) đều bắt đầu pha Decode bằng vài dòng phép toán bit & và >>.",
          "Ví dụ 0xD125 có nhóm 0xD (Draw Sprite), X=1 (V1), Y=2 (V2), N=5 (cao 5 pixel).",
          "Việc đọc giải mã trực tiếp bằng bitmask giúp vòng lặp CPU đạt tốc độ hàng triệu lệnh mỗi giây."
        ],
        quiz: {
          q: "Với opcode CHIP-8 là 0x7A04, kết quả của phép toán (op & 0x0F00) >> 8 và (op & 0x00FF) lần lượt là?",
          options: ["X = 0x7, NN = 0xA4", "X = 0xA (10), NN = 0x04 (4)", "X = 0xA0, NN = 0x04"],
          answer: 1,
          explain: "0x7A04 & 0x0F00 = 0x0A00; dịch phải 8 bit được X = 0xA (10). 0x7A04 & 0x00FF = 0x04. Nghĩa là V[A] += 4."
        },
        mount(box) {
          const nibs = [0x6, 0xA, 0x0, 0xF]; // 0x6A0F

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: 16-bit CHIP-8 Opcode Bitmask Decoder</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip mono" data-op="6A0F">0x6A0F (LD)</button>
                <button type="button" class="btn-chip mono" data-op="7A04">0x7A04 (ADD)</button>
                <button type="button" class="btn-chip mono" data-op="D125">0xD125 (DRW)</button>
                <button type="button" class="btn-chip mono" data-op="1200">0x1200 (JMP)</button>
              </div>
            </div>
            <div class="vote-grid" data-nib-selectors></div>
            <div class="vote-card is-right">
              <div style="font-size:0.74rem;color:var(--muted);">Mã máy &amp; Ý nghĩa Assembly</div>
              <div class="mono" style="font-size:1.15rem;font-weight:700;margin-top:0.2rem;" data-asm></div>
              <div style="font-size:0.84rem;margin-top:0.2rem;" data-meaning></div>
            </div>
            <div class="calc-wrap">
              <div class="calc-head">
                <strong>Kết quả trích xuất Bitmask</strong>
                <span class="mono" data-bin16></span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr><th>Trường</th><th>Biểu thức Bitmask</th><th>Hex</th><th>Thập phân</th></tr>
                </thead>
                <tbody data-tbody></tbody>
              </table>
            </div>
          `;

          const selWrap = box.querySelector("[data-nib-selectors]");
          const labels = ["Nibble 3 (bit 15..12)", "Nibble 2 (bit 11..8)", "Nibble 1 (bit 7..4)", "Nibble 0 (bit 3..0)"];
          const selects = [];

          labels.forEach((lbl, idx) => {
            const s = el("select", { class: "lab-select mono", style: { width: "100%" } });
            for (let v = 0; v < 16; v++) {
              s.appendChild(el("option", { value: String(v), text: `${v.toString(16).toUpperCase()} (${bin(v, 4)})` }));
            }
            s.addEventListener("change", () => {
              nibs[idx] = Number(s.value);
              render();
            });
            selects.push(s);
            selWrap.appendChild(el("div", { class: "vote-card" }, [
              el("div", { style: { fontSize: "0.72rem", color: "var(--muted)", marginBottom: "0.25rem" }, text: lbl }),
              s
            ]));
          });

          box.querySelectorAll("[data-op]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const val = parseInt(btn.dataset.op, 16);
              nibs[0] = (val >> 12) & 0xF;
              nibs[1] = (val >> 8) & 0xF;
              nibs[2] = (val >> 4) & 0xF;
              nibs[3] = val & 0xF;
              render();
            });
          });

          function decodeAsm(op, grp, x, y, n, nn, nnn) {
            if (op === 0x00E0) return ["CLS", "Xóa sạch toàn bộ màn hình 64×32."];
            if (op === 0x00EE) return ["RET", "Trở về từ chương trình con (pop địa chỉ từ Call Stack)."];
            if (grp === 0x1) return [`JP ${hex(nnn, 3)}`, `Nhảy không điều kiện PC ← ${hex(nnn, 3)}.`];
            if (grp === 0x2) return [`CALL ${hex(nnn, 3)}`, `Gọi hàm tại địa chỉ ${hex(nnn, 3)}, lưu PC hiện tại lên Stack.`];
            if (grp === 0x3) return [`SE V${x.toString(16).toUpperCase()}, ${hex(nn, 2)}`, `Bỏ qua lệnh kế tiếp nếu V[${x.toString(16).toUpperCase()}] == ${nn}.`];
            if (grp === 0x6) return [`LD V${x.toString(16).toUpperCase()}, ${hex(nn, 2)}`, `Gán thanh ghi V[${x.toString(16).toUpperCase()}] = ${nn} (${hex(nn, 2)}).`];
            if (grp === 0x7) return [`ADD V${x.toString(16).toUpperCase()}, ${hex(nn, 2)}`, `Cộng dồn V[${x.toString(16).toUpperCase()}] += ${nn} (không đổi cờ VF).`];
            if (grp === 0x8) return [`ALU V${x.toString(16).toUpperCase()}, V${y.toString(16).toUpperCase()} (op=${n})`, `Phép toán số học/logic (mã phụ ${n}) giữa Vx và Vy.`];
            if (grp === 0xA) return [`LD I, ${hex(nnn, 3)}`, `Đặt thanh ghi địa chỉ I ← ${hex(nnn, 3)}.`];
            if (grp === 0xD) return [`DRW V${x.toString(16).toUpperCase()}, V${y.toString(16).toUpperCase()}, ${n}`, `Vẽ Sprite cao ${n} hàng tại tọa độ (V${x.toString(16).toUpperCase()}, V${y.toString(16).toUpperCase()}), bật VF nếu trùng pixel.`];
            return [`OP_${hex(op, 4)}`, `Nhóm lệnh ${hex(grp, 1)} với X=${x}, Y=${y}, NN=${hex(nn, 2)}, NNN=${hex(nnn, 3)}.`];
          }

          function render() {
            nibs.forEach((v, i) => { selects[i].value = String(v); });
            const op = (nibs[0] << 12) | (nibs[1] << 8) | (nibs[2] << 4) | nibs[3];
            const grp = (op & 0xF000) >> 12;
            const x = (op & 0x0F00) >> 8;
            const y = (op & 0x00F0) >> 4;
            const n = op & 0x000F;
            const nn = op & 0x00FF;
            const nnn = op & 0x0FFF;

            const [asm, meaning] = decodeAsm(op, grp, x, y, n, nn, nnn);
            box.querySelector("[data-asm]").textContent = `${hex(op, 4)}  →  ${asm}`;
            box.querySelector("[data-meaning]").textContent = meaning;
            box.querySelector("[data-bin16]").textContent = `${bin(nibs[0], 4)} ${bin(nibs[1], 4)} ${bin(nibs[2], 4)} ${bin(nibs[3], 4)}`;

            const rows = [
              ["Nhóm (Group)", "(op & 0xF000) >> 12", hex(grp, 1), grp],
              ["X (Reg Vx)", "(op & 0x0F00) >> 8", hex(x, 1), x],
              ["Y (Reg Vy)", "(op & 0x00F0) >> 4", hex(y, 1), y],
              ["N (4-bit)", "op & 0x000F", hex(n, 1), n],
              ["NN (8-bit byte)", "op & 0x00FF", hex(nn, 2), nn],
              ["NNN (12-bit addr)", "op & 0x0FFF", hex(nnn, 3), nnn]
            ];
            const tbody = box.querySelector("[data-tbody]");
            tbody.innerHTML = "";
            for (const [f, expr, h, d] of rows) {
              tbody.appendChild(el("tr", {}, [
                el("td", { class: "mono", style: { fontWeight: "700" }, text: f }),
                el("td", { class: "mono", text: expr }),
                el("td", { class: "mono", text: h }),
                el("td", { class: "mono", text: String(d) })
              ]));
            }
          }

          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Stack VM vs Register VM — Thực Thi Biểu Thức (3 + 4) * 2",
        problem:
          "JVM và CPython dùng Stack VM để mã bytecode siêu gọn không cần đánh số thanh ghi, trong khi LuaJIT và Dalvik chọn Register VM để giảm mạnh số lượng lệnh phải điều phối (dispatch).",
        theory: {
          summary: "Đánh đổi giữa kích thước Bytecode (Stack) và số lượng lệnh thực thi (Register)",
          formula: "Stack: PUSH 3, PUSH 4, ADD, PUSH 2, MUL (5 lệnh)   vs   Register: LOAD, ADD, MUL (3 lệnh)",
          cards: [
            { label: "Stack VM (0-address)", desc: "Toán hạng mặc định lấy từ đỉnh ngăn xếp (TOS). Không tốn bit chỉ định thanh ghi nhưng phải tốn thêm nhiều lệnh PUSH/POP." },
            { label: "Register VM (2/3-address)", desc: "Lệnh ghi rõ thanh ghi đích/nguồn (R1, R2...). Mỗi lệnh dài hơn vài bit nhưng ít lệnh hơn → ít vòng lặp Fetch-Decode hơn." }
          ],
          steps: [
            "Biên dịch biểu thức (3 + 4) * 2 sang 5 lệnh Stack VM (dùng 1 ngăn xếp toán hạng) và 3 lệnh Register VM (dùng R1).",
            "Bấm Step để quan sát Stack VM phải đẩy 2 số lên Stack, pop 2 số khi ADD, rồi đẩy tiếp số 2 trước khi MUL.",
            "Song song đó, Register VM tính trực tiếp trên R1 và hoàn tất sớm hơn chỉ sau 3 nhịp."
          ]
        },
        points: [
          "Stack VM (JVM, CPython, WebAssembly) đơn giản khi viết trình biên dịch và tạo bytecode rất nhỏ.",
          "Register VM (Lua, Dalvik/ART) giảm số lần đẩy/kéo dữ liệu bộ nhớ và giảm số vòng lặp dispatch, thường chạy nhanh hơn trên CPU thật.",
          "Cả hai đều ra chung một kết quả cuối cùng (14), chỉ khác nhau ở cấu trúc trạng thái trung gian."
        ],
        quiz: {
          q: "Tại sao Register VM (như LuaJIT) thường ít lệnh bytecode hơn Stack VM khi tính cùng một biểu thức số học?",
          options: [
            "Vì không cần các lệnh PUSH trung gian để đưa toán hạng lên đỉnh ngăn xếp",
            "Vì Register VM bỏ qua phép nhân và phép cộng",
            "Vì Register VM chỉ chạy được trên phần cứng không có RAM"
          ],
          answer: 0,
          explain: "Register VM mã hóa thẳng địa chỉ thanh ghi nguồn/đích vào trong lệnh ADD/MUL nên loại bỏ hoàn toàn các lệnh PUSH phụ trợ."
        },
        mount(box) {
          const stackProg = [
            { op: "PUSH 3", fn: (s) => { s.stack.push(3); } },
            { op: "PUSH 4", fn: (s) => { s.stack.push(4); } },
            { op: "ADD", fn: (s) => { const b = s.stack.pop(); const a = s.stack.pop(); s.stack.push(a + b); } },
            { op: "PUSH 2", fn: (s) => { s.stack.push(2); } },
            { op: "MUL", fn: (s) => { const b = s.stack.pop(); const a = s.stack.pop(); s.stack.push(a * b); } }
          ];
          const regProg = [
            { op: "LOAD R1, 3", fn: (s) => { s.r1 = 3; } },
            { op: "ADD R1, 4", fn: (s) => { s.r1 += 4; } },
            { op: "MUL R1, 2", fn: (s) => { s.r1 *= 2; } }
          ];

          const state = {
            pc: 0,
            stack: [],
            r1: 0,
            r2: 0
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: Stack VM vs Register VM cho (3 + 4) * 2</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary" data-step>Thực thi 1 nhịp (Step)</button>
                <button type="button" class="btn-danger" data-reset>Reset</button>
              </div>
            </div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Stack VM (5 lệnh · 0-address)</strong>
                  <span class="badge badge-blue mono" data-st-count></span>
                </div>
                <div style="padding:0.65rem;display:flex;flex-direction:column;gap:0.55rem;">
                  <div class="agent-steps" style="grid-template-columns:1fr;" data-st-code></div>
                  <div class="vote-card">
                    <div style="font-size:0.72rem;color:var(--muted);">Operand Stack (Đỉnh ở bên phải)</div>
                    <div class="mono" style="font-size:1rem;font-weight:700;margin-top:0.2rem;" data-st-view></div>
                  </div>
                </div>
              </div>
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Register VM (3 lệnh · 2-address)</strong>
                  <span class="badge badge-brand mono" data-rg-count></span>
                </div>
                <div style="padding:0.65rem;display:flex;flex-direction:column;gap:0.55rem;">
                  <div class="agent-steps" style="grid-template-columns:1fr;" data-rg-code></div>
                  <div class="vote-card">
                    <div style="font-size:0.72rem;color:var(--muted);">Thanh ghi ảo (Virtual Registers)</div>
                    <div class="mono" style="font-size:1rem;font-weight:700;margin-top:0.2rem;" data-rg-view></div>
                  </div>
                </div>
              </div>
            </div>
          `;

          box.querySelector("[data-step]").addEventListener("click", () => {
            if (state.pc < stackProg.length) {
              stackProg[state.pc].fn(state);
              if (state.pc < regProg.length) regProg[state.pc].fn(state);
              state.pc++;
              render();
            }
          });

          box.querySelector("[data-reset]").addEventListener("click", () => {
            state.pc = 0;
            state.stack = [];
            state.r1 = 0;
            state.r2 = 0;
            render();
          });

          function render() {
            box.querySelector("[data-step]").disabled = state.pc >= stackProg.length;

            box.querySelector("[data-st-count]").textContent = `${Math.min(state.pc, stackProg.length)} / ${stackProg.length} lệnh`;
            box.querySelector("[data-rg-count]").textContent = `${Math.min(state.pc, regProg.length)} / ${regProg.length} lệnh`;

            const stCode = box.querySelector("[data-st-code]");
            stCode.innerHTML = "";
            stackProg.forEach((ins, i) => {
              stCode.appendChild(el("div", {
                class: `agent-step mono ${i < state.pc ? "is-done" : i === state.pc ? "is-active" : ""}`,
                text: `${i}: ${ins.op}`
              }));
            });

            const rgCode = box.querySelector("[data-rg-code]");
            rgCode.innerHTML = "";
            regProg.forEach((ins, i) => {
              rgCode.appendChild(el("div", {
                class: `agent-step mono ${i < state.pc ? "is-done" : i === state.pc ? "is-active" : ""}`,
                text: `${i}: ${ins.op}`
              }));
            });

            box.querySelector("[data-st-view]").textContent =
              state.stack.length ? `[ ${state.stack.join(" , ")} ]  (TOS=${state.stack[state.stack.length - 1]})` : "[ trống ]";
            box.querySelector("[data-rg-view]").textContent =
              `R1 = ${state.r1}  |  R2 = ${state.r2}${state.pc >= regProg.length ? "  ✓ Xong sớm!" : ""}`;
          }

          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "8×8 XOR Framebuffer Sprite Draw — Cờ Va Chạm VF",
        problem:
          "Phần cứng retro như CHIP-8 không có lệnh xóa ảnh riêng; mọi Sprite được vẽ bằng phép XOR lên bộ đệm màn hình để vừa vẽ vừa xóa sạch bóng cũ và tự động phát hiện va chạm pixel 1 ^ 1 → 0.",
        theory: {
          summary: "Phép vẽ XOR trên lưới nhị phân và Phát hiện va chạm (VF Flag)",
          formula: "pixel_new = pixel_old ⊕ sprite_bit   |   VF = 1 nếu tồn tại (pixel_old == 1 && sprite_bit == 1)",
          cards: [
            { label: "Tính thuận nghịch (A ⊕ B) ⊕ B = A", desc: "Vẽ cùng một Sprite lần nữa tại đúng tọa độ cũ sẽ xóa sạch Sprite đó mà không làm hỏng nền." },
            { label: "Cờ va chạm VF", desc: "Khi một bit đang sáng (1) bị đè bởi bit sprite (1), nó tắt thành 0 và bật thanh ghi VF = 1 báo hiệu 2 vật thể chạm nhau." }
          ],
          steps: [
            "Người dùng có thể bấm bất kỳ ô nào trên lưới 8×8 để tự bật/tắt pixel nền sẵn có.",
            "Chọn Sprite và tọa độ (x, y) rồi bấm 'Draw Sprite': với mỗi bit 1 của Sprite, tính toạ độ bọc lưới (x+dx)%8, (y+dy)%8.",
            "Thực hiện pixel ^= 1; nếu pixel vừa tắt từ 1 xuống 0, đánh dấu điểm va chạm và đặt cờ VF = 1."
          ]
        },
        points: [
          "Phép XOR giúp trò chơi vừa vẽ chuyển động vừa phát hiện đạn trúng mục tiêu chỉ trong một thao tác bitmap.",
          "Khi vẽ đè 2 lần cùng vị trí, mọi pixel đều hoàn nguyên về trạng thái ban đầu (hiệu ứng nhấp nháy trong game cổ).",
          "VF = 1 chỉ bật lên khi có ít nhất một điểm ảnh bị xóa từ 1 về 0 (1 ^ 1 = 0)."
        ],
        quiz: {
          q: "Nếu màn hình tại (2, 3) đang có pixel = 0 và Sprite vẽ đè bit = 1 lên đó, kết quả pixel và cờ va chạm VF là gì?",
          options: ["pixel = 1, VF = 1", "pixel = 1, VF = 0", "pixel = 0, VF = 1"],
          answer: 1,
          explain: "0 ⊕ 1 = 1 (điểm ảnh sáng lên). Chỉ khi điểm ảnh đang là 1 bị tắt về 0 (1 ⊕ 1 = 0) thì cờ va chạm VF mới bằng 1."
        },
        mount(box) {
          const SPRITES = {
            ship: { name: "Phi thuyền (4×3)", rows: ["0110", "1111", "1001"] },
            plus: { name: "Dấu cộng (3×3)", rows: ["010", "111", "010"] },
            bar: { name: "Thanh ngang (4×1)", rows: ["1111"] }
          };

          const grid = Array.from({ length: 8 }, () => Array(8).fill(0));
          // Pre-seed a small wall at row 5 so first draw shows collision easily
          grid[5][2] = 1; grid[5][3] = 1; grid[5][4] = 1; grid[5][5] = 1;

          let lastCollisions = new Set();
          let vf = 0;
          let sx = 2;
          let sy = 3;
          let spriteKey = "ship";

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: 8×8 XOR Framebuffer &amp; Collision Flag (VF)</span>
              <div class="lab-controls">
                <select class="lab-select" data-sprite style="width:auto;">
                  <option value="ship">Phi thuyền (4×3)</option>
                  <option value="plus">Dấu cộng (3×3)</option>
                  <option value="bar">Thanh ngang (4×1)</option>
                </select>
                <button type="button" class="btn-primary" data-draw>Draw Sprite at (x, y)</button>
                <button type="button" class="btn-danger" data-clear>Clear Screen</button>
              </div>
            </div>
            <div class="split-2">
              <div>
                <div class="slider-row">
                  <label>Tọa độ X (cột 0..7):</label>
                  <input type="range" min="0" max="7" value="2" data-x>
                  <span class="mono" style="font-weight:700;text-align:right;" data-x-val>X=2</span>
                </div>
                <div class="slider-row" style="margin-top:0.4rem;">
                  <label>Tọa độ Y (hàng 0..7):</label>
                  <input type="range" min="0" max="7" value="3" data-y>
                  <span class="mono" style="font-weight:700;text-align:right;" data-y-val>Y=3</span>
                </div>
                <div class="vote-card" style="margin-top:0.65rem;" data-vf-card>
                  <div style="font-size:0.74rem;color:var(--muted);">Thanh ghi cờ va chạm (Collision Flag)</div>
                  <div class="mono" style="font-size:1.1rem;font-weight:700;margin-top:0.15rem;" data-vf-text>VF = 0</div>
                  <div style="font-size:0.78rem;color:var(--muted);margin-top:0.2rem;">Bấm bất kỳ ô vuông nào bên phải để tự vẽ/xóa pixel nền trước khi bắn Sprite!</div>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;align-items:center;gap:0.4rem;">
                <div data-grid style="display:grid;grid-template-columns:repeat(8,30px);gap:4px;padding:0.55rem;background:var(--surface);border:1px solid var(--border);border-radius:10px;"></div>
                <div style="font-size:0.74rem;color:var(--muted);">Xanh: pixel = 1 · Đỏ: vừa tắt do va chạm (1 ^ 1 → 0)</div>
              </div>
            </div>
          `;

          const xIn = box.querySelector("[data-x]");
          const yIn = box.querySelector("[data-y]");
          const spSel = box.querySelector("[data-sprite]");

          xIn.addEventListener("input", () => { sx = Number(xIn.value); render(); });
          yIn.addEventListener("input", () => { sy = Number(yIn.value); render(); });
          spSel.addEventListener("change", () => { spriteKey = spSel.value; render(); });

          box.querySelector("[data-draw]").addEventListener("click", () => {
            const sp = SPRITES[spriteKey].rows;
            lastCollisions = new Set();
            vf = 0;
            for (let r = 0; r < sp.length; r++) {
              for (let c = 0; c < sp[r].length; c++) {
                if (sp[r][c] === "1") {
                  const gx = (sx + c) % 8;
                  const gy = (sy + r) % 8;
                  if (grid[gy][gx] === 1) {
                    vf = 1;
                    lastCollisions.add(`${gy},${gx}`);
                  }
                  grid[gy][gx] ^= 1;
                }
              }
            }
            render();
          });

          box.querySelector("[data-clear]").addEventListener("click", () => {
            for (let r = 0; r < 8; r++) grid[r].fill(0);
            lastCollisions.clear();
            vf = 0;
            render();
          });

          function render() {
            box.querySelector("[data-x-val]").textContent = `X=${sx}`;
            box.querySelector("[data-y-val]").textContent = `Y=${sy}`;

            const vfCard = box.querySelector("[data-vf-card]");
            vfCard.classList.remove("is-right", "is-wrong");
            vfCard.classList.add(vf ? "is-wrong" : "is-right");
            box.querySelector("[data-vf-text]").textContent = vf
              ? `VF = 1 (Va chạm tại ${lastCollisions.size} pixel: 1 ^ 1 → 0!)`
              : "VF = 0 (Không có pixel nào tắt do đè)";

            const gWrap = box.querySelector("[data-grid]");
            gWrap.innerHTML = "";
            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const on = grid[r][c] === 1;
                const hit = lastCollisions.has(`${r},${c}`);
                const cell = el("button", {
                  type: "button",
                  title: `(${c}, ${r}) = ${on ? 1 : 0}`,
                  style: {
                    width: "30px",
                    height: "30px",
                    padding: "0",
                    justifyContent: "center",
                    fontSize: "0.72rem",
                    borderRadius: "6px",
                    borderColor: hit ? "var(--danger)" : on ? "var(--brand)" : "var(--border)",
                    background: hit ? "var(--danger-soft)" : on ? "var(--brand)" : "var(--surface-alt)",
                    color: hit ? "var(--danger)" : on ? "var(--brand-contrast)" : "var(--muted)"
                  },
                  text: hit ? "×" : on ? "1" : "0",
                  onClick: () => {
                    grid[r][c] ^= 1;
                    lastCollisions.delete(`${r},${c}`);
                    render();
                  }
                });
                gWrap.appendChild(cell);
              }
            }
          }

          render();
        }
      }
    ]
  };

  // =========================================================================
  // 5. SHELL
  // =========================================================================
  window.BYOX_LABS["shell"] = {
    summary:
      "Một Unix Shell không tự chạy các lệnh như ls hay grep; nó nhân bản tiến trình qua fork() + Copy-on-Write rồi thay ruột bằng exec(), nối đầu ra/vào qua đường ống pipe() + dup2(), và điều phối sự sống của tiến trình con qua tín hiệu POSIX Signals.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "fork() → exec() → wait() — Cây Tiến Trình & Zombie",
        problem:
          "Nếu Shell gọi thẳng exec() mà không fork() trước, chính bản thân Shell sẽ biến mất ngay khi chạy lệnh đầu tiên; còn nếu fork() xong mà quên wait(), tiến trình con khi chết sẽ trở thành thây ma (Zombie) kẹt mãi trong bảng tiến trình.",
        theory: {
          summary: "Vòng đời tiến trình POSIX & Cơ chế Copy-on-Write (CoW)",
          formula: "fork() returns: 0 (trong Con) | ChildPID (trong Cha)   →   wait() thu dọn Exit Code",
          cards: [
            { label: "Copy-on-Write (CoW)", desc: "fork() KHÔNG sao chép toàn bộ RAM ngay; Cha và Con dùng chung trang nhớ Read-Only, chỉ tách bản sao khi một bên ghi hoặc gọi exec()." },
            { label: "execve()", desc: "Giữ nguyên PID nhưng thay toàn bộ mã máy, heap và stack của tiến trình con bằng chương trình mới (vd: /bin/ls)." },
            { label: "Zombie (<defunct>)", desc: "Tiến trình con đã chết nhưng bảng tiến trình nhân vẫn giữ PID + Exit Code chờ cha đọc bằng wait(); quên wait() tạo Zombie." }
          ],
          steps: [
            "Bước 1 (fork): Shell (PID 100) gọi fork() sinh ra Child (PID 101) dùng chung trang nhớ CoW.",
            "Bước 2 (exec): Child gọi exec('ls'), tách hoàn toàn không gian nhớ khỏi Shell và nạp code của /bin/ls.",
            "Bước 3 (exit/wait): Child kết thúc với exit(0). Nếu Shell có gọi wait(), PID 101 được dọn sạch; nếu quên wait(), PID 101 kẹt ở trạng thái Z (Zombie)!"
          ]
        },
        points: [
          "Tách fork() và exec() làm hai bước là lý do Shell có thể chỉnh sửa File Descriptor (chuyển hướng > hay |) ở giữa trước khi chạy lệnh mới.",
          "Nhờ Copy-on-Write, fork() một tiến trình nặng vài GB vẫn diễn ra gần như tức thì vì chỉ sao chép bảng trang (Page Table).",
          "Tiến trình Zombie không tốn RAM dữ liệu nhưng chiếm slot PID trong Kernel cho tới khi tiến trình cha gọi wait() (hoặc cha chết để PID 1 dọn hộ)."
        ],
        quiz: {
          q: "Ngay sau lời gọi hệ thống fork() thành công, giá trị trả về của fork() ở tiến trình Cha và tiến trình Con khác nhau như thế nào?",
          options: [
            "Cả hai cùng nhận được PID của tiến trình Con",
            "Cha nhận được PID của Con (> 0), còn Con nhận được 0",
            "Cha nhận được 0, còn Con nhận được PPID của Cha"
          ],
          answer: 1,
          explain: "Tiến trình Con nhận 0 để biết mình là bản sao vừa sinh ra (và tự hỏi PPID bằng getppid()), còn Cha nhận ChildPID để biết cần wait() ai."
        },
        mount(box, helpers) {
          const state = {
            useWait: true,
            step: 0 // 0: idle, 1: forked (CoW), 2: exec(ls), 3: exited (reaped or zombie)
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: Vòng đời fork() → exec() → wait()</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" data-wait="yes" aria-pressed="true">Có wait() (Sạch)</button>
                <button type="button" class="btn-chip" data-wait="no" aria-pressed="false">Quên wait() → Zombie</button>
              </div>
            </div>
            <div class="lab-controls">
              <button type="button" class="btn-primary" data-step>Bước tiếp theo (Step)</button>
              <button type="button" class="btn-danger" data-reset>Reset</button>
              <span class="badge mono" data-badge></span>
            </div>
            <div class="split-2">
              <div class="svg-panel" data-svg-wrap></div>
              <div class="calc-wrap">
                <div class="calc-head"><strong>Bảng Tiến Trình Kernel &amp; Trang Nhớ CoW</strong></div>
                <table class="calc-table">
                  <thead><tr><th>PID</th><th>PPID</th><th>Lệnh</th><th>Trạng thái</th><th>RAM Pages</th></tr></thead>
                  <tbody data-ptable></tbody>
                </table>
                <div class="blend-box" data-note></div>
              </div>
            </div>
          `;

          box.querySelectorAll("[data-wait]").forEach((b) => {
            b.addEventListener("click", () => {
              state.useWait = b.dataset.wait === "yes";
              box.querySelectorAll("[data-wait]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
              render();
            });
          });

          box.querySelector("[data-step]").addEventListener("click", () => {
            if (state.step < 3) state.step++;
            render();
          });
          box.querySelector("[data-reset]").addEventListener("click", () => {
            state.step = 0;
            render();
          });

          function render() {
            const pal = palette(helpers);
            box.querySelector("[data-step]").disabled = state.step >= 3;
            const labels = ["0. Chờ lệnh", "1. fork() [CoW]", "2. exec(\"ls\")", "3. exit(0)"];
            box.querySelector("[data-badge]").textContent = labels[state.step];

            const svgWrap = box.querySelector("[data-svg-wrap]");
            svgWrap.innerHTML = "";
            const svg = svgEl("svg", { viewBox: "0 0 340 210", width: "340", height: "210", role: "img", "aria-label": "Process tree" });

            // Shell box
            const shellWait = state.step === 1 || state.step === 2 ? (state.useWait ? "WAIT(101)" : "RUNNING") : "PROMPT $";
            svg.appendChild(svgEl("rect", { x: 95, y: 14, width: 150, height: 64, rx: 10, fill: pal.blueSoft, stroke: pal.blue, "stroke-width": 2 }));
            svg.appendChild(svgEl("text", { x: 170, y: 38, "text-anchor": "middle", fill: pal.text, "font-size": 13, "font-weight": 700, "font-family": "monospace", text: "Shell (PID 100)" }));
            svg.appendChild(svgEl("text", { x: 170, y: 58, "text-anchor": "middle", fill: pal.blue, "font-size": 11, "font-family": "monospace", text: shellWait }));

            if (state.step >= 1) {
              const isZombie = state.step === 3 && !state.useWait;
              const isReaped = state.step === 3 && state.useWait;
              const stroke = isZombie ? pal.danger : isReaped ? pal.muted : pal.brand;
              const fill = isZombie ? pal.dangerSoft : isReaped ? pal.surfaceAlt : pal.brandSoft;

              svg.appendChild(svgEl("line", { x1: 170, y1: 78, x2: 170, y2: 118, stroke, "stroke-width": 2.2, "stroke-dasharray": isReaped ? "4,4" : "none" }));
              svg.appendChild(svgEl("rect", { x: 70, y: 120, width: 200, height: 70, rx: 10, fill, stroke, "stroke-width": 2 }));
              const childTitle = state.step === 1 ? "Child sh (PID 101)" : isZombie ? "ls <defunct> (PID 101)" : "ls (PID 101)";
              const childSub = state.step === 1 ? "CoW Shared Pages" : state.step === 2 ? "Exec: /bin/ls" : isZombie ? "ZOMBIE! Chưa wait()" : "Đã thu dọn Exit=0";
              svg.appendChild(svgEl("text", { x: 170, y: 146, "text-anchor": "middle", fill: pal.text, "font-size": 12.5, "font-weight": 700, "font-family": "monospace", text: childTitle }));
              svg.appendChild(svgEl("text", { x: 170, y: 168, "text-anchor": "middle", fill: stroke, "font-size": 11, "font-weight": 700, "font-family": "monospace", text: childSub }));
            }
            svgWrap.appendChild(svg);

            const tbody = box.querySelector("[data-ptable]");
            tbody.innerHTML = "";
            tbody.appendChild(el("tr", {}, [
              el("td", { class: "mono", text: "100" }),
              el("td", { class: "mono", text: "1" }),
              el("td", { class: "mono", text: "mysh" }),
              el("td", { class: "mono", text: (state.step === 1 || state.step === 2) && state.useWait ? "S (Sleeping)" : "R (Running)" }),
              el("td", { class: "mono", text: state.step === 1 ? "Shared CoW" : "Private" })
            ]));
            if (state.step >= 1 && !(state.step === 3 && state.useWait)) {
              const zom = state.step === 3 && !state.useWait;
              tbody.appendChild(el("tr", { class: zom ? "is-top" : "" }, [
                el("td", { class: "mono", text: "101" }),
                el("td", { class: "mono", text: "100" }),
                el("td", { class: "mono", text: state.step === 1 ? "mysh" : zom ? "ls <defunct>" : "ls" }),
                el("td", { class: "mono", text: zom ? "Z (Zombie!)" : "R (Running)" }),
                el("td", { class: "mono", text: state.step === 1 ? "Shared CoW" : zom ? "0 (chỉ còn slot PID)" : "New (/bin/ls)" })
              ]));
            }

            const notes = [
              "Shell đang chờ người dùng nhập lệnh ở prompt $.",
              "fork() thành công: PID 101 sinh ra với PPID=100, trỏ chung các trang RAM (Copy-on-Write) nên không tốn công sao chép.",
              "exec(\"ls\") tách không gian địa chỉ của PID 101 và nạp chương trình /bin/ls thay thế ruột cũ.",
              state.useWait
                ? "PID 101 gọi exit(0). Shell đã gọi wait() nên Kernel giao mã thoát 0 cho Shell và xóa sạch PID 101 khỏi bảng tiến trình."
                : "NGUY HIỂM: PID 101 đã chết nhưng Shell quên gọi wait(). PID 101 biến thành Zombie (<defunct>) kẹt vĩnh viễn trong bảng tiến trình!"
            ];
            box.querySelector("[data-note]").textContent = notes[state.step];
          }

          helpers.onThemeChange(render);
          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Pipe | & dup2() FD Table — Chuyển Hướng Luồng Dữ Liệu",
        problem:
          "Lệnh 'ls' chỉ biết ghi vào FD 1 và 'grep' chỉ biết đọc từ FD 0; không lệnh nào biết sự tồn tại của dấu '|' nhưng chúng vẫn truyền dữ liệu cho nhau được nhờ Shell hoán đổi bảng File Descriptor bằng dup2().",
        theory: {
          summary: "Bảng File Descriptor (0:stdin, 1:stdout, 2:stderr) & Kernel Pipe Buffer",
          formula: "pipe(pfd) → [pfd[0]=Read, pfd[1]=Write]   |   dup2(oldfd, newfd)",
          cards: [
            { label: "FD 0, 1, 2 mặc định", desc: "Mọi tiến trình sinh ra đều có sẵn 0 (stdin), 1 (stdout), 2 (stderr) nối với bàn phím/màn hình TTY." },
            { label: "dup2(pfd[1], 1)", desc: "Ép FD 1 (stdout) trỏ sang đầu ghi của đường ống thay vì màn hình; sau đó phải close() các đầu ống thừa." },
            { label: "EOF khi đóng hết đầu ghi", desc: "Tiến trình đọc chỉ nhận được EOF (kết thúc luồng) khi TẤT CẢ các bản sao đầu ghi pfd[1] ở cả Cha lẫn Con đã đóng." }
          ],
          steps: [
            "Shell gọi pipe() để nhân Linux cấp một cặp đầu ống (vd: FD 3 = Read, FD 4 = Write).",
            "fork() cho lệnh bên trái: gọi dup2(4, 1) để biến stdout của nó thành đầu ghi pipe, rồi đóng FD 3 & 4 thừa.",
            "fork() cho lệnh bên phải: gọi dup2(3, 0) để biến stdin của nó thành đầu đọc pipe, nhận dữ liệu trực tiếp qua bộ đệm nhân."
          ]
        },
        points: [
          "Lệnh grep và wc không hề có code xử lý dấu '|'; chúng vẫn đọc FD 0 và ghi FD 1 như bình thường.",
          "Nếu quên close(pfd[1]) ở tiến trình Cha hoặc tiến trình đọc, lệnh grep/wc sẽ treo vĩnh viễn không bao giờ nhận được EOF.",
          "Với 3 lệnh nối tiếp (ls | grep txt | wc -l), Shell cần tạo 2 đường ống độc lập."
        ],
        quiz: {
          q: "Trong lệnh 'ls | grep txt', tiến trình 'ls' cần thực hiện lời gọi hệ thống nào sau khi fork() và trước khi exec('ls')?",
          options: [
            "dup2(pipe_read, 0)",
            "dup2(pipe_write, 1)",
            "dup2(1, 2)"
          ],
          answer: 1,
          explain: "'ls' cần đẩy kết quả xuất ra (FD 1: stdout) đi vào đầu ghi của đường ống (pipe_write), nên dùng dup2(pipe_write, 1)."
        },
        mount(box) {
          const PIPELINES = {
            three: {
              label: "ls | grep txt | wc -l",
              steps: [
                {
                  title: "Bước 0: Trạng thái ban đầu trong Shell",
                  desc: "Shell chỉ có 3 FD mặc định (0, 1, 2) đều gắn với màn hình/bàn phím TTY.",
                  procs: [
                    { name: "Shell", fds: ["0: TTY (in)", "1: TTY (out)", "2: TTY (err)"] }
                  ]
                },
                {
                  title: "Bước 1: Shell gọi pipe(p0) & pipe(p1)",
                  desc: "Nhân cấp 2 bộ đệm ống: Pipe0 (FD 3=Read, FD 4=Write) và Pipe1 (FD 5=Read, FD 6=Write).",
                  procs: [
                    { name: "Shell", fds: ["0: TTY", "1: TTY", "2: TTY", "3: Pipe0.R", "4: Pipe0.W", "5: Pipe1.R", "6: Pipe1.W"] }
                  ]
                },
                {
                  title: "Bước 2: fork() + dup2() cho cả 3 tiến trình con",
                  desc: "ls ghi vào Pipe0.W (dup2(4,1)); grep đọc Pipe0.R (dup2(3,0)) & ghi Pipe1.W (dup2(6,1)); wc đọc Pipe1.R (dup2(5,0)) & in ra TTY!",
                  procs: [
                    { name: "Child 1: ls", fds: ["0: TTY", "1: Pipe0.W  ← dup2(4,1)", "2: TTY"] },
                    { name: "Child 2: grep txt", fds: ["0: Pipe0.R  ← dup2(3,0)", "1: Pipe1.W  ← dup2(6,1)", "2: TTY"] },
                    { name: "Child 3: wc -l", fds: ["0: Pipe1.R  ← dup2(5,0)", "1: TTY (kết quả)", "2: TTY"] }
                  ]
                },
                {
                  title: "Bước 3: Shell đóng các FD ống thừa & dòng chảy hoàn tất",
                  desc: "Shell gọi close(3,4,5,6) để khi ls xong, grep nhận EOF đúng lúc rồi tới lượt wc -l in ra '3' trên màn hình.",
                  procs: [
                    { name: "ls → Pipe0", fds: ["1: Pipe0.W → \"a.txt\\nb.md\\nc.txt\""] },
                    { name: "grep → Pipe1", fds: ["0: Pipe0.R", "1: Pipe1.W → \"a.txt\\nc.txt\""] },
                    { name: "wc -l → TTY", fds: ["0: Pipe1.R", "1: TTY → \"2\""] }
                  ]
                }
              ]
            },
            two: {
              label: "cat log | grep ERR",
              steps: [
                {
                  title: "Bước 0: Trạng thái ban đầu trong Shell",
                  desc: "Shell sở hữu 3 FD chuẩn nối với TTY.",
                  procs: [{ name: "Shell", fds: ["0: TTY", "1: TTY", "2: TTY"] }]
                },
                {
                  title: "Bước 1: Shell gọi pipe(pfd)",
                  desc: "Nhân cấp FD 3 (Read end) và FD 4 (Write end) trỏ vào chung một Ring Buffer 64KB.",
                  procs: [{ name: "Shell", fds: ["0: TTY", "1: TTY", "2: TTY", "3: Pipe.R", "4: Pipe.W"] }]
                },
                {
                  title: "Bước 2: fork() + dup2() nối cat → grep",
                  desc: "cat nối stdout vào Pipe.W qua dup2(4, 1); grep nối stdin vào Pipe.R qua dup2(3, 0).",
                  procs: [
                    { name: "Child 1: cat log", fds: ["0: TTY", "1: Pipe.W  ← dup2(4,1)", "2: TTY"] },
                    { name: "Child 2: grep ERR", fds: ["0: Pipe.R  ← dup2(3,0)", "1: TTY (kết quả)", "2: TTY"] }
                  ]
                },
                {
                  title: "Bước 3: Truyền dữ liệu & Đóng ống sạch",
                  desc: "Shell đóng FD 3 & 4. cat ghi log vào ống, đóng đầu ghi và thoát; grep lọc dòng ERR và in ra TTY.",
                  procs: [
                    { name: "cat log", fds: ["1: Pipe.W → \"OK\\nERR disk\\nOK\""] },
                    { name: "grep ERR", fds: ["0: Pipe.R", "1: TTY → \"ERR disk\""] }
                  ]
                }
              ]
            }
          };

          const state = { cmd: "three", step: 0 };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: Pipe | &amp; Bảng File Descriptor (dup2)</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip mono" data-cmd="three" aria-pressed="true">ls | grep txt | wc -l</button>
                <button type="button" class="btn-chip mono" data-cmd="two" aria-pressed="false">cat log | grep ERR</button>
              </div>
            </div>
            <div class="lab-controls">
              <button type="button" class="btn-primary" data-step>Bước tiếp theo (Step)</button>
              <button type="button" class="btn-danger" data-reset>Reset</button>
              <span class="badge mono" data-badge></span>
            </div>
            <div class="vote-card is-right">
              <div style="font-weight:700;" data-st-title></div>
              <div style="font-size:0.84rem;color:var(--muted);margin-top:0.2rem;" data-st-desc></div>
            </div>
            <div class="vote-grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));" data-fd-grid></div>
          `;

          box.querySelectorAll("[data-cmd]").forEach((b) => {
            b.addEventListener("click", () => {
              state.cmd = b.dataset.cmd;
              state.step = 0;
              box.querySelectorAll("[data-cmd]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
              render();
            });
          });

          box.querySelector("[data-step]").addEventListener("click", () => {
            const max = PIPELINES[state.cmd].steps.length - 1;
            if (state.step < max) state.step++;
            render();
          });

          box.querySelector("[data-reset]").addEventListener("click", () => {
            state.step = 0;
            render();
          });

          function render() {
            const pipeSpec = PIPELINES[state.cmd];
            const cur = pipeSpec.steps[state.step];
            box.querySelector("[data-step]").disabled = state.step >= pipeSpec.steps.length - 1;
            box.querySelector("[data-badge]").textContent = `Step ${state.step} / ${pipeSpec.steps.length - 1}`;
            box.querySelector("[data-st-title]").textContent = cur.title;
            box.querySelector("[data-st-desc]").textContent = cur.desc;

            const grid = box.querySelector("[data-fd-grid]");
            grid.innerHTML = "";
            for (const p of cur.procs) {
              const card = el("div", { class: "calc-wrap" }, [
                el("div", { class: "calc-head" }, [el("strong", { class: "mono", text: p.name })]),
                el("div", { style: { padding: "0.55rem", display: "flex", flexDirection: "column", gap: "0.3rem" } },
                  p.fds.map((fdText) => {
                    const isDup = fdText.includes("dup2");
                    return el("div", {
                      class: "mono",
                      style: {
                        fontSize: "0.78rem",
                        padding: "0.28rem 0.45rem",
                        borderRadius: "6px",
                        border: "1px solid var(--border)",
                        background: isDup ? "var(--brand-soft)" : "var(--surface-alt)",
                        color: isDup ? "var(--brand)" : "var(--text)",
                        fontWeight: isDup ? "700" : "500"
                      },
                      text: fdText
                    });
                  })
                )
              ]);
              grid.appendChild(card);
            }
          }

          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "POSIX Signal Dispatcher — Bắt, Bỏ Qua & SIGKILL (-9)",
        problem:
          "Khi bạn nhấn Ctrl+C trong Terminal, nhân gửi SIGINT tới tiến trình đang chiếm màn hình (Foreground Child) chứ không giết Shell; nhưng một số chương trình chặn SIGINT/SIGTERM buộc ta phải dùng tới SIGKILL (-9).",
        theory: {
          summary: "Cơ chế ngắt phần mềm POSIX Signals & Đặc quyền của SIGKILL",
          formula: "Exit Code (Killed by Signal N) = 128 + N   (vd: SIGKILL=9 → Exit 137)",
          cards: [
            { label: "Default vs Trap vs Ignore", desc: "Tiến trình có thể giữ hành vi mặc định, đăng ký hàm handler() (Trap), hoặc phớt lờ (SIG_IGN) đối với hầu hết tín hiệu." },
            { label: "Shell tự bảo vệ mình", desc: "Các Shell tương tác như Bash/Zsh cài đặt SIG_IGN cho SIGINT và SIGTSTP để người dùng nhấn Ctrl+C không làm tắt mất cửa sổ Terminal." },
            { label: "SIGKILL (9) bất khả kháng", desc: "Nhân Linux xử lý trực tiếp SIGKILL ở Kernel Space mà không gọi vào tiến trình đích — KHÔNG thể Trap hay Ignore." }
          ],
          steps: [
            "Chọn đối tượng nhận tín hiệu (Foreground Child PID 101 hoặc Shell PID 100) và cấu hình Handler cho SIGINT/SIGTERM.",
            "Gửi SIGINT (Ctrl+C), SIGTSTP (Ctrl+Z), SIGTERM (15) hoặc SIGKILL (-9).",
            "Quan sát cách Kernel phân phối tín hiệu: các tín hiệu thường chạy theo Handler đã đăng ký, riêng SIGKILL chấm dứt ngay lập tức với Exit 137."
          ]
        },
        points: [
          "SIGKILL (9) và SIGSTOP (19) là hai tín hiệu duy nhất không thể bị tiến trình bắt (catch), chặn (block) hoặc bỏ qua (ignore).",
          "Ctrl+Z gửi SIGTSTP đưa tiến trình vào trạng thái T (Stopped), có thể đánh thức lại bằng SIGCONT (lệnh fg).",
          "Quy chuẩn Exit Code khi tiến trình chết vì tín hiệu N là 128 + N (ví dụ SIGINT=130, SIGTERM=143, SIGKILL=137)."
        ],
        quiz: {
          q: "Một tiến trình đã đăng ký hàm `signal(SIGTERM, SIG_IGN)` và `signal(SIGKILL, SIG_IGN)`. Chuyện gì xảy ra khi gửi SIGTERM rồi SIGKILL tới nó?",
          options: [
            "Nó bỏ qua cả hai tín hiệu và tiếp tục chạy bình thường",
            "Nó bỏ qua SIGTERM, nhưng bị Kernel tiêu diệt ngay lập tức khi nhận SIGKILL (Exit 137)",
            "Cả hai tín hiệu đều giết tiến trình ngay lập tức"
          ],
          answer: 1,
          explain: "Tiến trình có thể bỏ qua SIGTERM bằng SIG_IGN, nhưng Kernel từ chối mọi yêu cầu bắt/bỏ qua SIGKILL (9) và chấm dứt tiến trình ngay."
        },
        mount(box) {
          const state = {
            target: "child", // child | shell
            child: { pid: 101, name: "sleep 999 (Foreground)", status: "RUNNING", exit: null, policy: "DEFAULT" },
            shell: { pid: 100, name: "mysh (Interactive Shell)", status: "RUNNING", exit: null, policy: "IGNORE_INTERACTIVE" },
            log: ["Hệ thống sẵn sàng. Shell (PID 100) mặc định bỏ qua SIGINT/SIGTSTP để bảo vệ phiên làm việc."]
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: POSIX Signal Dispatcher</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" data-target="child" aria-pressed="true">Đích: Child (PID 101)</button>
                <button type="button" class="btn-chip" data-target="shell" aria-pressed="false">Đích: Shell (PID 100)</button>
              </div>
            </div>
            <div class="split-2">
              <div style="display:flex;flex-direction:column;gap:0.55rem;">
                <div style="font-size:0.78rem;color:var(--muted);">Cấu hình Signal Handler cho SIGINT / SIGTERM trên đích đang chọn:</div>
                <div class="lab-controls" data-pol-btns>
                  <button type="button" class="btn-chip" data-pol="DEFAULT" aria-pressed="true">Default (Chết)</button>
                  <button type="button" class="btn-chip" data-pol="TRAP" aria-pressed="false">Trap (Bắt &amp; Dọn dẹp)</button>
                  <button type="button" class="btn-chip" data-pol="IGNORE_INTERACTIVE" aria-pressed="false">SIG_IGN (Bỏ qua)</button>
                </div>
                <div style="font-size:0.78rem;color:var(--muted);margin-top:0.2rem;">Bắn tín hiệu (Send Signal):</div>
                <div class="lab-controls">
                  <button type="button" class="btn-primary mono" data-sig="SIGINT">SIGINT (2 / Ctrl+C)</button>
                  <button type="button" class="btn-chip mono" data-sig="SIGTSTP">SIGTSTP (20 / Ctrl+Z)</button>
                  <button type="button" class="btn-chip mono" data-sig="SIGTERM">SIGTERM (15)</button>
                  <button type="button" class="btn-danger mono" data-sig="SIGKILL">SIGKILL (9 / -9)</button>
                </div>
                <div class="lab-controls">
                  <button type="button" class="btn-chip mono" data-sig="SIGCONT">fg / SIGCONT (18)</button>
                  <button type="button" class="btn-danger" data-reset>Khởi động lại tiến trình</button>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.55rem;" data-proc-cards></div>
            </div>
            <div class="log-box" data-log></div>
          `;

          box.querySelectorAll("[data-target]").forEach((b) => {
            b.addEventListener("click", () => {
              state.target = b.dataset.target;
              box.querySelectorAll("[data-target]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
              render();
            });
          });

          box.querySelectorAll("[data-pol]").forEach((b) => {
            b.addEventListener("click", () => {
              state[state.target].policy = b.dataset.pol;
              state.log.unshift(`[HANDLER] Đặt chính sách cho ${state[state.target].name} = ${b.dataset.pol}.`);
              render();
            });
          });

          box.querySelectorAll("[data-sig]").forEach((b) => {
            b.addEventListener("click", () => dispatch(b.dataset.sig));
          });

          box.querySelector("[data-reset]").addEventListener("click", () => {
            state.child = { pid: 101, name: "sleep 999 (Foreground)", status: "RUNNING", exit: null, policy: "DEFAULT" };
            state.shell = { pid: 100, name: "mysh (Interactive Shell)", status: "RUNNING", exit: null, policy: "IGNORE_INTERACTIVE" };
            state.log = ["Khôi phục cả Shell (100) và Foreground Child (101) về trạng thái RUNNING."];
            render();
          });

          function dispatch(sig) {
            const proc = state[state.target];
            if (proc.status === "TERMINATED" || proc.status === "KILLED") {
              state.log.unshift(`[KERNEL] PID ${proc.pid} đã chết rồi, không thể nhận thêm ${sig}. Bấm Khởi động lại.`);
              render();
              return;
            }

            if (sig === "SIGCONT") {
              if (proc.status === "STOPPED") {
                proc.status = "RUNNING";
                state.log.unshift(`[SIGCONT] Đánh thức PID ${proc.pid} từ trạng thái STOPPED → RUNNING.`);
              } else {
                state.log.unshift(`[SIGCONT] PID ${proc.pid} đang chạy sẵn.`);
              }
              render();
              return;
            }

            if (sig === "SIGKILL") {
              proc.status = "KILLED";
              proc.exit = 137;
              state.log.unshift(`[SIGKILL -9] Kernel BỎ QUA policy "${proc.policy}" → Tiêu diệt tức thì PID ${proc.pid}! Exit Code = 128 + 9 = 137.`);
              render();
              return;
            }

            if (sig === "SIGTSTP") {
              if (proc.policy === "IGNORE_INTERACTIVE") {
                state.log.unshift(`[SIGTSTP] PID ${proc.pid} đang cài SIG_IGN → Phớt lờ Ctrl+Z, tiếp tục chạy.`);
              } else {
                proc.status = "STOPPED";
                state.log.unshift(`[SIGTSTP 20] Tạm đóng băng PID ${proc.pid} → trạng thái T (STOPPED). Dùng SIGCONT để chạy tiếp.`);
              }
              render();
              return;
            }

            // SIGINT (2) or SIGTERM (15)
            const num = sig === "SIGINT" ? 2 : 15;
            if (proc.policy === "IGNORE_INTERACTIVE") {
              state.log.unshift(`[${sig}] PID ${proc.pid} bỏ qua tín hiệu (SIG_IGN) và tiếp tục chạy bình thường.`);
            } else if (proc.policy === "TRAP") {
              if (sig === "SIGTERM") {
                proc.status = "TERMINATED";
                proc.exit = 0;
                state.log.unshift(`[${sig} TRAP] PID ${proc.pid} chạy hàm dọn dẹp (flush file, đóng socket) rồi thoát êm đẹp (Exit = 0).`);
              } else {
                state.log.unshift(`[${sig} TRAP] PID ${proc.pid} bắt được Ctrl+C → ghi log cảnh báo nhưng giữ tiến trình sống!`);
              }
            } else {
              proc.status = "TERMINATED";
              proc.exit = 128 + num;
              state.log.unshift(`[${sig} ${num}] Không có Trap → Hành vi mặc định chấm dứt PID ${proc.pid}! Exit Code = ${128 + num}.`);
            }
            render();
          }

          function render() {
            const cur = state[state.target];
            box.querySelectorAll("[data-pol]").forEach((b) => {
              b.setAttribute("aria-pressed", b.dataset.pol === cur.policy ? "true" : "false");
            });

            const cards = box.querySelector("[data-proc-cards]");
            cards.innerHTML = "";
            for (const key of ["shell", "child"]) {
              const p = state[key];
              const isDead = p.status === "TERMINATED" || p.status === "KILLED";
              const isStopped = p.status === "STOPPED";
              const badgeCls = isDead ? "badge-danger" : isStopped ? "badge-warn" : "badge-brand";
              cards.appendChild(el("div", {
                class: `vote-card ${state.target === key ? "is-right" : ""}`,
                style: { borderWidth: state.target === key ? "2px" : "1px" }
              }, [
                el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } }, [
                  el("strong", { class: "mono", text: `PID ${p.pid}: ${p.name}` }),
                  el("span", { class: `badge ${badgeCls} mono`, text: p.status })
                ]),
                el("div", { class: "mono", style: { fontSize: "0.78rem", color: "var(--muted)", marginTop: "0.3rem" }, text: `Policy: ${p.policy}${p.exit !== null ? `  |  Exit Code: ${p.exit}` : ""}` })
              ]));
            }

            box.querySelector("[data-log]").textContent = state.log.slice(0, 8).join("\n");
          }

          render();
        }
      }
    ]
  };

  // =========================================================================
  // 6. DOCKER
  // =========================================================================
  window.BYOX_LABS["docker"] = {
    summary:
      "Docker không chạy một hệ điều hành ảo nặng nề; một Container thực chất là một Process Linux bình thường được đeo 3 lớp mặt nạ của Kernel: Namespaces (cô lập tầm nhìn), Cgroups v2 (siết trần CPU/RAM) và OverlayFS (xếp tầng ảnh Copy-on-Write).",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Linux Namespaces (PID, MNT, NET) — Hai Góc Nhìn Một Kernel",
        problem:
          "Tại sao chạy `ps aux` bên trong Container chỉ thấy mỗi tiến trình của mình mang PID 1 và IP 172.17.0.2, trong khi ngoài máy chủ Host vẫn thấy chính tiến trình đó mang PID 18422?",
        theory: {
          summary: "Bọc tầm nhìn tiến trình bằng PID / Mount / Network Namespaces",
          formula: "Container = Linux Process + clone(CLONE_NEWPID | CLONE_NEWNS | CLONE_NEWNET)",
          cards: [
            { label: "PID Namespace", desc: "Ánh xạ cây tiến trình lồng nhau: tiến trình đầu tiên trong Container mang PID 1 bên trong nhưng mang PID 18422 ở Host." },
            { label: "Mount (MNT) Namespace + pivot_root", desc: "Gắn thư mục ảnh Docker làm gốc `/` của Container, khiến tiến trình không thể thấy ổ đĩa thật của Host." },
            { label: "Network (NET) Namespace", desc: "Cấp cho Container card mạng ảo veth + bảng định tuyến + IP riêng (172.17.0.2) tách biệt khỏi eth0 của Host." }
          ],
          steps: [
            "Khi tạo Container, Docker gọi clone()/unshare() tạo các Namespace PID, MNT, NET mới.",
            "Bên ngoài Host (Root Namespace), hệ điều hành thấy toàn bộ tiến trình thật, cây thư mục thật và card mạng vật lý.",
            "Chuyển góc nhìn sang Container View: cùng thực thể Kernel đó nhưng được chiếu qua bộ lọc Namespace cô lập."
          ]
        },
        points: [
          "Container dùng chung nhân Linux với Host — không có Hypervisor hay Guest Kernel nào ở giữa.",
          "Lệnh `kill` từ trong Container không thể chạm tới tiến trình của Host vì PID Namespace chỉ nhìn xuống được nhánh con của mình.",
          "Host vẫn nhìn thấy và điều khiển trực tiếp mọi tiến trình trong Container dưới dạng các PID bình thường."
        ],
        quiz: {
          q: "Tiến trình Node.js chạy trong Container báo `process.pid === 1`, trong khi ở máy Host lại thấy PID 18422. Cơ chế nào tạo ra hiện tượng này?",
          options: [
            "Ảo hóa CPU phần cứng (Intel VT-x / KVM)",
            "PID Namespace ánh xạ hai góc nhìn cho cùng một tiến trình Kernel",
            "OverlayFS tự động đổi tên file thực thi"
          ],
          answer: 1,
          explain: "PID Namespace tạo ánh xạ PID cục bộ trong phạm vi Container (bắt đầu từ PID 1) cho chính tiến trình mang PID 18422 trên máy Host."
        },
        mount(box) {
          const state = {
            view: "HOST", // HOST | CONTAINER
            extraProcs: []
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: Linux Namespaces (PID · MNT · NET)</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip" data-view="HOST" aria-pressed="true">Host Global View</button>
                <button type="button" class="btn-chip" data-view="CONTAINER" aria-pressed="false">Container View</button>
              </div>
            </div>
            <div class="lab-controls">
              <button type="button" class="btn-primary" data-spawn>+ Spawn Worker trong Container</button>
              <button type="button" class="btn-danger" data-reset>Reset</button>
              <span class="badge mono" data-view-badge></span>
            </div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head"><strong>1. PID Namespace (Bảng Tiến Trình)</strong></div>
                <table class="calc-table">
                  <thead><tr><th>PID</th><th>Command</th><th>Namespace</th></tr></thead>
                  <tbody data-pid-body></tbody>
                </table>
              </div>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <div class="vote-card">
                  <div style="font-size:0.74rem;color:var(--muted);">2. Mount Namespace (Hệ thống tệp `/`)</div>
                  <div class="mono" style="font-size:0.84rem;font-weight:700;margin-top:0.25rem;" data-mnt-view></div>
                </div>
                <div class="vote-card">
                  <div style="font-size:0.74rem;color:var(--muted);">3. Network Namespace (Giao diện mạng)</div>
                  <div class="mono" style="font-size:0.84rem;font-weight:700;margin-top:0.25rem;" data-net-view></div>
                </div>
              </div>
            </div>
          `;

          box.querySelectorAll("[data-view]").forEach((b) => {
            b.addEventListener("click", () => {
              state.view = b.dataset.view;
              box.querySelectorAll("[data-view]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
              render();
            });
          });

          box.querySelector("[data-spawn]").addEventListener("click", () => {
            if (state.extraProcs.length < 4) {
              const n = state.extraProcs.length + 1;
              state.extraProcs.push({ hostPid: 18422 + n, contPid: 1 + n, cmd: `node worker-${n}.js` });
              render();
            }
          });

          box.querySelector("[data-reset]").addEventListener("click", () => {
            state.extraProcs = [];
            render();
          });

          function render() {
            const isHost = state.view === "HOST";
            const badge = box.querySelector("[data-view-badge]");
            badge.textContent = isHost ? "Góc nhìn Root (Host Kernel)" : "Góc nhìn Cô lập (Container c1)";
            badge.className = `badge mono ${isHost ? "badge-warn" : "badge-brand"}`;

            const tbody = box.querySelector("[data-pid-body]");
            tbody.innerHTML = "";
            const hostRows = [
              { pid: 1, cmd: "/sbin/init (systemd)", ns: "host-root", inCont: false },
              { pid: 412, cmd: "/usr/bin/dockerd", ns: "host-root", inCont: false },
              { pid: 18422, contPid: 1, cmd: "node server.js", ns: "pid:[4026532510]", inCont: true },
              ...state.extraProcs.map((w) => ({ pid: w.hostPid, contPid: w.contPid, cmd: w.cmd, ns: "pid:[4026532510]", inCont: true }))
            ];

            const visible = isHost ? hostRows : hostRows.filter((r) => r.inCont);
            for (const r of visible) {
              tbody.appendChild(el("tr", { class: r.inCont ? "is-top" : "" }, [
                el("td", { class: "mono", text: String(isHost ? r.pid : r.contPid) }),
                el("td", { class: "mono", text: r.cmd }),
                el("td", { class: "mono", text: r.ns })
              ]));
            }

            box.querySelector("[data-mnt-view]").textContent = isHost
              ? "/ → ext4 /dev/nvme0n1p1\nContainer rootfs → /var/lib/docker/overlay2/c1/merged"
              : "/ → /app (Cô lập từ overlay2/c1/merged · KHÔNG thấy ổ đĩa Host)";

            box.querySelector("[data-net-view]").textContent = isHost
              ? "eth0: 192.168.1.50/24\ndocker0: 172.17.0.1/16 ↔ veth9a3f"
              : "lo: 127.0.0.1\neth0: 172.17.0.2/16 (Cổng mặc định 172.17.0.1)";
          }

          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Cgroups v2 CPU & Memory Limits — Throttling & OOMKiller (137)",
        problem:
          "Namespace che mắt tiến trình về mặt tầm nhìn, nhưng nếu không có Control Groups (Cgroups v2), một Container rò rỉ bộ nhớ sẽ nuốt sạch RAM toàn máy chủ và kéo sập mọi dịch vụ khác.",
        theory: {
          summary: "Cơ chế kiểm soát trần tài nguyên CPU Quota (CFS) và Memory Max",
          formula: "CPU Quota = (cpu.max / 100ms)   |   Mem > memory.max → OOMKiller (SIGKILL → Exit 137)",
          cards: [
            { label: "CPU Throttling (Không giết)", desc: "Khi Container dùng hết quota trong chu kỳ 100ms (vd: 40ms cho 40%), Kernel tạm đóng băng tiến trình chờ sang chu kỳ 100ms kế tiếp." },
            { label: "Memory Limit (OOMKiller)", desc: "RAM không thể chờ như CPU; khi cấp phát vượt memory.max, Kernel bắn ngay SIGKILL giết tiến trình với mã thoát 137." }
          ],
          steps: [
            "Đặt trần Memory Limit (64..512 MB) và CPU Quota (20%..100%) trên Cgroups v2.",
            "Nếu nhu cầu CPU của ứng dụng > Quota, tính thời gian bị kìm hãm (throttled ms) trong mỗi cửa sổ 100ms.",
            "Nếu App Allocate vượt quá Memory Limit, kích hoạt OOMKiller (Exit Code 137) buộc dừng Container."
          ]
        },
        points: [
          "CPU là tài nguyên nén được (compressible): vượt trần chỉ bị làm chậm (throttled), tiến trình vẫn sống.",
          "RAM là tài nguyên không nén được: vượt memory.max lập tức kích hoạt OOMKiller (Exit Code 137 = 128 + 9).",
          "Các tham số `docker run --memory=256m --cpus=0.5` thực chất chỉ ghi con số vào các file trong `/sys/fs/cgroup/`."
        ],
        quiz: {
          q: "Vì sao khi Container vượt quá giới hạn `--cpus=0.4` thì chỉ bị chậm đi, còn khi vượt quá `--memory=128m` thì lại chết ngay với Exit Code 137?",
          options: [
            "CPU có thể chia nhỏ theo lát thời gian (Throttling trong cửa sổ 100ms), còn RAM vượt giới hạn thì Kernel phải giết bằng SIGKILL (OOMKiller)",
            "Cgroups v2 không hỗ trợ giới hạn CPU",
            "Exit Code 137 là tín hiệu báo CPU quá nóng"
          ],
          answer: 0,
          explain: "CPU bị kìm hãm (throttled) sang chu kỳ 100ms tiếp theo mà không cần giết tiến trình; còn RAM đầy không thể thu hồi cưỡng bức nên OOMKiller bắn SIGKILL (9 → Exit 137)."
        },
        mount(box) {
          const state = {
            memLimit: 256,
            memAlloc: 128,
            cpuQuota: 50,
            cpuDemand: 80
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: Cgroups v2 (CPU CFS Quota &amp; Memory OOMKiller)</span>
              <button type="button" class="btn-danger" data-reset>Reset mặc định</button>
            </div>
            <div class="split-2">
              <div class="calc-wrap" style="padding:0.7rem;display:flex;flex-direction:column;gap:0.6rem;">
                <strong style="font-size:0.86rem;">1. Bộ nhớ (memory.max)</strong>
                <div class="slider-row">
                  <label>Memory Limit:</label>
                  <input type="range" min="64" max="512" step="16" value="256" data-mlim>
                  <span class="mono" style="font-weight:700;text-align:right;" data-mlim-v>256 MB</span>
                </div>
                <div class="slider-row">
                  <label>App Allocate:</label>
                  <input type="range" min="32" max="600" step="16" value="128" data-malloc>
                  <span class="mono" style="font-weight:700;text-align:right;" data-malloc-v>128 MB</span>
                </div>
                <div class="mem-bar" style="min-height:28px;" data-mem-bar></div>
                <div class="vote-card" data-mem-card>
                  <div class="mono" style="font-weight:700;font-size:0.86rem;" data-mem-status></div>
                </div>
              </div>
              <div class="calc-wrap" style="padding:0.7rem;display:flex;flex-direction:column;gap:0.6rem;">
                <strong style="font-size:0.86rem;">2. CPU Quota (cpu.max · chu kỳ 100ms)</strong>
                <div class="slider-row">
                  <label>CPU Quota:</label>
                  <input type="range" min="20" max="100" step="10" value="50" data-cquota>
                  <span class="mono" style="font-weight:700;text-align:right;" data-cquota-v>50%</span>
                </div>
                <div class="slider-row">
                  <label>App CPU Demand:</label>
                  <input type="range" min="10" max="100" step="10" value="80" data-cdem>
                  <span class="mono" style="font-weight:700;text-align:right;" data-cdem-v>80%</span>
                </div>
                <div class="mem-bar" style="min-height:28px;" data-cpu-bar></div>
                <div class="vote-card" data-cpu-card>
                  <div class="mono" style="font-weight:700;font-size:0.86rem;" data-cpu-status></div>
                </div>
              </div>
            </div>
          `;

          const mLim = box.querySelector("[data-mlim]");
          const mAll = box.querySelector("[data-malloc]");
          const cQuo = box.querySelector("[data-cquota]");
          const cDem = box.querySelector("[data-cdem]");

          mLim.addEventListener("input", () => { state.memLimit = Number(mLim.value); render(); });
          mAll.addEventListener("input", () => { state.memAlloc = Number(mAll.value); render(); });
          cQuo.addEventListener("input", () => { state.cpuQuota = Number(cQuo.value); render(); });
          cDem.addEventListener("input", () => { state.cpuDemand = Number(cDem.value); render(); });

          box.querySelector("[data-reset]").addEventListener("click", () => {
            state.memLimit = 256;
            state.memAlloc = 128;
            state.cpuQuota = 50;
            state.cpuDemand = 80;
            render();
          });

          function render() {
            mLim.value = String(state.memLimit);
            mAll.value = String(state.memAlloc);
            cQuo.value = String(state.cpuQuota);
            cDem.value = String(state.cpuDemand);

            box.querySelector("[data-mlim-v]").textContent = `${state.memLimit} MB`;
            box.querySelector("[data-malloc-v]").textContent = `${state.memAlloc} MB`;
            box.querySelector("[data-cquota-v]").textContent = `${state.cpuQuota}% (${state.cpuQuota}ms/100ms)`;
            box.querySelector("[data-cdem-v]").textContent = `${state.cpuDemand}%`;

            // Memory bar & OOM
            const oom = state.memAlloc > state.memLimit;
            const memBar = box.querySelector("[data-mem-bar]");
            memBar.innerHTML = "";
            const usedPct = Math.min(100, (state.memAlloc / state.memLimit) * 100);
            memBar.appendChild(el("div", {
              class: "mem-seg",
              style: { width: `${usedPct}%`, background: oom ? "var(--danger)" : "var(--brand)", color: "#fff", fontWeight: "700" },
              text: `${state.memAlloc}MB / ${state.memLimit}MB`
            }));
            const memCard = box.querySelector("[data-mem-card]");
            memCard.classList.remove("is-right", "is-wrong");
            memCard.classList.add(oom ? "is-wrong" : "is-right");
            box.querySelector("[data-mem-status]").textContent = oom
              ? `OOMKiller KÍCH HOẠT! (${state.memAlloc}MB > ${state.memLimit}MB) → SIGKILL (Exit Code 137)`
              : `Ổn định: Đang dùng ${usedPct.toFixed(1)}% trần memory.max`;

            // CPU bar & Throttle
            const throttled = !oom && state.cpuDemand > state.cpuQuota;
            const runMs = oom ? 0 : Math.min(state.cpuDemand, state.cpuQuota);
            const waitMs = oom ? 0 : Math.max(0, state.cpuDemand - state.cpuQuota);
            const cpuBar = box.querySelector("[data-cpu-bar]");
            cpuBar.innerHTML = "";
            cpuBar.appendChild(el("div", {
              class: "mem-seg",
              style: { width: `${runMs}%`, background: "var(--blue)", color: "#fff", fontWeight: "700" },
              text: `Chạy ${runMs}ms`
            }));
            if (waitMs > 0) {
              cpuBar.appendChild(el("div", {
                class: "mem-seg",
                style: { width: `${waitMs}%`, background: "var(--warn)", color: "#fff", fontWeight: "700" },
                text: `Bị kìm ${waitMs}ms`
              }));
            }
            const cpuCard = box.querySelector("[data-cpu-card]");
            cpuCard.classList.remove("is-right", "is-wrong");
            if (oom) {
              cpuCard.classList.add("is-wrong");
              box.querySelector("[data-cpu-status]").textContent = "Tiến trình đã bị OOMKiller chấm dứt (0ms CPU).";
            } else if (throttled) {
              box.querySelector("[data-cpu-status]").textContent =
                `CPU THROTTLED! Cần ${state.cpuDemand}ms nhưng chỉ được chạy ${runMs}ms → trễ ${waitMs}ms mỗi chu kỳ 100ms.`;
            } else {
              cpuCard.classList.add("is-right");
              box.querySelector("[data-cpu-status]").textContent =
                `Không bị bóp băng thông (${state.cpuDemand}ms <= Quota ${state.cpuQuota}ms).`;
            }
          }

          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "OverlayFS Copy-on-Write & Whiteout — Tầng Ảnh Bất Biến",
        problem:
          "Nếu chạy 10 Container từ cùng một Image 1GB, nhân bản cả 1GB cho mỗi Container sẽ làm nổ ổ đĩa ngay lập tức; Docker giải quyết bằng cách cho cả 10 dùng chung tầng Image chỉ-đọc và tách riêng phần thay đổi qua Copy-on-Write.",
        theory: {
          summary: "Cấu trúc 3 tầng OverlayFS: lowerdir (RO) + upperdir (RW) → merged/",
          formula: "merged/ = upperdir (ưu tiên) ∪ (lowerdir \\ whiteouts .wh.*)",
          cards: [
            { label: "lowerdir (Image Read-Only)", desc: "Các tầng ảnh bất biến dùng chung cho mọi Container. Không bao giờ bị ghi đè hay xóa thật." },
            { label: "Copy-up (Sửa file)", desc: "Khi Container sửa một file nằm ở lowerdir, Kernel tự copy bản gốc lên upperdir rồi mới ghi thay đổi vào bản sao đó." },
            { label: "Whiteout (.wh.<file>)", desc: "Khi Container xóa một file có ở lowerdir, Kernel tạo một tệp đánh dấu trắng (.wh.) trên upperdir để che giấu nó khỏi merged/." }
          ],
          steps: [
            "Đọc file: nếu file chưa có ở upperdir, OverlayFS đọc thẳng từ lowerdir (0 byte sao chép).",
            "Sửa file (Copy-up): sao chép file lên upperdir với nội dung mới; tầng lowerdir vẫn nguyên vẹn.",
            "Xóa file (Whiteout): tạo tệp `.wh.<tên>` trên upperdir khiến Container không thấy file trong `merged/`, trong khi Image gốc không bị mất."
          ]
        },
        points: [
          "Nhờ OverlayFS, khởi tạo một Container mới chỉ tốn vài mili-giây vì upperdir ban đầu hoàn toàn trống rỗng.",
          "File nằm trong tầng Image gốc (lowerdir) không bao giờ bị mất thật khi Container chạy `rm`; nó chỉ bị che đi bởi tệp Whiteout.",
          "Khi xóa Container (`docker rm`), Docker chỉ cần xóa thư mục `upperdir` mà không ảnh hưởng gì tới Image hay các Container anh em."
        ],
        quiz: {
          q: "Chuyện gì xảy ra ở mức hệ thống tệp khi một Container chạy lệnh `rm /etc/config.json` đối với file thuộc tầng Image Read-Only (lowerdir)?",
          options: [
            "File /etc/config.json bị xóa vĩnh viễn khỏi Image gốc, làm hỏng các Container khác",
            "OverlayFS tạo một file Whiteout `.wh.config.json` trong upperdir để che giấu file đó ở góc nhìn merged/",
            "Lệnh rm luôn báo lỗi Read-only file system"
          ],
          answer: 1,
          explain: "OverlayFS giữ nguyên lowerdir bất biến và tạo một tệp đánh dấu Whiteout (.wh.) trong tầng upperdir để ẩn tệp khỏi tầm nhìn merged/ của Container."
        },
        mount(box) {
          const BASE_FILES = [
            { path: "etc/config.json", content: '{"port": 80}' },
            { path: "app/index.js", content: 'console.log("v1.0")' },
            { path: "tmp/cache.txt", content: 'seed-data-2026' }
          ];

          // upperMap: path -> { kind: "MODIFIED" | "WHITEOUT", content }
          const state = {
            upper: new Map(),
            log: ["Container khởi động: upperdir trống hoàn toàn. Mọi file đọc trực tiếp từ lowerdir (0 byte copy)."]
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng: OverlayFS (lowerdir + upperdir → merged/)</span>
              <button type="button" class="btn-danger" data-reset>Xóa upperdir (Reset Container)</button>
            </div>
            <div class="calc-wrap">
              <div class="calc-head"><strong>Thao tác từ bên trong Container (/merged)</strong></div>
              <table class="calc-table">
                <thead>
                  <tr><th>Đường dẫn</th><th>Thao tác</th><th>Trạng thái trong merged/</th></tr>
                </thead>
                <tbody data-actions-body></tbody>
              </table>
            </div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head"><strong>lowerdir (Image Read-Only — Bất biến)</strong></div>
                <table class="calc-table"><tbody data-lower-body></tbody></table>
              </div>
              <div class="calc-wrap">
                <div class="calc-head"><strong>upperdir (Container Read/Write Layer)</strong></div>
                <table class="calc-table"><tbody data-upper-body></tbody></table>
              </div>
            </div>
            <div class="log-box" data-log></div>
          `;

          box.querySelector("[data-reset]").addEventListener("click", () => {
            state.upper.clear();
            state.log.unshift("[RESET] Đã xóa sạch upperdir → merged/ khôi phục nguyên bản Image lowerdir!");
            render();
          });

          function doRead(f) {
            const up = state.upper.get(f.path);
            if (up && up.kind === "WHITEOUT") {
              state.log.unshift(`[READ] /merged/${f.path} → ENOENT (Không tồn tại do bị che bởi .wh.${f.path.split("/").pop()})!`);
            } else if (up && up.kind === "MODIFIED") {
              state.log.unshift(`[READ] /merged/${f.path} → Đọc từ upperdir: ${up.content}`);
            } else {
              state.log.unshift(`[READ] /merged/${f.path} → Đọc trực tiếp từ lowerdir (0 copy): ${f.content}`);
            }
            render();
          }

          function doModify(f) {
            const up = state.upper.get(f.path);
            const newContent = up && up.kind === "MODIFIED"
              ? `${up.content} [edited]`
              : `${f.content} [Copy-up + edited]`;
            const hadBefore = up && up.kind === "MODIFIED";
            state.upper.set(f.path, { kind: "MODIFIED", content: newContent });
            state.log.unshift(
              hadBefore
                ? `[WRITE] Ghi trực tiếp lên bản sao sẵn có trong upperdir/${f.path}.`
                : `[COPY-UP!] Sao chép ${f.path} từ lowerdir lên upperdir rồi mới sửa; lowerdir vẫn nguyên vẹn!`
            );
            render();
          }

          function doDelete(f) {
            state.upper.set(f.path, { kind: "WHITEOUT", content: "(char 0/0 whiteout)" });
            state.log.unshift(`[WHITEOUT] Tạo upperdir/.wh.${f.path.split("/").pop()} → Ẩn ${f.path} khỏi merged/, lowerdir không hề bị chạm tới!`);
            render();
          }

          function render() {
            const actBody = box.querySelector("[data-actions-body]");
            const lowBody = box.querySelector("[data-lower-body]");
            const upBody = box.querySelector("[data-upper-body]");
            actBody.innerHTML = "";
            lowBody.innerHTML = "";
            upBody.innerHTML = "";

            for (const f of BASE_FILES) {
              const up = state.upper.get(f.path);
              const isDeleted = up && up.kind === "WHITEOUT";
              const isMod = up && up.kind === "MODIFIED";

              // Actions / merged view
              actBody.appendChild(el("tr", { class: isDeleted ? "is-masked" : isMod ? "is-top" : "" }, [
                el("td", { class: "mono", text: `/${f.path}` }),
                el("td", {}, [
                  el("div", { class: "lab-controls" }, [
                    el("button", { type: "button", class: "btn-chip", text: "Đọc", onClick: () => doRead(f) }),
                    el("button", { type: "button", class: "btn-primary", text: "Sửa (Copy-up)", onClick: () => doModify(f) }),
                    el("button", { type: "button", class: "btn-danger", text: "Xóa (Whiteout)", onClick: () => doDelete(f) })
                  ])
                ]),
                el("td", {}, [
                  el("span", {
                    class: `badge mono ${isDeleted ? "badge-danger" : isMod ? "badge-brand" : "badge-blue"}`,
                    text: isDeleted ? "Đã ẩn (.wh)" : isMod ? "Từ upperdir (RW)" : "Từ lowerdir (RO)"
                  })
                ])
              ]));

              // lowerdir (always untouched!)
              lowBody.appendChild(el("tr", {}, [
                el("td", { class: "mono", text: f.path }),
                el("td", { class: "mono", text: f.content })
              ]));
            }

            if (state.upper.size === 0) {
              upBody.appendChild(el("tr", {}, [
                el("td", { class: "mono", style: { color: "var(--muted)" }, text: "(trống — chưa ghi hoặc xóa file nào)" })
              ]));
            } else {
              for (const [path, info] of state.upper.entries()) {
                const displayPath = info.kind === "WHITEOUT"
                  ? path.replace(/([^/]+)$/, ".wh.$1")
                  : path;
                upBody.appendChild(el("tr", { class: "is-top" }, [
                  el("td", { class: "mono", text: displayPath }),
                  el("td", { class: "mono", text: info.content })
                ]));
              }
            }

            box.querySelector("[data-log]").textContent = state.log.slice(0, 7).join("\n");
          }

          render();
        }
      }
    ]
  };
})();
