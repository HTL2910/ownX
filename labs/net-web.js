window.BYOX_LABS = window.BYOX_LABS || {};

// ============================================================================
// 1. NETWORK STACK
// ============================================================================
window.BYOX_LABS["network-stack"] = {
  summary: "Dữ liệu ứng dụng được bọc header qua từng tầng L4→L3→L2 và cắt theo MSS (1460B) để vừa MTU 1500B, thiết lập phiên qua TCP 3-Way Handshake có RTO bù rớt gói, rồi tự điều chỉnh cửa sổ tắc nghẽn cwnd theo hình răng cưa.",
  chapters: [
    {
      id: "step-1",
      num: 1,
      title: "Đóng gói L4→L3→L2 & Phân mảnh MTU — Từ Payload thành Frame",
      problem: "Mạng Ethernet giới hạn khung truyền tối đa MTU = 1500 byte; nếu đẩy thẳng 3000 byte dữ liệu xuống mà không tính header TCP/IP, gói tin sẽ bị cắt hoặc loại bỏ.",
      theory: {
        summary: "Mỗi tầng thêm phần tiêu đề (header) riêng, làm giảm dung lượng payload thực tế trên một gói.",
        formula: "MSS = MTU - IP_hdr(20B) - TCP_hdr(20B) = 1460B  |  Segments = ceil(Payload / MSS)",
        cards: [
          { label: "Ethernet (L2)", desc: "Thêm 14B header (MAC đích/nguồn + EtherType) bao ngoài gói IP." },
          { label: "IPv4 + TCP (L3+L4)", desc: "Mỗi tầng tối thiểu 20B (tổng 40B) cho IP, Port, SEQ/ACK." },
          { label: "MTU & MSS", desc: "MTU = 1500B là trần L3; trừ 40B IP+TCP còn MSS = 1460B dữ liệu thuần." }
        ],
        steps: [
          "Chia luồng byte ứng dụng thành từng đoạn tối đa MSS = 1460 byte.",
          "Bọc TCP Header (20B) rồi IPv4 Header (20B) để tạo IP Packet <= 1500B.",
          "Bọc tiếp Ethernet Header (14B) thành Frame truyền trên dây; tính tỷ lệ Overhead = (Tổng dây - Payload) / Tổng dây."
        ]
      },
      points: [
        "TCP tự cắt theo MSS (1460B) ở tầng L4 để tránh IP Fragmentation tốn kém ở tầng L3.",
        "Payload nhỏ (64B) chịu tỷ lệ overhead rất cao (54B / 118B ≈ 45.8%) vì header cố định.",
        "Payload > 1460B tự động tách thành nhiều TCP Segment độc lập, mỗi segment gánh đủ 54B header."
      ],
      quiz: {
        q: "Với MTU = 1500B, IPv4 = 20B, TCP = 20B và Ethernet Header = 14B, gửi Payload 2000B cần bao nhiêu TCP Segment?",
        options: [
          "1 segment vì 2000B chưa vượt quá 2 lần MTU",
          "2 segments (1460B + 540B), tổng header L2+L3+L4 là 2 × 54B = 108B",
          "2 segments (1500B + 500B) không cần trừ header"
        ],
        answer: 1,
        explain: "MSS = 1500 - 20 - 20 = 1460B. Do đó 2000B tách thành segment 1 (1460B) và segment 2 (540B), mỗi segment đều bọc đủ 54B header."
      },
      mount(box, helpers) {
        const ETH = 14, IP = 20, TCP = 20, MTU = 1500, MSS = MTU - IP - TCP;
        let payload = 1800;

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Encapsulation &amp; TCP Segmentation (MTU = 1500B)</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-p="64">64 B</button>
              <button type="button" class="btn-chip" data-p="1460">1460 B (1 MSS)</button>
              <button type="button" class="btn-chip" data-p="2920">2920 B (2 MSS)</button>
            </div>
          </div>
          <div class="slider-row">
            <label for="ns-s1-range">Payload ứng dụng</label>
            <input id="ns-s1-range" type="range" min="64" max="3200" step="1" value="${payload}">
            <span class="mono" data-val>${payload} B</span>
          </div>
          <div class="lab-controls" data-stats></div>
          <div data-segments style="display:flex;flex-direction:column;gap:0.55rem;"></div>
          <div class="log-box" data-summary></div>
        `;

        const range = box.querySelector("#ns-s1-range");
        const valEl = box.querySelector("[data-val]");
        const statsEl = box.querySelector("[data-stats]");
        const segsEl = box.querySelector("[data-segments]");
        const sumEl = box.querySelector("[data-summary]");
        const presets = box.querySelectorAll("[data-p]");

        function render() {
          valEl.textContent = `${payload} B`;
          presets.forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.p) === payload ? "true" : "false"));

          const segCount = Math.ceil(payload / MSS);
          const totalHeader = segCount * (ETH + IP + TCP);
          const totalWire = payload + totalHeader;
          const overheadPct = ((totalHeader / totalWire) * 100);

          statsEl.innerHTML = `
            <span class="badge badge-blue mono">MSS = ${MSS} B</span>
            <span class="badge badge-brand mono">Segments = ${segCount}</span>
            <span class="badge mono">Tổng Header = ${totalHeader} B</span>
            <span class="badge ${overheadPct > 25 ? "badge-warn" : "badge-brand"} mono">Overhead = ${helpers.fmtNum(overheadPct, 1)}%</span>
          `;

          const segRows = [];
          let rem = payload;
          for (let i = 1; i <= segCount; i++) {
            const chunk = Math.min(MSS, rem);
            rem -= chunk;
            const frameTotal = ETH + IP + TCP + chunk;
            const ipTotal = IP + TCP + chunk;
            const wEth = (ETH / frameTotal) * 100;
            const wIp = (IP / frameTotal) * 100;
            const wTcp = (TCP / frameTotal) * 100;
            const wPay = (chunk / frameTotal) * 100;
            segRows.push(`
              <div style="display:flex;flex-direction:column;gap:0.22rem;">
                <div style="display:flex;justify-content:space-between;font-size:0.78rem;">
                  <strong class="mono">Frame #${i}</strong>
                  <span class="mono" style="color:var(--muted);">IP Packet: ${ipTotal}B / ${MTU}B MTU · Wire: ${frameTotal}B</span>
                </div>
                <div class="mem-bar">
                  <div class="mem-seg" style="width:${wEth.toFixed(2)}%;min-width:52px;background:var(--warn-soft);color:var(--warn);" title="Ethernet L2: 14B">Eth 14B</div>
                  <div class="mem-seg" style="width:${wIp.toFixed(2)}%;min-width:52px;background:var(--blue-soft);color:var(--blue);" title="IPv4 L3: 20B">IP 20B</div>
                  <div class="mem-seg" style="width:${wTcp.toFixed(2)}%;min-width:58px;background:var(--danger-soft);color:var(--danger);" title="TCP L4: 20B">TCP 20B</div>
                  <div class="mem-seg" style="width:${wPay.toFixed(2)}%;flex:1;background:var(--brand-soft);color:var(--brand);font-weight:700;">Payload ${chunk}B</div>
                </div>
              </div>
            `);
          }
          segsEl.innerHTML = segRows.join("");

          sumEl.textContent =
            `Payload: ${payload} B  →  Cắt thành ${segCount} TCP segment (MSS=${MSS} B)\n` +
            `Mỗi frame = [Eth ${ETH}B] + [IP ${IP}B] + [TCP ${TCP}B] + [Payload]\n` +
            `Tổng dung lượng trên dây = ${totalWire} B (${totalHeader} B header, hiệu suất payload ${helpers.fmtNum(100 - overheadPct, 1)}%)`;
        }

        range.addEventListener("input", () => {
          payload = Number(range.value);
          render();
        });
        presets.forEach((b) => {
          b.addEventListener("click", () => {
            payload = Number(b.dataset.p);
            range.value = String(payload);
            render();
          });
        });

        render();
      }
    },
    {
      id: "step-2",
      num: 2,
      title: "TCP 3-Way Handshake & Rớt gói — Đồng bộ SEQ/ACK và RTO",
      problem: "Hai máy lạ trên Internet không tự biết số thứ tự byte ban đầu của nhau và gói tin có thể mất giữa đường; làm sao mở kết nối tin cậy?",
      theory: {
        summary: "Client và Server trao đổi 3 gói SYN, SYN-ACK, ACK để đồng bộ ISN (Initial Sequence Number) và bật bộ đếm Retransmission Timeout (RTO).",
        formula: "SYN(seq=x) → SYN-ACK(seq=y, ack=x+1) → ACK(seq=x+1, ack=y+1) | RTO_next = 2 × RTO",
        cards: [
          { label: "Cờ SYN", desc: "Chiếm 1 số sequence ảo nên bên nhận phải trả ack = seq + 1." },
          { label: "SEQ & ACK", desc: "SEQ là byte đầu của gói gửi; ACK là byte tiếp theo đang mong nhận." },
          { label: "RTO Backoff", desc: "Nếu mất gói và hết giờ RTO, bên gửi phát lại gói cũ và nhân đôi thời gian chờ." }
        ],
        steps: [
          "Bước 1: Client gửi SYN (SEQ=1000), chuyển trạng thái SYN_SENT và bật đồng hồ RTO = 1.0s.",
          "Bước 2: Server nhận SYN, gửi SYN-ACK (SEQ=5000, ACK=1001). Nếu gói này rớt, Client hết RTO và gửi lại SYN.",
          "Bước 3: Client nhận SYN-ACK, gửi ACK (SEQ=1001, ACK=5001) → Kết nối ESTABLISHED."
        ]
      },
      points: [
        "Cờ SYN và FIN tuy không mang byte dữ liệu nhưng vẫn tiêu tốn 1 giá trị Sequence Number.",
        "Mất gói SYN-ACK khiến Client không nhận được ACK=1001, hết RTO phải gửi lại SYN (Exponential Backoff).",
        "Chỉ sau bước 3 (ACK), cả hai phía mới thống nhất xong cặp SEQ/ACK và sẵn sàng truyền dữ liệu."
      ],
      quiz: {
        q: "Client gửi SYN với SEQ=1000, Server chọn ISN=5000. Gói SYN-ACK từ Server sẽ mang cặp số nào?",
        options: [
          "SEQ=1001, ACK=5000",
          "SEQ=5000, ACK=1001",
          "SEQ=1000, ACK=5001"
        ],
        answer: 1,
        explain: "Server dùng số SEQ riêng của mình (5000) và xác nhận đã nhận SYN của Client bằng ACK = 1000 + 1 = 1001."
      },
      mount(box) {
        const CLIENT_ISN = 1000;
        const SERVER_ISN = 5000;
        let phase = 0; // 0: CLOSED, 1: SYN sent, 2: SYN-ACK received, 3: ESTABLISHED
        let lossPending = false;
        let rtoMs = 1000;
        let retries = 0;
        let events = [];

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">TCP 3-Way Handshake &amp; RTO Timeline</span>
            <div class="lab-controls">
              <button type="button" class="btn-primary" data-act="step">1. Gửi SYN →</button>
              <button type="button" class="btn-danger" data-act="drop">Rớt gói #2!</button>
              <button type="button" data-act="reset">Reset</button>
            </div>
          </div>
          <div class="lab-controls" data-badges></div>
          <div class="svg-panel" data-svg-wrap></div>
          <div class="log-box" data-log></div>
        `;

        const stepBtn = box.querySelector('[data-act="step"]');
        const dropBtn = box.querySelector('[data-act="drop"]');
        const resetBtn = box.querySelector('[data-act="reset"]');
        const badgesEl = box.querySelector("[data-badges]");
        const svgWrap = box.querySelector("[data-svg-wrap]");
        const logEl = box.querySelector("[data-log]");

        function reset() {
          phase = 0;
          lossPending = false;
          rtoMs = 1000;
          retries = 0;
          events = [];
          render();
        }

        function doStep() {
          if (phase === 0) {
            events.push({ dir: "right", label: `SYN  seq=${CLIENT_ISN}`, lost: false });
            phase = 1;
          } else if (phase === 1) {
            if (lossPending) {
              events.push({ dir: "left", label: `SYN-ACK  seq=${SERVER_ISN}, ack=${CLIENT_ISN + 1}`, lost: true });
              lossPending = false;
              retries += 1;
              events.push({ dir: "rto", label: `⏱ RTO hết hạn (${rtoMs}ms) → Client gửi lại SYN seq=${CLIENT_ISN}`, lost: false });
              rtoMs *= 2;
              events.push({ dir: "right", label: `SYN (retry #${retries})  seq=${CLIENT_ISN}`, lost: false });
            } else {
              events.push({ dir: "left", label: `SYN-ACK  seq=${SERVER_ISN}, ack=${CLIENT_ISN + 1}`, lost: false });
              phase = 2;
            }
          } else if (phase === 2) {
            events.push({ dir: "right", label: `ACK  seq=${CLIENT_ISN + 1}, ack=${SERVER_ISN + 1}`, lost: false });
            phase = 3;
          }
          render();
        }

        function render() {
          const clientState = phase === 0 ? "CLOSED" : phase === 1 ? "SYN_SENT" : "ESTABLISHED";
          const serverState = phase === 0 ? "LISTEN" : phase === 1 ? (retries > 0 && !events[events.length - 1]?.lost ? "SYN_RCVD" : "LISTEN/RCVD") : phase === 2 ? "SYN_RCVD" : "ESTABLISHED";
          const cSeq = phase >= 2 ? CLIENT_ISN + 1 : CLIENT_ISN;
          const sSeq = phase >= 2 ? SERVER_ISN + 1 : SERVER_ISN;

          stepBtn.disabled = phase === 3;
          if (phase === 0) stepBtn.textContent = "1. Gửi SYN →";
          else if (phase === 1) stepBtn.textContent = "2. Trả SYN-ACK ←";
          else if (phase === 2) stepBtn.textContent = "3. Gửi ACK →";
          else stepBtn.textContent = "✓ ESTABLISHED";

          dropBtn.disabled = phase >= 2 || lossPending;

          badgesEl.innerHTML = `
            <span class="badge ${clientState === "ESTABLISHED" ? "badge-brand" : "badge-blue"} mono">Client: ${clientState} (SEQ=${cSeq})</span>
            <span class="badge ${serverState === "ESTABLISHED" ? "badge-brand" : "badge-blue"} mono">Server: ${serverState} (SEQ=${sSeq})</span>
            <span class="badge ${retries > 0 ? "badge-warn" : ""} mono">RTO=${rtoMs}ms · Retries=${retries}</span>
          `;

          const rowH = 44;
          const h = Math.max(170, 68 + events.length * rowH + 24);
          const xL = 120, xR = 480;

          const linesSvg = events.map((ev, idx) => {
            const y = 70 + idx * rowH;
            if (ev.dir === "rto") {
              return `
                <rect x="${xL - 85}" y="${y - 14}" width="450" height="24" rx="6" fill="var(--warn-soft)" stroke="var(--warn)" stroke-width="1"/>
                <text x="300" y="${y + 2}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--warn)" font-family="ui-monospace, monospace">${ev.label}</text>
              `;
            }
            const isRight = ev.dir === "right";
            const x1 = isRight ? xL : xR;
            const x2 = ev.lost ? 300 : (isRight ? xR : xL);
            const color = ev.lost ? "var(--danger)" : (isRight ? "var(--blue)" : "var(--brand)");
            const dash = ev.lost ? 'stroke-dasharray="5 4"' : "";
            const arrowPts = ev.lost
              ? ""
              : (isRight
                ? `${x2 - 8},${y + 10} ${x2},${y + 15} ${x2 - 8},${y + 20}`
                : `${x2 + 8},${y + 10} ${x2},${y + 15} ${x2 + 8},${y + 20}`);
            const lostMark = ev.lost
              ? `<text x="300" y="${y + 19}" text-anchor="middle" font-size="14" font-weight="800" fill="var(--danger)">✕ LOST</text>`
              : `<polyline points="${arrowPts}" fill="none" stroke="${color}" stroke-width="2.2"/>`;
            return `
              <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y + 15}" stroke="${color}" stroke-width="2.2" ${dash}/>
              ${lostMark}
              <text x="300" y="${y - 4}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${color}" font-family="ui-monospace, monospace">${ev.label}</text>
            `;
          }).join("");

          svgWrap.innerHTML = `
            <svg viewBox="0 0 600 ${h}" width="600" height="${h}" role="img" aria-label="TCP 3-Way Handshake">
              <rect x="45" y="12" width="150" height="34" rx="8" fill="var(--surface-alt)" stroke="var(--border)"/>
              <text x="120" y="34" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">Client (ISN=${CLIENT_ISN})</text>
              <rect x="405" y="12" width="150" height="34" rx="8" fill="var(--surface-alt)" stroke="var(--border)"/>
              <text x="480" y="34" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">Server (ISN=${SERVER_ISN})</text>
              <line x1="${xL}" y1="46" x2="${xL}" y2="${h - 14}" stroke="var(--border)" stroke-width="2" stroke-dasharray="4 4"/>
              <line x1="${xR}" y1="46" x2="${xR}" y2="${h - 14}" stroke="var(--border)" stroke-width="2" stroke-dasharray="4 4"/>
              ${linesSvg}
            </svg>
          `;

          if (events.length === 0) {
            logEl.textContent = "Nhấn '1. Gửi SYN →' để bắt đầu bắt tay 3 bước, hoặc bấm 'Rớt gói #2!' trước bước 2 để quan sát RTO.";
          } else {
            logEl.textContent = events.map((e, i) => `[#${i + 1}] ${e.label}${e.lost ? " [MẤT GÓI]" : ""}`).join("\n");
          }
        }

        stepBtn.addEventListener("click", doStep);
        dropBtn.addEventListener("click", () => {
          lossPending = true;
          if (phase === 1) doStep();
          else render();
        });
        resetBtn.addEventListener("click", reset);
        render();
      }
    },
    {
      id: "step-3",
      num: 3,
      title: "Kiểm soát tắc nghẽn TCP (cwnd) — Slow Start & Đồ thị Răng cưa",
      problem: "Client không biết trước băng thông đường truyền hay số người dùng chung router; gửi quá nhanh sẽ gây tràn bộ đệm và rớt gói hàng loạt.",
      theory: {
        summary: "TCP thăm dò băng thông bằng hai pha: tăng lũy thừa (Slow Start) đến ngưỡng ssthresh, rồi tăng tuyến tính (Congestion Avoidance) cho đến khi rớt gói.",
        formula: "Slow Start: cwnd *= 2 (khi cwnd < ssthresh) | Avoidance: cwnd += 1 | Loss: ssthresh = max(2, cwnd/2)",
        cards: [
          { label: "Slow Start", desc: "Mỗi RTT nhân đôi cwnd (1 → 2 → 4 → 8) để nhanh chóng tìm điểm bão hòa." },
          { label: "Congestion Avoidance", desc: "Qua ngưỡng ssthresh, chỉ cộng thêm +1 MSS mỗi RTT để dò dẫm an toàn." },
          { label: "AIMD Sawtooth", desc: "Khi rớt gói, giảm mạnh một nửa (Multiplicative Decrease) tạo hình răng cưa kinh điển." }
        ],
        steps: [
          "Khởi tạo cwnd = 1 MSS, ngưỡng ssthresh = 16 MSS.",
          "Khi cwnd < ssthresh: mỗi RTT tăng gấp đôi cwnd = min(cwnd × 2, ssthresh); khi cwnd >= ssthresh: tăng +1 MSS mỗi RTT.",
          "Khi có sự kiện Loss (3 Duplicate ACKs kiểu Reno): gán ssthresh = max(2, floor(cwnd / 2)) và hạ cwnd = ssthresh."
        ]
      },
      points: [
        "Slow Start thực chất tăng theo hàm mũ (×2 mỗi RTT) chứ không hề chậm, nhưng chỉ chạy dưới ngưỡng ssthresh.",
        "Additive Increase / Multiplicative Decrease (AIMD) giúp nhiều luồng TCP chia sẻ băng thông công bằng theo thời gian.",
        "Ngưỡng ssthresh ghi nhớ nửa công suất trước lúc nghẽn để lần hồi phục sau không tăng quá đà."
      ],
      quiz: {
        q: "Nếu cwnd đang ở mức 24 MSS (pha Congestion Avoidance) và xảy ra rớt gói (TCP Reno), giá trị ssthresh mới là bao nhiêu?",
        options: [
          "ssthresh = 23 MSS",
          "ssthresh = 12 MSS",
          "ssthresh = 1 MSS"
        ],
        answer: 1,
        explain: "Khi xảy ra mất gói, ssthresh được cập nhật bằng một nửa cửa sổ tắc nghẽn tại thời điểm nghẽn: 24 / 2 = 12 MSS."
      },
      mount(box, helpers) {
        let cwnd = 1;
        let ssthresh = 16;
        let rtt = 0;
        let history = [{ rtt: 0, cwnd: 1, ssthresh: 16, event: "Init" }];

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">TCP Congestion Window (cwnd) Sawtooth</span>
            <div class="lab-controls">
              <button type="button" class="btn-primary" data-act="step">+1 RTT</button>
              <button type="button" data-act="step5">+5 RTT</button>
              <button type="button" class="btn-danger" data-act="loss">Gây rớt gói (Loss!)</button>
              <button type="button" data-act="reset">Reset</button>
            </div>
          </div>
          <div class="lab-controls" data-stats></div>
          <div class="svg-panel">
            <canvas width="640" height="250" data-canvas></canvas>
          </div>
          <div class="log-box" data-log></div>
        `;

        const canvas = box.querySelector("[data-canvas]");
        const ctx = canvas.getContext("2d");
        const statsEl = box.querySelector("[data-stats]");
        const logEl = box.querySelector("[data-log]");

        function advanceOneRtt() {
          rtt += 1;
          let phase;
          if (cwnd < ssthresh) {
            cwnd = Math.min(cwnd * 2, ssthresh);
            phase = "Slow Start (×2)";
          } else {
            cwnd = Math.min(40, cwnd + 1);
            phase = "Congestion Avoidance (+1)";
          }
          history.push({ rtt, cwnd, ssthresh, event: phase });
        }

        function triggerLoss() {
          rtt += 1;
          ssthresh = Math.max(2, Math.floor(cwnd / 2));
          cwnd = ssthresh;
          history.push({ rtt, cwnd, ssthresh, event: "LOSS! Halve cwnd" });
        }

        function reset() {
          cwnd = 1;
          ssthresh = 16;
          rtt = 0;
          history = [{ rtt: 0, cwnd: 1, ssthresh: 16, event: "Init" }];
          draw();
        }

        function draw() {
          const dark = helpers.isDark();
          const bg = dark ? "#131b24" : "#ffffff";
          const grid = dark ? "#263445" : "#e2e8f0";
          const text = dark ? "#e6edf3" : "#0f172a";
          const muted = dark ? "#94a3b8" : "#475569";
          const brand = dark ? "#34d399" : "#047857";
          const warn = dark ? "#fbbf24" : "#b45309";
          const danger = dark ? "#f87171" : "#b91c1c";

          const phaseLabel = cwnd < ssthresh ? "Slow Start (×2)" : "Congestion Avoidance (+1)";
          statsEl.innerHTML = `
            <span class="badge badge-blue mono">RTT = ${rtt}</span>
            <span class="badge badge-brand mono">cwnd = ${cwnd} MSS</span>
            <span class="badge badge-warn mono">ssthresh = ${ssthresh} MSS</span>
            <span class="badge mono">${phaseLabel}</span>
          `;

          const W = canvas.width, H = canvas.height;
          const pad = { l: 44, r: 20, t: 18, b: 30 };
          const plotW = W - pad.l - pad.r;
          const plotH = H - pad.t - pad.b;
          const maxRtt = Math.max(14, history[history.length - 1].rtt);
          const maxY = Math.max(24, ...history.map((h) => Math.max(h.cwnd, h.ssthresh))) + 2;

          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, W, H);

          ctx.strokeStyle = grid;
          ctx.lineWidth = 1;
          ctx.font = "11px ui-monospace, monospace";
          ctx.fillStyle = muted;

          for (let yv = 0; yv <= maxY; yv += 8) {
            const py = pad.t + plotH - (yv / maxY) * plotH;
            ctx.beginPath();
            ctx.moveTo(pad.l, py);
            ctx.lineTo(W - pad.r, py);
            ctx.stroke();
            ctx.fillText(String(yv), 12, py + 4);
          }

          const xAt = (r) => pad.l + (r / maxRtt) * plotW;
          const yAt = (v) => pad.t + plotH - (v / maxY) * plotH;

          // ssthresh stepped line
          ctx.save();
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = warn;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          history.forEach((p, idx) => {
            const x = xAt(p.rtt), y = yAt(p.ssthresh);
            if (idx === 0) ctx.moveTo(x, y);
            else {
              ctx.lineTo(x, yAt(history[idx - 1].ssthresh));
              ctx.lineTo(x, y);
            }
          });
          ctx.stroke();
          ctx.restore();

          // cwnd solid line
          ctx.strokeStyle = brand;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          history.forEach((p, idx) => {
            const x = xAt(p.rtt), y = yAt(p.cwnd);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();

          // points
          history.forEach((p) => {
            const x = xAt(p.rtt), y = yAt(p.cwnd);
            const isLoss = p.event.startsWith("LOSS");
            ctx.fillStyle = isLoss ? danger : brand;
            ctx.beginPath();
            ctx.arc(x, y, isLoss ? 5 : 3.5, 0, Math.PI * 2);
            ctx.fill();
          });

          ctx.fillStyle = text;
          ctx.fillText("RTT →", W - 56, H - 8);
          ctx.fillStyle = brand;
          ctx.fillText("● cwnd (MSS)", pad.l + 8, pad.t + 12);
          ctx.fillStyle = warn;
          ctx.fillText("--- ssthresh", pad.l + 110, pad.t + 12);

          logEl.textContent = history.slice(-6).reverse()
            .map((h) => `RTT ${String(h.rtt).padStart(2, "0")}: cwnd=${h.cwnd} MSS, ssthresh=${h.ssthresh}  [${h.event}]`)
            .join("\n");
        }

        box.querySelector('[data-act="step"]').addEventListener("click", () => { advanceOneRtt(); draw(); });
        box.querySelector('[data-act="step5"]').addEventListener("click", () => { for (let i = 0; i < 5; i++) advanceOneRtt(); draw(); });
        box.querySelector('[data-act="loss"]').addEventListener("click", () => { triggerLoss(); draw(); });
        box.querySelector('[data-act="reset"]').addEventListener("click", reset);
        helpers.onThemeChange(draw);
        draw();
      }
    }
  ]
};

// ============================================================================
// 2. WEB SERVER
// ============================================================================
window.BYOX_LABS["web-server"] = {
  summary: "HTTP Server lắng nghe dòng text HTTP/1.1 và tái sử dụng kết nối qua Keep-Alive để cắt chi phí TCP+TLS, dùng Event Loop (epoll) phục vụ hàng nghìn kết nối với vài MB RAM nhưng không chịu được tác vụ CPU blocking, và chặn quá tải bằng Token Bucket.",
  chapters: [
    {
      id: "step-1",
      num: 1,
      title: "HTTP/1.1 Raw Request & Keep-Alive — Giảm chi phí bắt tay TCP+TLS",
      problem: "Một trang web thường tải HTML, CSS, JS, ảnh và API (5+ tài nguyên); nếu mỗi file lại mở một kết nối TCP+TLS mới thì thời gian chờ bắt tay sẽ lớn hơn cả thời gian tải.",
      theory: {
        summary: "Header Connection: keep-alive cho phép gửi tuần tự nhiều HTTP Request trên cùng một kết nối TCP+TLS đã mở sẵn.",
        formula: "Close: N × (1 TCP + 1 TLS + 1 HTTP) RTT  |  Keep-Alive: (1 TCP + 1 TLS) + N × HTTP RTT",
        cards: [
          { label: "HTTP/1.1 Text", desc: "Request gồm Request-Line (Method Path Version), Headers và Body cách nhau bằng \\r\\n." },
          { label: "Connection: close", desc: "Tốn 3 RTT cho mỗi tài nguyên (1 TCP + 1 TLS 1.3 + 1 HTTP) → 5 file tốn 15 RTT." },
          { label: "Keep-Alive", desc: "Tái sử dụng socket mở sẵn → 5 file chỉ còn 1 TCP + 1 TLS + 5 HTTP = 7 RTT." }
        ],
        steps: [
          "Lắp bản tin HTTP/1.1 thô từ Method, Path và trạng thái Connection header.",
          "Khi Keep-Alive TẮT: tính tổng số lần bắt tay TCP+TLS = số tài nguyên (5 lần).",
          "Khi Keep-Alive BẬT: giữ socket mở cho 4 request tiếp theo, chỉ bắt tay đúng 1 lần duy nhất."
        ]
      },
      points: [
        "HTTP chỉ là chuỗi văn bản chuẩn hóa chạy bên trên TCP/TLS socket.",
        "Tái sử dụng kết nối với Keep-Alive cắt giảm số lần TCP+TLS handshake từ N xuống còn 1.",
        "Keep-Alive cũng tránh TCP Slow Start cho các request sau vì cửa sổ cwnd đã được làm ấm."
      ],
      quiz: {
        q: "Với RTT = 40ms (1 RTT TCP + 1 RTT TLS + 1 RTT HTTP), tải 5 file khi BẬT Keep-Alive tiết kiệm được bao nhiêu ms so với TẮT Keep-Alive?",
        options: [
          "Tiết kiệm 160ms",
          "Tiết kiệm 320ms (từ 600ms xuống còn 280ms)",
          "Không tiết kiệm vì vẫn phải gửi 5 HTTP request"
        ],
        answer: 1,
        explain: "Tắt Keep-Alive mất 5 × 3 RTT = 15 RTT = 600ms. Bật Keep-Alive mất 2 RTT bắt tay + 5 RTT HTTP = 7 RTT = 280ms → giảm 320ms."
      },
      mount(box) {
        let method = "GET";
        let path = "/index.html";
        let keepAlive = true;
        let rtt = 40;
        const assets = ["/index.html", "/styles.css", "/app.js", "/logo.png", "/api/me"];

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">HTTP/1.1 Builder &amp; Keep-Alive Latency (5 Assets)</span>
            <div class="lab-controls">
              <select class="lab-select" data-method aria-label="HTTP Method">
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="HEAD">HEAD</option>
              </select>
              <button type="button" class="btn-chip" data-ka aria-pressed="true">Keep-Alive: BẬT</button>
            </div>
          </div>
          <div class="split-2">
            <div>
              <label style="font-size:0.82rem;color:var(--muted);">Đường dẫn Request (Path):</label>
              <input class="lab-input mono" data-path value="${path}" style="margin-top:0.25rem;">
              <div class="slider-row" style="margin-top:0.65rem;">
                <label for="ws-s1-rtt">Độ trễ mạng (RTT)</label>
                <input id="ws-s1-rtt" type="range" min="10" max="120" step="5" value="${rtt}">
                <span class="mono" data-rtt-val>${rtt} ms</span>
              </div>
            </div>
            <div class="log-box" data-raw style="margin:0;"></div>
          </div>
          <div class="attn-bars" data-bars></div>
          <div class="lab-controls" data-badges></div>
        `;

        const methodSel = box.querySelector("[data-method]");
        const pathInput = box.querySelector("[data-path]");
        const kaBtn = box.querySelector("[data-ka]");
        const rttRange = box.querySelector("#ws-s1-rtt");
        const rttVal = box.querySelector("[data-rtt-val]");
        const rawEl = box.querySelector("[data-raw]");
        const barsEl = box.querySelector("[data-bars]");
        const badgesEl = box.querySelector("[data-badges]");

        function render() {
          const cleanPath = (pathInput.value.trim() || "/").startsWith("/") ? pathInput.value.trim() : `/${pathInput.value.trim()}`;
          rttVal.textContent = `${rtt} ms`;
          kaBtn.setAttribute("aria-pressed", keepAlive ? "true" : "false");
          kaBtn.textContent = `Keep-Alive: ${keepAlive ? "BẬT" : "TẮT"}`;

          rawEl.textContent =
            `${method} ${cleanPath} HTTP/1.1\r\n` +
            `Host: api.byox.local\r\n` +
            `User-Agent: BYOX-Lab/1.0\r\n` +
            `Connection: ${keepAlive ? "keep-alive" : "close"}\r\n\r\n` +
            (method === "POST" ? `{"ok":true}` : "");

          const handshakesOff = assets.length; // 5 TCP + 5 TLS = 10 RTT + 5 HTTP = 15 RTT
          const handshakesOn = 1; // 1 TCP + 1 TLS = 2 RTT + 5 HTTP = 7 RTT
          const rttOff = handshakesOff * 3;
          const rttOn = 2 + assets.length;
          const activeRtt = keepAlive ? rttOn : rttOff;
          const activeHandshakes = keepAlive ? handshakesOn : handshakesOff;

          const msOff = rttOff * rtt;
          const msOn = rttOn * rtt;
          const maxMs = msOff;

          barsEl.innerHTML = `
            <div class="bar-row ${keepAlive ? "is-masked" : ""}">
              <span class="mono">Close (5 kết nối)</span>
              <div class="bar-track"><div class="bar-fill" style="width:${(msOff / maxMs) * 100}%;background:var(--danger);"></div></div>
              <span class="mono">${msOff} ms</span>
            </div>
            <div class="bar-row ${!keepAlive ? "is-masked" : ""}">
              <span class="mono">Keep-Alive (1 kết nối)</span>
              <div class="bar-track"><div class="bar-fill" style="width:${(msOn / maxMs) * 100}%;background:var(--brand);"></div></div>
              <span class="mono">${msOn} ms</span>
            </div>
          `;

          badgesEl.innerHTML = `
            <span class="badge ${keepAlive ? "badge-brand" : "badge-danger"} mono">TCP+TLS Handshakes: ${activeHandshakes} lần</span>
            <span class="badge badge-blue mono">Tổng RTT: ${activeRtt} RTT (${activeRtt * rtt} ms)</span>
            <span class="badge badge-brand mono">Tiết kiệm khi BẬT: -${msOff - msOn} ms (${Math.round(((msOff - msOn) / msOff) * 100)}%)</span>
          `;
        }

        methodSel.addEventListener("change", () => { method = methodSel.value; render(); });
        pathInput.addEventListener("input", render);
        kaBtn.addEventListener("click", () => { keepAlive = !keepAlive; render(); });
        rttRange.addEventListener("input", () => { rtt = Number(rttRange.value); render(); });
        render();
      }
    },
    {
      id: "step-2",
      num: 2,
      title: "Thread-per-Request vs Event Loop (epoll) — RAM C10K & CPU Starvation",
      problem: "Mỗi OS Thread ngốn ~2MB stack và chi phí context switch; nếu 5.000 người mở kết nối cùng lúc, server Thread-per-Request sẽ cạn RAM trước khi hết CPU.",
      theory: {
        summary: "Event Loop giữ hàng nghìn socket trong 1 thread với vài KB/kết nối nhờ I/O bất đồng bộ (epoll), nhưng bất kỳ tác vụ CPU đồng bộ nào cũng làm đứng toàn bộ hàng đợi.",
        formula: "RAM_thread = N × 2 MB  |  RAM_epoll = 12 MB + N × 4 KB  |  Wait_eventloop += CPU_block",
        cards: [
          { label: "Thread-per-Request", desc: "Dễ lập trình tuần tự, cô lập tốt nếu 1 request nặng CPU, nhưng tốn ~2 MB RAM/kết nối." },
          { label: "Event Loop (epoll)", desc: "1 thread xoay vòng xử lý sự kiện sẵn sàng → tốn ~4 KB/socket, chịu tải C10K cực nhẹ." },
          { label: "Event Loop Starvation", desc: "Chạy tác vụ CPU 500ms ngay trên main loop sẽ khóa cứng tất cả N kết nối còn lại thêm 500ms." }
        ],
        steps: [
          "Điều chỉnh số kết nối đồng thời N (10..5000) để so sánh RAM Thread Pool vs epoll.",
          "Bấm 'Chèn tác vụ CPU nặng 500ms' để mô phỏng 1 request tính toán nặng rơi vào server.",
          "Quan sát Event Loop bị treo toàn cục (+500ms độ trễ cho mọi request) so với kiến trúc đa luồng cô lập."
        ]
      },
      points: [
        "Ở 5.000 kết nối đồng thời, Thread-per-Request tốn ~10.000 MB RAM trong khi epoll chỉ tốn ~32 MB.",
        "Event Loop chỉ nhanh khi mọi tác vụ là I/O non-blocking; chỉ 1 hàm CPU sync 500ms sẽ làm p99 toàn server vọt lên 500ms.",
        "Giải pháp thực tế: dùng Event Loop nhận kết nối I/O và đẩy việc tính toán CPU nặng sang Worker Pool riêng."
      ],
      quiz: {
        q: "Tại sao không bao giờ được nén ảnh hoặc hash mật khẩu đồng bộ (blocking) trực tiếp trên main thread của Node.js / Nginx?",
        options: [
          "Vì epoll sẽ tự động đóng socket của khách hàng",
          "Vì Event Loop chỉ có 1 luồng chính: nó sẽ bị chặn hoàn toàn, khiến hàng nghìn request khác đứng đợi theo",
          "Vì OS Thread tốn ít RAM hơn Event Loop"
        ],
        answer: 1,
        explain: "Event Loop xử lý tuần tự các callback trên 1 luồng; một hàm CPU đồng bộ 500ms sẽ chặn toàn bộ vòng lặp trong 500ms."
      },
      mount(box, helpers) {
        let conns = 1500;
        let cpuBlocked = false;

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Concurrency Model: Thread-per-Request vs epoll</span>
            <div class="lab-controls">
              <button type="button" class="btn-danger" data-act="block">Chèn tác vụ CPU nặng 500ms</button>
              <button type="button" data-act="reset">Xóa nghẽn</button>
            </div>
          </div>
          <div class="slider-row">
            <label for="ws-s2-conns">Kết nối đồng thời (N)</label>
            <input id="ws-s2-conns" type="range" min="10" max="5000" step="10" value="${conns}">
            <span class="mono" data-cval>${conns}</span>
          </div>
          <div class="split-2" data-cards></div>
          <div class="attn-bars" data-bars></div>
          <div class="log-box" data-log></div>
        `;

        const range = box.querySelector("#ws-s2-conns");
        const cval = box.querySelector("[data-cval]");
        const cardsEl = box.querySelector("[data-cards]");
        const barsEl = box.querySelector("[data-bars]");
        const logEl = box.querySelector("[data-log]");

        function render() {
          cval.textContent = String(conns);
          const ramThreadMb = conns * 2;
          const ramEpollMb = 12 + (conns * 4) / 1024;
          const ctxSwitchScore = Math.min(100, Math.round((conns / 5000) * 100));

          const epollLatency = cpuBlocked ? 504 : 4;
          const threadNormalLatency = Math.round(4 + (conns / 5000) * 18);
          const threadHeavyLatency = 500 + threadNormalLatency;

          cardsEl.innerHTML = `
            <div class="vote-card ${ramThreadMb > 4096 ? "is-wrong" : ""}">
              <strong>Thread-per-Request (2 MB/thread)</strong>
              <div class="mono" style="margin-top:0.35rem;">RAM: ${ramThreadMb.toLocaleString()} MB (${helpers.fmtNum(ramThreadMb / 1024, 2)} GB)</div>
              <div class="mono">Độ trễ request thường: ${threadNormalLatency} ms</div>
              <div class="mono">Request CPU nặng: ${cpuBlocked ? threadHeavyLatency + " ms (riêng 1 thread)" : "Không có"}</div>
            </div>
            <div class="vote-card ${cpuBlocked ? "is-wrong" : "is-right"}">
              <strong>Single-Thread Event Loop (epoll)</strong>
              <div class="mono" style="margin-top:0.35rem;">RAM: ${helpers.fmtNum(ramEpollMb, 1)} MB (4 KB/fd)</div>
              <div class="mono">Độ trễ TOÀN BỘ ${conns} req: ${epollLatency} ms</div>
              <div class="mono">Trạng thái Loop: ${cpuBlocked ? "⚠ BỊ TREO 500ms (Starvation!)" : "✓ Mượt mà (Non-blocking)"}</div>
            </div>
          `;

          const maxRam = 10000;
          barsEl.innerHTML = `
            <div class="bar-row">
              <span class="mono">RAM Thread/Req</span>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, (ramThreadMb / maxRam) * 100)}%;background:var(--danger);"></div></div>
              <span class="mono">${ramThreadMb} MB</span>
            </div>
            <div class="bar-row">
              <span class="mono">RAM epoll</span>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.max(1.5, (ramEpollMb / maxRam) * 100)}%;background:var(--brand);"></div></div>
              <span class="mono">${helpers.fmtNum(ramEpollMb, 1)} MB</span>
            </div>
          `;

          logEl.textContent = cpuBlocked
            ? `[ALERT] Tác vụ CPU 500ms chạy đồng bộ trên Main Thread!\n` +
              `→ Event Loop: Tất cả ${conns} kết nối đứng đợi ${epollLatency}ms (Head-of-Line Blocking).\n` +
              `→ Multi-thread / Worker Pool: Chỉ 1 worker bận 500ms; ${conns - 1} kết nối còn lại vẫn trả về trong ~${threadNormalLatency}ms.`
            : `[OK] ${conns} kết nối đang mở.\n` +
              `→ Thread-per-Request cần ${ramThreadMb} MB stack & áp lực context-switch ${ctxSwitchScore}%.\n` +
              `→ epoll chỉ giữ ~${helpers.fmtNum(ramEpollMb, 1)} MB và không tốn context-switch giữa các request I/O.`;
        }

        range.addEventListener("input", () => { conns = Number(range.value); render(); });
        box.querySelector('[data-act="block"]').addEventListener("click", () => { cpuBlocked = true; render(); });
        box.querySelector('[data-act="reset"]').addEventListener("click", () => { cpuBlocked = false; render(); });
        render();
      }
    },
    {
      id: "step-3",
      num: 3,
      title: "Token Bucket Rate Limiter — Chống DDoS & Cho phép Burst có kiểm soát",
      problem: "Nếu chặn cứng theo từng giây cố định (Fixed Window), người dùng gửi ồ ạt ở giao điểm hai giây có thể đẩy gấp đôi tải; làm sao vừa cho phép burst ngắn vừa giữ tốc độ trung bình?",
      theory: {
        summary: "Xô (Bucket) chứa tối đa Capacity token và được nạp thêm Refill token mỗi giây; mỗi request tiêu thụ 1 token, hết token sẽ trả 429.",
        formula: "tokens = min(Capacity, tokens + Refill)  |  Allow if tokens >= 1 else HTTP 429",
        cards: [
          { label: "Capacity", desc: "Trần chứa tối đa, quyết định độ lớn đợt tăng tốc (burst) hợp lệ." },
          { label: "Refill Rate", desc: "Số token nhỏ giọt thêm mỗi giây — chính là tốc độ trung bình dài hạn." },
          { label: "HTTP 429", desc: "Khi xô rỗng (0 token), từ chối ngay ở cửa ngõ với Too Many Requests." }
        ],
        steps: [
          "Đặt Bucket Capacity (3..12) và tốc độ nạp Refill (+tokens/tick).",
          "Mỗi lần gửi 1 Request: nếu tokens >= 1 thì trừ 1 token và trả 200 OK; ngược lại trả 429.",
          "Bấm '+1s Refill' để nạp thêm token nhưng không bao giờ vượt quá Capacity."
        ]
      },
      points: [
        "Token Bucket tự nhiên hỗ trợ các đợt burst ngắn bằng đúng dung tích Capacity mà không cần logic phức tạp.",
        "Tốc độ nạp Refill kiểm soát thông lượng bền vững, bảo vệ database phía sau khỏi sập dây chuyền.",
        "Trả về mã 429 Too Many Requests sớm tiêu tốn chi phí cực thấp so với thực thi query DB."
      ],
      quiz: {
        q: "Một Token Bucket có Capacity = 5, hiện còn 2 token, Refill = 2 token/giây. Sau 2 giây không có request rồi gửi liền 6 request, có bao nhiêu request bị 429?",
        options: [
          "0 request bị 429",
          "1 request bị 429 (vì xô đầy tối đa 5 token)",
          "3 request bị 429"
        ],
        answer: 1,
        explain: "2 + 2×2 = 6 nhưng bị chặn trần bởi Capacity = 5. Do đó 5 request đầu lấy đủ 5 token (200 OK), request thứ 6 bị 429."
      },
      mount(box) {
        let capacity = 6;
        let refill = 2;
        let tokens = 6;
        let tick = 0;
        let okCount = 0;
        let errCount = 0;
        const logs = [];

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Token Bucket Simulator</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-act="refill">+1s Refill</button>
              <button type="button" class="btn-primary" data-act="one">Gửi 1 Request</button>
              <button type="button" class="btn-danger" data-act="spam">Spam 5 Requests</button>
              <button type="button" data-act="reset">Reset</button>
            </div>
          </div>
          <div class="split-2">
            <div class="slider-row">
              <label for="ws-s3-cap">Bucket Capacity</label>
              <input id="ws-s3-cap" type="range" min="3" max="12" step="1" value="${capacity}">
              <span class="mono" data-cap-val>${capacity}</span>
            </div>
            <div class="slider-row">
              <label for="ws-s3-ref">Refill (+tokens/tick)</label>
              <input id="ws-s3-ref" type="range" min="1" max="5" step="1" value="${refill}">
              <span class="mono" data-ref-val>${refill}/s</span>
            </div>
          </div>
          <div class="mem-bar" data-bucket></div>
          <div class="lab-controls" data-stats></div>
          <div class="log-box" data-log></div>
        `;

        const capInput = box.querySelector("#ws-s3-cap");
        const refInput = box.querySelector("#ws-s3-ref");
        const capVal = box.querySelector("[data-cap-val]");
        const refVal = box.querySelector("[data-ref-val]");
        const bucketEl = box.querySelector("[data-bucket]");
        const statsEl = box.querySelector("[data-stats]");
        const logEl = box.querySelector("[data-log]");

        function pushLog(msg) {
          logs.unshift(msg);
          if (logs.length > 14) logs.pop();
        }

        function sendOne(label) {
          if (tokens >= 1) {
            tokens -= 1;
            okCount += 1;
            pushLog(`[t=${tick}s] ${label} → 200 OK (còn ${tokens}/${capacity} token)`);
          } else {
            errCount += 1;
            pushLog(`[t=${tick}s] ${label} → 429 Too Many Requests (xô rỗng 0/${capacity})`);
          }
        }

        function render() {
          capVal.textContent = String(capacity);
          refVal.textContent = `${refill}/s`;

          const slots = [];
          for (let i = 0; i < capacity; i++) {
            const filled = i < tokens;
            slots.push(
              `<div class="mem-seg" style="flex:1;background:${filled ? "var(--brand-soft)" : "var(--surface)"};color:${filled ? "var(--brand)" : "var(--muted)"};font-weight:${filled ? "700" : "400"};">${filled ? "●" : "○"}</div>`
            );
          }
          bucketEl.innerHTML = slots.join("");

          statsEl.innerHTML = `
            <span class="badge badge-blue mono">Tokens: ${tokens} / ${capacity}</span>
            <span class="badge badge-brand mono">200 OK: ${okCount}</span>
            <span class="badge ${errCount > 0 ? "badge-danger" : ""} mono">429 Rejected: ${errCount}</span>
            <span class="badge mono">Thời gian: t=${tick}s</span>
          `;

          logEl.textContent = logs.length ? logs.join("\n") : "Xô đang đầy. Bấm 'Gửi 1 Request' hoặc 'Spam 5 Requests' để kiểm tra.";
        }

        capInput.addEventListener("input", () => {
          capacity = Number(capInput.value);
          if (tokens > capacity) tokens = capacity;
          render();
        });
        refInput.addEventListener("input", () => {
          refill = Number(refInput.value);
          render();
        });
        box.querySelector('[data-act="refill"]').addEventListener("click", () => {
          tick += 1;
          const prev = tokens;
          tokens = Math.min(capacity, tokens + refill);
          pushLog(`[t=${tick}s] Refill +${refill} → ${tokens}/${capacity} token (trước: ${prev})`);
          render();
        });
        box.querySelector('[data-act="one"]').addEventListener("click", () => {
          sendOne("GET /api/data");
          render();
        });
        box.querySelector('[data-act="spam"]').addEventListener("click", () => {
          for (let i = 1; i <= 5; i++) sendOne(`Burst #${i}`);
          render();
        });
        box.querySelector('[data-act="reset"]').addEventListener("click", () => {
          tokens = capacity;
          tick = 0;
          okCount = 0;
          errCount = 0;
          logs.length = 0;
          render();
        });
        render();
      }
    }
  ]
};

