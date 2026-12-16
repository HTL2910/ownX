window.BYOX_LABS = window.BYOX_LABS || {};

window.BYOX_LABS["programming-language"] = {
  summary:
    "Xây dựng ngôn ngữ lập trình đi qua 3 trụ cột: Bước 1 phân tích chuỗi ký tự thành cây cú pháp AST theo độ ưu tiên (Pratt Parser); Bước 2 lưu giữ ngữ cảnh biến của hàm trong các Closure Environment trên Heap để hàm con gọi lại được sau khi Stack đã thoát; Bước 3 giải phóng bộ nhớ Heap bằng Bộ thu gom rác (RefCount vs Mark-and-Sweep) để xử lý các vòng tham chiếu mà đếm tham chiếu thuần không tự thu hồi được.",
  chapters: [
    {
      id: "step-1",
      num: 1,
      title: "Pratt Parser & Cây AST — Phân tích biểu thức theo độ ưu tiên",
      problem:
        "Chuỗi biểu thức '1 + 2 * 3 - 4 / 2' hay '2 ^ 3 ^ 2' nếu tính tuần tự từ trái sang phải sẽ ra kết quả sai. Trình phân tích cú pháp (Parser) phải gom đúng nhánh theo độ ưu tiên và tính kết hợp để dựng cây AST trước khi thực thi.",
      theory: {
        summary: "Công thức Binding Power trong Pratt Parsing (Top-Down Operator Precedence)",
        formula: "nud(token) -> left; while (minBP < lbp(peek)) { op = next(); left = led(op, left, parseExpr(rbp(op))) }",
        cards: [
          {
            label: "nud (Null Denotation)",
            desc: "Hàm xử lý token đứng đầu biểu thức con (như số hạng, dấu ngoặc '(', hoặc dấu '-' một ngôi) khi chưa có vế trái."
          },
          {
            label: "led (Left Denotation)",
            desc: "Hàm xử lý toán tử trung tố (+, -, *, /, ^) sau khi đã có cây con bên trái, quyết định ăn thêm bao nhiêu bên phải."
          },
          {
            label: "lbp & rbp (Binding Power)",
            desc: "Kết hợp trái dùng rbp = lbp + 1 (ví dụ +,-: 10/11; *,/: 20/21). Kết hợp phải dùng rbp = lbp (ví dụ ^: 30/30)."
          }
        ],
        steps: [
          "Lexer quét chuỗi đầu vào thành mảng Token (NUMBER, OP, LPAREN, RPAREN) kèm vị trí ký tự.",
          "parseExpr(minBP) gọi nud() lấy toán hạng đầu, rồi lặp nếu toán tử kế tiếp có lbp >= minBP.",
          "Với mỗi toán tử, gọi đệ quy parseExpr(rbp) để dựng nhánh phải, tạo nút nhị phân mới và gán thành vế trái.",
          "Duyệt cây AST theo thứ tự sau (Post-order: Trái -> Phải -> Gốc) để tính giá trị số chính xác."
        ]
      },
      points: [
        "Pratt Parser thay thế hàng tầng hàm đệ quy ngữ pháp bằng bảng số nguyên Binding Power gọn nhẹ.",
        "Chỉ cần đặt rbp = lbp cho toán tử '^' là tự động có kết hợp phải: 2 ^ 3 ^ 2 = 2 ^ (3 ^ 2) = 512.",
        "Cây AST tách bạch cấu trúc ưu tiên khỏi chuỗi ký tự thô: dấu ngoặc '(' ')' biến mất hoàn toàn sau khi dựng cây."
      ],
      quiz: {
        q: "Để toán tử lũy thừa '^' có độ ưu tiên 30 và kết hợp PHẢI (right-associative: 2^3^2 = 2^(3^2)), cặp (lbp, rbp) của '^' phải là bao nhiêu?",
        options: [
          "lbp = 30, rbp = 31",
          "lbp = 30, rbp = 30",
          "lbp = 10, rbp = 20"
        ],
        answer: 1,
        explain:
          "Khi rbp = lbp (30 == 30) với điều kiện vòng lặp while (minBP <= lbp), lời gọi đệ quy parseExpr(30) cho phép toán tử '^' tiếp theo (lbp = 30) bám sâu vào nhánh bên phải trước."
      },
      mount(box, helpers) {
        const PRESETS = [
          "1 + 2 * 3 - 4 / 2",
          "(1 + 2) * 3 ^ 2",
          "10 - 3 - 2",
          "2 ^ 3 ^ 2"
        ];

        const OP_BP = {
          "+": { lbp: 10, rbp: 11, assoc: "Trái" },
          "-": { lbp: 10, rbp: 11, assoc: "Trái" },
          "*": { lbp: 20, rbp: 21, assoc: "Trái" },
          "/": { lbp: 20, rbp: 21, assoc: "Trái" },
          "^": { lbp: 30, rbp: 30, assoc: "Phải" }
        };

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Pratt Parser &amp; AST Evaluator</span>
            <div class="lab-controls">
              <span class="badge badge-blue mono">+,-: 10 (L)</span>
              <span class="badge badge-blue mono">*,/: 20 (L)</span>
              <span class="badge badge-warn mono">^: 30 (R)</span>
            </div>
          </div>
          <div class="lab-controls">
            <input type="text" class="lab-input mono" data-role="expr-input" value="${PRESETS[0]}" aria-label="Biểu thức số học" style="flex:1 1 240px;">
            <button type="button" class="btn-primary" data-role="step-prev">← Bước trước</button>
            <button type="button" class="btn-primary" data-role="step-next">Bước tiếp →</button>
            <button type="button" data-role="step-all">Xem hết</button>
          </div>
          <div class="word-chips" data-role="presets"></div>
          <div class="word-chips" data-role="tokens"></div>
          <div class="split-2">
            <div class="svg-panel" data-role="svg-wrap"></div>
            <div style="display:flex;flex-direction:column;gap:0.6rem;">
              <div class="calc-wrap" data-role="eval-summary"></div>
              <div class="log-box" data-role="trace-log"></div>
            </div>
          </div>
        `;

        const inputEl = box.querySelector('[data-role="expr-input"]');
        const presetsEl = box.querySelector('[data-role="presets"]');
        const tokensEl = box.querySelector('[data-role="tokens"]');
        const svgWrap = box.querySelector('[data-role="svg-wrap"]');
        const evalSummary = box.querySelector('[data-role="eval-summary"]');
        const traceLog = box.querySelector('[data-role="trace-log"]');
        const prevBtn = box.querySelector('[data-role="step-prev"]');
        const nextBtn = box.querySelector('[data-role="step-next"]');
        const allBtn = box.querySelector('[data-role="step-all"]');

        for (const p of PRESETS) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn-chip mono";
          btn.textContent = p;
          btn.addEventListener("click", () => {
            inputEl.value = p;
            state.step = Infinity;
            state.selectedId = null;
            update();
          });
          presetsEl.appendChild(btn);
        }

        const state = { step: Infinity, selectedId: null };

        function tokenize(src) {
          const tokens = [];
          let i = 0;
          while (i < src.length) {
            const ch = src[i];
            if (/\s/.test(ch)) {
              i++;
              continue;
            }
            if (/[0-9.]/.test(ch)) {
              const start = i;
              let dotCount = 0;
              while (i < src.length && /[0-9.]/.test(src[i])) {
                if (src[i] === ".") dotCount++;
                i++;
              }
              const raw = src.slice(start, i);
              const val = Number(raw);
              if (dotCount > 1 || Number.isNaN(val)) {
                throw new Error(`Số không hợp lệ tại vị trí ${start}: "${raw}"`);
              }
              tokens.push({ type: "NUM", val, raw, pos: start });
              continue;
            }
            if ("+-*/^".includes(ch)) {
              tokens.push({ type: "OP", raw: ch, pos: i });
              i++;
              continue;
            }
            if (ch === "(") {
              tokens.push({ type: "LPAREN", raw: "(", pos: i });
              i++;
              continue;
            }
            if (ch === ")") {
              tokens.push({ type: "RPAREN", raw: ")", pos: i });
              i++;
              continue;
            }
            throw new Error(`Ký tự lạ '${ch}' tại vị trí ${i}`);
          }
          tokens.push({ type: "EOF", raw: "EOF", pos: src.length });
          return tokens;
        }

        function parseExpression(tokens) {
          let cursor = 0;
          let nextNodeId = 1;
          const parseLogs = [];

          const peek = () => tokens[cursor];
          const consume = () => tokens[cursor++];

          function nud(tok) {
            if (tok.type === "NUM") {
              return { id: nextNodeId++, kind: "NUM", label: tok.raw, value: tok.val };
            }
            if (tok.type === "OP" && tok.raw === "-") {
              const right = parseExpr(25);
              parseLogs.push(`nud('-') với rbp=25 -> -( ${right.label} )`);
              return { id: nextNodeId++, kind: "UNARY", op: "-", label: "neg", right };
            }
            if (tok.type === "LPAREN") {
              const inner = parseExpr(0);
              if (peek().type !== "RPAREN") {
                throw new Error("Thiếu dấu ngoặc đóng ')'");
              }
              consume();
              return inner;
            }
            throw new Error(`Không mong đợi token '${tok.raw}' tại vị trí ${tok.pos}`);
          }

          function parseExpr(minBP) {
            const first = consume();
            let left = nud(first);
            while (true) {
              const tok = peek();
              if (tok.type !== "OP") break;
              const info = OP_BP[tok.raw];
              if (!info || info.lbp < minBP) break;
              consume();
              parseLogs.push(
                `led('${tok.raw}'): minBP=${minBP} <= lbp=${info.lbp} -> parseExpr(rbp=${info.rbp}) [${info.assoc}]`
              );
              const right = parseExpr(info.rbp);
              left = {
                id: nextNodeId++,
                kind: "BIN",
                op: tok.raw,
                label: tok.raw,
                lbp: info.lbp,
                rbp: info.rbp,
                assoc: info.assoc,
                left,
                right
              };
            }
            return left;
          }

          if (tokens[0].type === "EOF") throw new Error("Biểu thức rỗng");
          const ast = parseExpr(0);
          if (peek().type !== "EOF") {
            throw new Error(`Dư token '${peek().raw}' tại vị trí ${peek().pos}`);
          }
          return { ast, parseLogs };
        }

        function evaluatePostOrder(root) {
          const order = [];
          function walk(node) {
            if (node.kind === "NUM") {
              node.evalOrder = order.length + 1;
              node.computed = node.value;
              order.push({
                order: node.evalOrder,
                node,
                text: `#${node.evalOrder}: Lá ${node.label} = ${helpers.fmtNum(node.computed, 4).replace(/\.?0+$/, "")}`
              });
              return node.computed;
            }
            if (node.kind === "UNARY") {
              const r = walk(node.right);
              node.computed = -r;
              node.evalOrder = order.length + 1;
              order.push({
                order: node.evalOrder,
                node,
                text: `#${node.evalOrder}: -(${fmtVal(r)}) = ${fmtVal(node.computed)}`
              });
              return node.computed;
            }
            const l = walk(node.left);
            const r = walk(node.right);
            let res = 0;
            if (node.op === "+") res = l + r;
            else if (node.op === "-") res = l - r;
            else if (node.op === "*") res = l * r;
            else if (node.op === "/") {
              if (r === 0) throw new Error("Lỗi chia cho 0");
              res = l / r;
            } else if (node.op === "^") {
              res = Math.pow(l, r);
            }
            node.computed = res;
            node.evalOrder = order.length + 1;
            order.push({
              order: node.evalOrder,
              node,
              text: `#${node.evalOrder}: (${fmtVal(l)} ${node.op} ${fmtVal(r)}) = ${fmtVal(res)}`
            });
            return res;
          }
          const finalVal = walk(root);
          return { order, finalVal };
        }

        function fmtVal(n) {
          if (!Number.isFinite(n)) return String(n);
          return Number.isInteger(n) ? String(n) : Number(n.toFixed(4)).toString();
        }

        function layoutAst(root) {
          let leafIdx = 0;
          let maxDepth = 0;
          const nodes = [];
          const edges = [];

          function measure(node, depth) {
            maxDepth = Math.max(maxDepth, depth);
            if (node.kind === "NUM") {
              node._x = leafIdx++;
              node._y = depth;
              nodes.push(node);
              return node._x;
            }
            if (node.kind === "UNARY") {
              const rx = measure(node.right, depth + 1);
              node._x = rx;
              node._y = depth;
              nodes.push(node);
              edges.push({ from: node, to: node.right });
              return node._x;
            }
            const lx = measure(node.left, depth + 1);
            const rx = measure(node.right, depth + 1);
            node._x = (lx + rx) / 2;
            node._y = depth;
            nodes.push(node);
            edges.push({ from: node, to: node.left });
            edges.push({ from: node, to: node.right });
            return node._x;
          }

          measure(root, 0);
          const colGap = 62;
          const rowGap = 64;
          const padX = 44;
          const padY = 42;
          const width = Math.max(360, (Math.max(1, leafIdx) - 1) * colGap + padX * 2);
          const height = Math.max(190, maxDepth * rowGap + padY * 2 + 12);

          for (const n of nodes) {
            n.sx = padX + n._x * colGap;
            n.sy = padY + n._y * rowGap;
          }
          return { nodes, edges, width, height };
        }

        function update() {
          const expr = inputEl.value;
          for (const chip of presetsEl.querySelectorAll(".btn-chip")) {
            chip.setAttribute("aria-pressed", String(chip.textContent === expr));
          }

          tokensEl.innerHTML = "";
          let tokens;
          try {
            tokens = tokenize(expr);
            for (const t of tokens) {
              if (t.type === "EOF") continue;
              const span = document.createElement("span");
              span.className = `badge mono ${t.type === "OP" ? "badge-blue" : t.type === "NUM" ? "badge-brand" : ""}`;
              span.textContent = `${t.type}:${t.raw}`;
              tokensEl.appendChild(span);
            }
          } catch (err) {
            svgWrap.innerHTML = `<p style="color:var(--danger);margin:0;padding:0.5rem;">Lexer: ${helpers.escHtml(err.message)}</p>`;
            evalSummary.innerHTML = "";
            traceLog.textContent = err.message;
            return;
          }

          let parsed, evaluated;
          try {
            parsed = parseExpression(tokens);
            evaluated = evaluatePostOrder(parsed.ast);
          } catch (err) {
            svgWrap.innerHTML = `<p style="color:var(--danger);margin:0;padding:0.5rem;">Parser: ${helpers.escHtml(err.message)}</p>`;
            evalSummary.innerHTML = "";
            traceLog.textContent = err.message;
            return;
          }

          const totalSteps = evaluated.order.length;
          if (state.step > totalSteps) state.step = totalSteps;
          if (state.step < 1) state.step = 1;

          prevBtn.disabled = state.step <= 1;
          nextBtn.disabled = state.step >= totalSteps;

          const layout = layoutAst(parsed.ast);
          const activeOrder = state.step;
          const dark = helpers.isDark();
          const strokeCol = dark ? "#3b4c63" : "#cbd5e1";
          const txtCol = dark ? "#e6edf3" : "#0f172a";
          const mutedCol = dark ? "#94a3b8" : "#475569";

          let svg = `<svg viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}" role="img" aria-label="Cây cú pháp trừu tượng AST">`;
          for (const e of layout.edges) {
            const done = e.from.evalOrder <= activeOrder && e.to.evalOrder <= activeOrder;
            svg += `<line x1="${e.from.sx}" y1="${e.from.sy}" x2="${e.to.sx}" y2="${e.to.sy}" stroke="${done ? "var(--brand)" : strokeCol}" stroke-width="${done ? 2.4 : 1.7}" />`;
          }
          for (const n of layout.nodes) {
            const isCurrent = n.evalOrder === activeOrder;
            const isEvaluated = n.evalOrder <= activeOrder;
            const isSelected = state.selectedId === n.id;
            const fill = isCurrent
              ? "var(--warn-soft)"
              : isEvaluated
                ? "var(--brand-soft)"
                : "var(--surface)";
            const border = isSelected
              ? "var(--blue)"
              : isCurrent
                ? "var(--warn)"
                : isEvaluated
                  ? "var(--brand)"
                  : strokeCol;
            const r = n.kind === "NUM" ? 19 : 21;
            svg += `<g data-node-id="${n.id}" style="cursor:pointer;">`;
            svg += `<circle cx="${n.sx}" cy="${n.sy}" r="${r}" fill="${fill}" stroke="${border}" stroke-width="${isSelected || isCurrent ? 2.8 : 1.8}" />`;
            svg += `<text x="${n.sx}" y="${n.sy + 4}" text-anchor="middle" font-size="13" font-weight="700" font-family="ui-monospace, monospace" fill="${txtCol}">${helpers.escHtml(n.label)}</text>`;
            svg += `<rect x="${n.sx + 10}" y="${n.sy - 26}" width="24" height="15" rx="7" fill="${isCurrent ? "var(--warn)" : isEvaluated ? "var(--brand)" : "var(--surface-alt)"}" stroke="${border}" stroke-width="1" />`;
            svg += `<text x="${n.sx + 22}" y="${n.sy - 15}" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="${isCurrent || isEvaluated ? "#ffffff" : mutedCol}">#${n.evalOrder}</text>`;
            if (isEvaluated && n.kind !== "NUM") {
              svg += `<text x="${n.sx}" y="${n.sy + 33}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="var(--brand)">=${helpers.escHtml(fmtVal(n.computed))}</text>`;
            }
            svg += `</g>`;
          }
          svg += `</svg>`;
          svgWrap.innerHTML = svg;

          for (const g of svgWrap.querySelectorAll("[data-node-id]")) {
            g.addEventListener("click", () => {
              const id = Number(g.getAttribute("data-node-id"));
              state.selectedId = id;
              const clicked = layout.nodes.find((x) => x.id === id);
              if (clicked) state.step = clicked.evalOrder;
              update();
            });
          }

          const focusNode =
            layout.nodes.find((x) => x.id === state.selectedId) ||
            evaluated.order[activeOrder - 1].node;

          evalSummary.innerHTML = `
            <div class="calc-head">
              <strong>Kết quả cuối: <span class="mono" style="color:var(--brand);font-size:1rem;">${helpers.escHtml(fmtVal(evaluated.finalVal))}</span></strong>
              <span class="badge badge-brand mono">Bước ${activeOrder} / ${totalSteps}</span>
            </div>
            <div class="blend-box">
              <div><strong>Nút đang xét (#${focusNode.evalOrder}):</strong> <span class="mono">${helpers.escHtml(focusNode.label)}</span> ${
                focusNode.kind === "BIN"
                  ? `(lbp=${focusNode.lbp}, rbp=${focusNode.rbp}, kết hợp ${focusNode.assoc})`
                  : focusNode.kind === "UNARY"
                    ? "(toán tử một ngôi rbp=25)"
                    : "(nút lá giá trị số)"
              }</div>
              <div><strong>Giá trị nhánh con:</strong> <span class="mono" style="color:var(--brand);">${helpers.escHtml(fmtVal(focusNode.computed))}</span></div>
            </div>
          `;

          const evalLines = evaluated.order
            .slice(0, activeOrder)
            .map((e) => (e.order === activeOrder ? `▶ ${e.text}` : `  ${e.text}`));
          traceLog.textContent =
            `[1] Pratt Parse (trái->phải theo BP):\n` +
            (parsed.parseLogs.length ? parsed.parseLogs.join("\n") : "  (chỉ có 1 số hạng)") +
            `\n\n[2] Post-order Evaluation (nút nào # nhỏ hơn tính trước):\n` +
            evalLines.join("\n");
        }

        inputEl.addEventListener("input", () => {
          state.step = Infinity;
          state.selectedId = null;
          update();
        });
        prevBtn.addEventListener("click", () => {
          state.selectedId = null;
          state.step = Math.max(1, state.step - 1);
          update();
        });
        nextBtn.addEventListener("click", () => {
          state.selectedId = null;
          state.step += 1;
          update();
        });
        allBtn.addEventListener("click", () => {
          state.selectedId = null;
          state.step = Infinity;
          update();
        });

        helpers.onThemeChange(update);
        update();
      }
    },

    {
      id: "step-2",
      num: 2,
      title: "Lexical Scope & Closure — Vòng đời Environment trên Heap",
      problem:
        "Khi hàm makeCounter(start) chạy xong và bị pop khỏi Call Stack, biến cục bộ 'c' đáng lẽ phải biến mất. Làm sao hàm con trả về vẫn đọc và tăng được 'c', và tại sao c1() với c2() không đè lên nhau?",
      theory: {
        summary: "Closure = Cặp (Mã hàm + Con trỏ trỏ tới Environment Frame trên Heap)",
        formula: "Closure = ⟨ CodePtr(λ), EnvPtr → HeapFrame{ bindings, parentEnv } ⟩",
        cards: [
          {
            label: "Lexical Scope (Phạm vi tĩnh)",
            desc: "Hàm tra cứu biến theo vị trí nó ĐƯỢC VIẾT trong mã nguồn (parentEnv), không phụ thuộc nơi nó ĐƯỢC GỌI."
          },
          {
            label: "Call Stack vs Heap Env",
            desc: "Frame gọi hàm trên Stack bị xóa ngay khi 'return'. Nhưng biến bị Closure bắt giữ (captured) được cấp phát lên Heap nên sống sót."
          }
        ],
        steps: [
          "Gọi makeCounter(0): Stack đẩy frame makeCounter, cấp phát Env #1 { c: 0 } trên Heap, rồi trả về Closure λ(Env #1).",
          "makeCounter(0) kết thúc -> Stack frame bị pop sạch, nhưng c1 giữ tham chiếu tới Env #1 trên Heap.",
          "Gọi makeCounter(10): Tạo một khung hoàn toàn mới Env #2 { c: 10 } độc lập trên Heap cho c2.",
          "Mỗi lần gọi c1() hay c2(), Stack đẩy frame λ tạm thời, nối chuỗi parentEnv về đúng Env #1 hoặc Env #2 để đọc/ghi 'c'."
        ]
      },
      points: [
        "Closure không phải chỉ là con trỏ hàm; nó là một cặp gồm code và tham chiếu tới Environment lúc hàm được tạo.",
        "Hai lần gọi makeCounter(0) và makeCounter(10) tạo ra 2 Heap Environment tách biệt nên c1() và c2() hoàn toàn độc lập.",
        "Biến cục bộ bị hàm con tham chiếu (captured variable) được nâng từ Stack lên Heap (escape analysis)."
      ],
      quiz: {
        q: "Điều gì xảy ra ngay sau dòng `let c1 = makeCounter(0)` thực thi xong?",
        options: [
          "Biến c bị hủy cùng Call Stack của makeCounter nên gọi c1() sẽ báo lỗi undefined.",
          "Call Stack frame của makeCounter bị pop, nhưng Env #1 chứa { c: 0 } vẫn tồn tại trên Heap vì Closure c1 đang trỏ tới nó.",
          "c1 sao chép giá trị số 0 thành hằng số bất biến, không thể thay đổi khi gọi c1()."
        ],
        answer: 1,
        explain:
          "Vì hàm ẩn danh trả về tham chiếu tới biến 'c', runtime giữ lại Environment frame của makeCounter trên Heap để Closure c1 đọc và ghi 'c = c + 1' qua nhiều lần gọi."
      },
      mount(box, helpers) {
        const CODE_LINES = [
          "fn makeCounter(start) {",
          "  let c = start;",
          "  return fn() { c = c + 1; return c; };",
          "}",
          "let c1 = makeCounter(0);",
          "let c2 = makeCounter(10);",
          "c1(); // -> 1, 2, ...",
          "c2(); // -> 11, 12, ..."
        ];

        const sim = {
          phase: "init",
          c1Created: false,
          c2Created: false,
          env1: null,
          env2: null,
          stack: ["Global Frame"],
          lastReturn: null,
          activeLine: 0,
          logs: ["Nhấn 'Khởi tạo c1 & c2' hoặc gọi trực tiếp c1() / c2()."]
        };

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Heap Closure Environment Visualizer</span>
            <div class="lab-controls">
              <button type="button" class="btn-primary" data-role="init-btn">1. Khởi tạo c1 &amp; c2</button>
              <button type="button" class="btn-chip" data-role="call-c1">2. Gọi c1()</button>
              <button type="button" class="btn-chip" data-role="call-c2">3. Gọi c2()</button>
              <button type="button" data-role="reset-btn">Đặt lại</button>
            </div>
          </div>
          <div class="split-2">
            <div class="calc-wrap">
              <div class="calc-head"><strong>Mã nguồn &amp; Con trỏ thực thi</strong><span class="badge badge-blue mono" data-role="line-badge">Line 1</span></div>
              <div data-role="code-view" style="padding:0.45rem 0;font-size:0.8rem;"></div>
            </div>
            <div style="display:flex;flex-direction:column;gap:0.6rem;">
              <div class="calc-wrap">
                <div class="calc-head"><strong>Call Stack (Ngắn hạn - LIFO)</strong><span class="badge mono" data-role="stack-badge">1 frame</span></div>
                <div data-role="stack-view" style="padding:0.55rem;display:flex;flex-direction:column;gap:0.35rem;"></div>
              </div>
              <div class="calc-wrap">
                <div class="calc-head"><strong>Heap Closure Environments (Sống sót sau return)</strong></div>
                <div data-role="heap-view" style="padding:0.55rem;display:flex;flex-direction:column;gap:0.45rem;"></div>
              </div>
            </div>
          </div>
          <div class="log-box" data-role="log-view"></div>
        `;

        const initBtn = box.querySelector('[data-role="init-btn"]');
        const callC1Btn = box.querySelector('[data-role="call-c1"]');
        const callC2Btn = box.querySelector('[data-role="call-c2"]');
        const resetBtn = box.querySelector('[data-role="reset-btn"]');
        const lineBadge = box.querySelector('[data-role="line-badge"]');
        const codeView = box.querySelector('[data-role="code-view"]');
        const stackBadge = box.querySelector('[data-role="stack-badge"]');
        const stackView = box.querySelector('[data-role="stack-view"]');
        const heapView = box.querySelector('[data-role="heap-view"]');
        const logView = box.querySelector('[data-role="log-view"]');

        function ensureCreated() {
          if (!sim.c1Created) {
            sim.c1Created = true;
            sim.env1 = { id: "Env #1", owner: "c1", c: 0, calls: 0, flash: false };
            sim.logs.push("makeCounter(0): Push Stack -> cấp phát Heap Env #1 { c: 0 } -> Pop Stack, giữ c1 -> ⟨λ, Env #1⟩.");
          }
          if (!sim.c2Created) {
            sim.c2Created = true;
            sim.env2 = { id: "Env #2", owner: "c2", c: 10, calls: 0, flash: false };
            sim.logs.push("makeCounter(10): Push Stack -> cấp phát Heap Env #2 { c: 10 } -> Pop Stack, giữ c2 -> ⟨λ, Env #2⟩.");
          }
        }

        function initBoth() {
          sim.c1Created = false;
          sim.c2Created = false;
          ensureCreated();
          sim.phase = "ready";
          sim.activeLine = 5;
          sim.stack = ["Global Frame (c1, c2)"];
          sim.lastReturn = null;
          render();
        }

        function callClosure(which) {
          ensureCreated();
          sim.env1.flash = false;
          sim.env2.flash = false;
          const target = which === 1 ? sim.env1 : sim.env2;
          target.calls += 1;
          const before = target.c;
          target.c += 1;
          target.flash = true;
          sim.activeLine = which === 1 ? 6 : 7;
          sim.lastReturn = { who: which === 1 ? "c1()" : "c2()", val: target.c };
          sim.stack = [
            `λ() [parent -> ${target.id}] (đang chạy line 3, rồi pop ngay)`,
            `Global Frame`
          ];
          sim.logs.push(
            `Gọi ${sim.lastReturn.who}: Push frame λ -> tra parentEnv = ${target.id} -> c: ${before} -> ${target.c} -> return ${target.c} (Pop λ, ${target.id} còn nguyên trên Heap).`
          );
          render();
        }

        function resetAll() {
          sim.phase = "init";
          sim.c1Created = false;
          sim.c2Created = false;
          sim.env1 = null;
          sim.env2 = null;
          sim.stack = ["Global Frame"];
          sim.lastReturn = null;
          sim.activeLine = 0;
          sim.logs = ["Đã đặt lại Stack & Heap. Hãy khởi tạo c1 & c2."];
          render();
        }

        function render() {
          callC1Btn.setAttribute("aria-pressed", String(sim.lastReturn?.who === "c1()"));
          callC2Btn.setAttribute("aria-pressed", String(sim.lastReturn?.who === "c2()"));
          lineBadge.textContent = `Line ${sim.activeLine + 1}`;

          codeView.innerHTML = CODE_LINES.map((ln, idx) => {
            const active = idx === sim.activeLine;
            return `<div class="mono" style="padding:0.18rem 0.65rem;white-space:pre;background:${
              active ? "var(--blue-soft)" : "transparent"
            };border-left:3px solid ${active ? "var(--blue)" : "transparent"};font-weight:${
              active ? "700" : "400"
            };">${String(idx + 1).padStart(2, " ")} | ${helpers.escHtml(ln)}</div>`;
          }).join("");

          stackBadge.textContent = `${sim.stack.length} frame`;
          stackView.innerHTML = sim.stack
            .map((fr, idx) => {
              const top = idx === 0 && sim.stack.length > 1;
              return `<div class="agent-step ${top ? "is-active" : ""}" style="display:flex;justify-content:space-between;align-items:center;">
                <span class="mono">${helpers.escHtml(fr)}</span>
                <span class="badge ${top ? "badge-warn" : ""}">${top ? "Tạm thời (pop sau return)" : "Root"}</span>
              </div>`;
            })
            .join("");

          const envs = [sim.env1, sim.env2].filter(Boolean);
          if (!envs.length) {
            heapView.innerHTML = `<div style="color:var(--muted);font-size:0.82rem;">Chưa có Closure Environment nào trên Heap.</div>`;
          } else {
            heapView.innerHTML = envs
              .map(
                (e) => `<div class="vote-card ${e.flash ? "is-right" : ""}" style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
                  <div>
                    <div class="mono" style="font-weight:700;">${e.id} (bắt bởi ${e.owner})</div>
                    <div class="mono" style="font-size:0.78rem;color:var(--muted);">Closure: ⟨λ, ptr → ${e.id}⟩ · đã gọi ${e.calls} lần</div>
                  </div>
                  <div class="badge badge-brand mono" style="font-size:0.9rem;">c = ${e.c}</div>
                </div>`
              )
              .join("");
          }

          if (sim.lastReturn) {
            heapView.innerHTML += `<div class="badge badge-blue mono">Kết quả trả về gần nhất: ${sim.lastReturn.who} === ${sim.lastReturn.val}</div>`;
          }

          logView.textContent = sim.logs.slice(-8).join("\n");
        }

        initBtn.addEventListener("click", initBoth);
        callC1Btn.addEventListener("click", () => callClosure(1));
        callC2Btn.addEventListener("click", () => callClosure(2));
        resetBtn.addEventListener("click", resetAll);

        render();
      }
    },

    {
      id: "step-3",
      num: 3,
      title: "Garbage Collection — RefCount Leak vs Mark-and-Sweep",
      problem:
        "Đếm tham chiếu (Reference Counting) thu hồi bộ nhớ tức thì khi rc = 0, nhưng hoàn toàn bất lực khi hai đối tượng A <-> B trỏ vòng lẫn nhau sau khi bị cắt khỏi Root. Mark-and-Sweep giải quyết triệt để lỗ hổng này như thế nào?",
      theory: {
        summary: "RefCount đo 'ai đang trỏ tới tôi' (cục bộ), còn Mark-and-Sweep đo 'tôi có đi tới được từ Root không' (toàn cục)",
        formula: "Reachable(G) = BFS/DFS(Root);  Sweep(Heap) = { node ∈ Heap | node ∉ Reachable(G) }",
        cards: [
          {
            label: "Reference Counting",
            desc: "Mỗi node giữ bộ đếm rc = số cạnh trỏ vào nó. Khi cắt Root -> A, A vẫn bị B trỏ nên rc(A) = 1, rc(B) = 1 -> RÒ RỈ (Leak)!"
          },
          {
            label: "Mark-and-Sweep",
            desc: "Pha Mark: đi từ Root đánh dấu mọi node chạm tới được. Pha Sweep: quét sạch toàn bộ Heap không được đánh dấu, kể cả vòng A <-> B."
          }
        ],
        steps: [
          "Đồ thị ban đầu: Root -> A, A -> B, B -> A (chu trình), và Root -> C (nút đơn).",
          "Thử 'Cắt cạnh Root -> A': lúc này cụm A <-> B đã cô lập hoàn toàn khỏi chương trình.",
          "Chạy 'RefCount Pass': chỉ giải phóng được node nào có rc = 0; A và B đều còn rc = 1 nên bị kẹt thành Memory Leak.",
          "Chạy 'Mark-and-Sweep': bắt đầu từ Root chỉ đánh dấu được C (nếu Root -> C còn nối), và thu hồi sạch vòng lặp A, B!"
        ]
      },
      points: [
        "RefCount rất nhanh và đều đặn cho node không có chu trình (như C), nhưng thất bại trước Reference Cycle (A <-> B).",
        "Mark-and-Sweep không cần đếm số cạnh vào; nó chỉ quan tâm tính khả đạt (Reachability) xuất phát từ tập Root.",
        "Ngôn ngữ thực tế (như CPython) thường dùng RefCount làm tuyến đầu kèm Cycle Detector (dạng Mark-Sweep) để dọn vòng lặp."
      ],
      quiz: {
        q: "Sau khi cắt cạnh Root -> A trên đồ thị (Root -> A, A <-> B, Root -> C), vì sao RefCount KHÔNG giải phóng được A và B?",
        options: [
          "Vì A và B nằm trên Stack nên Garbage Collector không chạm tới được.",
          "Vì A đang trỏ tới B và B đang trỏ ngược tới A, nên cả hai luôn có rc = 1 (> 0).",
          "Vì RefCount chỉ chạy khi bộ nhớ Heap đầy 100%."
        ],
        answer: 1,
        explain:
          "Mặc dù không còn đường nào từ Root tới cụm {A, B}, số tham chiếu vào A (từ B) vẫn là 1 và vào B (từ A) vẫn là 1, khiến RefCount tưởng chúng vẫn đang được sử dụng."
      },
      mount(box, helpers) {
        const state = {
          edgeRootA: true,
          edgeRootC: true,
          nodes: {
            A: { alive: true, marked: false, leaked: false, x: 215, y: 80 },
            B: { alive: true, marked: false, leaked: false, x: 385, y: 80 },
            C: { alive: true, marked: false, leaked: false, x: 215, y: 195 }
          },
          lastAlgo: "Khởi tạo",
          log: "Đồ thị sẵn sàng: Root -> A <-> B và Root -> C. Hãy thử cắt cạnh Root -> A rồi chạy từng thuật toán."
        };

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">SVG Heap Graph &amp; GC Simulator</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-role="cut-ra" aria-pressed="false">Cắt cạnh Root → A</button>
              <button type="button" class="btn-chip" data-role="cut-rc" aria-pressed="false">Cắt cạnh Root → C</button>
              <button type="button" class="btn-primary" data-role="run-rc">RefCount Pass</button>
              <button type="button" class="btn-primary" data-role="run-ms">Mark-and-Sweep</button>
              <button type="button" data-role="reset-gc">Khôi phục</button>
            </div>
          </div>
          <div class="svg-panel" data-role="svg-wrap"></div>
          <div>
            <div style="font-size:0.78rem;color:var(--muted);margin-bottom:0.25rem;" class="mono">Trạng thái 3 ô nhớ Heap (A, B, C):</div>
            <div class="mem-bar" data-role="mem-bar"></div>
          </div>
          <div class="log-box" data-role="gc-log"></div>
        `;

        const cutRaBtn = box.querySelector('[data-role="cut-ra"]');
        const cutRcBtn = box.querySelector('[data-role="cut-rc"]');
        const runRcBtn = box.querySelector('[data-role="run-rc"]');
        const runMsBtn = box.querySelector('[data-role="run-ms"]');
        const resetBtn = box.querySelector('[data-role="reset-gc"]');
        const svgWrap = box.querySelector('[data-role="svg-wrap"]');
        const memBar = box.querySelector('[data-role="mem-bar"]');
        const gcLog = box.querySelector('[data-role="gc-log"]');

        function computeRefCounts() {
          const rc = { A: 0, B: 0, C: 0 };
          if (state.edgeRootA && state.nodes.A.alive) rc.A += 1;
          if (state.edgeRootC && state.nodes.C.alive) rc.C += 1;
          if (state.nodes.A.alive && state.nodes.B.alive) {
            rc.B += 1; // A -> B
            rc.A += 1; // B -> A
          }
          return rc;
        }

        function computeReachable() {
          const reach = new Set();
          const q = [];
          if (state.edgeRootA && state.nodes.A.alive) {
            reach.add("A");
            q.push("A");
          }
          if (state.edgeRootC && state.nodes.C.alive) {
            reach.add("C");
            q.push("C");
          }
          while (q.length) {
            const cur = q.shift();
            if (cur === "A" && state.nodes.B.alive && !reach.has("B")) {
              reach.add("B");
              q.push("B");
            }
            if (cur === "B" && state.nodes.A.alive && !reach.has("A")) {
              reach.add("A");
              q.push("A");
            }
          }
          return reach;
        }

        function runRefCount() {
          for (const k of ["A", "B", "C"]) {
            state.nodes[k].marked = false;
            state.nodes[k].leaked = false;
          }
          const freed = [];
          let changed = true;
          while (changed) {
            changed = false;
            const rc = computeRefCounts();
            for (const k of ["A", "B", "C"]) {
              if (state.nodes[k].alive && rc[k] === 0) {
                state.nodes[k].alive = false;
                freed.push(k);
                changed = true;
              }
            }
          }
          const reach = computeReachable();
          const leaked = [];
          for (const k of ["A", "B", "C"]) {
            if (state.nodes[k].alive && !reach.has(k)) {
              state.nodes[k].leaked = true;
              leaked.push(k);
            }
          }
          state.lastAlgo = "RefCount Pass";
          state.log =
            `[RefCount Pass]\n` +
            `• Thu hồi (rc === 0): ${freed.length ? freed.join(", ") : "không có node nào đạt rc = 0"}.\n` +
            `• Rò rỉ (unreachable nhưng rc > 0): ${leaked.length ? leaked.join(", ") + " (kẹt ở rc = 1 vì chu trình A <-> B!)" : "không có"}.`;
          render();
        }

        function runMarkAndSweep() {
          const reach = computeReachable();
          const markedList = [];
          const sweptList = [];
          for (const k of ["A", "B", "C"]) {
            state.nodes[k].leaked = false;
            if (!state.nodes[k].alive) {
              state.nodes[k].marked = false;
              continue;
            }
            if (reach.has(k)) {
              state.nodes[k].marked = true;
              markedList.push(k);
            } else {
              state.nodes[k].marked = false;
              state.nodes[k].alive = false;
              sweptList.push(k);
            }
          }
          state.lastAlgo = "Mark-and-Sweep";
          state.log =
            `[Mark-and-Sweep]\n` +
            `• Pha Mark từ Root: đánh dấu sống { ${markedList.join(", ") || "∅"} }.\n` +
            `• Pha Sweep: giải phóng sạch { ${sweptList.join(", ") || "∅"} } (kể cả vòng lặp A <-> B nếu bị cắt khỏi Root).`;
          render();
        }

        function resetGraph() {
          state.edgeRootA = true;
          state.edgeRootC = true;
          for (const k of ["A", "B", "C"]) {
            state.nodes[k].alive = true;
            state.nodes[k].marked = false;
            state.nodes[k].leaked = false;
          }
          state.lastAlgo = "Khôi phục";
          state.log = "Đã khôi phục toàn bộ nút và cạnh Root -> A, Root -> C.";
          render();
        }

        function render() {
          cutRaBtn.setAttribute("aria-pressed", String(!state.edgeRootA));
          cutRaBtn.textContent = state.edgeRootA ? "Cắt cạnh Root → A" : "Nối lại Root → A";
          cutRcBtn.setAttribute("aria-pressed", String(!state.edgeRootC));
          cutRcBtn.textContent = state.edgeRootC ? "Cắt cạnh Root → C" : "Nối lại Root → C";

          const rc = computeRefCounts();
          const dark = helpers.isDark();
          const txtCol = dark ? "#e6edf3" : "#0f172a";
          const mutedCol = dark ? "#94a3b8" : "#475569";
          const lineCol = dark ? "#475569" : "#94a3b8";

          const rootX = 68;
          const rootY = 135;

          let svg = `<svg viewBox="0 0 470 255" width="470" height="255" role="img" aria-label="Đồ thị đối tượng Heap và Root">
            <defs>
              <marker id="gc-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="${lineCol}" />
              </marker>
              <marker id="gc-arr-brand" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--brand)" />
              </marker>
              <marker id="gc-arr-danger" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--danger)" />
              </marker>
            </defs>`;

          // Root -> A
          if (state.nodes.A.alive) {
            if (state.edgeRootA) {
              svg += `<line x1="98" y1="122" x2="184" y2="88" stroke="var(--brand)" stroke-width="2.4" marker-end="url(#gc-arr-brand)" />`;
            } else {
              svg += `<line x1="98" y1="122" x2="184" y2="88" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="5 5" />`;
              svg += `<text x="140" y="96" text-anchor="middle" font-size="11" font-weight="700" fill="var(--danger)">✂ đã cắt</text>`;
            }
          }

          // Root -> C
          if (state.nodes.C.alive) {
            if (state.edgeRootC) {
              svg += `<line x1="98" y1="148" x2="184" y2="188" stroke="var(--brand)" stroke-width="2.4" marker-end="url(#gc-arr-brand)" />`;
            } else {
              svg += `<line x1="98" y1="148" x2="184" y2="188" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="5 5" />`;
              svg += `<text x="140" y="182" text-anchor="middle" font-size="11" font-weight="700" fill="var(--danger)">✂ đã cắt</text>`;
            }
          }

          // A <-> B cycle
          if (state.nodes.A.alive && state.nodes.B.alive) {
            const cycCol = state.nodes.A.leaked ? "var(--danger)" : lineCol;
            const cycMark = state.nodes.A.leaked ? "url(#gc-arr-danger)" : "url(#gc-arr)";
            svg += `<path d="M 244 65 Q 300 32 356 65" fill="none" stroke="${cycCol}" stroke-width="2.2" marker-end="${cycMark}" />`;
            svg += `<path d="M 356 95 Q 300 128 244 95" fill="none" stroke="${cycCol}" stroke-width="2.2" marker-end="${cycMark}" />`;
            svg += `<text x="300" y="42" text-anchor="middle" font-size="10.5" font-family="ui-monospace, monospace" fill="${cycCol}">A → B</text>`;
            svg += `<text x="300" y="125" text-anchor="middle" font-size="10.5" font-family="ui-monospace, monospace" fill="${cycCol}">B → A</text>`;
          }

          // Root box
          svg += `<rect x="20" y="${rootY - 24}" width="78" height="48" rx="10" fill="var(--blue-soft)" stroke="var(--blue)" stroke-width="2.4" />`;
          svg += `<text x="59" y="${rootY - 2}" text-anchor="middle" font-size="13" font-weight="700" fill="${txtCol}">ROOT</text>`;
          svg += `<text x="59" y="${rootY + 14}" text-anchor="middle" font-size="10" font-family="ui-monospace, monospace" fill="${mutedCol}">Stack</text>`;

          // Heap Nodes A, B, C
          for (const k of ["A", "B", "C"]) {
            const n = state.nodes[k];
            const fill = !n.alive
              ? "var(--surface-alt)"
              : n.leaked
                ? "var(--danger-soft)"
                : n.marked
                  ? "var(--brand-soft)"
                  : "var(--surface)";
            const stroke = !n.alive
              ? mutedCol
              : n.leaked
                ? "var(--danger)"
                : n.marked
                  ? "var(--brand)"
                  : "var(--blue)";
            const dash = !n.alive ? 'stroke-dasharray="4 4"' : "";
            svg += `<circle cx="${n.x}" cy="${n.y}" r="28" fill="${fill}" stroke="${stroke}" stroke-width="2.4" ${dash} />`;
            svg += `<text x="${n.x}" y="${n.y - 2}" text-anchor="middle" font-size="15" font-weight="700" fill="${!n.alive ? mutedCol : txtCol}">${k}</text>`;
            const sub = !n.alive
              ? "FREED"
              : n.leaked
                ? `LEAK rc=${rc[k]}`
                : n.marked
                  ? `MARK rc=${rc[k]}`
                  : `rc=${rc[k]}`;
            svg += `<text x="${n.x}" y="${n.y + 15}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="${n.leaked ? "var(--danger)" : !n.alive ? mutedCol : "var(--brand)"}">${sub}</text>`;
          }
          svg += `</svg>`;
          svgWrap.innerHTML = svg;

          memBar.innerHTML = ["A", "B", "C"]
            .map((k) => {
              const n = state.nodes[k];
              const bg = !n.alive
                ? "var(--surface-alt)"
                : n.leaked
                  ? "var(--danger-soft)"
                  : "var(--brand-soft)";
              const col = !n.alive ? "var(--muted)" : n.leaked ? "var(--danger)" : "var(--brand)";
              const label = !n.alive
                ? `${k}: Đã giải phóng (Free)`
                : n.leaked
                  ? `${k}: RÒ RỈ (rc=${rc[k]})`
                  : `${k}: Sống (rc=${rc[k]}${n.marked ? ", Marked" : ""})`;
              return `<div class="mem-seg" style="flex:1;background:${bg};color:${col};font-weight:700;">${label}</div>`;
            })
            .join("");

          gcLog.textContent = state.log;
        }

        cutRaBtn.addEventListener("click", () => {
          state.edgeRootA = !state.edgeRootA;
          for (const k of ["A", "B", "C"]) {
            state.nodes[k].marked = false;
            state.nodes[k].leaked = false;
          }
          state.log = state.edgeRootA
            ? "Đã nối lại cạnh Root -> A. Hãy chạy lại GC Pass."
            : "Đã CẮT cạnh Root -> A. Cụm A <-> B giờ không còn đường từ Root! Hãy thử RefCount Pass rồi so sánh với Mark-and-Sweep.";
          render();
        });
        cutRcBtn.addEventListener("click", () => {
          state.edgeRootC = !state.edgeRootC;
          for (const k of ["A", "B", "C"]) {
            state.nodes[k].marked = false;
            state.nodes[k].leaked = false;
          }
          state.log = state.edgeRootC
            ? "Đã nối lại cạnh Root -> C."
            : "Đã CẮT cạnh Root -> C. Node C có rc = 0 nên RefCount cũng thu hồi được ngay.";
          render();
        });
        runRcBtn.addEventListener("click", runRefCount);
        runMsBtn.addEventListener("click", runMarkAndSweep);
        resetBtn.addEventListener("click", resetGraph);

        helpers.onThemeChange(render);
        render();
      }
    }
  ]
};