// ============================================================================
// 3. WEB BROWSER
// ============================================================================
window.BYOX_LABS["web-browser"] = {
  summary: "Trình duyệt kết hợp DOM và CSSOM thành Render Tree (loại bỏ các nút display:none), giải xung đột luật CSS bằng tuple Specificity (ID, Class, Tag), rồi chạy pipeline Layout → Paint → Composite hướng tới ngân sách 16.6ms cho 60fps.",
  chapters: [
    {
      id: "step-1",
      num: 1,
      title: "DOM + CSSOM → Render Tree — Khác biệt giữa display:none và visibility:hidden",
      problem: "DOM chứa cả thẻ ẩn như <head>, <script> hay hộp thoại đang đóng; nếu vẽ toàn bộ DOM thì vừa sai hiển thị vừa lãng phí tính toán Layout.",
      theory: {
        summary: "Render Tree chỉ giữ lại các node nhìn thấy hoặc có chiếm chỗ hình học trong khung hình.",
        formula: "Render Tree = VisibleNodes(DOM × CSSOM)",
        cards: [
          { label: "display: none", desc: "Node bị loại bỏ hoàn toàn khỏi Render Tree → không chiếm diện tích, các phần tử sau dồn lên." },
          { label: "visibility: hidden", desc: "Node VẪN nằm trong Render Tree → vẫn tính Layout và giữ nguyên khoảng trống, chỉ bỏ bước vẽ màu." },
          { label: "Non-visual tags", desc: "<head>, <meta>, <script> mặc định không bao giờ bước vào Render Tree." }
        ],
        steps: [
          "Xây cây DOM gồm <body>, <header>, <#ad-banner>, <main>.",
          "Áp luật CSSOM lên #ad-banner (block / none / hidden).",
          "Quan sát cây Render Tree SVG và khung Layout bên cạnh cập nhật tức thì."
        ]
      },
      points: [
        "display: none cắt đứt node khỏi Render Tree, gây Reflow nếu bật/tắt vì kích thước trang thay đổi.",
        "visibility: hidden vẫn giữ chỗ trong Layout, nên đổi qua lại với visible chỉ gây Repaint chứ không Reflow.",
        "Render Tree không bao giờ đồng nhất 1-1 với DOM."
      ],
      quiz: {
        q: "Khi đổi một phần tử từ visibility: visible sang visibility: hidden, điều gì xảy ra ở Render Tree và Layout?",
        options: [
          "Phần tử bị xóa khỏi Render Tree và phần tử bên dưới nhảy lên",
          "Phần tử vẫn nằm trong Render Tree và vẫn chiếm nguyên khoảng trống hình học",
          "Trình duyệt xóa luôn thẻ đó khỏi DOM"
        ],
        answer: 1,
        explain: "visibility: hidden chỉ làm nội dung trong suốt khi Paint, còn hộp hình học của nó vẫn tồn tại trong Render Tree và Layout."
      },
      mount(box) {
        let mode = "block"; // block | none | hidden

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">DOM + CSSOM → Render Tree (#ad-banner)</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-mode="block" aria-pressed="true">display: block</button>
              <button type="button" class="btn-chip" data-mode="none" aria-pressed="false">display: none</button>
              <button type="button" class="btn-chip" data-mode="hidden" aria-pressed="false">visibility: hidden</button>
            </div>
          </div>
          <div class="split-2">
            <div class="svg-panel" data-svg></div>
            <div class="svg-panel" data-preview></div>
          </div>
          <div class="log-box" data-log></div>
        `;

        const btns = box.querySelectorAll("[data-mode]");
        const svgEl = box.querySelector("[data-svg]");
        const prevEl = box.querySelector("[data-preview]");
        const logEl = box.querySelector("[data-log]");

        function render() {
          btns.forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === mode ? "true" : "false"));

          const hasAdInRender = mode !== "none";
          const adFill = mode === "block" ? "var(--warn-soft)" : "var(--surface-alt)";
          const adStroke = mode === "block" ? "var(--warn)" : "var(--muted)";

          svgEl.innerHTML = `
            <svg viewBox="0 0 320 210" width="320" height="210" role="img" aria-label="Render Tree SVG">
              <text x="160" y="18" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--blue)">RENDER TREE</text>
              <rect x="110" y="30" width="100" height="30" rx="7" fill="var(--brand-soft)" stroke="var(--brand)"/>
              <text x="160" y="50" text-anchor="middle" font-size="12" font-weight="700" fill="var(--brand)">&lt;body&gt;</text>

              <line x1="160" y1="60" x2="55" y2="110" stroke="var(--border)" stroke-width="2"/>
              <line x1="160" y1="60" x2="265" y2="110" stroke="var(--border)" stroke-width="2"/>
              ${hasAdInRender
                ? `<line x1="160" y1="60" x2="160" y2="110" stroke="${adStroke}" stroke-width="2" ${mode === "hidden" ? 'stroke-dasharray="4 3"' : ""}/>`
                : `<line x1="160" y1="60" x2="160" y2="110" stroke="var(--danger)" stroke-width="1.5" stroke-dasharray="3 3"/><text x="160" y="132" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--danger)">✕ Bị cắt bỏ</text><text x="160" y="146" text-anchor="middle" font-size="10" fill="var(--muted)">(#ad-banner)</text>`}

              <rect x="10" y="110" width="90" height="32" rx="7" fill="var(--blue-soft)" stroke="var(--blue)"/>
              <text x="55" y="130" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--blue)">&lt;header&gt;</text>

              ${hasAdInRender ? `
                <rect x="110" y="110" width="100" height="32" rx="7" fill="${adFill}" stroke="${adStroke}" ${mode === "hidden" ? 'stroke-dasharray="4 3"' : ""}/>
                <text x="160" y="125" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text)">#ad-banner</text>
                <text x="160" y="137" text-anchor="middle" font-size="9.5" fill="var(--muted)">${mode === "hidden" ? "(giữ chỗ rỗng)" : "(72px height)"}</text>
              ` : ""}

              <rect x="220" y="110" width="90" height="32" rx="7" fill="var(--blue-soft)" stroke="var(--blue)"/>
              <text x="265" y="130" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--blue)">&lt;main&gt;</text>

              <text x="160" y="185" text-anchor="middle" font-size="10.5" fill="var(--muted)">Nodes trong Render Tree: ${hasAdInRender ? "4" : "3"} (&lt;head&gt; luôn bị loại)</text>
            </svg>
          `;

          const adBoxHtml = mode === "none"
            ? ""
            : `<div style="padding:0.55rem;border-radius:6px;border:1px dashed var(--warn);background:var(--warn-soft);font-size:0.8rem;text-align:center;${mode === "hidden" ? "visibility:hidden;" : ""}">#ad-banner (chiếm 40px chiều cao)</div>`;

          prevEl.innerHTML = `
            <div style="font-size:0.75rem;font-weight:700;color:var(--blue);margin-bottom:0.45rem;text-align:center;">KHUNG LAYOUT TRÌNH DUYỆT</div>
            <div style="display:flex;flex-direction:column;gap:0.4rem;border:1px solid var(--border);border-radius:8px;padding:0.55rem;background:var(--surface-alt);min-height:155px;">
              <div style="padding:0.45rem;border-radius:6px;background:var(--blue-soft);border:1px solid var(--blue);font-size:0.8rem;text-align:center;font-weight:600;">&lt;header&gt;</div>
              ${adBoxHtml}
              <div style="padding:0.75rem;border-radius:6px;background:var(--brand-soft);border:1px solid var(--brand);font-size:0.8rem;text-align:center;font-weight:600;">&lt;main&gt; (Nội dung chính)</div>
            </div>
          `;

          logEl.textContent = mode === "block"
            ? "#ad-banner { display: block } → Có mặt trong Render Tree, được tính Layout và Paint bình thường."
            : mode === "none"
              ? "#ad-banner { display: none } → Bị loại khỏi Render Tree; <main> tự động dồn lên lấp chỗ."
              : "#ad-banner { visibility: hidden } → Vẫn ở trong Render Tree và giữ khoảng trống 40px, chỉ bỏ bước Paint.";
        }

        btns.forEach((b) => {
          b.addEventListener("click", () => { mode = b.dataset.mode; render(); });
        });
        render();
      }
    },
    {
      id: "step-2",
      num: 2,
      title: "Bộ tính CSS Specificity (ID, Class, Tag) — Luật nào thắng?",
      problem: "Khi nhiều bộ luật CSS cùng trỏ vào một phần tử HTML và gán giá trị khác nhau cho cùng thuộc tính (ví dụ color), CSSOM phân xử bằng trọng số Specificity chứ không chỉ theo thứ tự dòng.",
      theory: {
        summary: "Mỗi selector cho ra bộ 3 số nguyên (a, b, c) đếm số ID, Class/Attr/Pseudo-class, và Tag/Pseudo-element.",
        formula: "Score ≈ a×100 + b×10 + c  (so sánh từng cặp từ trái sang phải: a → b → c)",
        cards: [
          { label: "Cột a (ID)", desc: "Mỗi #id cộng +1 vào a. Một ID thắng mọi số lượng Class thông thường." },
          { label: "Cột b (Class/Attr)", desc: "Mỗi .class, [attr], :hover/:nth-child cộng +1 vào b." },
          { label: "Cột c (Tag)", desc: "Mỗi tên thẻ (div, a, li) hoặc ::before cộng +1 vào c. Combinator (>, +) và * = 0." }
        ],
        steps: [
          "Tách selector thành các token, bỏ qua khoảng trắng và ký hiệu kết hợp (>, +, ~, *).",
          "Đếm số #id → a, số .class / [attr] / :pseudo → b, số tag / ::pseudo → c.",
          "So sánh (a, b, c) từ trái qua phải (hoặc a×100 + b×10 + c khi b,c < 10) để tuyên bố luật thắng."
        ]
      },
      points: [
        "1 ID (#nav) luôn nặng hơn 10 Class (.a.b.c...) khi so từng thành phần tuple (1,0,0) > (0,10,0).",
        "Các ký hiệu kết hợp như >, +, ~ hay universal selector * có specificity bằng (0, 0, 0).",
        "Khi hai selector có tuple (a, b, c) bằng hệt nhau, luật xuất hiện sau trong file CSS (Cascade) sẽ thắng."
      ],
      quiz: {
        q: "Giữa selector A = '#nav .item a' và selector B = '.menu .nav-item.active', selector nào thắng?",
        options: [
          "B thắng vì có tới 3 class",
          "A thắng vì có tuple (1, 1, 1) > (0, 3, 0)",
          "Hòa nhau, cái nào viết sau sẽ thắng"
        ],
        answer: 1,
        explain: "#nav .item a có 1 ID, 1 Class, 1 Tag → (1, 1, 1). Trong khi .menu .nav-item.active có 0 ID → (0, 3, 0). A thắng."
      },
      mount(box) {
        const presets = [
          { a: "#nav .item a", b: ".menu .nav-item.active", lbl: "#nav vs 3 class" },
          { a: "ul#list li.active a", b: "#list .item > a:hover", lbl: "Tag+Class vs Pseudo" },
          { a: "div > p.lead", b: "article p.highlight", lbl: "Hòa Cascade" }
        ];

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">CSS Specificity Calculator (ID, Class, Tag)</span>
            <div class="lab-controls">
              ${presets.map((p, i) => `<button type="button" class="btn-chip" data-pre="${i}">${p.lbl}</button>`).join("")}
            </div>
          </div>
          <div class="split-2">
            <div>
              <label style="font-size:0.8rem;color:var(--muted);">Selector A (viết trước):</label>
              <input class="lab-input mono" data-sa value="${presets[0].a}" style="margin-top:0.25rem;">
            </div>
            <div>
              <label style="font-size:0.8rem;color:var(--muted);">Selector B (viết sau):</label>
              <input class="lab-input mono" data-sb value="${presets[0].b}" style="margin-top:0.25rem;">
            </div>
          </div>
          <div class="split-2" data-cards></div>
          <div class="log-box" data-verdict></div>
        `;

        const sa = box.querySelector("[data-sa]");
        const sb = box.querySelector("[data-sb]");
        const cardsEl = box.querySelector("[data-cards]");
        const verdictEl = box.querySelector("[data-verdict]");

        function calcSpec(sel) {
          let s = String(sel || "").trim();
          let a = 0, b = 0, c = 0;
          // Remove :not(...) wrapper keeping inner selector
          s = s.replace(/:not\(([^)]*)\)/g, " $1 ");
          // Pseudo-elements ::before -> c
          const pe = s.match(/::[a-zA-Z0-9_-]+/g);
          if (pe) { c += pe.length; s = s.replace(/::[a-zA-Z0-9_-]+/g, " "); }
          // Attr [x=y] -> b
          const attrs = s.match(/\[[^\]]+\]/g);
          if (attrs) { b += attrs.length; s = s.replace(/\[[^\]]+\]/g, " "); }
          // IDs #x -> a
          const ids = s.match(/#[a-zA-Z0-9_-]+/g);
          if (ids) { a += ids.length; s = s.replace(/#[a-zA-Z0-9_-]+/g, " "); }
          // Classes .x -> b
          const cls = s.match(/\.[a-zA-Z0-9_-]+/g);
          if (cls) { b += cls.length; s = s.replace(/\.[a-zA-Z0-9_-]+/g, " "); }
          // Pseudo-classes :hover -> b
          const pc = s.match(/:[a-zA-Z0-9_-]+(\([^)]*\))?/g);
          if (pc) { b += pc.length; s = s.replace(/:[a-zA-Z0-9_-]+(\([^)]*\))?/g, " "); }
          // Tags (ignore *, >, +, ~)
          const tags = s.replace(/[>+~*,]/g, " ").trim().split(/\s+/).filter((t) => /^[a-zA-Z][a-zA-Z0-9-]*$/.test(t));
          c += tags.length;
          return { a, b, c, score: a * 100 + b * 10 + c };
        }

        function cmp(x, y) {
          if (x.a !== y.a) return x.a - y.a;
          if (x.b !== y.b) return x.b - y.b;
          return x.c - y.c;
        }

        function render() {
          const spA = calcSpec(sa.value);
          const spB = calcSpec(sb.value);
          const diff = cmp(spA, spB);
          const win = diff > 0 ? "A" : diff < 0 ? "B" : "TIE";

          cardsEl.innerHTML = `
            <div class="vote-card ${win === "A" ? "is-right" : ""}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>Selector A</strong>
                <span class="badge ${win === "A" ? "badge-brand" : ""} mono">${win === "A" ? "★ THẮNG" : "Thua"}</span>
              </div>
              <div class="mono" style="font-size:1.05rem;font-weight:700;margin-top:0.35rem;">(${spA.a}, ${spA.b}, ${spA.c}) · Score: ${spA.score}</div>
              <div style="font-size:0.76rem;color:var(--muted);">ID=${spA.a} · Class/Attr=${spA.b} · Tag=${spA.c}</div>
            </div>
            <div class="vote-card ${win === "B" || win === "TIE" ? "is-right" : ""}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>Selector B</strong>
                <span class="badge ${win !== "A" ? "badge-brand" : ""} mono">${win === "B" ? "★ THẮNG" : win === "TIE" ? "★ THẮNG (Cascade)" : "Thua"}</span>
              </div>
              <div class="mono" style="font-size:1.05rem;font-weight:700;margin-top:0.35rem;">(${spB.a}, ${spB.b}, ${spB.c}) · Score: ${spB.score}</div>
              <div style="font-size:0.76rem;color:var(--muted);">ID=${spB.a} · Class/Attr=${spB.b} · Tag=${spB.c}</div>
            </div>
          `;

          verdictEl.textContent = win === "A"
            ? `Kết luận: Selector A (${spA.a},${spA.b},${spA.c}) > Selector B (${spB.a},${spB.b},${spB.c}) → Áp dụng luật của A.`
            : win === "B"
              ? `Kết luận: Selector B (${spB.a},${spB.b},${spB.c}) > Selector A (${spA.a},${spA.b},${spA.c}) → Áp dụng luật của B.`
              : `Kết luận: Specificity bằng nhau (${spA.a},${spA.b},${spA.c}) → Luật B viết sau sẽ thắng theo thứ tự Cascade.`;
        }

        sa.addEventListener("input", render);
        sb.addEventListener("input", render);
        box.querySelectorAll("[data-pre]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const p = presets[Number(btn.dataset.pre)];
            sa.value = p.a;
            sb.value = p.b;
            render();
          });
        });
        render();
      }
    },
    {
      id: "step-3",
      num: 3,
      title: "Reflow vs Repaint vs GPU Composite — Ngân sách 16.6ms cho 60fps",
      problem: "Hoạt ảnh mượt 60 khung hình/giây chỉ cho phép mỗi frame tốn tối đa 16.6ms; thay đổi sai thuộc tính CSS có thể kích hoạt tính lại Layout toàn trang và gây giật lag.",
      theory: {
        summary: "Pipeline vẽ gồm Style → Layout (Reflow) → Paint (Repaint) → Composite; thuộc tính càng đi sau thì chi phí CPU/GPU càng nhỏ.",
        formula: "Frame Budget (60fps) = 1000ms / 60 = 16.67ms",
        cards: [
          { label: "width / left (Reflow)", desc: "Phải tính lại hình học toàn cây Layout rồi Paint lại và Composite (~22.4ms → rớt frame)." },
          { label: "background-color (Repaint)", desc: "Bỏ qua Layout vì kích thước không đổi, nhưng CPU vẫn phải tô lại pixel (~9.8ms)." },
          { label: "transform / opacity (Composite)", desc: "Bỏ qua cả Layout lẫn Paint, đẩy thẳng texture lên GPU xoay/dịch (~1.6ms → 60fps mượt)." }
        ],
        steps: [
          "Chọn loại thay đổi CSS: width (Reflow), background-color (Repaint), hoặc transform/opacity (Composite).",
          "Theo dõi các giai đoạn sáng đèn trong 5 bước Rendering Pipeline.",
          "So sánh tổng thời gian xử lý (ms) với thanh ngân sách 16.6ms."
        ]
      },
      points: [
        "Reflow (Layout) là đắt nhất vì thay đổi kích thước 1 nút có thể đẩy hàng trăm nút khác dịch chuyển theo.",
        "Repaint (đổi màu, bóng đổ) không chạy Layout nhưng vẫn tốn công CPU rasterize lại layer.",
        "transform và opacity chạy thẳng trên GPU Compositor thread, không chạm Main Thread Layout/Paint."
      ],
      quiz: {
        q: "Để làm animation trượt một sidebar mượt 60fps (< 16.6ms/frame), nên dùng thuộc tính CSS nào?",
        options: [
          "Thay đổi width từ 0px lên 280px",
          "Thay đổi margin-left từ -280px lên 0px",
          "Thay đổi transform: translateX(...) vì chỉ chạy bước Composite trên GPU"
        ],
        answer: 2,
        explain: "width và margin-left kích hoạt Reflow + Repaint mỗi frame; transform: translateX bỏ qua cả Layout lẫn Paint, chỉ chạy Composite."
      },
      mount(box, helpers) {
        const modes = {
          reflow: {
            label: "Đổi width (Reflow)",
            stages: [true, true, true, true, true], // Style, Layout, Paint, Composite, Display
            ms: 22.4,
            cssDesc: "width: 110px ↔ 210px (Main Thread tính lại Layout)"
          },
          repaint: {
            label: "Đổi background-color (Repaint)",
            stages: [true, false, true, true, true],
            ms: 9.8,
            cssDesc: "background-color: blue ↔ brand (Bỏ qua Layout, tô lại pixel)"
          },
          composite: {
            label: "Đổi transform / opacity (Composite Only)",
            stages: [true, false, false, true, true],
            ms: 1.6,
            cssDesc: "transform: translateX(0 ↔ 90px) opacity: 1 ↔ 0.55 (GPU Only)"
          }
        };
        let active = "reflow";
        let toggled = false;

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Browser Rendering Pipeline &amp; 16.6ms Budget</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-m="reflow" aria-pressed="true">Đổi width (Reflow)</button>
              <button type="button" class="btn-chip" data-m="repaint" aria-pressed="false">Đổi background-color (Repaint)</button>
              <button type="button" class="btn-chip" data-m="composite" aria-pressed="false">Đổi transform / opacity (Composite)</button>
            </div>
          </div>
          <div class="agent-steps" data-pipe></div>
          <div class="svg-panel" style="display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:84px;">
            <div data-target style="width:120px;height:44px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.8rem;color:#fff;background:var(--blue);transition:all 0.35s ease;">Box mục tiêu</div>
            <button type="button" class="btn-primary" data-trig>Chạy biến đổi</button>
          </div>
          <div class="attn-bars" data-budget></div>
          <div class="log-box" data-log></div>
        `;

        const pipeEl = box.querySelector("[data-pipe]");
        const targetEl = box.querySelector("[data-target]");
        const budgetEl = box.querySelector("[data-budget]");
        const logEl = box.querySelector("[data-log]");
        const btns = box.querySelectorAll("[data-m]");

        const stageNames = ["1. Recalc Style", "2. Layout (Reflow)", "3. Paint (Repaint)", "4. Composite (GPU)", "5. Display"];

        function render() {
          const cfg = modes[active];
          btns.forEach((b) => b.setAttribute("aria-pressed", b.dataset.m === active ? "true" : "false"));

          pipeEl.innerHTML = stageNames.map((name, i) => {
            const on = cfg.stages[i];
            const cls = on ? (i === 1 && active === "reflow" ? "is-gate" : "is-active") : "";
            return `<div class="agent-step ${cls}" style="${on ? "" : "opacity:0.4;"}">${name}<div class="mono" style="font-size:0.72rem;margin-top:0.2rem;">${on ? "CHẠY" : "Bỏ qua"}</div></div>`;
          }).join("");

          // Apply visual transform on target box
          targetEl.style.width = active === "reflow" && toggled ? "210px" : "120px";
          targetEl.style.background = active === "repaint" && toggled ? "var(--brand)" : "var(--blue)";
          targetEl.style.transform = active === "composite" && toggled ? "translateX(85px)" : "translateX(0px)";
          targetEl.style.opacity = active === "composite" && toggled ? "0.55" : "1";

          const overBudget = cfg.ms > 16.6;
          const pct = Math.min(100, (cfg.ms / 25) * 100);
          const budgetPct = (16.6 / 25) * 100;

          budgetEl.innerHTML = `
            <div class="bar-row">
              <span class="mono">Chi phí Frame</span>
              <div class="bar-track" style="position:relative;">
                <div class="bar-fill" style="width:${pct}%;background:${overBudget ? "var(--danger)" : active === "repaint" ? "var(--warn)" : "var(--brand)"};"></div>
                <div style="position:absolute;top:0;bottom:0;left:${budgetPct}%;width:2px;background:var(--text);" title="16.6ms (60fps)"></div>
              </div>
              <span class="mono">${helpers.fmtNum(cfg.ms, 1)} ms</span>
            </div>
            <div style="font-size:0.78rem;color:${overBudget ? "var(--danger)" : "var(--brand)"};font-weight:600;">
              ${overBudget ? "✗ Vượt ngân sách 16.6ms → Rớt khung hình (Jank / Dưới 60fps)!" : "✓ Nằm gọn trong ngân sách 16.6ms → Giữ mượt 60fps."}
            </div>
          `;

          logEl.textContent = `${cfg.label}\nThuộc tính: ${cfg.cssDesc}\nThời gian ước tính: ${cfg.ms} ms / 16.6 ms budget.`;
        }

        btns.forEach((b) => {
          b.addEventListener("click", () => {
            active = b.dataset.m;
            toggled = !toggled;
            render();
          });
        });
        box.querySelector("[data-trig]").addEventListener("click", () => {
          toggled = !toggled;
          render();
        });
        render();
      }
    }
  ]
};

// ============================================================================
// 4. FRONT-END FRAMEWORK / LIBRARY
// ============================================================================
window.BYOX_LABS["front-end-framework-library"] = {
  summary: "Framework UI biến trạng thái thành giao diện bằng cách đối chiếu danh sách dựa trên key (tránh sửa nhầm DOM và giữ nguyên state ô nhập), định tuyến cập nhật chính xác tới node phụ thuộc nhờ Fine-Grained Signals, và gộp nhiều lệnh setState vào một lần render duy nhất qua Microtask Queue.",
  chapters: [
    {
      id: "step-1",
      num: 1,
      title: "Virtual DOM List Diffing (key vs không key) — Bảo toàn DOM & Input State",
      problem: "Khi chèn một phần tử vào đầu mảng hoặc đảo thứ tự, đối chiếu theo chỉ số mảng (index) sẽ làm framework hiểu nhầm rằng mọi phần tử phía sau đều đổi nội dung và làm lệch toàn bộ trạng thái thẻ <input> con.",
      theory: {
        summary: "Thuộc tính key gắn định danh ổn định cho mỗi VNode để Reconciler di chuyển DOM thật thay vì ghi đè chéo dữ liệu.",
        formula: "No key: O(N) text mutations + Index-coupled state bug  |  With key: 1 insert / reorder DOM nodes",
        cards: [
          { label: "Không có key", desc: "So theo index 0, 1, 2... Chèn đầu mảng khiến toàn bộ N node bị ghi đè chữ và ô <input> cũ kẹt lại sai dòng." },
          { label: "Có key ổn định", desc: "Nhận diện node qua id (key='A'), giữ nguyên cả node DOM lẫn <input> đang gõ dở bên trong." },
          { label: "Chi phí DOM", desc: "Tạo/sửa text trên N node đắt hơn nhiều so với chỉ chèn thêm 1 node mới." }
        ],
        steps: [
          "Nhập ghi chú riêng vào ô <input> của từng dòng (hoặc giữ mặc định).",
          "Thử bật chế độ 'Không key' rồi bấm 'Chèn đầu danh sách' hoặc 'Đảo thứ tự' — xem nhãn chữ đổi nhưng nội dung ô <input> bị dính sai chủ!",
          "Reset và chuyển sang 'Có key': DOM node đi theo đúng item và số lần ghi đè textContent giảm về 0."
        ]
      },
      points: [
        "Không có key, chèn 1 dòng ở đầu danh sách N dòng làm Virtual DOM sửa chéo textContent của cả N dòng.",
        "Trạng thái nội bộ của DOM (như giá trị đang gõ trong <input>, focus, animation) gắn với DOM node thật chứ không gắn với Virtual DOM.",
        "Dùng index mảng làm key cũng gây lỗi y hệt không dùng key khi danh sách có thêm/xóa/đảo vị trí."
      ],
      quiz: {
        q: "Danh sách 4 phần tử [A, B, C, D] không có key; ta chèn thêm X vào đầu thành [X, A, B, C, D]. Reconciler không key sẽ làm gì?",
        options: [
          "Chỉ tạo 1 node X rồi chèn lên đầu, giữ nguyên 4 node cũ",
          "Ghi đè text của 4 node cũ (A→X, B→A, C→B, D→C) và tạo thêm 1 node D ở cuối",
          "Xóa hết cả 4 node cũ rồi vẽ lại từ đầu"
        ],
        answer: 1,
        explain: "Khi so theo vị trí index, index 0..3 bị hiểu là đổi nội dung nên bị ghi đè tất cả, còn phần tử thừa ở cuối mới được tạo thêm."
      },
      mount(box) {
        let useKey = true;
        let nextId = 4;
        let items = [
          { id: "A", label: "Mục A" },
          { id: "B", label: "Mục B" },
          { id: "C", label: "Mục C" }
        ];
        // Live real DOM node table representing mounted <li> elements
        let mountedNodes = [];
        let stats = { created: 0, moved: 0, textMutated: 0 };

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">List Reconciliation: key vs No key</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-mode="key" aria-pressed="true">Có key={item.id}</button>
              <button type="button" class="btn-chip" data-mode="nokey" aria-pressed="false">Không có key (Index)</button>
            </div>
          </div>
          <div class="lab-controls">
            <button type="button" class="btn-primary" data-act="prepend">Chèn đầu danh sách</button>
            <button type="button" class="btn-chip" data-act="reverse">Đảo thứ tự</button>
            <button type="button" data-act="reset">Reset</button>
          </div>
          <div class="lab-controls" data-stats></div>
          <div data-list style="display:flex;flex-direction:column;gap:0.4rem;"></div>
          <div class="log-box" data-log></div>
        `;

        const listEl = box.querySelector("[data-list]");
        const statsEl = box.querySelector("[data-stats]");
        const logEl = box.querySelector("[data-log]");
        const modeBtns = box.querySelectorAll("[data-mode]");
        let domUid = 1;

        function createDomRow(item) {
          const row = document.createElement("div");
          row.className = "vote-card";
          row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:0.6rem;flex-wrap:wrap;";
          const uid = domUid++;
          row.dataset.domId = String(uid);
          row.dataset.itemId = item.id;
          row.innerHTML = `
            <span class="mono" data-lbl style="font-weight:700;min-width:110px;"></span>
            <span class="badge mono" data-did>DOM#${uid}</span>
            <input class="lab-input mono" style="flex:1;min-width:150px;padding:0.3rem 0.5rem;font-size:0.8rem;" value="Ghi chú của ${item.label}" aria-label="Ghi chú">
          `;
          row.querySelector("[data-lbl]").textContent = `${item.label} (id=${item.id})`;
          return row;
        }

        function reconcile(actionName) {
          let created = 0, moved = 0, textMutated = 0;

          if (useKey) {
            const byKey = new Map();
            mountedNodes.forEach((n) => byKey.set(n.dataset.itemId, n));
            const nextNodes = [];
            items.forEach((it, idx) => {
              let node = byKey.get(it.id);
              if (!node) {
                node = createDomRow(it);
                created += 1;
              } else {
                const oldIdx = mountedNodes.indexOf(node);
                if (oldIdx !== idx) moved += 1;
              }
              nextNodes.push(node);
            });
            mountedNodes = nextNodes;
          } else {
            const nextNodes = [];
            items.forEach((it, idx) => {
              let node = mountedNodes[idx];
              if (!node) {
                node = createDomRow(it);
                created += 1;
              } else {
                const lblEl = node.querySelector("[data-lbl]");
                const nextText = `${it.label} (id=${it.id})`;
                if (lblEl.textContent !== nextText) {
                  lblEl.textContent = nextText;
                  textMutated += 1;
                }
                node.dataset.itemId = it.id;
              }
              nextNodes.push(node);
            });
            mountedNodes = nextNodes;
          }

          listEl.innerHTML = "";
          mountedNodes.forEach((n) => {
            const inpVal = n.querySelector("input").value;
            const itemName = n.querySelector("[data-lbl]").textContent;
            const mismatched = !inpVal.includes(itemName.split(" ")[1]);
            n.classList.toggle("is-wrong", !useKey && mismatched);
            n.classList.toggle("is-right", useKey);
            listEl.appendChild(n);
          });

          stats = { created, moved, textMutated };
          statsEl.innerHTML = `
            <span class="badge badge-blue mono">DOM Created: ${stats.created}</span>
            <span class="badge badge-brand mono">DOM Moved: ${stats.moved}</span>
            <span class="badge ${stats.textMutated > 0 ? "badge-danger" : "badge-brand"} mono">Text Mutated: ${stats.textMutated}</span>
          `;

          logEl.textContent = actionName === "Init"
            ? "Mẹo: Hãy gõ vào ô input hoặc chú ý chữ 'Ghi chú của Mục ...' rồi bấm 'Chèn đầu danh sách' hoặc 'Đảo thứ tự'."
            : `[${actionName}] Chế độ: ${useKey ? "Có key" : "Không key"}\n` +
              `Created=${created}, Moved=${moved}, TextMutated=${textMutated}.\n` +
              (useKey
                ? "✓ DOM#id và <input> đi theo đúng item của nó, không ghi đè chéo dữ liệu."
                : (textMutated > 0 ? "✗ DOM#id đứng yên theo index! Nhãn chữ bị ghi đè sang item mới nhưng <input> vẫn kẹt nội dung cũ (viền đỏ)!" : "Chưa có xáo trộn index."));
        }

        function reset() {
          nextId = 4;
          domUid = 1;
          items = [
            { id: "A", label: "Mục A" },
            { id: "B", label: "Mục B" },
            { id: "C", label: "Mục C" }
          ];
          mountedNodes = [];
          reconcile("Init");
        }

        modeBtns.forEach((b) => {
          b.addEventListener("click", () => {
            useKey = b.dataset.mode === "key";
            modeBtns.forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
            reset();
          });
        });

        box.querySelector('[data-act="prepend"]').addEventListener("click", () => {
          const ch = String.fromCharCode(64 + nextId);
          nextId += 1;
          items = [{ id: ch, label: `Mục ${ch}` }, ...items];
          reconcile("Chèn đầu danh sách");
        });

        box.querySelector('[data-act="reverse"]').addEventListener("click", () => {
          items = [...items].reverse();
          reconcile("Đảo thứ tự");
        });

        box.querySelector('[data-act="reset"]').addEventListener("click", reset);
        reset();
      }
    },
    {
      id: "step-2",
      num: 2,
      title: "Fine-Grained Signals vs Full-Tree Re-render — Ai phải chạy lại?",
      problem: "Khi chỉ một biến số đếm (count) thay đổi, Virtual DOM truyền thống phải chạy lại toàn bộ hàm render của Component cha và đối chiếu xuống cây con; liệu có thể bỏ qua toàn bộ cây trung gian?",
      theory: {
        summary: "Signals đăng ký thuê bao trực tiếp từ biểu thức đọc dữ liệu tới ô DOM cụ thể, không cần duyệt lại cây component.",
        formula: "V-DOM: O(Subtree_Size) diff  |  Signals: O(1) direct subscriber update",
        cards: [
          { label: "V-DOM Re-render", desc: "State nằm ở App/Main → gọi lại App, Header, Main, CounterCard, CountText (duyệt 5 node) để tìm ra đúng 1 chữ đổi." },
          { label: "Signals Fine-Grained", desc: "Component chỉ chạy 1 lần lúc mount; signal.set() đánh thức duy nhất node CountText (1 node)." },
          { label: "Graph phụ thuộc", desc: "Độ phức tạp cập nhật phụ thuộc vào số nơi dùng biến đó chứ không phụ thuộc độ sâu cây UI." }
        ],
        steps: [
          "Chọn chế độ: V-DOM Re-render toàn nhánh hoặc Signals Fine-Grained.",
          "Bấm '+1 count' để tăng giá trị count.",
          "Đếm số node bị gọi hàm / đối chiếu (Visited) so với số node thực sự đổi trên DOM."
        ]
      },
      points: [
        "V-DOM tách biệt mô tả và DOM thật nhưng phải tốn CPU dựng lại VNode tree và chạy Diffing.",
        "Fine-Grained Reactivity (SolidJS, Svelte 5 Runes, Preact Signals) bỏ qua bước Diffing cây.",
        "Chỉ những text node hoặc thuộc tính đăng ký đọc Signal mới thực thi lại khi Signal đổi."
      ],
      quiz: {
        q: "Trong cây gồm 6 component (App → Header, Main → Sidebar, CounterCard → CountText), khi CountText dùng Signal của count và count tăng lên 1, có bao nhiêu component phải re-render?",
        options: [
          "Cả 6 component phải chạy lại để kiểm tra",
          "Chỉ duy nhất node đọc count (CountText = 1 node) cập nhật trực tiếp",
          "Main, CounterCard và CountText (3 node)"
        ],
        answer: 1,
        explain: "Signals nối thẳng từ biến count tới text node của CountText, bỏ qua hoàn toàn App, Main và CounterCard."
      },
      mount(box) {
        let mode = "vdom"; // vdom | signals
        let count = 0;
        let totalVisited = 0;

        const nodes = [
          { id: "App", x: 250, y: 20, parent: null },
          { id: "Header", x: 110, y: 88, parent: "App" },
          { id: "Main", x: 380, y: 88, parent: "App" },
          { id: "UserBadge", x: 110, y: 158, parent: "Header" },
          { id: "CounterCard", x: 380, y: 158, parent: "Main" },
          { id: "CountText", x: 380, y: 224, parent: "CounterCard" }
        ];

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Component Tree: V-DOM vs Signals</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-mode="vdom" aria-pressed="true">V-DOM Re-render toàn nhánh</button>
              <button type="button" class="btn-chip" data-mode="signals" aria-pressed="false">Signals Fine-Grained</button>
            </div>
          </div>
          <div class="lab-controls">
            <button type="button" class="btn-primary" data-act="inc">+1 count (Hiện tại: 0)</button>
            <button type="button" class="btn-chip" data-act="reset">Reset</button>
          </div>
          <div class="lab-controls" data-stats></div>
          <div class="svg-panel" data-svg></div>
          <div class="log-box" data-log></div>
        `;

        const modeBtns = box.querySelectorAll("[data-mode]");
        const incBtn = box.querySelector('[data-act="inc"]');
        const statsEl = box.querySelector("[data-stats]");
        const svgEl = box.querySelector("[data-svg]");
        const logEl = box.querySelector("[data-log]");

        function render(lastHit) {
          modeBtns.forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === mode ? "true" : "false"));
          incBtn.textContent = `+1 count (Hiện tại: ${count})`;

          const hitSet = new Set(lastHit);
          const visitedLast = lastHit.length;

          statsEl.innerHTML = `
            <span class="badge ${visitedLast > 1 ? "badge-warn" : "badge-brand"} mono">Node đã duyệt lần vừa rồi: ${visitedLast} / 6</span>
            <span class="badge badge-brand mono">DOM thật cập nhật: ${count > 0 ? 1 : 0}</span>
            <span class="badge mono">Tổng lượt duyệt tích lũy: ${totalVisited}</span>
          `;

          const pos = new Map(nodes.map((n) => [n.id, n]));
          const edgesSvg = nodes.filter((n) => n.parent).map((n) => {
            const p = pos.get(n.parent);
            const activeEdge = mode === "vdom" && hitSet.has(n.id) && hitSet.has(p.id);
            return `<line x1="${p.x}" y1="${p.y + 34}" x2="${n.x}" y2="${n.y}" stroke="${activeEdge ? "var(--warn)" : "var(--border)"}" stroke-width="${activeEdge ? 2.5 : 1.8}"/>`;
          }).join("");

          const signalWire = mode === "signals"
            ? `<path d="M 488 225 C 515 225, 515 241, 450 241" fill="none" stroke="var(--brand)" stroke-width="2.2" stroke-dasharray="4 3"/>
               <rect x="468" y="196" width="112" height="28" rx="6" fill="var(--brand-soft)" stroke="var(--brand)"/>
               <text x="524" y="214" text-anchor="middle" font-size="11" font-weight="700" fill="var(--brand)">Signal(count=${count})</text>`
            : "";

          const nodesSvg = nodes.map((n) => {
            const isTarget = n.id === "CountText";
            const isVisited = hitSet.has(n.id);
            let fill = "var(--surface-alt)", stroke = "var(--border)", tc = "var(--text)";
            if (isVisited && isTarget) {
              fill = "var(--brand-soft)"; stroke = "var(--brand)"; tc = "var(--brand)";
            } else if (isVisited) {
              fill = "var(--warn-soft)"; stroke = "var(--warn)"; tc = "var(--warn)";
            }
            const sub = isTarget ? `count=${count}` : (isVisited ? "re-render/diff" : "idle");
            return `
              <rect x="${n.x - 64}" y="${n.y}" width="128" height="34" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${isVisited ? 2.2 : 1.2}"/>
              <text x="${n.x}" y="${n.y + 15}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${tc}">${n.id}</text>
              <text x="${n.x}" y="${n.y + 28}" text-anchor="middle" font-size="9.5" fill="var(--muted)">${sub}</text>
            `;
          }).join("");

          svgEl.innerHTML = `
            <svg viewBox="0 0 600 272" width="600" height="272" role="img" aria-label="Component Graph">
              ${edgesSvg}
              ${signalWire}
              ${nodesSvg}
            </svg>
          `;

          logEl.textContent = count === 0
            ? "Bấm '+1 count' để xem cây Component phản ứng trong từng chế độ."
            : mode === "vdom"
              ? `[V-DOM] setState(count=${count}) ở App → Gọi lại hàm render của 5 node (${lastHit.join(" → ")}) chỉ để phát hiện mỗi CountText thay đổi.`
              : `[Signals] setCount(${count}) → Bắn thẳng tới subscriber duy nhất là CountText (1 node). App, Main, CounterCard không chạy lại.`;
        }

        modeBtns.forEach((b) => {
          b.addEventListener("click", () => {
            mode = b.dataset.mode;
            count = 0;
            totalVisited = 0;
            render([]);
          });
        });

        incBtn.addEventListener("click", () => {
          count += 1;
          const hit = mode === "vdom" ? ["App", "Header", "Main", "CounterCard", "CountText"] : ["CountText"];
          totalVisited += hit.length;
          render(hit);
        });

        box.querySelector('[data-act="reset"]').addEventListener("click", () => {
          count = 0;
          totalVisited = 0;
          render([]);
        });

        render([]);
      }
    },
    {
      id: "step-3",
      num: 3,
      title: "State Batching (Microtask Queue) — Gộp 3 lệnh setState thành 1 lần Render",
      problem: "Trong một hàm xử lý click, ta thường gọi liền setA(1); setB(2); setC(3);. Nếu mỗi lệnh đều render ngay lập tức, màn hình sẽ bị vẽ thừa 3 lần và lộ trạng thái nửa vời.",
      theory: {
        summary: "Automatic Batching đẩy các lệnh cập nhật vào hàng đợi và chỉ xả (flush) Render một lần duy nhất trong Microtask cuối tick hiện tại.",
        formula: "Sync: 3 setState = 3 Renders  |  Microtask Batching: N setState = 1 Coalesced Render",
        cards: [
          { label: "Batching TẮT (Sync)", desc: "Mỗi lệnh setX lập tức chạy render() đồng bộ: tạo 3 lần render và 2 trạng thái trung gian lệch nhau." },
          { label: "Batching BẬT", desc: "Đánh dấu dirty=true rồi lên lịch queueMicrotask(flush); khi Call Stack rỗng mới render đúng 1 lần." },
          { label: "Coalescing", desc: "Kể cả gọi setA 100 lần trong 1 vòng lặp, DOM cuối cùng cũng chỉ cập nhật 1 lần." }
        ],
        steps: [
          "Chọn Batching BẬT hoặc TẮT.",
          "Bấm 'Chạy: setA(1); setB(2); setC(3);' để kích hoạt chuỗi 3 lệnh gán state.",
          "Theo dõi nhật ký Call Stack vs Microtask Queue và đếm tổng số lần Render."
        ]
      },
      points: [
        "Gom state (Batching) loại bỏ hiện tượng UI nhấp nháy ở các trạng thái trung gian (tearing).",
        "queueMicrotask() chạy ngay sau khi đoạn JS hiện tại kết thúc nhưng trước khi trình duyệt vẽ lại khung hình (Paint).",
        "React 18+, Vue 3 và Solid đều bật Automatic Batching mặc định cho mọi ngữ cảnh bất đồng bộ."
      ],
      quiz: {
        q: "Khi Batching BẬT và chạy đoạn mã: setA(1); setB(2); setC(3); trong một hàm bất kỳ, hàm render() sẽ chạy bao nhiêu lần?",
        options: [
          "3 lần tương ứng 3 biến a, b, c",
          "1 lần duy nhất trong Microtask sau khi cả 3 biến đã cập nhật xong",
          "0 lần vì phải đợi setTimeout 16ms"
        ],
        answer: 1,
        explain: "Các lệnh setState ghi nhận giá trị mới và xếp lịch 1 microtask duy nhất (nhờ cờ pendingFlush), nên render chỉ chạy 1 lần với đủ (1, 2, 3)."
      },
      mount(box) {
        let batching = true;
        let state = { a: 0, b: 0, c: 0 };
        let renderCount = 0;
        let logs = [];

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">State Batching &amp; Microtask Flush</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-batch aria-pressed="true">Batching: BẬT</button>
            </div>
          </div>
          <div class="lab-controls">
            <button type="button" class="btn-primary mono" data-act="run">setA(1); setB(2); setC(3);</button>
            <button type="button" class="btn-chip" data-act="reset">Reset</button>
          </div>
          <div class="lab-controls" data-stats></div>
          <div class="split-2" data-queues></div>
          <div class="log-box" data-log></div>
        `;

        const batchBtn = box.querySelector("[data-batch]");
        const statsEl = box.querySelector("[data-stats]");
        const queuesEl = box.querySelector("[data-queues]");
        const logEl = box.querySelector("[data-log]");

        function updateUI(stackText, microText) {
          batchBtn.setAttribute("aria-pressed", batching ? "true" : "false");
          batchBtn.textContent = `Batching: ${batching ? "BẬT" : "TẮT"}`;

          statsEl.innerHTML = `
            <span class="badge badge-blue mono">State = { a:${state.a}, b:${state.b}, c:${state.c} }</span>
            <span class="badge ${renderCount > 1 ? "badge-danger" : "badge-brand"} mono">Render Count: ${renderCount}</span>
          `;

          queuesEl.innerHTML = `
            <div class="vote-card">
              <strong>Call Stack (Đồng bộ)</strong>
              <div class="mono" style="margin-top:0.35rem;font-size:0.78rem;white-space:pre-line;">${stackText}</div>
            </div>
            <div class="vote-card ${batching && renderCount === 1 ? "is-right" : ""}">
              <strong>Microtask Queue (Flush)</strong>
              <div class="mono" style="margin-top:0.35rem;font-size:0.78rem;white-space:pre-line;">${microText}</div>
            </div>
          `;

          logEl.textContent = logs.length ? logs.join("\n") : "Bấm 'setA(1); setB(2); setC(3);' để so sánh số lần render.";
        }

        function runBatchDemo() {
          state = { a: 0, b: 0, c: 0 };
          renderCount = 0;
          logs = [];
          const nextStep = state.a === 0 ? 1 : state.a + 1;

          if (!batching) {
            state.a = nextStep;
            renderCount += 1;
            logs.push(`1. setA(${nextStep}) → Render #${renderCount} (LỆCH STATE: a=${state.a}, b=${state.b}, c=${state.c})`);
            state.b = nextStep + 1;
            renderCount += 1;
            logs.push(`2. setB(${nextStep + 1}) → Render #${renderCount} (LỆCH STATE: a=${state.a}, b=${state.b}, c=${state.c})`);
            state.c = nextStep + 2;
            renderCount += 1;
            logs.push(`3. setC(${nextStep + 2}) → Render #${renderCount} (Đủ: a=${state.a}, b=${state.b}, c=${state.c})`);
            updateUI(
              `setA(${nextStep}) -> render() #1\nsetB(${nextStep + 1}) -> render() #2\nsetC(${nextStep + 2}) -> render() #3`,
              "(Trống — đã render đồng bộ 3 lần ngay trên Stack)"
            );
          } else {
            let scheduled = false;
            const queueFlush = (label) => {
              if (!scheduled) {
                scheduled = true;
                logs.push(`${label} → queueMicrotask(flushRender) [Đã xếp lịch]`);
              } else {
                logs.push(`${label} → Gộp vào microtask đang chờ (skip schedule)`);
              }
            };
            state.a = nextStep; queueFlush(`1. setA(${nextStep})`);
            state.b = nextStep + 1; queueFlush(`2. setB(${nextStep + 1})`);
            state.c = nextStep + 2; queueFlush(`3. setC(${nextStep + 2})`);

            queueMicrotask(() => {
              renderCount += 1;
              logs.push(`4. [Microtask] flushRender() → Render #${renderCount} duy nhất với {a:${state.a}, b:${state.b}, c:${state.c}}`);
              updateUI(
                `setA(${nextStep}) [mark dirty]\nsetB(${nextStep + 1}) [coalesced]\nsetC(${nextStep + 2}) [coalesced]`,
                `flushRender() -> 1 lần Render sạch (a=${state.a}, b=${state.b}, c=${state.c})`
              );
            });
          }
        }

        batchBtn.addEventListener("click", () => {
          batching = !batching;
          state = { a: 0, b: 0, c: 0 };
          renderCount = 0;
          logs = [];
          updateUI("(Chưa chạy)", "(Chưa xếp lịch)");
        });
        box.querySelector('[data-act="run"]').addEventListener("click", runBatchDemo);
        box.querySelector('[data-act="reset"]').addEventListener("click", () => {
          state = { a: 0, b: 0, c: 0 };
          renderCount = 0;
          logs = [];
          updateUI("(Chưa chạy)", "(Chưa xếp lịch)");
        });
        updateUI("(Chưa chạy)", "(Chưa xếp lịch)");
      }
    }
  ]
};