window.BYOX_LABS["regex-engine"] = {
  summary:
    "Hiểu bản chất Regex Engine qua 3 bước: Bước 1 dùng Thompson NFA với tập trạng thái ε-closure để duyệt đồng thời mọi nhánh không cần quay lui; Bước 2 so sánh trực tiếp độ phức tạp O(n) của NFA trước thảm họa Backtracking O(2^n) gây treo máy ReDoS; Bước 3 quan sát cách engine chọn thứ tự nhánh trong Greedy (<.*>) vs Lazy (<.*?>) tạo ra vùng khớp khác hẳn nhau.",
  chapters: [
    {
      id: "step-1",
      num: 1,
      title: "Thompson NFA State Stepper — Duyệt song song cho (a|b)*abb",
      problem:
        "Với mẫu '(a|b)*abb', tại ký tự 'a' đầu tiên, động cơ không biết chữ 'a' đó thuộc phần lặp '(a|b)*' hay chữ 'a' mở đầu đuôi 'abb'. Làm sao nhận diện chuẩn xác trong đúng một lượt đọc từ trái sang phải?",
      theory: {
        summary: "Mỗi ký tự chỉ bước 1 lần, giữ toàn bộ tập trạng thái đồng thời qua ε-closure",
        formula: "S_next = ε-closure( move(S_curr, ch) )   |   Accept ⟺ q_accept ∈ S_final",
        cards: [
          {
            label: "Cạnh rỗng ε (Epsilon)",
            desc: "Cho phép chuyển trạng thái ngay lập tức mà KHÔNG tiêu thụ ký tự nào, giúp rẽ nhánh (a|b) và vòng lặp *."
          },
          {
            label: "ε-closure(S)",
            desc: "Tập hợp tất cả các trạng thái đi tới được từ S chỉ bằng cách đi theo các mũi tên ε."
          }
        ],
        steps: [
          "Khởi tạo tập trạng thái ban đầu S0 = ε-closure({q0}) = {q0, q1, q2, q4, q7}.",
          "Đọc ký tự ch: hàm move(S, ch) tìm mọi đích đến từ S qua cạnh nhãn ch (như q2 --a--> q3 hoặc q7 --a--> q8).",
          "Mở rộng kết quả qua ε-closure() để có tập trạng thái hoạt động mới S_next.",
          "Khi đọc hết chuỗi: nếu tập trạng thái cuối có chứa trạng thái đích q10 (Accept), chuỗi khớp hoàn toàn!"
        ]
      },
      points: [
        "Thompson NFA không bao giờ quay lui (backtrack): mọi khả năng rẽ nhánh đều sống đồng thời trong một tập trạng thái.",
        "Số trạng thái tối đa chỉ bằng số ký tự/toán tử của biểu thức Regex, nên mỗi bước chỉ tốn O(|V| + |E|).",
        "Tại q7 --a--> q8, động cơ vừa giữ q8 (đang khớp đuôi 'abb') vừa quay lại q1 qua q3->q6->q1 (tiếp tục lặp '(a|b)*')."
      ],
      quiz: {
        q: "Khi đang ở tập trạng thái {q0, q1, q2, q4, q7} của mẫu (a|b)*abb và đọc ký tự 'a', trạng thái nào được kích hoạt trước khi lấy ε-closure?",
        options: [
          "Chỉ có q3 (nhánh lặp 'a')",
          "Cả q3 (nhánh lặp 'a') và q8 (bắt đầu đuôi 'abb')",
          "Chỉ có q10 (trạng thái kết thúc)"
        ],
        answer: 1,
        explain:
          "Từ q2 qua cạnh 'a' ta tới q3, đồng thời từ q7 qua cạnh 'a' ta tới q8. NFA giữ song song cả hai giả thuyết trong cùng một bước."
      },
      mount(box, helpers) {
        const PRESETS = ["aabb", "abababb", "abbc"];

        // Thompson NFA for (a|b)*abb
        const STATES = [
          { id: "q0", x: 34, y: 115, accept: false },
          { id: "q1", x: 96, y: 115, accept: false },
          { id: "q2", x: 162, y: 60, accept: false },
          { id: "q3", x: 238, y: 60, accept: false },
          { id: "q4", x: 162, y: 170, accept: false },
          { id: "q5", x: 238, y: 170, accept: false },
          { id: "q6", x: 302, y: 115, accept: false },
          { id: "q7", x: 368, y: 115, accept: false },
          { id: "q8", x: 438, y: 115, accept: false },
          { id: "q9", x: 508, y: 115, accept: false },
          { id: "q10", x: 578, y: 115, accept: true }
        ];

        const EPS = {
          q0: ["q1", "q7"],
          q1: ["q2", "q4"],
          q3: ["q6"],
          q5: ["q6"],
          q6: ["q1", "q7"]
        };

        const CHAR_EDGE = {
          q2: { ch: "a", to: "q3" },
          q4: { ch: "b", to: "q5" },
          q7: { ch: "a", to: "q8" },
          q8: { ch: "b", to: "q9" },
          q9: { ch: "b", to: "q10" }
        };

        function epsilonClosure(seedSet) {
          const res = new Set(seedSet);
          const stack = [...seedSet];
          while (stack.length) {
            const cur = stack.pop();
            for (const nxt of EPS[cur] || []) {
              if (!res.has(nxt)) {
                res.add(nxt);
                stack.push(nxt);
              }
            }
          }
          return res;
        }

        function stepNfa(currSet, ch) {
          const moved = new Set();
          const traversedEdges = [];
          for (const st of currSet) {
            const tr = CHAR_EDGE[st];
            if (tr && tr.ch === ch) {
              moved.add(tr.to);
              traversedEdges.push(`${st}->${tr.to}`);
            }
          }
          const closed = epsilonClosure(moved);
          return { moved, closed, traversedEdges };
        }

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Thompson NFA Stepper: <span class="mono">(a|b)*abb</span></span>
            <div class="lab-controls">
              <input type="text" class="lab-input mono" data-role="str-input" value="${PRESETS[0]}" aria-label="Chuỗi kiểm tra" style="width:155px;">
              <button type="button" data-role="btn-reset">Reset (q0)</button>
              <button type="button" class="btn-primary" data-role="btn-next">Bước tiếp →</button>
              <button type="button" data-role="btn-all">Chạy hết</button>
            </div>
          </div>
          <div class="word-chips" data-role="presets"></div>
          <div class="word-chips" data-role="tape"></div>
          <div class="svg-panel" data-role="svg-wrap"></div>
          <div class="blend-box" style="border:1px solid var(--border);border-radius:8px;" data-role="status-box"></div>
          <div class="log-box" data-role="nfa-log"></div>
        `;

        const strInput = box.querySelector('[data-role="str-input"]');
        const presetsEl = box.querySelector('[data-role="presets"]');
        const tapeEl = box.querySelector('[data-role="tape"]');
        const svgWrap = box.querySelector('[data-role="svg-wrap"]');
        const statusBox = box.querySelector('[data-role="status-box"]');
        const logEl = box.querySelector('[data-role="nfa-log"]');
        const resetBtn = box.querySelector('[data-role="btn-reset"]');
        const nextBtn = box.querySelector('[data-role="btn-next"]');
        const allBtn = box.querySelector('[data-role="btn-all"]');

        const sim = { idx: 0 };

        for (const p of PRESETS) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "btn-chip mono";
          b.textContent = `"${p}"`;
          b.addEventListener("click", () => {
            strInput.value = p;
            sim.idx = 0;
            render();
          });
          presetsEl.appendChild(b);
        }

        function runTo(targetIdx) {
          const text = strInput.value;
          const clamped = Math.max(0, Math.min(text.length, targetIdx));
          let curr = epsilonClosure(new Set(["q0"]));
          const history = [
            {
              step: 0,
              ch: "ε",
              moved: new Set(),
              closed: new Set(curr),
              edges: [],
              text: `Bước 0 (Init): ε-closure({q0}) = { ${[...curr].sort(sortQ).join(", ")} }`
            }
          ];
          for (let i = 0; i < clamped; i++) {
            const ch = text[i];
            const res = stepNfa(curr, ch);
            curr = res.closed;
            history.push({
              step: i + 1,
              ch,
              moved: res.moved,
              closed: new Set(curr),
              edges: res.traversedEdges,
              text: `Bước ${i + 1} ('${ch}'): move -> { ${[...res.moved].sort(sortQ).join(", ") || "∅"} } -> ε-closure = { ${[...curr].sort(sortQ).join(", ") || "∅"} }`
            });
          }
          return history;
        }

        function sortQ(a, b) {
          return Number(a.slice(1)) - Number(b.slice(1));
        }

        function render() {
          const text = strInput.value;
          sim.idx = Math.max(0, Math.min(text.length, sim.idx));
          for (const b of presetsEl.querySelectorAll(".btn-chip")) {
            b.setAttribute("aria-pressed", String(b.textContent === `"${text}"`));
          }

          const history = runTo(sim.idx);
          const latest = history[history.length - 1];
          const activeSet = latest.closed;
          const activeEdges = new Set(latest.edges);
          const isEnd = sim.idx === text.length;
          const accepted = isEnd && activeSet.has("q10");

          nextBtn.disabled = isEnd;

          // Render tape
          tapeEl.innerHTML = "";
          const initChip = document.createElement("button");
          initChip.type = "button";
          initChip.className = "word-btn mono";
          initChip.textContent = "ε (Start)";
          initChip.setAttribute("aria-pressed", String(sim.idx === 0));
          initChip.addEventListener("click", () => {
            sim.idx = 0;
            render();
          });
          tapeEl.appendChild(initChip);

          for (let i = 0; i < text.length; i++) {
            const chBtn = document.createElement("button");
            chBtn.type = "button";
            chBtn.className = "word-btn mono";
            chBtn.textContent = `[${i}] '${text[i]}'`;
            chBtn.setAttribute("aria-pressed", String(sim.idx === i + 1));
            chBtn.addEventListener("click", () => {
              sim.idx = i + 1;
              render();
            });
            tapeEl.appendChild(chBtn);
          }

          // Render SVG NFA
          const dark = helpers.isDark();
          const baseEdge = dark ? "#475569" : "#94a3b8";
          const txtCol = dark ? "#e6edf3" : "#0f172a";
          const mutedCol = dark ? "#94a3b8" : "#64748b";

          let svg = `<svg viewBox="0 0 618 225" width="618" height="225" role="img" aria-label="Sơ đồ Thompson NFA cho (a|b)*abb">
            <defs>
              <marker id="nfa-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="${baseEdge}" />
              </marker>
              <marker id="nfa-arr-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--brand)" />
              </marker>
            </defs>`;

          const epsPaths = [
            { d: "M 51 115 L 78 115", lbl: "ε", lx: 64, ly: 107 },
            { d: "M 50 106 Q 200 10 356 104", lbl: "ε", lx: 202, ly: 22 },
            { d: "M 110 104 L 148 70", lbl: "ε", lx: 123, ly: 80 },
            { d: "M 110 126 L 148 160", lbl: "ε", lx: 123, ly: 152 },
            { d: "M 252 70 L 289 104", lbl: "ε", lx: 277, ly: 80 },
            { d: "M 252 160 L 289 126", lbl: "ε", lx: 277, ly: 152 },
            { d: "M 294 130 Q 198 214 103 130", lbl: "ε (lặp)", lx: 200, ly: 212 },
            { d: "M 320 115 L 350 115", lbl: "ε", lx: 335, ly: 107 }
          ];
          for (const ep of epsPaths) {
            svg += `<path d="${ep.d}" fill="none" stroke="${baseEdge}" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#nfa-arr)" />`;
            svg += `<text x="${ep.lx}" y="${ep.ly}" text-anchor="middle" font-size="10" font-family="ui-monospace, monospace" fill="${mutedCol}">${ep.lbl}</text>`;
          }

          const charPaths = [
            { key: "q2->q3", x1: 180, y1: 60, x2: 220, y2: 60, lbl: "a", lx: 200, ly: 50 },
            { key: "q4->q5", x1: 180, y1: 170, x2: 220, y2: 170, lbl: "b", lx: 200, ly: 160 },
            { key: "q7->q8", x1: 386, y1: 115, x2: 420, y2: 115, lbl: "a", lx: 403, ly: 105 },
            { key: "q8->q9", x1: 456, y1: 115, x2: 490, y2: 115, lbl: "b", lx: 473, ly: 105 },
            { key: "q9->q10", x1: 526, y1: 115, x2: 558, y2: 115, lbl: "b", lx: 542, ly: 105 }
          ];
          for (const cp of charPaths) {
            const act = activeEdges.has(cp.key);
            svg += `<line x1="${cp.x1}" y1="${cp.y1}" x2="${cp.x2}" y2="${cp.y2}" stroke="${act ? "var(--brand)" : txtCol}" stroke-width="${act ? 2.8 : 1.8}" marker-end="${act ? "url(#nfa-arr-active)" : "url(#nfa-arr)"}" />`;
            svg += `<text x="${cp.lx}" y="${cp.ly}" text-anchor="middle" font-size="12" font-weight="700" font-family="ui-monospace, monospace" fill="${act ? "var(--brand)" : txtCol}">${cp.lbl}</text>`;
          }

          for (const st of STATES) {
            const isAct = activeSet.has(st.id);
            const fill = st.accept && isAct
              ? "var(--brand)"
              : isAct
                ? "var(--blue-soft)"
                : "var(--surface)";
            const stroke = st.accept && isAct
              ? "var(--brand)"
              : isAct
                ? "var(--blue)"
                : baseEdge;
            svg += `<circle cx="${st.x}" cy="${st.y}" r="17" fill="${fill}" stroke="${stroke}" stroke-width="${isAct ? 2.6 : 1.6}" />`;
            if (st.accept) {
              svg += `<circle cx="${st.x}" cy="${st.y}" r="13" fill="none" stroke="${isAct ? "#ffffff" : stroke}" stroke-width="1.4" />`;
            }
            svg += `<text x="${st.x}" y="${st.y + 4}" text-anchor="middle" font-size="11" font-weight="700" font-family="ui-monospace, monospace" fill="${st.accept && isAct ? "#ffffff" : txtCol}">${st.id}</text>`;
          }
          svg += `</svg>`;
          svgWrap.innerHTML = svg;

          const stateListStr = [...activeSet].sort(sortQ).join(", ") || "∅ (Ngõ cụt)";
          let verdictBadge = `<span class="badge badge-blue">Đang chạy bước ${sim.idx}/${text.length}</span>`;
          if (isEnd) {
            verdictBadge = accepted
              ? `<span class="badge badge-brand">✓ KHỚP (Accept q10 ∈ tập trạng thái cuối)</span>`
              : `<span class="badge badge-danger">✗ KHÔNG KHỚP (q10 ∉ tập trạng thái cuối)</span>`;
          }

          statusBox.innerHTML = `
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.4rem;">
              <span><strong>Tập trạng thái hiện tại:</strong> <span class="mono" style="color:var(--blue);font-weight:700;">{ ${stateListStr} }</span></span>
              ${verdictBadge}
            </div>
          `;

          logEl.textContent = history.map((h) => h.text).join("\n");
        }

        strInput.addEventListener("input", () => {
          sim.idx = 0;
          render();
        });
        resetBtn.addEventListener("click", () => {
          sim.idx = 0;
          render();
        });
        nextBtn.addEventListener("click", () => {
          sim.idx = Math.min(strInput.value.length, sim.idx + 1);
          render();
        });
        allBtn.addEventListener("click", () => {
          sim.idx = strInput.value.length;
          render();
        });

        helpers.onThemeChange(render);
        render();
      }
    },

    {
      id: "step-2",
      num: 2,
      title: "Catastrophic Backtracking (2^n) vs Thompson NFA — Bẫy hiệu năng ReDoS",
      problem:
        "Mẫu kinh điển 'a?^n a^n' khớp chuỗi 'a'^n khiến engine Backtracking thử toàn bộ 2^n nhánh tham lam trước khi nhận ra toàn bộ a? phải bỏ qua — tạo lỗ hổng treo CPU (ReDoS). Thompson NFA giải quyết thế nào?",
      theory: {
        summary: "Gom các trạng thái trùng nhau (NFA) triệt tiêu bùng nổ nhánh mũ (Backtracking)",
        formula: "Backtracking: T(n) = 2^(n+1) - 1 nhánh (cấp số mũ)   vs   Thompson NFA: ~2n phép chuyển",
        cards: [
          {
            label: "Backtracking (DFS trên cây)",
            desc: "Mỗi 'a?' thử ăn 1 ký tự 'a' trước. Có n dấu '?' tạo cây nhị phân sâu n; chỉ nhánh cuối cùng (0 dấu '?' ăn 'a') mới khớp được a^n."
          },
          {
            label: "Thompson NFA (BFS theo vị trí)",
            desc: "Tại mỗi ký tự 'a', dù có nhiều đường đi tới trạng thái i, NFA gộp vào một Set duy nhất -> không bao giờ duyệt lại nhánh trùng!"
          }
        ],
        steps: [
          "Xét regex (a?)^n a^n trên chuỗi gồm n ký tự 'a' (tổng độ dài regex 2n đoạn).",
          "Backtracking thử phân bổ k trong n dấu 'a?' ăn 'a'. Mọi k >= 1 đều thiếu 'a' cho phần đuôi a^n và thất bại.",
          "Với n <= 12, mô phỏng chạy thuật toán Backtracking đệ quy thật để đếm số bước; n > 12 dùng công thức truy hồi chuẩn để tránh treo trình duyệt.",
          "Trong mọi giá trị n từ 6..20, Thompson NFA chỉ giữ tối đa n + 1 trạng thái song song và xong trong tích tắc."
        ]
      },
      points: [
        "Sự khác biệt cốt lõi không phải tốc độ code mà là khử trạng thái trùng: Backtracking đi lại cùng một vị trí (i, j) theo lũy thừa 2^n lần.",
        "Chỉ với n = 20, Backtracking đã phải thử hơn 1 triệu nhánh (> 1000ms nếu có overhead thực tế), dễ gây tấn công từ chối dịch vụ ReDoS.",
        "Các engine như RE2, Go regexp, Rust regex dùng Thompson NFA/DFA để bảo đảm thời gian tuyến tính O(n) miễn nhiễm ReDoS."
      ],
      quiz: {
        q: "Tại sao Thompson NFA chỉ mất O(n^2) / ~O(n) phép chuyển trạng thái cho mẫu (a?)^n a^n thay vì O(2^n)?",
        options: [
          "Vì NFA tự động xóa bớt các dấu '?' trước khi chạy.",
          "Vì tập trạng thái (Set) tự động gộp các đường đi dẫn tới cùng một trạng thái NFA ở cùng vị trí chuỗi.",
          "Vì NFA chỉ kiểm tra ký tự đầu và ký tự cuối."
        ],
        answer: 1,
        explain:
          "Nếu hai nhánh khác nhau cùng đi tới trạng thái q_k sau khi đọc ký tự thứ i, phép hợp tập hợp (Set union) chỉ giữ một bản sao q_k duy nhất, triệt tiêu bùng nổ mũ."
      },
      mount(box, helpers) {
        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">ReDoS Stress Lab: <span class="mono">(a?)^n a^n</span> vs <span class="mono">'a'^n</span></span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-role="mode-match" aria-pressed="true">Chuỗi 'a'^n (Khớp ở nhánh cuối)</button>
              <button type="button" class="btn-chip" data-role="mode-fail" aria-pressed="false">Chuỗi 'a'^n + 'b' (Thất bại)</button>
            </div>
          </div>
          <div class="slider-row">
            <label for="redos-n-range"><strong>Độ dài n:</strong></label>
            <input id="redos-n-range" type="range" min="6" max="20" step="1" value="10" data-role="n-slider">
            <span class="badge badge-blue mono" data-role="n-badge">n = 10</span>
          </div>
          <div class="split-2">
            <div class="calc-wrap" data-role="bt-card"></div>
            <div class="calc-wrap" data-role="nfa-card"></div>
          </div>
          <div class="attn-bars" data-role="bars"></div>
          <div class="log-box" data-role="detail-log"></div>
        `;

        const slider = box.querySelector('[data-role="n-slider"]');
        const nBadge = box.querySelector('[data-role="n-badge"]');
        const matchBtn = box.querySelector('[data-role="mode-match"]');
        const failBtn = box.querySelector('[data-role="mode-fail"]');
        const btCard = box.querySelector('[data-role="bt-card"]');
        const nfaCard = box.querySelector('[data-role="nfa-card"]');
        const barsEl = box.querySelector('[data-role="bars"]');
        const logEl = box.querySelector('[data-role="detail-log"]');

        let failMode = false;

        // Real Thompson NFA simulator for (a?)^n a^n (states 0..2n)
        // State 0..n-1: optional 'a' (epsilon to i+1, 'a' to i+1)
        // State n..2n-1: required 'a' ('a' to i+1)
        // State 2n: accept
        function runRealNfa(n, inputStr) {
          let transitions = 0;
          function closure(set) {
            const out = new Set(set);
            const st = [...set];
            while (st.length) {
              const u = st.pop();
              if (u < n && !out.has(u + 1)) {
                out.add(u + 1);
                st.push(u + 1);
                transitions++;
              }
            }
            return out;
          }
          let curr = closure(new Set([0]));
          let maxActive = curr.size;
          for (let i = 0; i < inputStr.length; i++) {
            const ch = inputStr[i];
            const next = new Set();
            for (const s of curr) {
              if (s < 2 * n && ch === "a") {
                next.add(s + 1);
                transitions++;
              }
            }
            curr = closure(next);
            if (curr.size > maxActive) maxActive = curr.size;
          }
          return {
            matched: curr.has(2 * n),
            transitions,
            maxActive
          };
        }

        // Exact backtracking step counter: runs real recursion for n <= 12,
        // and uses exact recurrence verified against recursion for n > 12 so UI never freezes.
        function runBacktracking(n, inputStr) {
          if (n <= 12) {
            let attempts = 0;
            let charChecks = 0;
            function dfs(patIdx, strIdx) {
              attempts++;
              if (patIdx === 2 * n) {
                return strIdx === inputStr.length;
              }
              if (patIdx < n) {
                // Greedy: try consuming 'a' first
                if (strIdx < inputStr.length) {
                  charChecks++;
                  if (inputStr[strIdx] === "a" && dfs(patIdx + 1, strIdx + 1)) return true;
                }
                // Backtrack: skip optional 'a?'
                return dfs(patIdx + 1, strIdx);
              }
              // Required 'a'
              if (strIdx < inputStr.length) {
                charChecks++;
                if (inputStr[strIdx] === "a") return dfs(patIdx + 1, strIdx + 1);
              }
              return false;
            }
            const matched = dfs(0, 0);
            return { matched, attempts, charChecks, exactRun: true };
          }

          // Exact closed-form count matching the recursive dfs(0, 0) above:
          // T(n) = (n + 4) * 2^(n - 1) - 1 for both 'a'^n and 'a'^n + 'b'
          const attempts = (n + 4) * Math.pow(2, n - 1) - 1;
          const charChecks = attempts - Math.pow(2, n);
          return { matched: !failMode, attempts, charChecks, exactRun: false };
        }

        function update() {
          const n = Number(slider.value);
          nBadge.textContent = `n = ${n} (regex dài ${n * 2} ký tự)`;
          matchBtn.setAttribute("aria-pressed", String(!failMode));
          failBtn.setAttribute("aria-pressed", String(failMode));

          const inputStr = "a".repeat(n) + (failMode ? "b" : "");
          const nfaRes = runRealNfa(n, inputStr);
          const btRes = runBacktracking(n, inputStr);

          // Realistic microsecond model (~1.2us per regex VM backtrack frame vs ~0.4us per NFA step)
          const btMs = btRes.attempts * 0.0012;
          const nfaMs = Math.max(0.01, nfaRes.transitions * 0.0004);
          const isReDoS = btMs >= 200;

          btCard.innerHTML = `
            <div class="calc-head">
              <strong>Backtracking Engine (PCRE / JS / Python)</strong>
              <span class="badge ${isReDoS ? "badge-danger" : "badge-warn"} mono">${isReDoS ? "ReDoS Freeze!" : "Chậm theo 2^n"}</span>
            </div>
            <div class="blend-box">
              <div>Số nhánh thử (dfs calls): <strong class="mono" style="color:var(--danger);">${btRes.attempts.toLocaleString("en-US")}</strong> ${btRes.exactRun ? "(đo trực tiếp)" : "(công thức khớp đệ quy)"}</div>
              <div>Ước lượng thời gian: <strong class="mono" style="color:${isReDoS ? "var(--danger)" : "var(--warn)"};">${btMs >= 1000 ? "> " + Math.round(btMs) + " ms" : helpers.fmtNum(btMs, 2) + " ms"}</strong></div>
              <div>Kết quả: <span class="mono">${btRes.matched ? "KHỚP (sau khi vét cạn nhánh)" : "KHÔNG KHỚP"}</span></div>
            </div>
          `;

          nfaCard.innerHTML = `
            <div class="calc-head">
              <strong>Thompson NFA (RE2 / Go / Rust)</strong>
              <span class="badge badge-brand mono">Tuyến tính O(n)</span>
            </div>
            <div class="blend-box">
              <div>Phép chuyển NFA thực tế: <strong class="mono" style="color:var(--brand);">${nfaRes.transitions.toLocaleString("en-US")}</strong></div>
              <div>Số trạng thái song song tối đa: <strong class="mono">${nfaRes.maxActive} / ${2 * n + 1}</strong> · <span class="mono" style="color:var(--brand);">${helpers.fmtNum(nfaMs, 2)} ms</span></div>
              <div>Kết quả: <span class="mono">${nfaRes.matched ? "KHỚP (1 lượt đọc)" : "KHÔNG KHỚP"}</span></div>
            </div>
          `;

          const logBt = Math.log10(Math.max(1, btRes.attempts));
          const logNfa = Math.log10(Math.max(1, nfaRes.transitions));
          const maxLog = Math.max(logBt, logNfa, 1);
          const pctBt = Math.min(100, (logBt / maxLog) * 100);
          const pctNfa = Math.max(4, Math.min(100, (logNfa / maxLog) * 100));

          barsEl.innerHTML = `
            <div class="bar-row">
              <span class="mono">Backtracking (log)</span>
              <div class="bar-track"><div class="bar-fill" style="width:${pctBt}%;background:var(--danger);"></div></div>
              <span class="mono">${btRes.attempts > 999999 ? (btRes.attempts / 1e6).toFixed(2) + "M" : btRes.attempts}</span>
            </div>
            <div class="bar-row">
              <span class="mono">Thompson NFA</span>
              <div class="bar-track"><div class="bar-fill" style="width:${pctNfa}%;background:var(--brand);"></div></div>
              <span class="mono">${nfaRes.transitions}</span>
            </div>
          `;

          logEl.textContent =
            `Mẫu: "${"a?".repeat(Math.min(n, 6))}${n > 6 ? `...(x${n})` : ""} ${"a".repeat(Math.min(n, 6))}${n > 6 ? `...(x${n})` : ""}"\n` +
            `Chuỗi: "${inputStr.length > 22 ? inputStr.slice(0, 20) + "..." : inputStr}" (dài ${inputStr.length})\n` +
            `Tỷ lệ chênh lệch phép tính: Backtracking nhiều gấp ${Math.round(btRes.attempts / Math.max(1, nfaRes.transitions)).toLocaleString("en-US")}x so với Thompson NFA!`;
        }

        slider.addEventListener("input", update);
        matchBtn.addEventListener("click", () => {
          failMode = false;
          update();
        });
        failBtn.addEventListener("click", () => {
          failMode = true;
          update();
        });

        update();
      }
    },

    {
      id: "step-3",
      num: 3,
      title: "Greedy (<.*>) vs Lazy (<.*?>) — Vùng khớp & Backtracking",
      problem:
        "Khi muốn trích các thẻ HTML từ chuỗi '<b>hello</b> <i>world</i>', biểu thức '<.*>' lại ăn trọn cả chuỗi từ '<b>' đầu đến '</i>' cuối thay vì tách từng thẻ. Tại sao chỉ thêm một dấu '?' (<.*?>) lại sửa được hoàn toàn?",
      theory: {
        summary: "Greedy ưu tiên nhánh lặp '+' (ăn tối đa rồi lùi); Lazy ưu tiên nhánh thoát '?' (dừng sớm rồi tiến)",
        formula: "Greedy (.*): thử tiêu thụ ký tự TRƯỚC khi kiểm tra '>'   |   Lazy (.*?): kiểm tra '>' TRƯỚC khi tiêu thụ tiếp",
        cards: [
          {
            label: "Greedy <.*>",
            desc: "Sau khi khớp '<', dấu .* nuốt thẳng đến cuối chuỗi (EOF), rồi quay lui (backtrack) từng ký tự ngược về trái cho tới dấu '>' cuối cùng."
          },
          {
            label: "Lazy <.*?>",
            desc: "Sau khi khớp '<', dấu .*? thử khớp 0 ký tự ngay lập tức; nếu ký tự kế không phải '>', mới tiến thêm 1 bước về phải và dừng ở '>' gần nhất."
          }
        ],
        steps: [
          "Đọc ký tự '<' mở đầu tại vị trí start.",
          "Chế độ Greedy: con trỏ phóng thẳng tới index = text.length (hết chuỗi), thử '>', thất bại rồi lùi từng bước i-- tới dấu '>' cuối.",
          "Chế độ Lazy: con trỏ đứng tại start + 1, thử '>' ngay lập tức; nếu chưa phải '>', mới tăng i++ tới dấu '>' đầu tiên.",
          "Lặp lại tìm tất cả vùng khớp (Global match) từ phần chuỗi còn lại để so sánh số vùng khớp và tổng bước đi."
        ]
      },
      points: [
        "Greedy không 'thông minh' tìm dấu '>' xa nhất; nó chỉ nuốt hết mọi thứ rồi lùi lại cho đến khi khớp được phần còn lại của mẫu.",
        "Lazy đảo thứ tự rẽ nhánh: luôn thử kết thúc sớm trước, nên chỉ tiến lên khi buộc phải tiến.",
        "Để khớp thẻ nhanh và không cần quay lui ở mọi engine, cách tối ưu hơn cả Lazy là phủ định lớp ký tự: <[^>]*>."
      ],
      quiz: {
        q: "Với chuỗi '<b>hi</b> <i>ok</i>', mẫu Greedy '<.*>' sẽ tạo ra bao nhiêu kết quả khớp và bước quay lui diễn ra theo hướng nào?",
        options: [
          "2 kết quả ('<b>hi</b>' và '<i>ok</i>'), quay lui từ trái sang phải.",
          "1 kết quả duy nhất phủ toàn chuỗi '<b>hi</b> <i>ok</i>', sau khi .* chạy tới cuối chuỗi rồi quay lui từ phải sang trái.",
          "4 kết quả tương ứng 4 thẻ HTML riêng lẻ."
        ],
        answer: 1,
        explain:
          "'.*' ăn tất cả ký tự (kể cả '>', '<', khoảng trắng) tới tận cuối chuỗi, rồi quay lui 1 bước về trái gặp dấu '>' cuối cùng của '</i>' và dừng ngay tại đó."
      },
      mount(box, helpers) {
        const PRESETS = [
          "<b>hello</b> <i>world</i>",
          '<div class="a">hi</div><p>ok</p>',
          "<span>one</span> text <span>two</span>"
        ];

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Greedy vs Lazy Quantifier Tracer</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-role="mode-greedy" aria-pressed="true">Greedy: &lt;.*&gt;</button>
              <button type="button" class="btn-chip" data-role="mode-lazy" aria-pressed="false">Lazy: &lt;.*?&gt;</button>
            </div>
          </div>
          <div class="lab-controls">
            <input type="text" class="lab-input mono" data-role="html-input" value="${helpers.escHtml(PRESETS[0])}" aria-label="Chuỗi HTML đầu vào" style="flex:1 1 260px;">
            <button type="button" class="btn-primary" data-role="step-prev">← Bước trước</button>
            <button type="button" class="btn-primary" data-role="step-next">Bước tiếp →</button>
            <button type="button" data-role="step-all">Xem hết</button>
          </div>
          <div class="word-chips" data-role="presets"></div>
          <div class="calc-wrap">
            <div class="calc-head">
              <strong>Chuỗi &amp; Vùng khớp (Match Spans)</strong>
              <span class="badge badge-blue mono" data-role="step-badge">Bước 0</span>
            </div>
            <div data-role="span-view" style="padding:0.75rem;display:flex;flex-wrap:wrap;gap:0.2rem;align-items:center;"></div>
            <div class="blend-box" data-role="match-summary"></div>
          </div>
          <div class="log-box" data-role="trace-log"></div>
        `;

        const greedyBtn = box.querySelector('[data-role="mode-greedy"]');
        const lazyBtn = box.querySelector('[data-role="mode-lazy"]');
        const inputEl = box.querySelector('[data-role="html-input"]');
        const presetsEl = box.querySelector('[data-role="presets"]');
        const prevBtn = box.querySelector('[data-role="step-prev"]');
        const nextBtn = box.querySelector('[data-role="step-next"]');
        const allBtn = box.querySelector('[data-role="step-all"]');
        const stepBadge = box.querySelector('[data-role="step-badge"]');
        const spanView = box.querySelector('[data-role="span-view"]');
        const matchSummary = box.querySelector('[data-role="match-summary"]');
        const traceLog = box.querySelector('[data-role="trace-log"]');

        const state = { lazy: false, step: Infinity };

        for (const p of PRESETS) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "btn-chip mono";
          b.textContent = p;
          b.addEventListener("click", () => {
            inputEl.value = p;
            state.step = Infinity;
            render();
          });
          presetsEl.appendChild(b);
        }

        function simulateMatcher(text, isLazy) {
          const matches = [];
          const steps = [];
          let pos = 0;

          while (pos < text.length) {
            const openIdx = text.indexOf("<", pos);
            if (openIdx === -1) break;
            steps.push({
              cursor: openIdx,
              start: openIdx,
              kind: "open",
              msg: `Tìm thấy '<' tại index ${openIdx}.`
            });

            if (!isLazy) {
              // Greedy: .* jumps to text.length, then backtracks left until '>'
              let cur = text.length;
              steps.push({
                cursor: cur,
                start: openIdx,
                kind: "eat",
                msg: `Greedy '.*' nuốt hết tới cuối chuỗi (index ${cur}).`
              });
              let found = -1;
              while (cur > openIdx + 1) {
                cur -= 1;
                if (text[cur] === ">") {
                  found = cur;
                  steps.push({
                    cursor: cur,
                    start: openIdx,
                    kind: "hit",
                    msg: `Backtrack lùi về index ${cur}: gặp '>' -> KHỚP [${openIdx}..${cur}]!`
                  });
                  break;
                } else {
                  steps.push({
                    cursor: cur,
                    start: openIdx,
                    kind: "backtrack",
                    msg: `Backtrack lùi về index ${cur} ('${text[cur]}' != '>').`
                  });
                }
              }
              if (found !== -1) {
                matches.push({ start: openIdx, end: found + 1, text: text.slice(openIdx, found + 1) });
                pos = found + 1;
              } else {
                steps.push({
                  cursor: openIdx,
                  start: openIdx,
                  kind: "fail",
                  msg: `Không tìm thấy '>' sau index ${openIdx}, trượt tiếp.`
                });
                pos = openIdx + 1;
              }
            } else {
              // Lazy: .*? advances forward from openIdx + 1 checking '>' at each step
              let cur = openIdx + 1;
              let found = -1;
              while (cur < text.length) {
                if (text[cur] === ">") {
                  found = cur;
                  steps.push({
                    cursor: cur,
                    start: openIdx,
                    kind: "hit",
                    msg: `Lazy dừng sớm tại index ${cur}: gặp '>' -> KHỚP [${openIdx}..${cur}]!`
                  });
                  break;
                } else {
                  steps.push({
                    cursor: cur,
                    start: openIdx,
                    kind: "forward",
                    msg: `Lazy thử '>' tại index ${cur} ('${text[cur]}' != '>'), tiến +1.`
                  });
                }
                cur += 1;
              }
              if (found !== -1) {
                matches.push({ start: openIdx, end: found + 1, text: text.slice(openIdx, found + 1) });
                pos = found + 1;
              } else {
                steps.push({
                  cursor: openIdx,
                  start: openIdx,
                  kind: "fail",
                  msg: `Hết chuỗi mà không gặp '>' sau index ${openIdx}.`
                });
                pos = openIdx + 1;
              }
            }
          }

          const backtrackCount = steps.filter((s) => s.kind === "backtrack").length;
          const forwardCount = steps.filter((s) => s.kind === "forward").length;
          return { matches, steps, backtrackCount, forwardCount };
        }

        function render() {
          const text = inputEl.value;
          greedyBtn.setAttribute("aria-pressed", String(!state.lazy));
          lazyBtn.setAttribute("aria-pressed", String(state.lazy));

          for (const b of presetsEl.querySelectorAll(".btn-chip")) {
            b.setAttribute("aria-pressed", String(b.textContent === text));
          }

          const sim = simulateMatcher(text, state.lazy);
          const totalSteps = sim.steps.length;
          if (totalSteps === 0) {
            state.step = 0;
          } else {
            if (state.step > totalSteps) state.step = totalSteps;
            if (state.step < 1) state.step = 1;
          }

          prevBtn.disabled = state.step <= 1;
          nextBtn.disabled = state.step >= totalSteps;

          const curStepObj = totalSteps > 0 ? sim.steps[state.step - 1] : null;
          const showAllMatches = state.step === totalSteps;
          stepBadge.textContent = totalSteps > 0 ? `Bước ${state.step} / ${totalSteps}` : "0 bước";

          // Character cells
          spanView.innerHTML = "";
          if (!text.length) {
            spanView.innerHTML = `<span style="color:var(--muted);font-size:0.84rem;">Chuỗi rỗng.</span>`;
          } else {
            for (let i = 0; i <= text.length; i++) {
              const isEof = i === text.length;
              const isCursor = curStepObj && curStepObj.cursor === i;
              let matchIdx = -1;
              if (!isEof) {
                for (let m = 0; m < sim.matches.length; m++) {
                  const sp = sim.matches[m];
                  const visibleByStep =
                    showAllMatches || (curStepObj && curStepObj.start >= sp.start && (curStepObj.kind === "hit" ? curStepObj.start === sp.start : curStepObj.start > sp.start));
                  if (visibleByStep && i >= sp.start && i < sp.end) {
                    matchIdx = m;
                    break;
                  }
                }
              }

              const cell = document.createElement("div");
              cell.className = "mono";
              const bg = isCursor
                ? "var(--warn-soft)"
                : matchIdx !== -1
                  ? matchIdx % 2 === 0
                    ? "var(--brand-soft)"
                    : "var(--blue-soft)"
                  : "var(--surface-alt)";
              const border = isCursor
                ? "var(--warn)"
                : matchIdx !== -1
                  ? matchIdx % 2 === 0
                    ? "var(--brand)"
                    : "var(--blue)"
                  : "var(--border)";
              cell.style.cssText = `min-width:26px;padding:0.2rem 0.28rem;border-radius:6px;border:1.5px solid ${border};background:${bg};text-align:center;line-height:1.15;`;
              cell.innerHTML = `<div style="font-size:0.84rem;font-weight:700;">${isEof ? "EOF" : text[i] === " " ? "␣" : helpers.escHtml(text[i])}</div><div style="font-size:0.65rem;color:var(--muted);">${i}</div>`;
              spanView.appendChild(cell);
            }
          }

          const spanBadges = sim.matches
            .map(
              (m, idx) =>
                `<span class="badge ${idx % 2 === 0 ? "badge-brand" : "badge-blue"} mono">[${m.start}..${m.end - 1}] ${helpers.escHtml(m.text)}</span>`
            )
            .join(" ");

          matchSummary.innerHTML = `
            <div><strong>Số vùng khớp:</strong> <span class="mono">${sim.matches.length}</span> ${spanBadges || '<span style="color:var(--muted);">(Không khớp)</span>'}</div>
            <div><strong>Chi phí quay lui / tiến bước:</strong> <span class="mono">${
              state.lazy
                ? `${sim.forwardCount} bước tiến tới (0 backtrack lùi từ cuối)`
                : `${sim.backtrackCount} bước Backtrack lùi từ cuối chuỗi`
            }</span></div>
          `;

          const visibleLogs = sim.steps
            .slice(0, state.step)
            .map((s, idx) => (idx === state.step - 1 ? `▶ [${idx + 1}] ${s.msg}` : `  [${idx + 1}] ${s.msg}`));
          traceLog.textContent = visibleLogs.length
            ? visibleLogs.slice(-12).join("\n")
            : "Không tìm thấy ký tự '<' mở đầu.";
        }

        greedyBtn.addEventListener("click", () => {
          state.lazy = false;
          state.step = Infinity;
          render();
        });
        lazyBtn.addEventListener("click", () => {
          state.lazy = true;
          state.step = Infinity;
          render();
        });
        inputEl.addEventListener("input", () => {
          state.step = Infinity;
          render();
        });
        prevBtn.addEventListener("click", () => {
          state.step = Math.max(1, state.step - 1);
          render();
        });
        nextBtn.addEventListener("click", () => {
          state.step += 1;
          render();
        });
        allBtn.addEventListener("click", () => {
          state.step = Infinity;
          render();
        });

        render();
      }
    }
  ]
};