// ============================================================================
// 5. TEMPLATE ENGINE
// ============================================================================
window.BYOX_LABS["template-engine"] = {
  summary: "Template Engine tách chuỗi HTML thành Token rồi dựng AST để biên dịch thành hàm JS nối chuỗi siêu nhanh, đồng thời bắt buộc Auto-Escape đầu ra để chặn XSS/SSTI và lưu cache hàm đã biên dịch thay vì parse Regex lại trên mỗi request.",
  chapters: [
    {
      id: "step-1",
      num: 1,
      title: "Lexer → AST → Compiled JS Function — Từ Template ra Mã thực thi",
      problem: "Nếu chỉ dùng replace() đơn giản, template không thể xử lý điều kiện {{#if ...}} lồng nhau; ta cần biến văn bản thành cây cú pháp AST rồi sinh mã JavaScript.",
      theory: {
        summary: "Chuỗi template đi qua 3 tầng: Lexer cắt token, Parser dựng cây AST có nhánh rẽ, và Compiler sinh mã hàm JS.",
        formula: "Template String → Tokens[] → AST Tree → new Function('data', code)",
        cards: [
          { label: "Lexer (Tokenizer)", desc: "Cắt chuỗi thành các token TEXT, VAR ({{user}}), IF_OPEN ({{#if vip}}), IF_CLOSE ({{/if}})." },
          { label: "AST (Cây cú pháp)", desc: "Gom nội dung giữa {{#if}} và {{/if}} làm mảng con (children) của nút điều kiện." },
          { label: "Codegen", desc: "Dịch từng nút AST thành lệnh out += ... hoặc if (data.vip) { ... } để chạy trực tiếp bằng JS Engine." }
        ],
        steps: [
          "Sửa template đầu vào (hỗ trợ {{biến}} và {{#if biến}}...{{/if}}).",
          "Đổi dữ liệu JSON (vip: true/false hoặc tên user) để xem nhánh điều kiện rẽ.",
          "Quan sát đồng bộ cả 4 ô: Tokens, AST, Mã JS sinh ra và kết quả HTML cuối."
        ]
      },
      points: [
        "Lexer không hiểu cấu trúc lồng nhau; chỉ đến bước Parser mới gom cặp {{#if}}...{{/if}} thành cây AST.",
        "Codegen biến AST thành một hàm JavaScript nối chuỗi thuần túy, giúp V8 tối ưu như code viết tay.",
        "Tách pha Compile (lúc khởi động) và pha Render (lúc có request) là bí quyết hiệu năng của mọi template engine."
      ],
      quiz: {
        q: "Trong một Template Engine chuẩn biên dịch (compiled), bước nào biến cặp thẻ {{#if vip}}...{{/if}} thành cấu trúc cây lồng nhau?",
        options: [
          "Lexer (Tokenizer)",
          "Parser xây dựng AST (Abstract Syntax Tree)",
          "Auto-Escaper"
        ],
        answer: 1,
        explain: "Lexer chỉ cắt luồng ký tự thành danh sách token phẳng; Parser dùng ngăn xếp (stack) để ghép mở/đóng thành cây AST."
      },
      mount(box) {
        let vip = true;
        let user = "An";
        const defaultTpl = "Xin chào {{user}}, {{#if vip}}bạn là thành viên VIP!{{/if}}";

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Live Compiler: Lexer → AST → JS Codegen</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-vip aria-pressed="true">vip: true</button>
            </div>
          </div>
          <div class="split-2">
            <div>
              <label style="font-size:0.8rem;color:var(--muted);">Template:</label>
              <input class="lab-input mono" data-tpl value="${defaultTpl}" style="margin-top:0.25rem;">
            </div>
            <div>
              <label style="font-size:0.8rem;color:var(--muted);">Dữ liệu user (JSON):</label>
              <input class="lab-input mono" data-user value="${user}" style="margin-top:0.25rem;">
            </div>
          </div>
          <div class="split-2">
            <div class="log-box" data-tok style="margin:0;"></div>
            <div class="log-box" data-ast style="margin:0;"></div>
          </div>
          <div class="split-2">
            <div class="log-box" data-js style="margin:0;"></div>
            <div class="log-box" data-out style="margin:0;border-color:var(--brand);"></div>
          </div>
        `;

        const vipBtn = box.querySelector("[data-vip]");
        const tplInput = box.querySelector("[data-tpl]");
        const userInput = box.querySelector("[data-user]");
        const tokEl = box.querySelector("[data-tok]");
        const astEl = box.querySelector("[data-ast]");
        const jsEl = box.querySelector("[data-js]");
        const outEl = box.querySelector("[data-out]");

        function tokenize(src) {
          const tokens = [];
          const re = /\{\{([\s\S]*?)\}\}/g;
          let last = 0;
          let m;
          while ((m = re.exec(src)) !== null) {
            if (m.index > last) tokens.push({ type: "TEXT", value: src.slice(last, m.index) });
            const tag = m[1].trim();
            if (tag.startsWith("#if ")) tokens.push({ type: "IF_OPEN", key: tag.slice(4).trim() });
            else if (tag === "/if") tokens.push({ type: "IF_CLOSE" });
            else if (tag) tokens.push({ type: "VAR", key: tag });
            last = re.lastIndex;
          }
          if (last < src.length) tokens.push({ type: "TEXT", value: src.slice(last) });
          return tokens;
        }

        function parse(tokens) {
          const root = { type: "ROOT", children: [] };
          const stack = [root];
          for (const tk of tokens) {
            const top = stack[stack.length - 1];
            if (tk.type === "IF_OPEN") {
              const node = { type: "IF", key: tk.key, children: [] };
              top.children.push(node);
              stack.push(node);
            } else if (tk.type === "IF_CLOSE") {
              if (stack.length <= 1) throw new Error("Thừa {{/if}} không có {{#if}} mở tương ứng");
              stack.pop();
            } else {
              top.children.push(tk);
            }
          }
          if (stack.length > 1) throw new Error("Thiếu thẻ đóng {{/if}}");
          return root;
        }

        function compileCode(node, indent = "  ") {
          const lines = [];
          for (const ch of node.children) {
            if (ch.type === "TEXT") {
              lines.push(`${indent}out += ${JSON.stringify(ch.value)};`);
            } else if (ch.type === "VAR") {
              const safeKey = ch.key.replace(/[^a-zA-Z0-9_]/g, "");
              lines.push(`${indent}out += esc(data.${safeKey || "undefined"});`);
            } else if (ch.type === "IF") {
              const safeKey = ch.key.replace(/[^a-zA-Z0-9_]/g, "");
              lines.push(`${indent}if (data.${safeKey || "false"}) {`);
              lines.push(...compileCode(ch, indent + "  "));
              lines.push(`${indent}}`);
            }
          }
          return lines;
        }

        function render() {
          vipBtn.setAttribute("aria-pressed", vip ? "true" : "false");
          vipBtn.textContent = `vip: ${vip}`;
          const src = tplInput.value;
          const data = { user: userInput.value, vip };

          try {
            const tokens = tokenize(src);
            tokEl.textContent = "1. TOKENS:\n" + tokens.map((t) =>
              t.type === "TEXT" ? `TEXT(${JSON.stringify(t.value)})` : `${t.type}(${t.key || ""})`
            ).join("\n");

            const ast = parse(tokens);
            astEl.textContent = "2. AST:\n" + JSON.stringify(ast, null, 2);

            const bodyLines = ['let out = "";', ...compileCode(ast), "return out;"];
            const fnBody = bodyLines.join("\n");
            jsEl.textContent = "3. COMPILED JS:\nfunction render(data, esc) {\n" + fnBody + "\n}";

            const esc = (v) => String(v == null ? "" : v)
              .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
            const compiled = new Function("data", "esc", fnBody);
            const html = compiled(data, esc);
            outEl.textContent = `4. OUTPUT (${JSON.stringify(data)}):\n${html}`;
          } catch (err) {
            astEl.textContent = "Lỗi Parse AST: " + err.message;
            jsEl.textContent = "(Chờ cú pháp hợp lệ)";
            outEl.textContent = "(Không thể thực thi)";
          }
        }

        vipBtn.addEventListener("click", () => { vip = !vip; render(); });
        tplInput.addEventListener("input", render);
        userInput.addEventListener("input", render);
        render();
      }
    },
    {
      id: "step-2",
      num: 2,
      title: "Auto-Escaping vs XSS / SSTI — Khử độc ký tự HTML nguy hiểm",
      problem: "Nếu nối trực tiếp chuỗi người dùng nhập vào HTML bằng innerHTML hoặc template không escape, kẻ tấn công có thể chèn thẻ <script> hoặc <img onerror=...> để đánh cắp cookie.",
      theory: {
        summary: "Auto-Escaping thay thế mọi ký tự cấu trúc HTML (<, >, &, \", ') thành HTML Entity trước khi ghép vào trang.",
        formula: "< → &lt;   |   > → &gt;   |   \" → &quot;   |   & → &amp;",
        cards: [
          { label: "Auto-Escape TẮT", desc: "Trình duyệt diễn giải chuỗi người dùng nhập như mã HTML/JS thực thụ → kích hoạt XSS." },
          { label: "Auto-Escape BẬT", desc: "Biến <img...> thành &lt;img...&gt;, trình duyệt chỉ in ra đúng dòng chữ vô hại." },
          { label: "Ngữ cảnh (Context)", desc: "Escape HTML Body khác với escape trong thuộc tính URL (javascript:) hay khối <script>." }
        ],
        steps: [
          "Chọn mẫu input từ người dùng: Bình thường, <script>alert(1)</script>, hoặc <img src=x onerror=\"stealCookie()\">.",
          "Bật/tắt công tắc Auto-Escape.",
          "So sánh mã HTML thô sinh ra và kết quả trình duyệt thực thi trong hộp Sandbox."
        ]
      },
      points: [
        "Kẻ tấn công không cần dùng thẻ <script>; các thuộc tính sự kiện như <img onerror=...> vẫn chạy JS qua innerHTML.",
        "Auto-Escaping mặc định (như React JSX, Jinja2, Go html/template) khóa XSS ngay tại tầng xuất dữ liệu.",
        "Chỉ dùng raw/unescaped HTML khi chuỗi đã đi qua bộ lọc HTML Sanitizer tin cậy."
      ],
      quiz: {
        q: "Tại sao payload <img src=x onerror=\"stealCookie()\"> nguy hiểm hơn <script> khi gán vào DOM qua innerHTML?",
        options: [
          "Vì ảnh tải nhanh hơn script",
          "Vì HTML5 chặn chạy <script> chèn qua innerHTML, nhưng vẫn kích hoạt sự kiện onerror trên thẻ <img>",
          "Vì <img> tự động vượt qua chính sách Auto-Escape"
        ],
        answer: 1,
        explain: "Chuẩn HTML5 bỏ qua <script> tạo bằng innerHTML, nhưng vẫn tải <img src=x> và chạy mã JS trong onerror ngay khi lỗi ảnh xảy ra."
      },
      mount(box, helpers) {
        const presets = [
          { label: "Bình thường", val: "Minh Nguyen" },
          { label: "<script>alert(1)<\/script>", val: "<script>alert(1)<\/script>" },
          { label: "<img src=x onerror=...>", val: '<img src=x onerror="stealCookie()">' }
        ];
        let autoEscape = true;
        let userVal = presets[2].val;

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">XSS Defense: Auto-Escape Sandbox</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-esc aria-pressed="true">Auto-Escape: BẬT</button>
            </div>
          </div>
          <div class="lab-controls">
            ${presets.map((p, i) => `<button type="button" class="btn-chip" data-pre="${i}">${helpers.escHtml(p.label)}</button>`).join("")}
          </div>
          <input class="lab-input mono" data-inp value="${helpers.escHtml(userVal)}" aria-label="Dữ liệu người dùng nhập">
          <div class="split-2">
            <div class="log-box" data-html-src style="margin:0;"></div>
            <div class="vote-card" data-sandbox style="margin:0;"></div>
          </div>
        `;

        const escBtn = box.querySelector("[data-esc]");
        const inp = box.querySelector("[data-inp]");
        const srcEl = box.querySelector("[data-html-src]");
        const sboxEl = box.querySelector("[data-sandbox]");

        function detectXss(str) {
          return /<\s*script\b|on\w+\s*=|javascript:/i.test(str);
        }

        function render() {
          escBtn.setAttribute("aria-pressed", autoEscape ? "true" : "false");
          escBtn.textContent = `Auto-Escape: ${autoEscape ? "BẬT" : "TẮT"}`;

          const raw = inp.value;
          const escaped = helpers.escHtml(raw).replace(/'/g, "&#39;");
          const outputCode = autoEscape
            ? `<div class="greeting">Xin chào ${escaped}!</div>`
            : `<div class="greeting">Xin chào ${raw}!</div>`;

          srcEl.textContent = `HTML sinh ra từ Template:\n${outputCode}`;

          const xssActive = !autoEscape && detectXss(raw);
          sboxEl.className = `vote-card ${xssActive ? "is-wrong" : "is-right"}`;
          if (xssActive) {
            sboxEl.innerHTML = `
              <strong style="color:var(--danger);">⚠ XSS PAYLOAD ĐÃ THỰC THI!</strong>
              <div style="margin-top:0.35rem;font-size:0.84rem;">Trình duyệt phân tích thẻ thô và kích hoạt script độc hại:</div>
              <div class="mono" style="margin-top:0.3rem;padding:0.35rem;border-radius:6px;background:var(--danger-soft);color:var(--danger);font-size:0.78rem;">ALERT: Đã đọc document.cookie từ ${helpers.escHtml(raw)}</div>
            `;
          } else {
            sboxEl.innerHTML = `
              <strong style="color:var(--brand);">✓ An toàn (Chỉ hiện văn bản thuần)</strong>
              <div style="margin-top:0.35rem;font-size:0.86rem;">Xin chào <span class="mono">${helpers.escHtml(raw)}</span>!</div>
              <div style="margin-top:0.3rem;font-size:0.76rem;color:var(--muted);">Các dấu &lt; &gt; đã được vô hiệu hóa thành HTML Entity.</div>
            `;
          }
        }

        escBtn.addEventListener("click", () => { autoEscape = !autoEscape; render(); });
        inp.addEventListener("input", render);
        box.querySelectorAll("[data-pre]").forEach((b) => {
          b.addEventListener("click", () => {
            inp.value = presets[Number(b.dataset.pre)].val;
            render();
          });
        });
        render();
      }
    },
    {
      id: "step-3",
      num: 3,
      title: "Parse Regex mỗi Request vs Pre-compiled Function — Đột phá thông lượng",
      problem: "Nếu web server cứ nhận 1 HTTP request lại lấy Regex đi cắt lại chuỗi HTML template từ đầu, CPU sẽ kiệt quệ khi tải đạt vài nghìn request/giây.",
      theory: {
        summary: "Pre-compile chuyển bước phân tích cú pháp (Parsing) ra khỏi vòng lặp request, chỉ giữ lại Closure nối chuỗi cực nhẹ trong RAM.",
        formula: "Throughput_max = 1000ms / Latency_ms  |  CPU_used = RPS × Latency_ms",
        cards: [
          { label: "Regex mỗi Request", desc: "Tốn thời gian quét chuỗi O(Tags × TemplateLen) + cấp phát mảng match trên mọi request." },
          { label: "Pre-compiled Closure", desc: "Parse 1 lần lúc khởi động; lúc chạy chỉ cộng chuỗi O(Tags) với chi phí micro-giây." },
          { label: "Tỷ lệ bão hòa 1 Core", desc: "Nếu RPS × Latency > 1000ms/s, CPU 1 core đạt 100% và hàng đợi request bị ứ đọng." }
        ],
        steps: [
          "Tăng số lượng biểu thức {{tag}} trong template (Độ phức tạp 5..100 tags).",
          "Tăng tải truy cập RPS (100..5000 requests/giây).",
          "So sánh mức chiếm dụng CPU 1 Core và thông lượng tối đa giữa hai kiến trúc."
        ]
      },
      points: [
        "Compile 1 lần — Render nhiều lần giúp giảm độ trễ xử lý template hàng chục lần.",
        "Ở 3000 RPS với template 40 tags, Regex-per-request làm tràn 100% CPU 1 core trong khi Pre-compiled chỉ tốn dưới 10%.",
        "Đây là lý do các engine như Handlebars, Pug, EJS đều có tùy chọn cache hàm đã biên dịch ở môi trường production."
      ],
      quiz: {
        q: "Nếu một template mất 0.8ms để parse+render bằng Regex mỗi request, 1 nhân CPU có thể phục vụ tối đa khoảng bao nhiêu RPS?",
        options: [
          "Khoảng 1.250 RPS (1000ms / 0.8ms)",
          "Khoảng 12.500 RPS",
          "Không giới hạn vì Regex chạy song song"
        ],
        answer: 0,
        explain: "1 giây = 1000ms trên 1 nhân CPU; chia cho 0.8ms/request cho trần lý thuyết 1000 / 0.8 = 1.250 RPS."
      },
      mount(box, helpers) {
        let tags = 35;
        let rps = 1800;

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Regex Parse/Req vs Pre-compiled Cache Throughput</span>
          </div>
          <div class="split-2">
            <div class="slider-row">
              <label for="te-s3-tags">Số thẻ {{tag}} trong file</label>
              <input id="te-s3-tags" type="range" min="5" max="100" step="5" value="${tags}">
              <span class="mono" data-tval>${tags} tags</span>
            </div>
            <div class="slider-row">
              <label for="te-s3-rps">Tải truy cập (RPS)</label>
              <input id="te-s3-rps" type="range" min="100" max="5000" step="100" value="${rps}">
              <span class="mono" data-rval>${rps} req/s</span>
            </div>
          </div>
          <div class="attn-bars" data-bars></div>
          <div class="lab-controls" data-badges></div>
          <div class="log-box" data-log></div>
        `;

        const tRange = box.querySelector("#te-s3-tags");
        const rRange = box.querySelector("#te-s3-rps");
        const tVal = box.querySelector("[data-tval]");
        const rVal = box.querySelector("[data-rval]");
        const barsEl = box.querySelector("[data-bars]");
        const badgesEl = box.querySelector("[data-badges]");
        const logEl = box.querySelector("[data-log]");

        function render() {
          tVal.textContent = `${tags} tags`;
          rVal.textContent = `${rps} req/s`;

          // Latency model per request in ms
          const regexMs = 0.08 + tags * 0.022;
          const cachedMs = 0.008 + tags * 0.0014;

          const regexCpuPct = (rps * regexMs) / 10; // (rps*ms / 1000) * 100
          const cachedCpuPct = (rps * cachedMs) / 10;

          const maxRegexRps = Math.floor(1000 / regexMs);
          const maxCachedRps = Math.floor(1000 / cachedMs);
          const speedup = regexMs / cachedMs;

          barsEl.innerHTML = `
            <div class="bar-row">
              <span class="mono">Regex/Req CPU</span>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, regexCpuPct)}%;background:${regexCpuPct > 100 ? "var(--danger)" : "var(--warn)"};"></div></div>
              <span class="mono">${helpers.fmtNum(regexCpuPct, 0)}%</span>
            </div>
            <div class="bar-row">
              <span class="mono">Cached Closure</span>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, cachedCpuPct)}%;background:var(--brand);"></div></div>
              <span class="mono">${helpers.fmtNum(cachedCpuPct, 1)}%</span>
            </div>
          `;

          badgesEl.innerHTML = `
            <span class="badge ${regexCpuPct > 100 ? "badge-danger" : "badge-warn"} mono">Regex: ${helpers.fmtNum(regexMs, 3)} ms/req (Max ${maxRegexRps.toLocaleString()} RPS)</span>
            <span class="badge badge-brand mono">Cached: ${helpers.fmtNum(cachedMs, 3)} ms/req (Max ${maxCachedRps.toLocaleString()} RPS)</span>
            <span class="badge badge-blue mono">Nhanh hơn ${helpers.fmtNum(speedup, 1)}×</span>
          `;

          logEl.textContent =
            `Tải yêu cầu: ${rps} req/s với template ${tags} tags.\n` +
            `• Regex mỗi request: tốn ${helpers.fmtNum(rps * regexMs, 0)} ms CPU/giây ${regexCpuPct > 100 ? "→ QUÁ TẢI 1 CORE (>100%), rớt request!" : "→ còn chịu được."}\n` +
            `• Pre-compiled Cache: tốn ${helpers.fmtNum(rps * cachedMs, 1)} ms CPU/giây (${helpers.fmtNum(cachedCpuPct, 1)}% 1 core).`;
        }

        tRange.addEventListener("input", () => { tags = Number(tRange.value); render(); });
        rRange.addEventListener("input", () => { rps = Number(rRange.value); render(); });
        render();
      }
    }
  ]
};

// ============================================================================
// 6. BITTORRENT CLIENT
// ============================================================================
window.BYOX_LABS["bittorrent-client"] = {
  summary: "BitTorrent mã hóa siêu dữ liệu file bằng Bencode và định danh duy nhất qua InfoHash, bảo toàn sức khỏe bầy đàn bằng thuật toán chọn mảnh Rarest-First, rồi ép mọi peer hợp tác tải lên qua luật Tit-for-Tat và Optimistic Unchoke.",
  chapters: [
    {
      id: "step-1",
      num: 1,
      title: "Bencode Encoder & InfoHash — Dấu vân tay bất biến của tệp .torrent",
      problem: "Để hàng nghìn máy lạ tải chung một bộ file mà không bao giờ ghép nhầm file giả mạo cùng tên, file .torrent phải có một chuỗi định danh duy nhất gắn chặt với từng mảnh dữ liệu.",
      theory: {
        summary: "Bencode tuần tự hóa số, chuỗi, mảng và từ điển (khóa sắp xếp theo từ điển) một cách tất định để hàm băm InfoHash luôn khớp trên mọi máy.",
        formula: "Int: i<n>e | Str: <len>:<bytes> | List: l...e | Dict: d<sorted key><val>e | InfoHash = Hash(Bencode(info))",
        cards: [
          { label: "Bencode", desc: "Định dạng nhị phân gọn: i42e là số 42; 4:spam là chuỗi 'spam'; d...e là dict bắt buộc xếp key theo ASCII." },
          { label: "Dict 'info'", desc: "Chứa name, piece length và bảng băm pieces. Chỉ phần này được băm để tạo InfoHash." },
          { label: "Hiệu ứng Tuyết lở", desc: "Sửa đúng 1 ký tự trong 'name' hay 'piece length' sẽ tạo ra InfoHash mới hoàn toàn khác biệt." }
        ],
        steps: [
          "Chỉnh sửa trường announce (URL tracker), name (tên file), hoặc piece length.",
          "Bộ mã hóa Bencode sắp xếp khóa từ điển (announce trước info; bên trong info: name trước piece length) rồi xuất chuỗi chuẩn.",
          "Tính InfoHash trên phần Bencode của dict 'info' — thử đổi 1 ký tự để thấy InfoHash đảo lộn toàn bộ 40 ký tự hex."
        ]
      },
      points: [
        "Dict trong Bencode BẮT BUỘC sắp xếp khóa theo thứ tự bảng chữ cái để hai máy khác nhau luôn xuất cùng 1 chuỗi byte.",
        "InfoHash chỉ băm phần dict 'info', nên đổi URL tracker (announce) không làm đổi InfoHash của cùng một file.",
        "Nhờ hiệu ứng tuyết lở (avalanche effect), chỉ sai lệch 1 bit cũng làm InfoHash thay đổi ~50% các bit."
      ],
      quiz: {
        q: "Nếu hai file .torrent trỏ tới hai Tracker (trường announce) khác nhau nhưng có phần dict 'info' giống hệt nhau thì sao?",
        options: [
          "Hai file có InfoHash giống hệt nhau và các peer tải từ hai tracker vẫn chia sẻ mảnh cho nhau được",
          "InfoHash khác nhau hoàn toàn nên không ghép bầy đàn được",
          "Bencode bị lỗi vì thiếu khóa"
        ],
        answer: 0,
        explain: "InfoHash chỉ được băm từ khối Bencode của trường 'info', độc lập với trường 'announce' (tracker)."
      },
      mount(box) {
        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Live Bencode Encoder &amp; InfoHash</span>
          </div>
          <div class="split-2">
            <div>
              <label style="font-size:0.8rem;color:var(--muted);">announce (Tracker URL — không nằm trong InfoHash):</label>
              <input class="lab-input mono" data-ann value="http://tracker.byox.org:6969/announce" style="margin-top:0.2rem;">
            </div>
            <div>
              <label style="font-size:0.8rem;color:var(--muted);">info.name (Tên tệp):</label>
              <input class="lab-input mono" data-name value="ubuntu-24.04.iso" style="margin-top:0.2rem;">
            </div>
          </div>
          <div class="lab-controls">
            <label style="font-size:0.8rem;color:var(--muted);">info.piece length (bytes):</label>
            <select class="lab-select mono" data-plen>
              <option value="262144">262144 (256 KB)</option>
              <option value="524288" selected>524288 (512 KB)</option>
              <option value="1048576">1048576 (1 MB)</option>
            </select>
          </div>
          <div class="log-box" data-bencode></div>
          <div class="vote-card is-right" data-hash-box></div>
        `;

        const annEl = box.querySelector("[data-ann]");
        const nameEl = box.querySelector("[data-name]");
        const plenEl = box.querySelector("[data-plen]");
        const benEl = box.querySelector("[data-bencode]");
        const hashBox = box.querySelector("[data-hash-box]");

        function bencode(val) {
          if (typeof val === "number") return `i${Math.trunc(val)}e`;
          if (typeof val === "string") return `${val.length}:${val}`;
          if (Array.isArray(val)) return `l${val.map(bencode).join("")}e`;
          if (val && typeof val === "object") {
            const keys = Object.keys(val).sort();
            return `d${keys.map((k) => `${bencode(k)}${bencode(val[k])}`).join("")}e`;
          }
          return "";
        }

        // Deterministic 160-bit (40 hex chars) avalanche hash simulator over bencoded info dict
        function simInfoHash(str) {
          const seeds = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
          for (let i = 0; i < str.length; i++) {
            const ch = str.charCodeAt(i);
            for (let s = 0; s < 5; s++) {
              let h = seeds[s] ^ (ch + i * (s + 17));
              h = Math.imul(h, 0x85ebca6b);
              h ^= h >>> 13;
              h = Math.imul(h, 0xc2b2ae35);
              seeds[s] = (h ^ (h >>> 16)) >>> 0;
            }
          }
          // Extra mixing rounds for strong avalanche on 1-char edits
          for (let r = 0; r < 3; r++) {
            for (let s = 0; s < 5; s++) {
              let h = seeds[s] ^ seeds[(s + 1) % 5];
              h = Math.imul(h, 0x27d4eb2d);
              seeds[s] = (h ^ (h >>> 15)) >>> 0;
            }
          }
          return seeds.map((x) => x.toString(16).padStart(8, "0")).join("");
        }

        function render() {
          const infoObj = {
            name: nameEl.value,
            "piece length": Number(plenEl.value),
            pieces: "<20B-sha1-hashes>"
          };
          const torrentObj = {
            announce: annEl.value,
            info: infoObj
          };
          const fullBencode = bencode(torrentObj);
          const infoBencode = bencode(infoObj);
          const hash = simInfoHash(infoBencode);

          benEl.textContent =
            `Full Bencode (${fullBencode.length} bytes):\n${fullBencode}\n\n` +
            `Khối 'info' dùng để băm:\n${infoBencode}`;

          hashBox.innerHTML = `
            <div style="font-size:0.78rem;color:var(--muted);">InfoHash (160-bit / 40 hex — thử sửa 1 ký tự ở 'name' vs 'announce'):</div>
            <div class="mono" style="font-size:1.02rem;font-weight:800;color:var(--brand);margin-top:0.25rem;word-break:break-all;">${hash}</div>
          `;
        }

        annEl.addEventListener("input", render);
        nameEl.addEventListener("input", render);
        plenEl.addEventListener("change", render);
        render();
      }
    },
    {
      id: "step-2",
      num: 2,
      title: "Rarest-First vs Sequential Piece Picking — Cứu bầy đàn khi Seeder rời mạng",
      problem: "Nếu mọi người đều tải tuần tự từ mảnh #0 → #7, các mảnh đầu bị nhân bản thừa mứa trong khi mảnh hiếm ở cuối chỉ nằm ở duy nhất Seeder gốc; nếu Seeder thoát mạng sớm thì cả bầy đàn chết kẹt.",
      theory: {
        summary: "Rarest-First đếm độ phổ biến của từng mảnh trên mọi peer đang kết nối và ưu tiên tải mảnh hiếm nhất trước để phân tán đều bản sao.",
        formula: "Next Piece = argmin_{i ∉ Have} CountPeersHolding(i)",
        cards: [
          { label: "Sequential", desc: "Tải lần lượt 0 → 1 → 2... Dễ mất mảnh hiếm #5 nếu Seeder P1 ngắt kết nối giữa chừng." },
          { label: "Rarest-First", desc: "Đếm thấy mảnh #5 chỉ có 1 peer giữ → tải #5 ngay bước đầu, nhân bản ra P2..P4 giúp bầy đàn bất tử." },
          { label: "Bitfield", desc: "Mảng bit 0/1 mà mỗi peer gửi ngay sau handshake để báo mình đang có những mảnh nào." }
        ],
        steps: [
          "Quan sát Bitfield ban đầu của P1 (Seeder đủ 8 mảnh) và P2, P3, P4 (Leecher đang giữ mảnh lộn xộn).",
          "Thử chế độ Sequential: bấm 'Bước tải kế tiếp' 2 lần rồi bấm 'Seeder P1 rời mạng!' → thiếu mảnh #5, Swarm chết.",
          "Reset, chuyển sang Rarest-First: bấm 'Bước tải kế tiếp' → mảnh #5 (count=1) được tải đầu tiên nên dù P1 thoát mạng, ta vẫn tải đủ 8/8!"
        ]
      },
      points: [
        "Rarest-First biến Leecher mới vào thành nơi sao lưu tức thì cho những mảnh có nguy cơ tuyệt chủng nhất.",
        "Ngoại lệ: mảnh đầu tiên thường chọn ngẫu nhiên (Random First Piece) để sớm có gì đó đi trao đổi, rồi mới sang Rarest-First.",
        "Miễn là tổng hợp bitfield của các peer còn lại phủ đủ 0..7, bầy đàn vẫn hoàn thành 100% dù không còn Seeder."
      ],
      quiz: {
        q: "Trong bầy đàn có 4 peer, mảnh #5 chỉ có duy nhất P1 giữ (availability=1), các mảnh khác có từ 2–4 peer giữ. Thuật toán Rarest-First sẽ làm gì?",
        options: [
          "Tải mảnh có availability=4 trước vì tải được nhanh nhất",
          "Ưu tiên tải mảnh #5 (availability=1) trước để nhân thêm bản sao đề phòng P1 rời mạng",
          "Tải từ mảnh #0 đến mảnh #7 theo đúng thứ tự"
        ],
        answer: 1,
        explain: "Mảnh có độ sẵn sàng thấp nhất (1 peer) là nút thắt sinh tử của bầy đàn; tải nó trước giúp tăng bản sao lên 2 ngay lập tức."
      },
      mount(box) {
        let mode = "rarest"; // sequential | rarest
        let p1Online = true;
        const initPeers = () => ([
          { name: "P1 (Seeder)", bits: [1, 1, 1, 1, 1, 1, 1, 1], online: true },
          { name: "P2", bits: [1, 1, 0, 1, 0, 0, 1, 0], online: true },
          { name: "P3", bits: [1, 0, 1, 0, 1, 0, 0, 1], online: true },
          { name: "P4", bits: [1, 1, 1, 0, 0, 0, 1, 0], online: true }
        ]);
        let peers = initPeers();
        let myBits = [0, 0, 0, 0, 0, 0, 0, 0];
        let lastPicked = -1;
        let logs = [];

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Piece Picking: Sequential vs Rarest-First</span>
            <div class="lab-controls">
              <button type="button" class="btn-chip" data-mode="rarest" aria-pressed="true">Rarest-First</button>
              <button type="button" class="btn-chip" data-mode="sequential" aria-pressed="false">Sequential (0→7)</button>
            </div>
          </div>
          <div class="lab-controls">
            <button type="button" class="btn-primary" data-act="step">Bước tải kế tiếp</button>
            <button type="button" class="btn-danger" data-act="leave">Seeder P1 rời mạng!</button>
            <button type="button" class="btn-chip" data-act="reset">Reset</button>
          </div>
          <div class="calc-wrap" data-table></div>
          <div class="lab-controls" data-status></div>
          <div class="log-box" data-log></div>
        `;

        const modeBtns = box.querySelectorAll("[data-mode]");
        const stepBtn = box.querySelector('[data-act="step"]');
        const leaveBtn = box.querySelector('[data-act="leave"]');
        const tableEl = box.querySelector("[data-table]");
        const statusEl = box.querySelector("[data-status]");
        const logEl = box.querySelector("[data-log]");

        function availability(idx) {
          let c = 0;
          for (const p of peers) if (p.online && p.bits[idx] === 1) c++;
          return c;
        }

        function stepPick() {
          const candidates = [];
          for (let i = 0; i < 8; i++) {
            if (myBits[i] === 0 && availability(i) > 0) candidates.push(i);
          }
          if (candidates.length === 0) {
            render();
            return;
          }
          let pick = candidates[0];
          if (mode === "rarest") {
            let bestCount = Infinity;
            for (const c of candidates) {
              const av = availability(c);
              if (av < bestCount) { bestCount = av; pick = c; }
            }
          }
          const avBefore = availability(pick);
          myBits[pick] = 1;
          lastPicked = pick;
          logs.unshift(`Tải mảnh #${pick} (${mode === "rarest" ? `Hiếm nhất: ${avBefore} peer có` : "Tuần tự"}) → Hiện có ${myBits.filter(Boolean).length}/8 mảnh.`);
          render();
        }

        function render() {
          modeBtns.forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === mode ? "true" : "false"));
          leaveBtn.disabled = !p1Online;

          const counts = Array.from({ length: 8 }, (_, i) => availability(i));
          const missingUnreachable = myBits.some((b, i) => b === 0 && counts[i] === 0);
          const doneCount = myBits.filter(Boolean).length;
          stepBtn.disabled = doneCount === 8 || missingUnreachable;

          const headerCells = Array.from({ length: 8 }, (_, i) => `<th>#${i}</th>`).join("");
          const peerRows = peers.map((p) => {
            const cells = p.bits.map((b, i) => {
              const rareHighlight = i === 5 && b === 1 && counts[5] === 1;
              return `<td class="mono" style="${!p.online ? "opacity:0.35;" : rareHighlight ? "background:var(--warn-soft);color:var(--warn);font-weight:700;" : ""}">${b}</td>`;
            }).join("");
            return `<tr class="${!p.online ? "is-masked" : ""}"><td>${p.name}${!p.online ? " (Offline)" : ""}</td>${cells}</tr>`;
          }).join("");

          const countCells = counts.map((c, i) =>
            `<td class="mono" style="font-weight:700;color:${c === 0 ? "var(--danger)" : c === 1 ? "var(--warn)" : "var(--text)"};">${c}</td>`
          ).join("");

          const myCells = myBits.map((b, i) => {
            const isLast = i === lastPicked;
            const bg = b ? (isLast ? "var(--brand-soft)" : "var(--blue-soft)") : (counts[i] === 0 ? "var(--danger-soft)" : "");
            return `<td class="mono" style="font-weight:700;background:${bg};">${b ? "✓" : (counts[i] === 0 ? "✗" : "·")}</td>`;
          }).join("");

          tableEl.innerHTML = `
            <table class="calc-table">
              <thead><tr><th>Peer / Mảnh</th>${headerCells}</tr></thead>
              <tbody>
                ${peerRows}
                <tr><td><strong>Availability (Độ phổ biến)</strong></td>${countCells}</tr>
                <tr class="is-top"><td><strong>Client của bạn (${doneCount}/8)</strong></td>${myCells}</tr>
              </tbody>
            </table>
          `;

          statusEl.innerHTML = doneCount === 8
            ? `<span class="badge badge-brand">✓ Hoàn tất 8/8 mảnh! Swarm sống sót thành công.</span>`
            : missingUnreachable
              ? `<span class="badge badge-danger">✗ Swarm kẹt vĩnh viễn! Thiếu mảnh không còn ai giữ.</span>`
              : `<span class="badge badge-blue mono">Độ hiếm mảnh #5 = ${counts[5]} peer</span>`;

          logEl.textContent = logs.length ? logs.slice(0, 6).join("\n") : "Thử tải 2 bước ở hai chế độ rồi cho 'Seeder P1 rời mạng!' để thấy mảnh #5 quyết định sống còn thế nào.";
        }

        function reset() {
          p1Online = true;
          peers = initPeers();
          myBits = [0, 0, 0, 0, 0, 0, 0, 0];
          lastPicked = -1;
          logs = [];
          render();
        }

        modeBtns.forEach((b) => {
          b.addEventListener("click", () => { mode = b.dataset.mode; reset(); });
        });
        stepBtn.addEventListener("click", stepPick);
        leaveBtn.addEventListener("click", () => {
          p1Online = false;
          peers[0].online = false;
          logs.unshift("⚠ Seeder P1 đã ngắt kết nối! Mảnh nào chỉ mình P1 có sẽ không thể tải tiếp.");
          render();
        });
        box.querySelector('[data-act="reset"]').addEventListener("click", reset);
        render();
      }
    },
    {
      id: "step-3",
      num: 3,
      title: "Choking & Tit-for-Tat — Chống kẻ ăn bám (Free-rider) trong bầy đàn",
      problem: "Nếu client cứ hào phóng gửi dữ liệu cho bất kỳ ai xin, những kẻ tắt upload (Free-rider) sẽ hút cạn băng thông mà không đóng góp gì cho mạng P2P.",
      theory: {
        summary: "Mỗi vòng 10 giây, BitTorrent mở khóa (Unchoke) cho Top-K peer đang upload nhanh nhất cho mình (Tit-for-Tat), và dành 1 khe Optimistic Unchoke xoay vòng mỗi 30 giây để khám phá peer mới.",
        formula: "Active Slots = Top 2 Uploaders (Tit-for-Tat) + 1 Optimistic Unchoke (mỗi 3 vòng)",
        cards: [
          { label: "Tit-for-Tat (2 slots)", desc: "Xếp hạng các peer theo tốc độ upload trả lại cho ta; 2 người cao nhất được mở khóa ngay." },
          { label: "Choked", desc: "Free-rider (0 KB/s) bị bóp nghẹt (Choke), không nhận được dữ liệu thường xuyên." },
          { label: "Optimistic Unchoke (1 slot)", desc: "Mỗi 30s (3 vòng) chọn ngẫu nhiên/luân phiên 1 peer đang bị choke để mở khóa thử nghiệm." }
        ],
        steps: [
          "Điều chỉnh tốc độ Upload của Peer C (mặc định A=800, B=500, C=200, D=0 KB/s).",
          "Chạy từng vòng 10s để xem 2 khe Tit-for-Tat ưu tiên A & B, trong khi khe Optimistic xoay vòng sau mỗi 3 vòng.",
          "Tăng Peer C lên 900 KB/s và chạy thêm 1 vòng → Tit-for-Tat lập tức thưởng cho C và đẩy B xuống!"
        ]
      },
      points: [
        "Tit-for-Tat biến sự ích kỷ cục bộ thành động lực chung: muốn tải nhanh từ người khác thì phải upload lại cho họ.",
        "Free-rider D (0 KB/s) bị Choke ở phần lớn thời gian nên không thể lợi dụng băng thông toàn bầy đàn.",
        "Khe Optimistic Unchoke giúp peer mới vào (chưa có gì để upload) nhận được những mảnh đầu tiên để bắt đầu tham gia cuộc chơi."
      ],
      quiz: {
        q: "Tại sao BitTorrent vẫn giữ 1 khe 'Optimistic Unchoke' dù nó có thể thỉnh thoảng cấp dữ liệu cho một Free-rider?",
        options: [
          "Để dò tìm các peer mới có băng thông tốt hơn và giúp peer mới vào bầy đàn có mảnh đầu tiên để trao đổi",
          "Để làm tăng dung lượng file .torrent",
          "Để thay thế hoàn toàn Tracker"
        ],
        answer: 0,
        explain: "Nếu chỉ dùng Tit-for-Tat thuần túy, peer mới vào chưa có mảnh nào để upload sẽ bị tất cả mọi người Choke vĩnh viễn và không thể khởi động."
      },
      mount(box) {
        let round = 0;
        let optIdx = 2; // rotates across choked peers every 3 rounds
        const peers = [
          { id: "A", name: "Peer A", up: 800, received: 0 },
          { id: "B", name: "Peer B", up: 500, received: 0 },
          { id: "C", name: "Peer C", up: 200, received: 0 },
          { id: "D", name: "Free-rider D", up: 0, received: 0 }
        ];
        let logs = [];

        box.innerHTML = `
          <div class="lab-header">
            <span class="lab-title">Choking Algorithm: 2 Tit-for-Tat + 1 Optimistic Slot</span>
            <div class="lab-controls">
              <button type="button" class="btn-primary" data-act="round">Chạy 1 vòng (10s)</button>
              <button type="button" class="btn-chip" data-act="boost">Đặt Peer C = 900 KB/s</button>
              <button type="button" class="btn-chip" data-act="reset">Reset</button>
            </div>
          </div>
          <div class="slider-row">
            <label for="bt-s3-c">Upload từ Peer C</label>
            <input id="bt-s3-c" type="range" min="0" max="1000" step="50" value="${peers[2].up}">
            <span class="mono" data-cval>${peers[2].up} KB/s</span>
          </div>
          <div class="vote-grid" data-grid></div>
          <div class="log-box" data-log></div>
        `;

        const cRange = box.querySelector("#bt-s3-c");
        const cVal = box.querySelector("[data-cval]");
        const gridEl = box.querySelector("[data-grid]");
        const logEl = box.querySelector("[data-log]");

        function evaluateRound() {
          // Sort copy by upload descending (exclude 0 KB/s from Tit-for-Tat priority if tie, or top 2 positive uploaders)
          const sorted = [...peers].sort((x, y) => y.up - x.up);
          const tftSet = new Set();
          for (const p of sorted) {
            if (tftSet.size < 2 && p.up > 0) tftSet.add(p.id);
          }
          const chokedPool = peers.filter((p) => !tftSet.has(p.id));
          let optPeer = null;
          if (chokedPool.length > 0) {
            if (round % 3 === 1) optIdx = (optIdx + 1) % chokedPool.length;
            optPeer = chokedPool[optIdx % chokedPool.length];
          }
          return { tftSet, optPeer };
        }

        function stepRound() {
          round += 1;
          const { tftSet, optPeer } = evaluateRound();
          const summary = [];
          for (const p of peers) {
            if (tftSet.has(p.id)) {
              p.received += 4000; // 400 KB/s * 10s
              summary.push(`${p.id}:UNCHOKED`);
            } else if (optPeer && optPeer.id === p.id) {
              p.received += 1500;
              summary.push(`${p.id}:OPTIMISTIC`);
            } else {
              summary.push(`${p.id}:CHOKED`);
            }
          }
          logs.unshift(`Vòng #${round} (t=${round * 10}s): ${summary.join(" · ")}`);
          render();
        }

        function render() {
          cVal.textContent = `${peers[2].up} KB/s`;
          const { tftSet, optPeer } = evaluateRound();

          gridEl.innerHTML = peers.map((p) => {
            const isTft = tftSet.has(p.id);
            const isOpt = !isTft && optPeer && optPeer.id === p.id;
            const cls = isTft ? "is-right" : isOpt ? "" : "is-wrong";
            const badge = isTft
              ? `<span class="badge badge-brand">UNCHOKED (TfT)</span>`
              : isOpt
                ? `<span class="badge badge-warn">OPTIMISTIC</span>`
                : `<span class="badge badge-danger">CHOKED</span>`;
            return `
              <div class="vote-card ${cls}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:0.25rem;flex-wrap:wrap;">
                  <strong>${p.name}</strong>
                  ${badge}
                </div>
                <div class="mono" style="font-size:0.78rem;margin-top:0.35rem;">Gửi cho ta: ${p.up} KB/s</div>
                <div class="mono" style="font-size:0.78rem;color:var(--muted);">Đã nhận từ ta: ${(p.received / 1000).toFixed(1)} MB</div>
              </div>
            `;
          }).join("");

          logEl.textContent = logs.length
            ? logs.slice(0, 7).join("\n")
            : "Mặc định: A (800) & B (500) giữ 2 khe Tit-for-Tat; C & Free-rider D thay nhau ở khe Optimistic mỗi 30s. Bấm 'Chạy 1 vòng (10s)' để quan sát.";
        }

        cRange.addEventListener("input", () => {
          peers[2].up = Number(cRange.value);
          render();
        });
        box.querySelector('[data-act="round"]').addEventListener("click", stepRound);
        box.querySelector('[data-act="boost"]').addEventListener("click", () => {
          peers[2].up = 900;
          cRange.value = "900";
          stepRound();
        });
        box.querySelector('[data-act="reset"]').addEventListener("click", () => {
          round = 0;
          optIdx = 2;
          peers[2].up = 200;
          cRange.value = "200";
          peers.forEach((p) => { p.received = 0; });
          logs = [];
          render();
        });
        render();
      }
    }
  ]
};
