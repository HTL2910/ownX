window.BYOX_LABS = window.BYOX_LABS || {};

(() => {
  "use strict";

  // =========================================================================
  // Shared deterministic helpers (Git hashes, HMAC-SHA256, PRNG, SVG utils)
  // =========================================================================

  function gitSha1Like(type, payload) {
    const raw = `${type} ${payload.length}\0${payload}`;
    const seeds = [0x811c9dc5, 0x9e3779b1, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f];
    const parts = [];
    for (let s = 0; s < 5; s++) {
      let h = seeds[s] ^ (raw.length * (s + 1));
      for (let i = 0; i < raw.length; i++) {
        h ^= raw.charCodeAt(i);
        h = Math.imul(h, 0x01000193 + s * 2);
        h = (h << 13) | (h >>> 19);
      }
      h ^= h >>> 16;
      h = Math.imul(h, 0x85ebca6b);
      h ^= h >>> 13;
      parts.push((h >>> 0).toString(16).padStart(8, "0"));
    }
    return parts.join("");
  }

  function shortHash(h) {
    return String(h).slice(0, 7);
  }

  // Real FIPS 180-4 SHA-256 & RFC 2104 HMAC-SHA256 (synchronous pure JS)
  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c < 128) out.push(c);
      else out.push((c >> 6) | 192, (c & 63) | 128);
    }
    return new Uint8Array(out);
  }

  function sha256Bytes(msgBytes) {
    const len = msgBytes.length;
    const bitLenHi = Math.floor((len * 8) / 0x100000000);
    const bitLenLo = (len * 8) >>> 0;
    const padLen = ((len + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(padLen);
    buf.set(msgBytes);
    buf[len] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(padLen - 8, bitLenHi, false);
    dv.setUint32(padLen - 4, bitLenLo, false);

    const H = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ]);
    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let off = 0; off < padLen; off += 64) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    const digest = new Uint8Array(32);
    const outDv = new DataView(digest.buffer);
    for (let i = 0; i < 8; i++) outDv.setUint32(i * 4, H[i], false);
    return digest;
  }

  function hmacSha256Hex(secretStr, msgStr) {
    let key = utf8Bytes(secretStr);
    if (key.length > 64) key = sha256Bytes(key);
    const ipad = new Uint8Array(64);
    const opad = new Uint8Array(64);
    for (let i = 0; i < 64; i++) {
      const k = i < key.length ? key[i] : 0;
      ipad[i] = k ^ 0x36;
      opad[i] = k ^ 0x5c;
    }
    const msg = utf8Bytes(msgStr);
    const innerInput = new Uint8Array(64 + msg.length);
    innerInput.set(ipad, 0);
    innerInput.set(msg, 64);
    const innerHash = sha256Bytes(innerInput);
    const outerInput = new Uint8Array(64 + 32);
    outerInput.set(opad, 0);
    outerInput.set(innerHash, 64);
    const mac = sha256Bytes(outerInput);
    return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // =========================================================================
  // 1. GIT
  // =========================================================================
  window.BYOX_LABS["git"] = {
    summary:
      "Git không lưu danh sách diff rời rạc mà xây một hệ thống tệp định địa chỉ theo nội dung (Blob → Tree → Commit) để chống trùng lặp; nhánh chỉ là con trỏ 41 byte trượt khi Fast-Forward, gộp hai cha ở 3-Way Merge hay chép lại lịch sử ở Rebase, còn mọi thao tác hằng ngày đều đi qua 3 vùng Working Tree → Staging Index → HEAD.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Kho đối tượng theo nội dung — Blob, Tree, Commit & Deduplication",
        problem:
          "Nếu mỗi lần commit ta copy toàn bộ thư mục dự án ra một bản mới, dung lượng ổ cứng sẽ phình to cực nhanh; ngược lại nếu chỉ lưu diff chuỗi dài hàng nghìn commit, thao tác checkout sẽ cực chậm.",
        theory: {
          summary: "Bản chất Content-Addressable Store & Công thức định danh SHA-1",
          formula: "Object_ID = Hash(type + ' ' + byte_length + '\\0' + content)",
          cards: [
            {
              label: "Blob",
              desc: "Chỉ lưu thuần nội dung byte của file (không lưu tên file hay quyền). Hai file tên khác nhau nhưng giống hệt nội dung sẽ dùng chung 1 Blob duy nhất."
            },
            {
              label: "Tree",
              desc: "Lưu bảng ánh xạ [mode, type, Object_ID, filename] — tương đương một thư mục. Nếu file không đổi, Tree trỏ lại Blob cũ."
            },
            {
              label: "Commit",
              desc: "Lưu con trỏ tới Tree gốc (snapshot toàn repo), danh sách parent Commit ID, tác giả và thông điệp commit."
            }
          ],
          steps: [
            "Đóng gói mỗi tệp thành Blob kèm header 'blob <bytes>\\0<nội_dung>' rồi băm thành mã 40 ký tự hex.",
            "Sửa chỉ 1 byte trong file → mã hash đổi hoàn toàn (hiệu ứng tuyết lở) → sinh ra Blob mới; file còn lại không đổi → giữ nguyên Blob ID cũ.",
            "Tạo Commit mới sẽ tạo Tree mới trỏ tới (các) Blob hiện tại, kế thừa các Blob không thay đổi (Deduplication)."
          ]
        },
        points: [
          "Đổi dù chỉ 1 byte ở bất kỳ file nào đều tạo ra Blob hash mới, và kéo theo Tree hash + Commit hash mới.",
          "Hai file giống hệt nội dung (kể cả khác tên hoặc ở các commit khác nhau) trỏ chung một Blob duy nhất — tiết kiệm dung lượng triệt để.",
          "Mỗi Commit là một ảnh chụp toàn cây thư mục (snapshot) thông qua Tree gốc, không phải danh sách diff."
        ],
        quiz: {
          q: "Nếu bạn tạo 100 commit liên tiếp mà chỉ sửa file app.js, còn file README.md (10 MB) giữ nguyên không đổi, có bao nhiêu Blob của README.md được lưu trong .git/objects?",
          options: [
            "100 bản sao Blob vì mỗi commit là một snapshot riêng.",
            "Chỉ 1 Blob duy nhất vì 100 Tree đều trỏ lại cùng một mã băm nội dung của README.md.",
            "1 Blob cho commit đầu tiên và 99 file diff rỗng cho các commit sau."
          ],
          answer: 1,
          explain:
            "Chính xác! Vì Blob được định địa chỉ theo hash nội dung và không lưu tên file hay timestamp, 100 Tree đều tham chiếu cùng một Blob ID của README.md."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          const state = {
            app: "console.log('v1');",
            readme: "# OwnX Git Lab\nContent-addressable storage.",
            commits: []
          };

          function makeSnapshot(appText, readmeText, prevCommit) {
            const appHash = gitSha1Like("blob", appText);
            const readmeHash = gitSha1Like("blob", readmeText);
            const treePayload = `100644 blob ${readmeHash}\tREADME.md\n100644 blob ${appHash}\tapp.js`;
            const treeHash = gitSha1Like("tree", treePayload);
            const parentLine = prevCommit ? `parent ${prevCommit.hash}\n` : "";
            const commitPayload = `tree ${treeHash}\n${parentLine}author Dev <dev@ownx> ${state.commits.length + 1}\n\nCommit #${state.commits.length + 1}`;
            const commitHash = gitSha1Like("commit", commitPayload);
            return {
              id: `C${state.commits.length + 1}`,
              hash: commitHash,
              treeHash,
              appHash,
              readmeHash,
              appLen: appText.length,
              readmeLen: readmeText.length
            };
          }

          state.commits.push(makeSnapshot(state.app, state.readme, null));

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng .git/objects &amp; Deduplication</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary act-commit">+ Tạo Commit mới</button>
                <button type="button" class="btn-chip act-dedup">Đặt 2 file giống hệt (Test Dedup)</button>
                <button type="button" class="act-reset">Đặt lại C1</button>
              </div>
            </div>
            <div class="split-2">
              <div>
                <label style="font-size:0.8rem;font-weight:700;display:block;margin-bottom:0.25rem;">
                  app.js <span class="mono badge badge-blue js-app-hash"></span>
                </label>
                <textarea class="lab-input mono js-app-in" rows="3" spellcheck="false"></textarea>
                <div class="mono js-app-hdr" style="font-size:0.73rem;color:var(--muted);margin-top:0.25rem;"></div>
              </div>
              <div>
                <label style="font-size:0.8rem;font-weight:700;display:block;margin-bottom:0.25rem;">
                  README.md <span class="mono badge badge-blue js-rd-hash"></span>
                </label>
                <textarea class="lab-input mono js-rd-in" rows="3" spellcheck="false"></textarea>
                <div class="mono js-rd-hdr" style="font-size:0.73rem;color:var(--muted);margin-top:0.25rem;"></div>
              </div>
            </div>
            <div class="lab-controls js-stats"></div>
            <div class="svg-panel js-dag"></div>
          `;

          const appIn = box.querySelector(".js-app-in");
          const rdIn = box.querySelector(".js-rd-in");
          appIn.value = state.app;
          rdIn.value = state.readme;

          function render() {
            const liveAppHash = gitSha1Like("blob", state.app);
            const liveRdHash = gitSha1Like("blob", state.readme);
            box.querySelector(".js-app-hash").textContent = `blob ${shortHash(liveAppHash)}`;
            box.querySelector(".js-rd-hash").textContent = `blob ${shortHash(liveRdHash)}`;
            box.querySelector(".js-app-hdr").textContent =
              `Header: "blob ${state.app.length}\\0${state.app.slice(0, 20).replace(/\n/g, "\\n")}${state.app.length > 20 ? "..." : ""}"`;
            box.querySelector(".js-rd-hdr").textContent =
              `Header: "blob ${state.readme.length}\\0${state.readme.slice(0, 20).replace(/\n/g, "\\n")}${state.readme.length > 20 ? "..." : ""}"`;

            // Collect recent up to 3 commits + unique blobs
            const shownCommits = state.commits.slice(-3);
            const uniqueBlobs = new Map();
            let totalRefs = 0;
            for (const c of state.commits) {
              totalRefs += 2;
              if (!uniqueBlobs.has(c.appHash)) uniqueBlobs.set(c.appHash, { hash: c.appHash, label: "app.js", len: c.appLen });
              if (!uniqueBlobs.has(c.readmeHash)) uniqueBlobs.set(c.readmeHash, { hash: c.readmeHash, label: "README", len: c.readmeLen });
            }
            const liveSame = liveAppHash === liveRdHash;
            const savedCount = totalRefs - uniqueBlobs.size;

            box.querySelector(".js-stats").innerHTML = `
              <span class="badge badge-brand mono">Commits: ${state.commits.length}</span>
              <span class="badge badge-blue mono">Tham chiếu file: ${totalRefs} → Blob thực lưu: ${uniqueBlobs.size}</span>
              <span class="badge ${savedCount > 0 ? "badge-brand" : "badge-warn"} mono">Tiết kiệm (Dedup): ${savedCount} Blob</span>
              ${liveSame ? `<span class="badge badge-brand">Working: app.js &amp; README.md trùng hash ${shortHash(liveAppHash)}!</span>` : ""}
            `;

            // Build SVG Object DAG for shownCommits
            const shownBlobMap = new Map();
            shownCommits.forEach((c) => {
              if (!shownBlobMap.has(c.appHash)) shownBlobMap.set(c.appHash, { hash: c.appHash, name: "app.js", len: c.appLen });
              if (!shownBlobMap.has(c.readmeHash)) shownBlobMap.set(c.readmeHash, { hash: c.readmeHash, name: "README", len: c.readmeLen });
            });
            const blobList = Array.from(shownBlobMap.values());
            const W = 760;
            const H = 250;
            const colX = (i, n) => (W / (n + 1)) * (i + 1);

            let edges = "";
            let nodes = "";

            // Draw commit -> commit parent arrows
            for (let i = 0; i < shownCommits.length; i++) {
              const cx = colX(i, shownCommits.length);
              const cy = 38;
              if (i > 0) {
                const px = colX(i - 1, shownCommits.length);
                edges += `<line x1="${cx - 48}" y1="${cy}" x2="${px + 52}" y2="${cy}" stroke="var(--muted)" stroke-width="2" marker-end="url(#git-arr-1)"/>`;
              }
              // Commit -> Tree
              edges += `<line x1="${cx}" y1="${cy + 18}" x2="${cx}" y2="92" stroke="var(--blue)" stroke-width="1.8" marker-end="url(#git-arr-1)"/>`;

              // Tree -> Blobs
              const aIdx = blobList.findIndex((b) => b.hash === shownCommits[i].appHash);
              const rIdx = blobList.findIndex((b) => b.hash === shownCommits[i].readmeHash);
              const ax = colX(aIdx, blobList.length);
              const rx = colX(rIdx, blobList.length);
              edges += `<path d="M ${cx - 12} 130 C ${cx - 12} 165, ${ax} 160, ${ax} 186" fill="none" stroke="var(--brand)" stroke-width="1.7" stroke-dasharray="4,2"/>`;
              edges += `<path d="M ${cx + 12} 130 C ${cx + 12} 165, ${rx} 160, ${rx} 186" fill="none" stroke="var(--warn)" stroke-width="1.7"/>`;

              // Commit Node
              nodes += `
                <g transform="translate(${cx}, ${cy})">
                  <rect x="-48" y="-18" width="96" height="36" rx="8" fill="var(--brand-soft)" stroke="var(--brand)" stroke-width="1.6"/>
                  <text y="-2" text-anchor="middle" font-size="11" font-weight="700" fill="var(--brand)">${esc(shownCommits[i].id)} (Commit)</text>
                  <text y="12" text-anchor="middle" font-size="10" class="mono" fill="var(--text)">${shortHash(shownCommits[i].hash)}</text>
                </g>
              `;
              // Tree Node
              nodes += `
                <g transform="translate(${cx}, 112)">
                  <rect x="-46" y="-18" width="92" height="36" rx="8" fill="var(--blue-soft)" stroke="var(--blue)" stroke-width="1.5"/>
                  <text y="-2" text-anchor="middle" font-size="11" font-weight="700" fill="var(--blue)">Tree</text>
                  <text y="12" text-anchor="middle" font-size="10" class="mono" fill="var(--text)">${shortHash(shownCommits[i].treeHash)}</text>
                </g>
              `;
            }

            // Blob Nodes
            for (let j = 0; j < blobList.length; j++) {
              const b = blobList[j];
              const bx = colX(j, blobList.length);
              nodes += `
                <g transform="translate(${bx}, 210)">
                  <rect x="-52" y="-20" width="104" height="40" rx="8" fill="var(--surface-alt)" stroke="var(--border)" stroke-width="1.5"/>
                  <text y="-3" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text)">Blob (${b.len}B)</text>
                  <text y="12" text-anchor="middle" font-size="10" class="mono" fill="var(--brand)">${shortHash(b.hash)}</text>
                </g>
              `;
            }

            box.querySelector(".js-dag").innerHTML = `
              <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Sơ đồ đối tượng Git">
                <defs>
                  <marker id="git-arr-1" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--muted)"/>
                  </marker>
                </defs>
                ${edges}
                ${nodes}
              </svg>
              <div style="text-align:center;font-size:0.75rem;color:var(--muted);margin-top:0.25rem;">
                Đường nét đứt xanh lá: con trỏ Tree → Blob của <code>app.js</code> · Đường cam: con trỏ Tree → Blob của <code>README.md</code>
              </div>
            `;
          }

          appIn.addEventListener("input", () => {
            state.app = appIn.value;
            render();
          });
          rdIn.addEventListener("input", () => {
            state.readme = rdIn.value;
            render();
          });
          box.querySelector(".act-commit").addEventListener("click", () => {
            const prev = state.commits[state.commits.length - 1];
            state.commits.push(makeSnapshot(state.app, state.readme, prev));
            render();
          });
          box.querySelector(".act-dedup").addEventListener("click", () => {
            const shared = "// Shared identical bytes\nexport const v = 1;";
            state.app = shared;
            state.readme = shared;
            appIn.value = shared;
            rdIn.value = shared;
            const prev = state.commits[state.commits.length - 1];
            state.commits.push(makeSnapshot(state.app, state.readme, prev));
            render();
          });
          box.querySelector(".act-reset").addEventListener("click", () => {
            state.app = "console.log('v1');";
            state.readme = "# OwnX Git Lab\nContent-addressable storage.";
            appIn.value = state.app;
            rdIn.value = state.readme;
            state.commits = [];
            state.commits.push(makeSnapshot(state.app, state.readme, null));
            render();
          });

          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Hợp nhất nhánh — Fast-Forward vs 3-Way Merge vs Rebase",
        problem:
          "Nhánh trong Git chỉ là con trỏ di động trỏ vào một Commit; khi hai nhánh phát triển song song, ta phải chọn giữ nguyên đồ thị phân nhánh hay viết lại con trỏ cha để có lịch sử thẳng hàng.",
        theory: {
          summary: "Cơ chế đổi con trỏ Cha (Parent Pointer) của 3 chiến lược gộp nhánh",
          formula: "Fast-Forward: Ref(main) ← C4 | 3-Way: M(p1=C5, p2=C4) | Rebase: C3'(p=C5) → C4'(p=C3')",
          cards: [
            {
              label: "Fast-Forward",
              desc: "Khi main chưa có commit mới kể từ lúc tách feature, Git chỉ dịch con trỏ main từ C2 lên thẳng C4 — không tạo commit mới."
            },
            {
              label: "3-Way Merge",
              desc: "Khi hai nhánh đã phân kỳ (C5 và C4), Git tìm tổ tiên chung gần nhất (LCA = C2), gộp thay đổi và tạo Merge Commit M có 2 cha."
            },
            {
              label: "Rebase",
              desc: "Chép lại từng commit của feature (C3, C4) đặt lên đỉnh C5 thành C3', C4' có mã hash mới hoàn toàn vì trường parent đã đổi."
            }
          ],
          steps: [
            "Bước 0 (Trước khi gộp): main và feature chia sẻ lịch sử gốc C1 → C2.",
            "Bước 1 (Tính toán / Replay): 3-Way Merge tìm tổ tiên chung C2; Rebase áp dụng patch C3 lên C5 để tạo bản sao C3'.",
            "Bước 2 (Hoàn tất): Con trỏ main cập nhật tới đích cuối (C4 ở Fast-Forward, M có 2 cha ở 3-Way Merge, hoặc C4' ở Rebase)."
          ]
        },
        points: [
          "Nhánh Git không phải thư mục riêng mà chỉ là một file 41 byte chứa Commit hash hiện tại.",
          "3-Way Merge bảo toàn lịch sử thật bằng nút M có 2 parent pointer, không bao giờ sửa commit cũ.",
          "Rebase tạo lịch sử thẳng tắp nhưng sinh commit hash mới (C3', C4') — tuyệt đối tránh rebase nhánh đã push chung."
        ],
        quiz: {
          q: "Tại sao sau khi chạy `git rebase main` trên nhánh `feature`, các commit C3' và C4' lại có mã SHA-1 khác hoàn toàn so với C3 và C4 cũ?",
          options: [
            "Vì Git tự động nén toàn bộ file trong C3' và C4' bằng thuật toán mới.",
            "Vì Commit ID được băm từ nội dung kèm trường `parent` — khi parent của C3 đổi từ C2 sang C5, hash buộc phải đổi theo.",
            "Vì Git gắn thêm hậu tố `_rebased` vào tên nhánh làm thay đổi mã băm."
          ],
          answer: 1,
          explain:
            "Chính xác! Commit trong Git là bất biến: thay đổi `parent` từ C2 thành C5 làm đầu vào hàm băm đổi, tạo ra commit object mới C3' và C4'."
        },
        mount(box) {
          let strategy = "ff"; // "ff" | "merge" | "rebase"
          let step = 0; // 0 | 1 | 2

          const descriptions = {
            ff: [
              "Bước 0: main đang ở C2, feature tiến tới C4. Đường đi từ C2 đến C4 thẳng hàng (main không rẽ nhánh).",
              "Bước 1: Kiểm tra C2 có phải tổ tiên trực tiếp của C4 → ĐÚNG. Không cần tạo Merge Commit.",
              "Bước 2: Trượt con trỏ main từ C2 thẳng lên C4 (Fast-Forward). Lịch sử tuyến tính tuyệt đối!"
            ],
            merge: [
              "Bước 0: main có thêm C5, còn feature có C3 → C4. Hai nhánh đã phân kỳ từ C2.",
              "Bước 1: Tìm tổ tiên chung gần nhất LCA(C5, C4) = C2 để tính diff 3 chiều (C2→C5 và C2→C4).",
              "Bước 2: Tạo Merge Commit M có 2 parent [C5, C4] và dịch con trỏ main tới M."
            ],
            rebase: [
              "Bước 0: main ở C5, feature ở C3 → C4. Ta muốn lịch sử thẳng như chưa từng rẽ nhánh.",
              "Bước 1: Replay patch của C3 lên trên C5 → sinh commit mới C3' (parent = C5, hash mới!).",
              "Bước 2: Replay tiếp C4 lên C3' → sinh C4', dịch feature & main lên C4'. C3, C4 cũ bị bỏ rơi."
            ]
          };

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng đồ thị nhánh SVG</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip js-strat" data-s="ff" aria-pressed="true">Fast-Forward</button>
                <button type="button" class="btn-chip js-strat" data-s="merge" aria-pressed="false">3-Way Merge</button>
                <button type="button" class="btn-chip js-strat" data-s="rebase" aria-pressed="false">Rebase</button>
              </div>
            </div>
            <div class="lab-controls">
              <button type="button" class="js-prev">← Bước trước</button>
              <button type="button" class="btn-primary js-next">Bước tiếp theo →</button>
              <span class="badge badge-blue mono js-step-lbl">Bước 0 / 2</span>
            </div>
            <div class="svg-panel js-svg"></div>
            <div class="calc-wrap">
              <div class="calc-head">
                <strong>Bảng Commit &amp; Parent Pointers</strong>
                <span class="mono js-status-desc" style="color:var(--brand);font-weight:600;"></span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr><th>Commit</th><th>Hash (giả lập)</th><th>Parents</th><th>Trạng thái</th></tr>
                </thead>
                <tbody class="js-tbody"></tbody>
              </table>
            </div>
          `;

          function getModel() {
            const nodes = [
              { id: "C1", x: 75, y: 115, hash: "a10f92c", parents: [] },
              { id: "C2", x: 185, y: 115, hash: "b42c11d", parents: ["C1"] }
            ];
            let mainAt = "C2";
            let featAt = "C4";

            if (strategy === "ff") {
              nodes.push({ id: "C3", x: 305, y: 115, hash: "c78e04a", parents: ["C2"] });
              nodes.push({ id: "C4", x: 425, y: 115, hash: "d91a55e", parents: ["C3"] });
              if (step === 2) mainAt = "C4";
            } else if (strategy === "merge") {
              nodes.push({ id: "C5", x: 305, y: 115, hash: "e55b20f", parents: ["C2"] });
              nodes.push({ id: "C3", x: 305, y: 48, hash: "c78e04a", parents: ["C2"] });
              nodes.push({ id: "C4", x: 425, y: 48, hash: "d91a55e", parents: ["C3"] });
              mainAt = "C5";
              if (step === 2) {
                nodes.push({ id: "M", x: 545, y: 115, hash: "f801c9b", parents: ["C5", "C4"], isNew: true });
                mainAt = "M";
              }
            } else {
              // rebase
              nodes.push({ id: "C5", x: 305, y: 115, hash: "e55b20f", parents: ["C2"] });
              nodes.push({ id: "C3", x: 305, y: 48, hash: "c78e04a", parents: ["C2"], dimmed: step >= 1 });
              nodes.push({ id: "C4", x: 425, y: 48, hash: "d91a55e", parents: ["C3"], dimmed: step >= 2 });
              mainAt = "C5";
              if (step >= 1) {
                nodes.push({ id: "C3'", x: 425, y: 115, hash: "7a31d99", parents: ["C5"], isNew: true });
                if (step === 1) featAt = "C3'";
              }
              if (step >= 2) {
                nodes.push({ id: "C4'", x: 545, y: 115, hash: "9f44e12", parents: ["C3'"], isNew: true });
                featAt = "C4'";
                mainAt = "C4'";
              }
            }
            return { nodes, mainAt, featAt };
          }

          function render() {
            box.querySelectorAll(".js-strat").forEach((b) => {
              b.setAttribute("aria-pressed", String(b.dataset.s === strategy));
            });
            box.querySelector(".js-step-lbl").textContent = `Bước ${step} / 2`;
            box.querySelector(".js-status-desc").textContent = descriptions[strategy][step];

            const { nodes, mainAt, featAt } = getModel();
            const map = new Map(nodes.map((n) => [n.id, n]));
            const W = 680;
            const H = 185;

            let edgesSvg = "";
            for (const n of nodes) {
              for (const pid of n.parents) {
                const p = map.get(pid);
                if (!p) continue;
                const op = n.dimmed ? "0.3" : "1";
                const col = n.isNew ? "var(--brand)" : "var(--muted)";
                const dash = n.dimmed ? 'stroke-dasharray="4,3"' : "";
                edgesSvg += `<path d="M ${n.x - 22} ${n.y} C ${(n.x + p.x) / 2} ${n.y}, ${(n.x + p.x) / 2} ${p.y}, ${p.x + 24} ${p.y}" fill="none" stroke="${col}" stroke-width="2" opacity="${op}" ${dash} marker-end="url(#git-arr-2)"/>`;
              }
            }

            // Highlight LCA on step 1 of merge
            let nodesSvg = "";
            for (const n of nodes) {
              const isLca = strategy === "merge" && step === 1 && n.id === "C2";
              const fill = n.isNew
                ? "var(--brand-soft)"
                : isLca
                ? "var(--warn-soft)"
                : "var(--surface-alt)";
              const stroke = n.isNew
                ? "var(--brand)"
                : isLca
                ? "var(--warn)"
                : "var(--blue)";
              const op = n.dimmed ? "0.35" : "1";
              nodesSvg += `
                <g transform="translate(${n.x}, ${n.y})" opacity="${op}">
                  <circle r="21" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
                  <text y="4" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)">${esc(n.id)}</text>
                </g>
              `;
            }

            const drawTag = (targetId, label, dy, color, bg) => {
              const t = map.get(targetId);
              if (!t) return "";
              return `
                <g transform="translate(${t.x}, ${t.y + dy})">
                  <rect x="-32" y="-11" width="64" height="20" rx="5" fill="${bg}" stroke="${color}" stroke-width="1.4"/>
                  <text y="3" text-anchor="middle" font-size="10.5" font-weight="700" class="mono" fill="${color}">${esc(label)}</text>
                </g>
              `;
            };

            let tagsSvg = "";
            if (mainAt === featAt) {
              tagsSvg += drawTag(mainAt, "main, feat", 36, "var(--brand)", "var(--brand-soft)");
            } else {
              tagsSvg += drawTag(mainAt, "main", 36, "var(--brand)", "var(--brand-soft)");
              const fDy = map.get(featAt).y < 80 ? -34 : 36;
              tagsSvg += drawTag(featAt, "feature", fDy, "var(--blue)", "var(--blue-soft)");
            }
            if (strategy === "merge" && step === 1) {
              tagsSvg += drawTag("C2", "LCA", -34, "var(--warn)", "var(--warn-soft)");
            }

            box.querySelector(".js-svg").innerHTML = `
              <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Đồ thị nhánh Git">
                <defs>
                  <marker id="git-arr-2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--muted)"/>
                  </marker>
                </defs>
                ${edgesSvg}
                ${nodesSvg}
                ${tagsSvg}
              </svg>
            `;

            box.querySelector(".js-tbody").innerHTML = nodes
              .map((n) => {
                const st = n.dimmed
                  ? "Mồ côi (GC sau này)"
                  : n.isNew
                  ? "Mới tạo"
                  : n.id === mainAt
                  ? "HEAD → main"
                  : "Đang giữ";
                return `
                  <tr class="${n.isNew ? "is-top" : n.dimmed ? "is-masked" : ""}">
                    <td><strong>${esc(n.id)}</strong></td>
                    <td class="mono">${esc(n.hash)}</td>
                    <td class="mono">${n.parents.length ? esc(n.parents.join(", ")) : "root"}</td>
                    <td>${esc(st)}</td>
                  </tr>
                `;
              })
              .join("");
          }

          box.querySelectorAll(".js-strat").forEach((btn) => {
            btn.addEventListener("click", () => {
              strategy = btn.dataset.s;
              step = 0;
              render();
            });
          });
          box.querySelector(".js-prev").addEventListener("click", () => {
            step = Math.max(0, step - 1);
            render();
          });
          box.querySelector(".js-next").addEventListener("click", () => {
            step = Math.min(2, step + 1);
            render();
          });
          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Ba vùng trạng thái — Working Tree, Staging Index & HEAD",
        problem:
          "Tại sao phải gõ `git add` trước `git commit`? Vì Git tách rời nơi bạn sửa code (`Working Tree`) khỏi bản nháp chuẩn bị đóng gói (`Staging Index`) và lịch sử đã khóa (`HEAD`).",
        theory: {
          summary: "Đối chiếu mã băm giữa 3 vùng để sinh `git status` & `git diff`",
          formula: "Unstaged = (Hash(Working) ≠ Hash(Index)) | Staged = (Hash(Index) ≠ Hash(HEAD))",
          cards: [
            {
              label: "Working Tree",
              desc: "Thư mục thật trên ổ đĩa nơi IDE/bạn sửa file trực tiếp."
            },
            {
              label: "Staging Index (.git/index)",
              desc: "Bản chụp trung gian ghi nhận chính xác những Blob sẽ vào commit tiếp theo."
            },
            {
              label: "HEAD Commit",
              desc: "Commit hiện tại của nhánh đang đứng — ảnh chụp đã khóa trong kho đối tượng."
            }
          ],
          steps: [
            "Sửa file trong Working Tree làm Hash(Working) ≠ Hash(Index) → `git status` báo Changes not staged.",
            "`git add` băm nội dung Working thành Blob mới và chép hash đó vào Staging Index → Hash(Index) ≠ Hash(HEAD).",
            "`git commit` đóng gói toàn bộ Staging Index thành Commit mới và dịch con trỏ HEAD lên đó; `git reset --soft HEAD~1` kéo lùi HEAD mà giữ nguyên Index + Working."
          ]
        },
        points: [
          "Working Tree ≠ Staging Index sinh ra thay đổi chưa stage (`Changes not staged for commit`).",
          "Staging Index ≠ HEAD sinh ra thay đổi sẵn sàng commit (`Changes to be committed`).",
          "`git restore --staged` chép ngược hash từ HEAD đè lại Index; `git reset --soft HEAD~1` chỉ lùi con trỏ HEAD."
        ],
        quiz: {
          q: "Bạn sửa file `config.json` (v2), chạy `git add config.json`, rồi tiếp tục sửa thêm thành (v3) trong Working Tree nhưng CHƯA chạy `git add` lại. Nếu chạy `git commit` ngay lúc này, phiên bản nào đi vào Commit mới?",
          options: [
            "Phiên bản v3 vì `git commit` luôn lấy file mới nhất trên ổ đĩa.",
            "Phiên bản v2 vì `git commit` chỉ đóng gói ảnh chụp đang nằm trong Staging Index.",
            "Git báo lỗi xung đột và không cho phép commit."
          ],
          answer: 1,
          explain:
            "Chính xác! `git commit` luôn đóng gói đúng trạng thái của Staging Index (v2), còn v3 vẫn nằm lại trong Working Tree dưới dạng unstaged modification."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          const v1 = '{\n  "timeout": 1000,\n  "retry": 1\n}';
          const v2 = '{\n  "timeout": 3000,\n  "retry": 3\n}';

          const state = {
            working: v1,
            index: v1,
            commits: [{ id: "C1", msg: "init v1", content: v1 }],
            logs: ["[init] Khởi tạo repo tại C1 (3 vùng đồng bộ v1)."]
          };

          function headCommit() {
            return state.commits[state.commits.length - 1];
          }
          function addLog(msg) {
            state.logs.push(msg);
            if (state.logs.length > 8) state.logs.shift();
          }

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng 3 vùng Working → Index → HEAD</span>
              <div class="lab-controls">
                <button type="button" class="act-edit">1. Sửa file (v1 → v2)</button>
                <button type="button" class="btn-primary act-add">2. git add</button>
                <button type="button" class="btn-primary act-commit">3. git commit</button>
                <button type="button" class="act-unstage">git restore --staged</button>
                <button type="button" class="act-soft">git reset --soft HEAD~1</button>
                <button type="button" class="act-reset">Đặt lại</button>
              </div>
            </div>
            <div>
              <label style="font-size:0.8rem;font-weight:700;display:block;margin-bottom:0.25rem;">
                Nội dung Working Tree (<code>config.json</code>) — có thể sửa tự do:
              </label>
              <textarea class="lab-input mono js-work-in" rows="3" spellcheck="false"></textarea>
            </div>
            <div class="agent-steps js-zones"></div>
            <div class="lab-controls js-status-badges"></div>
            <div class="log-box js-log"></div>
          `;

          const workIn = box.querySelector(".js-work-in");

          function render() {
            workIn.value = state.working;
            const head = headCommit();
            const hWork = shortHash(gitSha1Like("blob", state.working));
            const hIdx = shortHash(gitSha1Like("blob", state.index));
            const hHead = shortHash(gitSha1Like("blob", head.content));

            const unstaged = hWork !== hIdx;
            const staged = hIdx !== hHead;

            box.querySelector(".js-zones").innerHTML = `
              <div class="agent-step ${unstaged ? "is-gate" : "is-done"}">
                <div style="font-weight:700;margin-bottom:0.25rem;">1. Working Tree</div>
                <div class="mono" style="font-size:0.76rem;color:var(--blue);">blob ${hWork}</div>
                <pre class="mono" style="margin:0.35rem 0 0;font-size:0.72rem;white-space:pre-wrap;">${esc(state.working)}</pre>
              </div>
              <div class="agent-step ${staged ? "is-active" : "is-done"}">
                <div style="font-weight:700;margin-bottom:0.25rem;">2. Staging Index</div>
                <div class="mono" style="font-size:0.76rem;color:var(--brand);">blob ${hIdx}</div>
                <pre class="mono" style="margin:0.35rem 0 0;font-size:0.72rem;white-space:pre-wrap;">${esc(state.index)}</pre>
              </div>
              <div class="agent-step is-done">
                <div style="font-weight:700;margin-bottom:0.25rem;">3. HEAD (${esc(head.id)})</div>
                <div class="mono" style="font-size:0.76rem;color:var(--muted);">blob ${hHead} · Commits: ${state.commits.length}</div>
                <pre class="mono" style="margin:0.35rem 0 0;font-size:0.72rem;white-space:pre-wrap;">${esc(head.content)}</pre>
              </div>
            `;

            box.querySelector(".js-status-badges").innerHTML = `
              <span class="badge ${unstaged ? "badge-warn" : "badge-brand"}">
                Working vs Index: ${unstaged ? "Modified (Chưa stage)" : "Khớp nhau"}
              </span>
              <span class="badge ${staged ? "badge-blue" : "badge-brand"}">
                Index vs HEAD: ${staged ? "Staged (Sẵn sàng commit)" : "Khớp nhau"}
              </span>
              ${!unstaged && !staged ? `<span class="badge badge-brand">working tree clean</span>` : ""}
            `;

            box.querySelector(".act-soft").disabled = state.commits.length <= 1;
            box.querySelector(".js-log").textContent = state.logs.join("\n");
          }

          workIn.addEventListener("input", () => {
            state.working = workIn.value;
            render();
          });
          box.querySelector(".act-edit").addEventListener("click", () => {
            state.working = state.working === v1 ? v2 : v1;
            addLog(`$ edit config.json → Working Tree giờ là ${state.working === v2 ? "v2" : "v1"}`);
            render();
          });
          box.querySelector(".act-add").addEventListener("click", () => {
            state.index = state.working;
            addLog(`$ git add config.json → Index cập nhật blob ${shortHash(gitSha1Like("blob", state.index))}`);
            render();
          });
          box.querySelector(".act-commit").addEventListener("click", () => {
            const head = headCommit();
            if (state.index === head.content) {
              addLog(`$ git commit → nothing to commit (Index trùng HEAD ${head.id})`);
            } else {
              const id = `C${state.commits.length + 1}`;
              state.commits.push({ id, msg: `commit ${id}`, content: state.index });
              addLog(`$ git commit → Tạo ${id} với blob ${shortHash(gitSha1Like("blob", state.index))}, dịch HEAD → ${id}`);
            }
            render();
          });
          box.querySelector(".act-unstage").addEventListener("click", () => {
            state.index = headCommit().content;
            addLog(`$ git restore --staged config.json → Index quay về khớp HEAD (${headCommit().id}), giữ nguyên Working`);
            render();
          });
          box.querySelector(".act-soft").addEventListener("click", () => {
            if (state.commits.length > 1) {
              const popped = state.commits.pop();
              addLog(`$ git reset --soft HEAD~1 → Gỡ ${popped.id}, HEAD lùi về ${headCommit().id}, Index & Working giữ nguyên!`);
              render();
            }
          });
          box.querySelector(".act-reset").addEventListener("click", () => {
            state.working = v1;
            state.index = v1;
            state.commits = [{ id: "C1", msg: "init v1", content: v1 }];
            state.logs = ["[reset] Quay về C1 (3 vùng đồng bộ v1)."];
            render();
          });

          render();
        }
      }
    ]
  };

  // =========================================================================
  // 2. TEXT EDITOR
  // =========================================================================
  window.BYOX_LABS["text-editor"] = {
    summary:
      "Một trình soạn thảo văn bản hiệu năng cao giải bài toán sửa ở đầu file 50MB mà không dịch chuyển bộ nhớ bằng Gap Buffer (trượt khoảng trống tới con trỏ để chèn O(1)) hoặc Piece Table (ghép lát cắt bất biến cho Undo tức thì), rồi chỉ kết xuất phần nhìn thấy qua Virtual Viewport Culling.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Cấu trúc vùng đệm — Gap Buffer vs Mảng Tuyến Tính",
        problem:
          "Nếu lưu văn bản trong một mảng ký tự phẳng liên tục, mỗi lần bạn gõ hay xóa ở đầu file 10MB, CPU phải dịch chuyển 10 triệu byte phía sau sang phải/trái tốn O(N) thời gian.",
        theory: {
          summary: "Khoảng trống di động (Gap) biến thao tác gõ liên tiếp thành O(1)",
          formula: "Insert(ch): buf[gapStart++] = ch  (O(1))   |   MoveGap(pos): dịch |pos - gapStart| phần tử",
          cards: [
            {
              label: "Plain Array",
              desc: "Chèn tại vị trí k phải dời toàn bộ (N - k) phần tử phía sau cho MỖI lần bấm phím → tốn O(N) mỗi phím."
            },
            {
              label: "Gap Buffer",
              desc: "Duy trì một khoảng trống [gapStart..gapEnd) ngay tại con trỏ. Gõ liên tiếp tại chỗ chỉ tốn 0 phép dời (O(1))."
            }
          ],
          steps: [
            "Đặt mảng 12 ô với chuỗi 'abcd', con trỏ ở giữa tạo Gap: [a][b][_][_][_][_][_][_][_][_][c][d].",
            "Di chuyển con trỏ trái/phải chỉ trượt từng ký tự qua miệng Gap (mỗi bước dời 1 byte).",
            "Khi gõ ký tự ngay trong Gap, Gap Buffer ghi thẳng vào buf[gapStart++] với chi phí 0 phép dời; khi đầy Gap mới cấp phát nới rộng."
          ]
        },
        points: [
          "Gõ liên tiếp tại một chỗ (cục bộ vị trí con trỏ) trên Gap Buffer có chi phí O(1), không phụ thuộc độ dài file.",
          "Chi phí chỉ phát sinh khi nhảy con trỏ tới vùng khác, tỷ lệ thuận với khoảng cách nhảy chứ không phải tổng kích thước file.",
          "Gap Buffer rất gọn nhẹ và thân thiện CPU cache (Emacs dùng chính cấu trúc này)."
        ],
        quiz: {
          q: "Bạn đang mở file 5MB bằng Gap Buffer và đặt con trỏ ở dòng thứ 10 để gõ thêm một đoạn code dài 200 ký tự. Số lần phải dịch chuyển 5MB dữ liệu phía sau là bao nhiêu?",
          options: [
            "200 lần dịch chuyển toàn bộ 5MB.",
            "0 lần dịch toàn bộ 5MB (ngoài lần chuyển gap tới dòng 10 ban đầu và khi gap đầy phải mở rộng).",
            "5 triệu lần dịch chuyển từng byte."
          ],
          answer: 1,
          explain:
            "Đúng! Khi khoảng trống (gap) đã đứng tại dòng 10, 200 ký tự tiếp theo chỉ việc ghi thẳng vào ô trống của gap với độ phức tạp O(1) mỗi ký tự."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          const CAP = 12;
          let buf = ["a", "b", null, null, null, null, null, null, null, null, "c", "d"];
          let gapStart = 2;
          let gapEnd = 10; // exclusive
          let gapShifts = 0;
          let plainShifts = 0;
          let lastAction = "Khởi tạo Gap Buffer [ab][gap=8][cd].";

          function getText() {
            let s = "";
            for (let i = 0; i < buf.length; i++) {
              if (i < gapStart || i >= gapEnd) s += buf[i];
            }
            return s;
          }

          function moveLeft() {
            if (gapStart === 0) return;
            gapStart--;
            gapEnd--;
            buf[gapEnd] = buf[gapStart];
            buf[gapStart] = null;
            gapShifts += 1;
            lastAction = `Trượt 1 ký tự '${buf[gapEnd]}' sang phải Gap (Gap shifts +1).`;
            render();
          }

          function moveRight() {
            if (gapEnd >= buf.length) return;
            buf[gapStart] = buf[gapEnd];
            buf[gapEnd] = null;
            gapStart++;
            gapEnd++;
            gapShifts += 1;
            lastAction = `Trượt 1 ký tự '${buf[gapStart - 1]}' sang trái Gap (Gap shifts +1).`;
            render();
          }

          function insertChar(ch) {
            if (!ch) return;
            const c = ch[0];
            const textLen = getText().length;
            const trailing = textLen - gapStart;
            plainShifts += trailing;

            if (gapStart === gapEnd) {
              // Expand gap by 4
              const next = new Array(buf.length + 4).fill(null);
              for (let i = 0; i < gapStart; i++) next[i] = buf[i];
              for (let i = gapEnd; i < buf.length; i++) next[i + 4] = buf[i];
              buf = next;
              gapEnd += 4;
              gapShifts += textLen;
              lastAction = `Gap đầy! Mở rộng thêm 4 ô và chèn '${c}'.`;
            } else {
              lastAction = `Chèn '${c}' thẳng vào Gap: Gap Buffer = 0 dịch chuyển (O(1)) vs Plain Array = ${trailing} phép dời!`;
            }
            buf[gapStart] = c;
            gapStart++;
            render();
          }

          function backspace() {
            if (gapStart === 0) return;
            const removed = buf[gapStart - 1];
            const textLen = getText().length;
            const trailing = textLen - gapStart;
            plainShifts += trailing;
            gapStart--;
            buf[gapStart] = null;
            lastAction = `Xóa '${removed}' ngay trước Gap: Gap Buffer = 0 dịch chuyển vs Plain Array = ${trailing} phép dời!`;
            render();
          }

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng bộ nhớ Gap Buffer (${CAP}+ ô)</span>
              <div class="lab-controls">
                <button type="button" class="act-left">← Trái</button>
                <button type="button" class="act-right">Phải →</button>
                <input type="text" class="lab-input mono js-char-in" maxlength="1" placeholder="Ký tự" style="width:68px;padding:0.35rem 0.5rem;" aria-label="Nhập 1 ký tự để chèn">
                <button type="button" class="btn-primary act-custom">Chèn</button>
                <button type="button" class="btn-primary act-ch" data-ch="X">+ 'X'</button>
                <button type="button" class="btn-primary act-ch" data-ch="Y">+ 'Y'</button>
                <button type="button" class="act-del">Backspace</button>
                <button type="button" class="act-reset">Đặt lại</button>
              </div>
            </div>
            <div class="mem-bar js-slots"></div>
            <div class="split-2">
              <div class="calc-wrap" style="padding:0.65rem 0.8rem;">
                <div style="font-size:0.8rem;color:var(--muted);">Văn bản kết xuất &amp; Con trỏ</div>
                <div class="mono js-text" style="font-size:1.05rem;font-weight:700;margin-top:0.25rem;"></div>
                <div class="mono js-meta" style="font-size:0.78rem;color:var(--muted);margin-top:0.25rem;"></div>
              </div>
              <div class="calc-wrap" style="padding:0.65rem 0.8rem;">
                <div style="font-size:0.8rem;color:var(--muted);margin-bottom:0.35rem;">Tổng số lần dịch chuyển ký tự tích lũy</div>
                <div class="attn-bars js-cmp"></div>
              </div>
            </div>
            <div class="log-box js-note"></div>
          `;

          function render() {
            const slotsHtml = buf
              .map((cell, idx) => {
                const isGap = idx >= gapStart && idx < gapEnd;
                const isCursorEdge = idx === gapStart;
                const bg = isGap ? "var(--warn-soft)" : "var(--brand-soft)";
                const col = isGap ? "var(--warn)" : "var(--text)";
                const borderLeft = isCursorEdge ? "3px solid var(--blue)" : "";
                return `<div class="mem-seg" style="flex:1 1 0;background:${bg};color:${col};${borderLeft}" title="Slot ${idx}">
                  ${isGap ? "_" : esc(cell)}
                </div>`;
              })
              .join("");
            box.querySelector(".js-slots").innerHTML = slotsHtml;

            const txt = getText();
            const left = txt.slice(0, gapStart);
            const right = txt.slice(gapStart);
            box.querySelector(".js-text").innerHTML =
              `${esc(left)}<span style="color:var(--blue);border-left:2px solid var(--blue);padding-left:1px;"></span>${esc(right)}`;
            box.querySelector(".js-meta").textContent =
              `cursor=${gapStart} | gap=[${gapStart}, ${gapEnd}) (trống ${gapEnd - gapStart} ô) | len=${txt.length}`;

            const maxOps = Math.max(1, gapShifts, plainShifts);
            box.querySelector(".js-cmp").innerHTML = `
              <div class="bar-row">
                <span>Gap Buffer</span>
                <div class="bar-track"><div class="bar-fill" style="width:${(gapShifts / maxOps) * 100}%;background:var(--brand)"></div></div>
                <span class="mono">${gapShifts} ops</span>
              </div>
              <div class="bar-row">
                <span>Plain Array</span>
                <div class="bar-track"><div class="bar-fill" style="width:${(plainShifts / maxOps) * 100}%;background:var(--danger)"></div></div>
                <span class="mono">${plainShifts} ops</span>
              </div>
            `;
            box.querySelector(".js-note").textContent = lastAction;
          }

          box.querySelector(".act-left").addEventListener("click", moveLeft);
          box.querySelector(".act-right").addEventListener("click", moveRight);
          const charIn = box.querySelector(".js-char-in");
          box.querySelector(".act-custom").addEventListener("click", () => {
            const v = charIn.value || "Z";
            insertChar(v[0]);
            charIn.value = "";
          });
          box.querySelectorAll(".act-ch").forEach((b) => {
            b.addEventListener("click", () => insertChar(b.dataset.ch));
          });
          box.querySelector(".act-del").addEventListener("click", backspace);
          box.querySelector(".act-reset").addEventListener("click", () => {
            buf = ["a", "b", null, null, null, null, null, null, null, null, "c", "d"];
            gapStart = 2;
            gapEnd = 10;
            gapShifts = 0;
            plainShifts = 0;
            lastAction = "Đặt lại Gap Buffer ban đầu.";
            render();
          });

          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Piece Table — Original bất biến, Add append-only & Undo",
        problem:
          "Gap Buffer chỉ giữ một khoảng trống cục bộ và khó lưu lịch sử Undo cho tệp hàng chục MB; Piece Table khắc phục bằng cách không bao giờ sửa chuỗi gốc.",
        theory: {
          summary: "Văn bản là danh sách lát cắt (Pieces) trỏ tới 2 buffer chỉ-đọc / chỉ-nối",
          formula: "Document = concat( piece.buffer.slice(piece.start, piece.start + piece.len) )",
          cards: [
            {
              label: "Original Buffer (Read-only)",
              desc: "Nạp tệp từ đĩa một lần duy nhất và đóng băng vĩnh viễn — tốn 0 lần copy lại."
            },
            {
              label: "Add Buffer (Append-only)",
              desc: "Mọi ký tự mới gõ đều được nối nối tiếp vào cuối vùng Add; dữ liệu cũ trong Add không bao giờ bị ghi đè."
            },
            {
              label: "Piece Descriptors",
              desc: "Mỗi mẩu là bộ 3 số {buf, start, len}. Chèn vào giữa chỉ tách 1 Piece thành 3 Piece và lưu snapshot mảng Piece để Undo."
            }
          ],
          steps: [
            "Khởi đầu với 1 Piece duy nhất: { buf: 'ORIG', start: 0, len: 11 } trỏ vào 'Hello World'.",
            "Khi chèn ' AI' vào vị trí 5, nối ' AI' vào cuối Add buffer rồi tách Piece gốc thành 3 mảnh: ORIG[0..5) + ADD[0..3) + ORIG[5..11).",
            "Undo chỉ cần pop lại mảng Pieces trước đó vì nội dung cả hai buffer Original và Add không hề bị phá hủy."
          ]
        },
        points: [
          "VS Code chuyển từ mảng dòng sang Piece Table để mở file lớn tức thì và giảm 50–80% RAM.",
          "Chuỗi Original bất biến và Add chỉ nối đuôi giúp Undo/Redo trở nên cực rẻ (chỉ khôi phục danh sách descriptor).",
          "Thao tác chèn giữa văn bản chỉ tách một Piece thành tối đa 3 Piece con mà không đụng tới byte dữ liệu thật."
        ],
        quiz: {
          q: "Vì sao Piece Table giúp tính năng Undo/Redo gần như không tốn bộ nhớ copy chuỗi văn bản?",
          options: [
            "Vì nó tự động nén văn bản thành file zip sau mỗi lần bấm phím.",
            "Vì các byte trong Original và Add không bao giờ bị sửa hoặc xóa; Undo chỉ cần khôi phục mảng con trỏ Pieces siêu nhỏ.",
            "Vì Piece Table chỉ cho phép Undo tối đa 1 bước cuối cùng."
          ],
          answer: 1,
          explain:
            "Chính xác! Buffer không bị đột biến nên Undo chỉ lưu lại bảng tham chiếu `{buf, start, len}` gọn nhẹ."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          const ORIGINAL = "Hello World";
          let addBuf = "";
          let pieces = [{ buf: "ORIG", start: 0, len: ORIGINAL.length }];
          let undoStack = [];
          let cursor = 5;

          function reconstruct(ps) {
            return ps
              .map((p) => {
                const src = p.buf === "ORIG" ? ORIGINAL : addBuf;
                return src.slice(p.start, p.start + p.len);
              })
              .join("");
          }

          function insertAt(pos, str) {
            if (!str) return;
            undoStack.push(pieces.map((p) => ({ ...p })));
            const addStart = addBuf.length;
            addBuf += str;
            const newPiece = { buf: "ADD", start: addStart, len: str.length };

            const next = [];
            let offset = 0;
            let inserted = false;

            for (const p of pieces) {
              const end = offset + p.len;
              if (!inserted && pos <= end) {
                const local = pos - offset;
                if (local > 0) next.push({ buf: p.buf, start: p.start, len: local });
                next.push(newPiece);
                if (local < p.len) next.push({ buf: p.buf, start: p.start + local, len: p.len - local });
                inserted = true;
              } else {
                next.push(p);
              }
              offset = end;
            }
            if (!inserted) next.push(newPiece);
            pieces = next;
            cursor = pos + str.length;
            render();
          }

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Piece Table Trực Quan (Original + Add + Pieces)</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary act-ins" data-s=" AI">+ Chèn " AI"</button>
                <button type="button" class="btn-primary act-ins" data-s=" 2026">+ Chèn " 2026"</button>
                <button type="button" class="btn-primary act-ins" data-s="!">+ Chèn "!"</button>
                <button type="button" class="act-undo">Undo</button>
                <button type="button" class="act-reset">Đặt lại</button>
              </div>
            </div>
            <div class="slider-row">
              <label for="pt-cur">Vị trí con trỏ:</label>
              <input id="pt-cur" type="range" class="js-cur" min="0" max="11" value="5">
              <span class="mono js-cur-lbl">pos = 5</span>
            </div>
            <div class="split-2">
              <div class="calc-wrap" style="padding:0.6rem 0.75rem;">
                <div style="font-size:0.78rem;color:var(--muted);">1. Original Buffer (Bất biến)</div>
                <div class="mono" style="background:var(--blue-soft);color:var(--blue);padding:0.35rem 0.5rem;border-radius:6px;margin-top:0.25rem;font-weight:700;">"${esc(ORIGINAL)}"</div>
              </div>
              <div class="calc-wrap" style="padding:0.6rem 0.75rem;">
                <div style="font-size:0.78rem;color:var(--muted);">2. Add Buffer (Chỉ nối đuôi)</div>
                <div class="mono js-add-buf" style="background:var(--brand-soft);color:var(--brand);padding:0.35rem 0.5rem;border-radius:6px;margin-top:0.25rem;font-weight:700;word-break:break-all;"></div>
              </div>
            </div>
            <div class="calc-wrap">
              <div class="calc-head">
                <strong>3. Bảng Piece Descriptors</strong>
                <span class="mono badge badge-blue js-doc-out"></span>
              </div>
              <table class="calc-table">
                <thead>
                  <tr><th>#</th><th>Buffer</th><th>Start</th><th>Len</th><th>Đoạn văn bản</th></tr>
                </thead>
                <tbody class="js-pt-body"></tbody>
              </table>
            </div>
          `;

          const curSlider = box.querySelector(".js-cur");

          function render() {
            const doc = reconstruct(pieces);
            if (cursor > doc.length) cursor = doc.length;
            curSlider.max = doc.length;
            curSlider.value = cursor;
            box.querySelector(".js-cur-lbl").textContent = `pos = ${cursor}`;
            box.querySelector(".js-add-buf").textContent = addBuf ? `"${addBuf}"` : "(rỗng)";

            const left = doc.slice(0, cursor);
            const right = doc.slice(cursor);
            box.querySelector(".js-doc-out").innerHTML =
              `Kết quả: "${esc(left)}<span style="color:var(--danger);font-weight:900;">|</span>${esc(right)}"`;

            box.querySelector(".js-pt-body").innerHTML = pieces
              .map((p, idx) => {
                const src = p.buf === "ORIG" ? ORIGINAL : addBuf;
                const slice = src.slice(p.start, p.start + p.len);
                const badgeCls = p.buf === "ORIG" ? "badge-blue" : "badge-brand";
                return `
                  <tr class="${p.buf === "ADD" ? "is-top" : ""}">
                    <td class="mono">${idx}</td>
                    <td><span class="badge ${badgeCls} mono">${p.buf}</span></td>
                    <td class="mono">${p.start}</td>
                    <td class="mono">${p.len}</td>
                    <td class="mono">"${esc(slice)}"</td>
                  </tr>
                `;
              })
              .join("");

            box.querySelector(".act-undo").disabled = undoStack.length === 0;
          }

          curSlider.addEventListener("input", () => {
            cursor = Number(curSlider.value);
            render();
          });
          box.querySelectorAll(".act-ins").forEach((btn) => {
            btn.addEventListener("click", () => insertAt(cursor, btn.dataset.s));
          });
          box.querySelector(".act-undo").addEventListener("click", () => {
            if (undoStack.length) {
              pieces = undoStack.pop();
              cursor = Math.min(cursor, reconstruct(pieces).length);
              render();
            }
          });
          box.querySelector(".act-reset").addEventListener("click", () => {
            addBuf = "";
            pieces = [{ buf: "ORIG", start: 0, len: ORIGINAL.length }];
            undoStack = [];
            cursor = 5;
            render();
          });

          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Virtual Viewport Scrolling — 100.000 dòng vẫn mượt 60 FPS",
        problem:
          "Dù cấu trúc dữ liệu nền nhanh đến đâu, nếu tạo 100.000 thẻ DOM thật lên trình duyệt cùng lúc, công cụ Layout/Paint sẽ đóng băng hàng trăm mili-giây và ngốn hàng trăm MB RAM.",
        theory: {
          summary: "Chỉ tạo thẻ cho phần cửa sổ nhìn thấy (Viewport Culling)",
          formula: "startLine = floor(scrollTop / lineHeight) - overscan;   endLine = startLine + visibleLines + 2*overscan",
          cards: [
            {
              label: "Naive DOM (100.000 nodes)",
              desc: "Dựng đủ 100.000 thẻ <div> trong DOM: tốn ~120 MB RAM DOM tree và ~180 ms/frame khi reflow."
            },
            {
              label: "Virtual Viewport Culling",
              desc: "Đặt một hộp rỗng cao (100.000 × lineHeight) để giữ thanh cuộn, nhưng chỉ render [startLine..endLine] ≈ 15–30 dòng."
            }
          ],
          steps: [
            "Xác định vị trí dòng đầu dựa trên thanh cuộn (`scrollLine`) và số dòng vừa khung nhìn (`viewportHeight`).",
            "Cộng thêm vùng đệm nhỏ (`overscan`) ở trên/dưới để cuộn nhanh không bị chớp trắng.",
            "Tính tổng số DOM node thực tế cần tạo và so sánh thẳng chi phí RAM + Frame Time với cách Naive."
          ]
        },
        points: [
          "Độ phức tạp hiển thị giảm từ O(Tổng số dòng) xuống O(Chiều cao màn hình) — dù file 1.000 hay 1.000.000 dòng.",
          "Thanh cuộn vẫn giữ đúng tỷ lệ chiều cao thật nhờ một container ảo có tổng height = N × lineHeight.",
          "Overscan (+2 dòng trên/dưới) cân bằng giữa số DOM node cực nhỏ và trải nghiệm cuộn không giật."
        ],
        quiz: {
          q: "Khi bạn cuộn xuống dòng thứ 85.000 trong một trình soạn thảo dùng Virtual Viewport (khung nhìn chứa 20 dòng, overscan 2 dòng), có khoảng bao nhiêu thẻ dòng thực tế tồn tại trong DOM?",
          options: [
            "85.000 thẻ vì trình duyệt phải giữ lại các dòng từ đầu đến vị trí đang xem.",
            "Khoảng 24 thẻ (20 dòng hiển thị + 4 dòng đệm overscan).",
            "100.000 thẻ nhưng đặt thuộc tính `display: none`."
          ],
          answer: 1,
          explain:
            "Chính xác! Culling loại bỏ hoàn toàn các dòng ngoài khung nhìn khỏi DOM và dùng padding/translateY để đặt đúng vị trí 24 thẻ."
        },
        mount(box) {
          const TOTAL = 100000;
          let scrollLine = 1;
          let viewHeight = 14;
          let overscan = 2;

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng Virtual Viewport (100.000 dòng)</span>
              <div class="lab-controls">
                <button type="button" class="js-jump" data-l="1">Đầu (1)</button>
                <button type="button" class="js-jump" data-l="50000">Giữa (50.000)</button>
                <button type="button" class="js-jump" data-l="99980">Cuối (99.980)</button>
                <button type="button" class="btn-chip js-over" aria-pressed="true">Overscan +2</button>
              </div>
            </div>
            <div class="slider-row">
              <label for="vv-scroll">Dòng cuộn (scroll):</label>
              <input id="vv-scroll" type="range" class="js-scroll" min="1" max="99980" value="1">
              <span class="mono js-scroll-val">1</span>
            </div>
            <div class="slider-row">
              <label for="vv-h">Chiều cao Viewport:</label>
              <input id="vv-h" type="range" class="js-vh" min="10" max="25" value="14">
              <span class="mono js-vh-val">14 dòng</span>
            </div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Khung nhìn ảo đang render</strong>
                  <span class="mono badge badge-brand js-range-lbl"></span>
                </div>
                <div class="log-box js-viewport" style="border:none;border-radius:0;max-height:245px;"></div>
              </div>
              <div class="calc-wrap" style="padding:0.75rem;">
                <strong style="font-size:0.84rem;display:block;margin-bottom:0.5rem;">So sánh Naive DOM vs Viewport Culling</strong>
                <div class="attn-bars js-bars"></div>
                <div class="blend-box js-metrics" style="margin-top:0.65rem;border-radius:8px;border:1px solid var(--border);"></div>
              </div>
            </div>
          `;

          const scrollIn = box.querySelector(".js-scroll");
          const vhIn = box.querySelector(".js-vh");

          function fakeCodeLine(ln) {
            const pad = String(ln).padStart(6, "0");
            const mod = ln % 4;
            if (mod === 0) return `const row_${pad} = computeToken(${ln}, buf);`;
            if (mod === 1) return `if (row_${pad}.dirty) schedulePaint(${ln});`;
            if (mod === 2) return `// [chunk ${(ln / 1000) | 0}] offset=${ln * 48}B`;
            return `return renderLine(${ln}, viewportBounds);`;
          }

          function render() {
            const maxScroll = TOTAL - viewHeight + 1;
            if (scrollLine > maxScroll) scrollLine = maxScroll;
            scrollIn.max = maxScroll;
            scrollIn.value = scrollLine;
            box.querySelector(".js-scroll-val").textContent = scrollLine.toLocaleString("vi-VN");
            box.querySelector(".js-vh-val").textContent = `${viewHeight} dòng`;

            const start = Math.max(1, scrollLine - overscan);
            const end = Math.min(TOTAL, scrollLine + viewHeight - 1 + overscan);
            const domNodes = end - start + 1;

            box.querySelector(".js-range-lbl").textContent = `Dòng ${start.toLocaleString("vi-VN")}..${end.toLocaleString("vi-VN")} (${domNodes} nodes)`;

            const linesHtml = [];
            for (let l = start; l <= end; l++) {
              const isBuffer = l < scrollLine || l >= scrollLine + viewHeight;
              const prefix = isBuffer ? "[buf]" : "     ";
              linesHtml.push(`${prefix} ${String(l).padStart(6, " ")} | ${fakeCodeLine(l)}`);
            }
            box.querySelector(".js-viewport").textContent = linesHtml.join("\n");

            const naiveRamMb = (TOTAL * 1.2) / 1024; // ~117 MB
            const culledRamMb = (domNodes * 1.2) / 1024; // ~0.02 MB
            const naiveMs = 185;
            const culledMs = +(0.25 + domNodes * 0.035).toFixed(2);
            const pctNodes = (domNodes / TOTAL) * 100;

            box.querySelector(".js-bars").innerHTML = `
              <div class="bar-row">
                <span>Naive DOM</span>
                <div class="bar-track"><div class="bar-fill" style="width:100%;background:var(--danger)"></div></div>
                <span class="mono">100.000</span>
              </div>
              <div class="bar-row">
                <span>Culling DOM</span>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.max(1.5, pctNodes)}%;background:var(--brand)"></div></div>
                <span class="mono">${domNodes}</span>
              </div>
              <div class="bar-row">
                <span>Naive Frame</span>
                <div class="bar-track"><div class="bar-fill" style="width:100%;background:var(--warn)"></div></div>
                <span class="mono">${naiveMs} ms</span>
              </div>
              <div class="bar-row">
                <span>Culled Frame</span>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.max(1.5, (culledMs / naiveMs) * 100)}%;background:var(--blue)"></div></div>
                <span class="mono">${culledMs} ms</span>
              </div>
            `;

            box.querySelector(".js-metrics").innerHTML = `
              <div><strong>RAM DOM ước tính:</strong> Naive <span class="mono">${naiveRamMb.toFixed(1)} MB</span> vs Culling <span class="mono" style="color:var(--brand);font-weight:700;">${(culledRamMb * 1024).toFixed(1)} KB</span></div>
              <div><strong>Ngân sách 60 FPS (16.6ms):</strong> ${culledMs <= 16.6 ? '<span class="badge badge-brand">Đạt 60 FPS mượt</span>' : '<span class="badge badge-danger">Rớt khung hình</span>'} (Giảm ${(100 - pctNodes).toFixed(3)}% số node)</div>
            `;
          }

          scrollIn.addEventListener("input", () => {
            scrollLine = Number(scrollIn.value);
            render();
          });
          vhIn.addEventListener("input", () => {
            viewHeight = Number(vhIn.value);
            render();
          });
          box.querySelectorAll(".js-jump").forEach((b) => {
            b.addEventListener("click", () => {
              scrollLine = Number(b.dataset.l);
              render();
            });
          });
          box.querySelector(".js-over").addEventListener("click", (e) => {
            overscan = overscan > 0 ? 0 : 2;
            e.currentTarget.setAttribute("aria-pressed", String(overscan > 0));
            e.currentTarget.textContent = overscan > 0 ? "Overscan +2" : "Overscan 0";
            render();
          });

          render();
        }
      }
    ]
  };

  // =========================================================================
  // 3. COMMAND-LINE TOOL
  // =========================================================================
  window.BYOX_LABS["command-line-tool"] = {
    summary:
      "Một công cụ CLI chuẩn Unix bắt đầu bằng bộ tách tham số tuân thủ POSIX (`-in` tách cờ ngắn, `--` khóa tùy chọn), xử lý dữ liệu khổng lồ với RAM hằng số bằng Streaming Pipe O(1), và tự tắt màu ANSI nhờ kiểm tra `isatty` khi nối qua đường ống.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "POSIX Tokenizer & Flag Parser — Nhóm cờ ngắn và dấu `--`",
        problem:
          "Nếu chỉ dùng `str.split(' ')` để đọc dòng lệnh, chuỗi có dấu cách trong ngoặc kép bị cắt nát, cờ gộp `-in` không hiểu là `-i -n`, và tên file bắt đầu bằng dấu gạch ngang `--weird-file.txt` bị nhầm thành cờ lỗi.",
        theory: {
          summary: "Máy trạng thái tách từ (Lexer) và Quy ước phân tích tham số POSIX",
          formula: "argv[] → [cmd] + [short: -abc → -a,-b,-c] + [long: --k=v] + [--] + [positionals]",
          cards: [
            {
              label: "Quoted Tokenizer",
              desc: "Phải duyệt từng ký tự theo trạng thái trong/ngoài dấu ngoặc \"...\" hoặc '...' để giữ nguyên khoảng trắng bên trong chuỗi."
            },
            {
              label: "Grouped Short Flags",
              desc: "Các cờ ngắn không nhận giá trị cho phép ghép lại: `-in` tương đương truyền đồng thời `-i` và `-n`."
            },
            {
              label: "Sentinel `--`",
              desc: "Dấu `--` đứng riêng báo hiệu kết thúc danh sách tùy chọn; mọi token phía sau đều bắt buộc coi là đối số vị trí (positional)."
            }
          ],
          steps: [
            "Tách dòng lệnh thô thành mảng `argv` xử lý ngoặc kép và ký tự escape `\\` (nếu thiếu ngoặc đóng → Exit Code 2).",
            "Duyệt `argv[1..]`: trước khi gặp `--`, token dạng `--k=v` tách thành Long Flag; dạng `-abc` bung thành `-a`, `-b`, `-c` (hoặc lấy token kế làm giá trị với `-m`).",
            "Khi gặp `--`, bật `endOfOpts = true` để các tham số như `--weird-file.txt` đi thẳng vào mảng `positionals`."
          ]
        },
        points: [
          "Shell tách chuỗi thành mảng `argv` trước khi gọi chương trình; bộ parser không bao giờ nên chỉ `split(' ')`.",
          "Quy ước `--` bảo vệ người dùng khi thao tác với file có tên trùng cú pháp cờ như `-rf` hoặc `--file`.",
          "Exit code chuẩn (`0` thành công, `2` lỗi cú pháp/flag lạ) giúp script shell bắt lỗi tự động qua `&&` hoặc `set -e`."
        ],
        quiz: {
          q: "Lệnh `rm -- -f` có ý nghĩa gì theo chuẩn POSIX?",
          options: [
            "Xóa ép buộc mọi file hiện có trong thư mục.",
            "Xóa đúng một file có tên là `-f` vì `--` kết thúc phần phân tích cờ tùy chọn.",
            "Báo lỗi cú pháp vì không thể truyền hai dấu gạch ngang cạnh nhau."
          ],
          answer: 1,
          explain:
            "Chính xác! `--` đóng vai trò ranh giới end-of-options nên `-f` phía sau được hiểu là tên tệp tin bình thường."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          const presets = [
            'grep -in --color=always "err" app.log',
            'git commit -m "fix: space & quote" -- --weird-file.txt',
            "mycli -vvv --out=dist/app.js --unknown"
          ];
          const knownFlags = new Set(["i", "n", "v", "m", "color", "out", "help"]);

          function tokenizeShell(input) {
            const tokens = [];
            let cur = "";
            let quote = null;
            let hasToken = false;
            for (let i = 0; i < input.length; i++) {
              const ch = input[i];
              if (quote) {
                if (ch === "\\" && quote === '"' && i + 1 < input.length) {
                  cur += input[++i];
                } else if (ch === quote) {
                  quote = null;
                } else {
                  cur += ch;
                }
                hasToken = true;
              } else {
                if (ch === '"' || ch === "'") {
                  quote = ch;
                  hasToken = true;
                } else if (/\s/.test(ch)) {
                  if (hasToken) {
                    tokens.push(cur);
                    cur = "";
                    hasToken = false;
                  }
                } else {
                  cur += ch;
                  hasToken = true;
                }
              }
            }
            if (hasToken) tokens.push(cur);
            return { tokens, unclosedQuote: quote !== null };
          }

          function parsePosix(input) {
            const { tokens, unclosedQuote } = tokenizeShell(input);
            if (unclosedQuote) {
              return { cmd: tokens[0] || "", tokens, flags: [], positionals: [], exitCode: 2, error: "Lỗi cú pháp: thiếu dấu ngoặc đóng!" };
            }
            if (tokens.length === 0) {
              return { cmd: "", tokens: [], flags: [], positionals: [], exitCode: 2, error: "Chưa nhập lệnh CLI." };
            }
            const cmd = tokens[0];
            const flags = [];
            const positionals = [];
            const tagged = [{ val: cmd, kind: "CMD" }];
            let endOfOpts = false;
            let unknown = null;

            for (let i = 1; i < tokens.length; i++) {
              const t = tokens[i];
              if (!endOfOpts && t === "--") {
                endOfOpts = true;
                tagged.push({ val: t, kind: "END_OPTS" });
                continue;
              }
              if (!endOfOpts && t.startsWith("--") && t.length > 2) {
                const eq = t.indexOf("=");
                const key = eq >= 0 ? t.slice(2, eq) : t.slice(2);
                const val = eq >= 0 ? t.slice(eq + 1) : true;
                if (!knownFlags.has(key)) unknown = `--${key}`;
                flags.push({ name: `--${key}`, val });
                tagged.push({ val: t, kind: knownFlags.has(key) ? "LONG_FLAG" : "ERROR" });
              } else if (!endOfOpts && t.startsWith("-") && t.length > 1) {
                const chars = t.slice(1);
                let ok = true;
                for (let j = 0; j < chars.length; j++) {
                  const f = chars[j];
                  if (!knownFlags.has(f)) {
                    unknown = `-${f}`;
                    ok = false;
                  }
                  if (f === "m" && j === chars.length - 1 && i + 1 < tokens.length) {
                    const nextVal = tokens[++i];
                    flags.push({ name: "-m", val: nextVal });
                    tagged.push({ val: t, kind: ok ? "SHORT_FLAG" : "ERROR" });
                    tagged.push({ val: nextVal, kind: "FLAG_VAL" });
                  } else {
                    flags.push({ name: `-${f}`, val: true });
                    if (j === chars.length - 1) {
                      tagged.push({ val: t, kind: ok ? "SHORT_FLAG" : "ERROR" });
                    }
                  }
                }
              } else {
                positionals.push(t);
                tagged.push({ val: t, kind: "POSITIONAL" });
              }
            }

            let exitCode = 0;
            let error = "";
            if (unknown) {
              exitCode = 2;
              error = `Unknown flag: ${unknown} (Exit 2: Usage error)`;
            } else if (positionals.length === 0 && !flags.some((f) => f.name === "-m")) {
              exitCode = 1;
              error = "Thiếu đối số positional đích (Exit 1)";
            }

            return { cmd, tokens, tagged, flags, positionals, endOfOpts, exitCode, error };
          }

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">POSIX Tokenizer &amp; Flag Parser</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip js-pre" data-i="0">grep -in ...</button>
                <button type="button" class="btn-chip js-pre" data-i="1">git commit ... --</button>
                <button type="button" class="btn-chip js-pre" data-i="2">Flag lạ (--unknown)</button>
              </div>
            </div>
            <input type="text" class="lab-input mono js-cli-in" spellcheck="false" aria-label="Lệnh CLI">
            <div class="word-chips js-tokens"></div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head">
                  <strong>Flags đã tách</strong>
                  <span class="mono js-exit-badge"></span>
                </div>
                <table class="calc-table">
                  <thead><tr><th>Flag</th><th>Giá trị</th></tr></thead>
                  <tbody class="js-flag-body"></tbody>
                </table>
              </div>
              <div class="calc-wrap" style="padding:0.65rem 0.75rem;">
                <strong style="font-size:0.8rem;">Positionals &amp; Chuẩn hóa AST</strong>
                <pre class="mono js-ast" style="margin:0.4rem 0 0;font-size:0.77rem;white-space:pre-wrap;"></pre>
              </div>
            </div>
          `;

          const cliIn = box.querySelector(".js-cli-in");
          cliIn.value = presets[0];

          function render() {
            const res = parsePosix(cliIn.value);
            const colorMap = {
              CMD: "badge-blue",
              SHORT_FLAG: "badge-brand",
              LONG_FLAG: "badge-brand",
              FLAG_VAL: "badge-warn",
              END_OPTS: "badge-warn",
              POSITIONAL: "",
              ERROR: "badge-danger"
            };
            box.querySelector(".js-tokens").innerHTML = (res.tagged || [])
              .map((tk) => `<span class="badge ${colorMap[tk.kind] || ""} mono">${esc(tk.kind)}: ${esc(tk.val)}</span>`)
              .join("");

            const exitCls = res.exitCode === 0 ? "badge-brand" : res.exitCode === 2 ? "badge-danger" : "badge-warn";
            box.querySelector(".js-exit-badge").innerHTML = `<span class="badge ${exitCls} mono">Exit Code: ${res.exitCode}</span>`;

            box.querySelector(".js-flag-body").innerHTML = res.flags.length
              ? res.flags.map((f) => `<tr><td class="mono">${esc(f.name)}</td><td class="mono">${esc(String(f.val))}</td></tr>`).join("")
              : `<tr><td colspan="2" style="text-align:center;color:var(--muted);">(Không có flag)</td></tr>`;

            box.querySelector(".js-ast").textContent = JSON.stringify(
              {
                cmd: res.cmd,
                endOfOptionsSeen: Boolean(res.endOfOpts),
                positionals: res.positionals,
                exitCode: res.exitCode,
                ...(res.error ? { stderr: res.error } : {})
              },
              null,
              2
            );
          }

          cliIn.addEventListener("input", render);
          box.querySelectorAll(".js-pre").forEach((b) => {
            b.addEventListener("click", () => {
              cliIn.value = presets[Number(b.dataset.i)];
              render();
            });
          });
          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Streaming Pipe O(1) RAM — So sánh với Buffered readFile",
        problem:
          "Đọc trọn vẹn tệp log 5 GB bằng `fs.readFileSync` rồi mới lọc dòng sẽ làm tiến trình CLI nổ tung vì tràn RAM (OOM) và khiến công cụ phía sau ống `|` phải chờ đợi hàng giây.",
        theory: {
          summary: "Xử lý từng mảnh nhỏ (Chunked Streaming) giữ RAM ở mức O(1)",
          formula: "RAM_stream = ChunkSize × HighWaterMark   |   TTFB_stream = ChunkSize / DiskSpeed",
          cards: [
            {
              label: "Buffered readFile",
              desc: "Nạp toàn bộ FileSize vào Heap/Buffer trước khi xử lý byte đầu tiên → RAM tỷ lệ thuận O(FileSize), sập quá giới hạn 2 GB."
            },
            {
              label: "Streaming Pipe",
              desc: "Đọc từng mảnh 64KB–1MB qua bộ đệm vòng, biến đổi và đẩy thẳng sang stdout ngay lập tức → RAM cố định O(1)."
            }
          ],
          steps: [
            "Tăng kích thước file log từ 10 MB lên 10.000 MB và quan sát mức RAM đỉnh của hai mô hình.",
            "Tính Thời gian tới byte đầu tiên (TTFB) tại tốc độ đĩa 500 MB/s: Buffered phải chờ hết toàn bộ file, còn Stream trả kết quả sau < 2 ms.",
            "Cơ chế Backpressure tự động tạm dừng đọc đĩa nếu tiến trình bên phải dấu `|` tiêu thụ chậm hơn."
          ]
        },
        points: [
          "Streaming Pipe giúp công cụ CLI xử lý file 100 GB trên máy chỉ có 512 MB RAM với bộ nhớ không đổi O(chunk).",
          "TTFB (Time-to-First-Byte) gần như tức thì vì chunk đầu tiên được đẩy ra ngay sau vài trăm micro-giây.",
          "Khi Buffer vượt giới hạn 2 GB của V8/OS heap, mô hình đọc trọn file chết ngay với lỗi ERR_FS_FILE_TOO_LARGE / OOM."
        ],
        quiz: {
          q: "Khi nối hai lệnh `cat server_8gb.log | grep ERROR | head -n 5`, tại sao cả đường ống kết thúc chỉ sau vài mili-giây thay vì đọc hết 8 GB?",
          options: [
            "Vì `grep` đã lập chỉ mục toàn bộ file 8 GB từ trước.",
            "Vì dữ liệu chảy theo từng chunk nhỏ; ngay khi `head -n 5` nhận đủ 5 dòng, nó đóng pipe và gửi tín hiệu SIGPIPE ngắt `grep` & `cat`.",
            "Vì hệ điều hành tự bỏ qua 99% nội dung file log."
          ],
          answer: 1,
          explain:
            "Chính xác! Streaming kết hợp SIGPIPE giúp dừng ngay lập tức khi bộ tiêu thụ cuối đã đủ dữ liệu."
        },
        mount(box) {
          let fileMb = 3000;
          let chunkKb = 256;

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">So sánh RAM &amp; TTFB: Buffered vs Stream Pipe</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip js-ck" data-ck="64">Chunk 64 KB</button>
                <button type="button" class="btn-chip js-ck" data-ck="256" aria-pressed="true">Chunk 256 KB</button>
                <button type="button" class="btn-chip js-ck" data-ck="1024">Chunk 1 MB</button>
              </div>
            </div>
            <div class="slider-row">
              <label for="st-size">Kích thước file log:</label>
              <input id="st-size" type="range" class="js-size" min="10" max="10000" step="10" value="3000">
              <span class="mono js-size-lbl">3.000 MB</span>
            </div>
            <div class="svg-panel js-pipe-svg"></div>
            <div class="split-2">
              <div class="calc-wrap" style="padding:0.7rem 0.85rem;">
                <strong style="font-size:0.84rem;">Đỉnh bộ nhớ RAM tiêu thụ</strong>
                <div class="attn-bars js-ram-bars" style="margin-top:0.5rem;"></div>
              </div>
              <div class="calc-wrap" style="padding:0.7rem 0.85rem;">
                <strong style="font-size:0.84rem;">Thời gian ra dòng đầu (TTFB @ 500 MB/s)</strong>
                <div class="attn-bars js-ttfb-bars" style="margin-top:0.5rem;"></div>
              </div>
            </div>
          `;

          const sizeIn = box.querySelector(".js-size");

          function render() {
            box.querySelectorAll(".js-ck").forEach((b) => {
              b.setAttribute("aria-pressed", String(Number(b.dataset.ck) === chunkKb));
            });
            box.querySelector(".js-size-lbl").textContent = `${fileMb.toLocaleString("vi-VN")} MB`;

            const oom = fileMb > 2048;
            const bufRamMb = fileMb * 1.35; // Buffer + string decode overhead
            const streamRamMb = (chunkKb * 2) / 1024; // ~2 chunks highWaterMark
            const diskSpeed = 500; // MB/s
            const bufTtfbMs = (fileMb / diskSpeed) * 1000;
            const streamTtfbMs = ((chunkKb / 1024) / diskSpeed) * 1000;
            const totalChunks = Math.ceil((fileMb * 1024) / chunkKb);

            box.querySelector(".js-pipe-svg").innerHTML = `
              <svg viewBox="0 0 700 105" width="700" height="105" role="img" aria-label="Đường ống Stream Pipe">
                <defs>
                  <marker id="cli-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--brand)"/>
                  </marker>
                </defs>
                <rect x="12" y="22" width="130" height="54" rx="8" fill="var(--surface-alt)" stroke="var(--border)" stroke-width="1.5"/>
                <text x="77" y="45" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text)">Disk Log File</text>
                <text x="77" y="62" text-anchor="middle" font-size="10.5" class="mono" fill="var(--blue)">${fileMb} MB</text>

                <line x1="142" y1="49" x2="205" y2="49" stroke="var(--brand)" stroke-width="2.2" marker-end="url(#cli-arr)"/>
                <text x="173" y="39" text-anchor="middle" font-size="9.5" class="mono" fill="var(--muted)">${chunkKb} KB</text>

                <rect x="210" y="22" width="150" height="54" rx="8" fill="var(--brand-soft)" stroke="var(--brand)" stroke-width="1.6"/>
                <text x="285" y="45" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--brand)">Readable Stream</text>
                <text x="285" y="62" text-anchor="middle" font-size="10" class="mono" fill="var(--text)">${totalChunks.toLocaleString("vi-VN")} chunks</text>

                <line x1="360" y1="49" x2="415" y2="49" stroke="var(--brand)" stroke-width="2.2" marker-end="url(#cli-arr)"/>

                <rect x="420" y="22" width="130" height="54" rx="8" fill="var(--blue-soft)" stroke="var(--blue)" stroke-width="1.5"/>
                <text x="485" y="45" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--blue)">Transform (grep)</text>
                <text x="485" y="62" text-anchor="middle" font-size="10" class="mono" fill="var(--text)">RAM ${streamRamMb.toFixed(2)} MB</text>

                <line x1="550" y1="49" x2="595" y2="49" stroke="var(--brand)" stroke-width="2.2" marker-end="url(#cli-arr)"/>

                <rect x="600" y="22" width="88" height="54" rx="8" fill="var(--surface-alt)" stroke="var(--border)" stroke-width="1.5"/>
                <text x="644" y="45" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text)">stdout</text>
                <text x="644" y="62" text-anchor="middle" font-size="10" class="mono" fill="var(--brand)">TTFB ${streamTtfbMs.toFixed(2)}ms</text>
              </svg>
            `;

            box.querySelector(".js-ram-bars").innerHTML = `
              <div class="bar-row">
                <span>readFileSync</span>
                <div class="bar-track"><div class="bar-fill" style="width:100%;background:var(--danger)"></div></div>
                <span class="mono">${oom ? "OOM CRASH!" : `${bufRamMb.toFixed(0)} MB`}</span>
              </div>
              <div class="bar-row">
                <span>Stream Pipe</span>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.max(2, (streamRamMb / bufRamMb) * 100)}%;background:var(--brand)"></div></div>
                <span class="mono">${streamRamMb.toFixed(2)} MB</span>
              </div>
              <div style="margin-top:0.25rem;">
                ${oom ? '<span class="badge badge-danger">Vượt ngưỡng 2 GB Heap/Buffer → Buffered readFile sập tiến trình!</span>' : '<span class="badge badge-brand">Trong giới hạn 2 GB (Stream vẫn nhẹ hơn gấp ' + Math.round(bufRamMb / streamRamMb) + ' lần)</span>'}
              </div>
            `;

            box.querySelector(".js-ttfb-bars").innerHTML = `
              <div class="bar-row">
                <span>readFileSync</span>
                <div class="bar-track"><div class="bar-fill" style="width:100%;background:var(--warn)"></div></div>
                <span class="mono">${bufTtfbMs.toFixed(0)} ms</span>
              </div>
              <div class="bar-row">
                <span>Stream Pipe</span>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.max(1.5, (streamTtfbMs / bufTtfbMs) * 100)}%;background:var(--blue)"></div></div>
                <span class="mono">${streamTtfbMs.toFixed(2)} ms</span>
              </div>
            `;
          }

          sizeIn.addEventListener("input", () => {
            fileMb = Number(sizeIn.value);
            render();
          });
          box.querySelectorAll(".js-ck").forEach((b) => {
            b.addEventListener("click", () => {
              chunkKb = Number(b.dataset.ck);
              render();
            });
          });
          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "TTY vs Pipe Output Formatting — `isatty` & tách stdout/stderr",
        problem:
          "Nếu CLI mặc định in mã màu ANSI `\\x1b[32m` và vòng quay spinner `\\r⠋` ra mọi nơi, khi người dùng chạy `mycli | jq` hoặc `> out.txt`, file xuất ra sẽ toàn ký tự rác làm hỏng bộ phân tích JSON.",
        theory: {
          summary: "Kiểm tra `isatty(fd=1)` để tự động thích nghi giữa Người dùng và Đường ống",
          formula: "isatty(stdout) ? (ANSI Color + Spinner) : (Clean NDJSON / Plain Text);  Logs → stderr (fd=2)",
          cards: [
            {
              label: "Terminal (isatty = true)",
              desc: "Đầu ra nối tới màn hình tương tác: bật mã màu ANSI, bảng căn lề và thanh tiến trình cập nhật tại chỗ."
            },
            {
              label: "Pipe / File (isatty = false)",
              desc: "Đầu ra nối vào chương trình khác hoặc file: tắt toàn bộ mã màu, xuất dữ liệu chuẩn máy đọc (NDJSON/plain)."
            }
          ],
          steps: [
            "Hệ điều hành gắn cho mỗi tiến trình 3 File Descriptor: `stdin (0)`, `stdout (1)` và `stderr (2)`.",
            "Gọi `process.stdout.isTTY` (hay `isatty(1)` trong C): trả `true` nếu nối tới terminal, `false` nếu nối vào `|` hoặc `>`.",
            "Đưa thông báo trạng thái / spinner sang `stderr (fd=2)` để `stdout (fd=1)` luôn sạch 100% cho `jq` hay `grep`."
          ]
        },
        points: [
          "Một CLI lịch sự luôn kiểm tra `isatty(stdout)` (và biến môi trường `NO_COLOR`) trước khi nhả mã escape ANSI.",
          "Dữ liệu đầu ra đi qua `stdout (fd 1)`, còn log tiến độ, cảnh báo và lỗi bắt buộc đi qua `stderr (fd 2)`.",
          "Khi xuất cho đường ống `|`, định dạng NDJSON (mỗi dòng 1 JSON object) giúp stream từng bản ghi mà không cần đóng ngoặc mảng cuối."
        ],
        quiz: {
          q: "Khi chạy `mycli fetch > result.json`, tại sao vòng quay loading `⠋ Đang tải...` không được in vào `stdout`?",
          options: [
            "Vì `stdout` không hỗ trợ ký tự Unicode.",
            "Vì nó sẽ ghi các ký tự spinner và `\\r` vào thẳng `result.json`, làm hỏng cấu trúc JSON; spinner phải đi qua `stderr` hoặc tắt khi `isTTY === false`.",
            "Vì trình duyệt sẽ chặn lệnh chuyển hướng `>`."
          ],
          answer: 1,
          explain:
            "Chính xác! Mọi thông tin phụ trợ hiển thị cho con người không thuộc dữ liệu kết quả phải tách sang `stderr` hoặc ẩn đi khi không phải TTY."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          let mode = "tty"; // "tty" | "pipe" | "file"
          let forceBad = false;

          const records = [
            { id: 101, service: "auth", status: 200, ms: 12 },
            { id: 102, service: "billing", status: 502, ms: 418 }
          ];

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Kiểm tra đầu ra isatty(stdout) &amp; Raw Bytes</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip js-dest" data-m="tty" aria-pressed="true">Terminal (TTY)</button>
                <button type="button" class="btn-chip js-dest" data-m="pipe" aria-pressed="false">Pipe | jq</button>
                <button type="button" class="btn-chip js-dest" data-m="file" aria-pressed="false">&gt; out.txt</button>
                <button type="button" class="btn-chip js-bad" aria-pressed="false">Thử tắt kiểm tra isatty (Lỗi)</button>
              </div>
            </div>
            <div class="lab-controls js-fd-badges"></div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head"><strong>Góc nhìn hiển thị / Trình phân tích (jq)</strong></div>
                <div class="log-box js-visual" style="border:none;border-radius:0;"></div>
              </div>
              <div class="calc-wrap">
                <div class="calc-head"><strong>Byte thô thực tế trên stdout (fd=1)</strong></div>
                <div class="log-box js-raw" style="border:none;border-radius:0;"></div>
              </div>
            </div>
          `;

          function render() {
            box.querySelectorAll(".js-dest").forEach((b) => {
              b.setAttribute("aria-pressed", String(b.dataset.m === mode));
            });
            box.querySelector(".js-bad").setAttribute("aria-pressed", String(forceBad));

            const isTTY = mode === "tty";
            const emitAnsi = isTTY || forceBad;

            box.querySelector(".js-fd-badges").innerHTML = `
              <span class="badge ${isTTY ? "badge-brand" : "badge-blue"} mono">stdout.isTTY = ${isTTY}</span>
              <span class="badge ${emitAnsi && !isTTY ? "badge-danger" : "badge-brand"}">
                ${emitAnsi && !isTTY ? "LỖI: Bơm mã ANSI vào Pipe/File!" : isTTY ? "TTY: Bật màu ANSI + Spinner trên stderr" : "Pipe/File: Tắt màu, xuất NDJSON sạch"}
              </span>
            `;

            if (emitAnsi) {
              box.querySelector(".js-visual").innerHTML = isTTY
                ? `<span style="color:var(--muted);">[stderr] ⠋ Đang truy vấn 2 dịch vụ...</span>\n` +
                  records
                    .map((r) => {
                      const col = r.status === 200 ? "var(--brand)" : "var(--danger)";
                      return `<span style="color:${col};font-weight:700;">● ${r.status}</span>  ${esc(r.service.padEnd(8))} (${r.ms}ms)`;
                    })
                    .join("\n")
                : `<span style="color:var(--danger);font-weight:700;">jq: parse error: Invalid numeric literal / escape '\\x1b' at line 1!</span>\n` +
                  esc(`\x1b[32m● 200\x1b[0m  auth (12ms)`);

              box.querySelector(".js-raw").textContent =
                `\\x1b[32m● 200\\x1b[0m  auth     (12ms)\\n\n` +
                `\\x1b[31m● 502\\x1b[0m  billing  (418ms)\\n`;
            } else {
              const ndjson = records.map((r) => JSON.stringify(r)).join("\n");
              box.querySelector(".js-visual").innerHTML =
                `<span style="color:var(--brand);font-weight:700;">✓ ${mode === "pipe" ? "jq đọc hợp lệ 2/2 JSON lines" : "File out.txt sạch không chứa escape"}</span>\n` +
                esc(ndjson);
              box.querySelector(".js-raw").textContent = records.map((r) => JSON.stringify(r) + "\\n").join("\n");
            }
          }

          box.querySelectorAll(".js-dest").forEach((b) => {
            b.addEventListener("click", () => {
              mode = b.dataset.m;
              render();
            });
          });
          box.querySelector(".js-bad").addEventListener("click", () => {
            forceBad = !forceBad;
            render();
          });

          render();
        }
      }
    ]
  };

  // =========================================================================
  // 4. BOT
  // =========================================================================
  window.BYOX_LABS["bot"] = {
    summary:
      "Mọi Bot tương tác bền vững đều đi từ tầng nhận sự kiện an toàn (chuyển Long Polling lãng phí sang Webhook có chữ ký HMAC-SHA256), sang quản lý ngữ cảnh hội thoại nhiều bước bằng Finite State Machine, và tự bảo vệ trước bão kết nối lại bằng Exponential Backoff + Jitter.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Long Polling vs Webhook Push — Cơ chế đẩy & HMAC-SHA256",
        problem:
          "Hỏi thăm máy chủ liên tục (Polling) làm lãng phí hàng nghìn HTTP request rỗng mỗi giờ khi vắng tin nhắn; nhưng mở Webhook công khai lại đối mặt nguy cơ kẻ xấu giả mạo POST request.",
        theory: {
          summary: "Chủ động đẩy sự kiện (Push) + Khóa xác thực mật mã HMAC-SHA256",
          formula: "Wasted_Req = (3600 / Poll_Interval) - Active_Msgs   |   Sig = HMAC_SHA256(Secret, RawBody)",
          cards: [
            {
              label: "Long Polling",
              desc: "Bot tự gửi request mỗi T giây để hỏi 'Có tin mới không?'. Độ trễ trung bình = T/2 và tốn băng thông cho request rỗng."
            },
            {
              label: "Webhook Push",
              desc: "Nền tảng chỉ gọi HTTP POST tới server của Bot khi thật sự có sự kiện → 0 request thừa, độ trễ ~50ms."
            },
            {
              label: "HMAC-SHA256 Signature",
              desc: "Nền tảng băm Raw Payload cùng Secret chung gắn vào header X-Signature-256; sửa dù 1 byte payload làm chữ ký lệch hoàn toàn → 401."
            }
          ],
          steps: [
            "Điều chỉnh tần suất tin nhắn/phút và chu kỳ Poll Interval để đo tỷ lệ request lãng phí trong 1 giờ.",
            "Tính chữ ký HMAC-SHA256 thật trên Payload JSON và Secret Key hiện tại.",
            "Thử giả mạo 1 ký tự trong Payload để chứng kiến máy chủ đối chiếu chữ ký không khớp và từ chối ngay mã 401 Unauthorized."
          ]
        },
        points: [
          "Webhook triệt tiêu 100% HTTP request thăm dò rỗng và hạ độ trễ xuống vài chục mili-giây.",
          "Chữ ký HMAC-SHA256 đảm bảo cả tính toàn vẹn (payload không bị sửa giữa đường) lẫn tính xác thực (chỉ ai giữ Secret mới ký được).",
          "Luôn băm trên raw request body (trước khi parse JSON) và so sánh chữ ký theo thời gian hằng (timing-safe equal)."
        ],
        quiz: {
          q: "Kẻ tấn công bắt được một gói Webhook hợp lệ (kèm header `X-Signature-256`), rồi sửa trường `amount` từ `10` thành `9999` và gửi lại tới server Bot của bạn (không có Secret Key). Điều gì xảy ra?",
          options: [
            "Server chấp nhận vì header `X-Signature-256` có định dạng đúng 64 ký tự hex.",
            "Server tính lại `HMAC_SHA256(secret, tamperedBody)` ra chuỗi khác hoàn toàn header cũ và trả về 401 Unauthorized.",
            "Server tự giải mã ngược Secret Key từ chữ ký cũ."
          ],
          answer: 1,
          explain:
            "Chính xác! Chỉ thay đổi 1 byte trong payload làm hàm băm HMAC đổi toàn bộ 256 bit đầu ra, khiến chữ ký đính kèm trở nên vô hiệu."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          let msgPerMin = 6;
          let pollSec = 3;
          let secret = "whsec_ownx_9f3a";
          let sentSig = "";
          const defaultPayload = '{"event":"order.paid","user":"u_42","amount":50000}';
          let payload = defaultPayload;

          // Compute initial valid signature
          sentSig = hmacSha256Hex(secret, defaultPayload);

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Phần A: Polling vs Webhook (Trong 1 giờ)</span>
            </div>
            <div class="slider-row">
              <label for="bot-rate">Tin nhắn thực tế:</label>
              <input id="bot-rate" type="range" class="js-rate" min="1" max="60" value="6">
              <span class="mono js-rate-lbl">6 msg/phút</span>
            </div>
            <div class="slider-row">
              <label for="bot-poll">Chu kỳ Poll Interval:</label>
              <input id="bot-poll" type="range" class="js-poll" min="1" max="15" value="3">
              <span class="mono js-poll-lbl">3 giây</span>
            </div>
            <div class="attn-bars js-poll-bars"></div>
            <hr style="border:none;border-top:1px solid var(--border);margin:0.2rem 0;">
            <div class="lab-header">
              <span class="lab-title">Phần B: Xác thực chữ ký Webhook (HMAC-SHA256 thật)</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary act-valid">Ký hợp lệ (200 OK)</button>
                <button type="button" class="act-tamper">Giả mạo Payload (401)</button>
                <button type="button" class="act-badsec">Sai Secret Key (401)</button>
              </div>
            </div>
            <div class="split-2">
              <div>
                <label style="font-size:0.78rem;font-weight:700;">Payload gửi tới Webhook (có thể sửa tay):</label>
                <textarea class="lab-input mono js-pay" rows="2" spellcheck="false"></textarea>
              </div>
              <div>
                <label style="font-size:0.78rem;font-weight:700;">Secret Key trên Server:</label>
                <input type="text" class="lab-input mono js-sec" spellcheck="false">
              </div>
            </div>
            <div class="calc-wrap" style="padding:0.65rem 0.8rem;">
              <div class="mono js-hmac-res" style="font-size:0.78rem;line-height:1.55;"></div>
            </div>
          `;

          const rateIn = box.querySelector(".js-rate");
          const pollIn = box.querySelector(".js-poll");
          const payIn = box.querySelector(".js-pay");
          const secIn = box.querySelector(".js-sec");
          payIn.value = payload;
          secIn.value = secret;

          function render() {
            box.querySelector(".js-rate-lbl").textContent = `${msgPerMin} msg/phút`;
            box.querySelector(".js-poll-lbl").textContent = `${pollSec} giây`;

            const msgsPerHr = msgPerMin * 60;
            const pollReqPerHr = Math.round(3600 / pollSec);
            const useful = Math.min(msgsPerHr, pollReqPerHr);
            const wasted = Math.max(0, pollReqPerHr - useful);
            const wastePct = pollReqPerHr > 0 ? (wasted / pollReqPerHr) * 100 : 0;
            const pollLatencyMs = (pollSec / 2) * 1000;
            const maxReq = Math.max(1, pollReqPerHr, msgsPerHr);

            box.querySelector(".js-poll-bars").innerHTML = `
              <div class="bar-row">
                <span>Polling Req/h</span>
                <div class="bar-track"><div class="bar-fill" style="width:${(pollReqPerHr / maxReq) * 100}%;background:var(--warn)"></div></div>
                <span class="mono">${pollReqPerHr} req</span>
              </div>
              <div class="bar-row">
                <span>Webhook Req/h</span>
                <div class="bar-track"><div class="bar-fill" style="width:${(msgsPerHr / maxReq) * 100}%;background:var(--brand)"></div></div>
                <span class="mono">${msgsPerHr} req</span>
              </div>
              <div class="lab-controls" style="margin-top:0.25rem;">
                <span class="badge ${wastePct > 50 ? "badge-danger" : "badge-warn"} mono">Request rỗng lãng phí (Polling): ${wasted} (${wastePct.toFixed(1)}%)</span>
                <span class="badge badge-blue mono">Độ trễ TB: Polling ${pollLatencyMs.toFixed(0)}ms vs Webhook ~50ms</span>
              </div>
            `;

            const serverExpected = hmacSha256Hex(secret, payload);
            const verified = sentSig === serverExpected;

            box.querySelector(".js-hmac-res").innerHTML = `
              <div><strong>Header X-Signature-256 (từ người gửi):</strong> <code>${esc(sentSig)}</code></div>
              <div><strong>Server tính HMAC_SHA256(secret, body):</strong> <code>${esc(serverExpected)}</code></div>
              <div style="margin-top:0.35rem;">
                <span class="badge ${verified ? "badge-brand" : "badge-danger"}">
                  ${verified ? "HTTP 200 OK — Chữ ký khớp tuyệt đối!" : "HTTP 401 Unauthorized — Chữ ký sai lệch, từ chối xử lý!"}
                </span>
              </div>
            `;
          }

          rateIn.addEventListener("input", () => {
            msgPerMin = Number(rateIn.value);
            render();
          });
          pollIn.addEventListener("input", () => {
            pollSec = Number(pollIn.value);
            render();
          });
          payIn.addEventListener("input", () => {
            payload = payIn.value;
            render();
          });
          secIn.addEventListener("input", () => {
            secret = secIn.value;
            render();
          });
          box.querySelector(".act-valid").addEventListener("click", () => {
            payload = payIn.value;
            secret = secIn.value;
            sentSig = hmacSha256Hex(secret, payload);
            render();
          });
          box.querySelector(".act-tamper").addEventListener("click", () => {
            // Keep sentSig from clean payload, tamper 1 digit in payload
            sentSig = hmacSha256Hex(secret, defaultPayload);
            payload = defaultPayload.replace("50000", "90000");
            payIn.value = payload;
            render();
          });
          box.querySelector(".act-badsec").addEventListener("click", () => {
            sentSig = hmacSha256Hex(secret, payload);
            secret = "whsec_wrong_key";
            secIn.value = secret;
            render();
          });

          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Máy trạng thái hữu hạn (FSM) — Bot đặt hàng theo phiên User",
        problem:
          "Nếu chỉ viết `if/else` đơn lẻ theo từng tin nhắn, Bot sẽ không biết người dùng gõ `'ok'` hay `'2 ly'` là để làm gì, hoặc lẫn lộn giữa User A và User B.",
        theory: {
          summary: "Hàm chuyển trạng thái tất định theo từng phiên người dùng",
          formula: "(CurrentState[userId], InputMessage) → (NextState[userId], BotReply)",
          cards: [
            {
              label: "Trạng thái (States)",
              desc: "4 trạng thái rời rạc: IDLE (Chờ), PICK (Chọn số lượng), CONFIRM (Chờ xác nhận), PAID (Đã thanh toán)."
            },
            {
              label: "Session Map theo User",
              desc: "Mỗi userId giữ bản ghi { state, qty } riêng trong Redis/Memory để 2 người chat song song không đè nhau."
            }
          ],
          steps: [
            "Nhận tin nhắn từ `activeUser` và tra cứu `sessions[activeUser].state`.",
            "Kiểm tra luật chuyển (Transition): hợp lệ thì chuyển sang NextState; bất hợp lệ (ví dụ `'blah linh tinh'` hoặc `'ok'` khi đang ở IDLE) thì từ chối sạch và giữ nguyên state.",
            "Cập nhật SVG máy trạng thái và bảng phiên của từng người dùng."
          ]
        },
        points: [
          "FSM loại bỏ trạng thái mơ hồ: mỗi cặp (State, Event) chỉ cho ra một NextState xác định.",
          "Từ chối chuyển trạng thái bất hợp lệ giúp Bot không bao giờ nhảy cóc sang bước thanh toán khi chưa có số lượng.",
          "Lưu trạng thái tách biệt theo `userId` (Stateless Bot Server + External Session Store) giúp mở rộng nhiều worker dễ dàng."
        ],
        quiz: {
          q: "Một Bot đặt hàng đang quản lý 2 khách hàng cùng lúc qua một instance máy chủ duy nhất. Để User A gõ `'hủy'` không làm hủy giỏ hàng của User B đang ở bước `CONFIRM`, cần thiết kế thế nào?",
          options: [
            "Lưu biến toàn cục `let currentState = 'IDLE'` dùng chung cho toàn bộ server.",
            "Ánh xạ trạng thái theo định danh người dùng `sessions.get(userId)`.",
            "Chỉ cho phép mỗi lần 1 người dùng nhắn tin với Bot."
          ],
          answer: 1,
          explain:
            "Chính xác! Trạng thái FSM phải gắn với `userId` (hoặc `chatId`), tuyệt đối không dùng biến toàn cục dùng chung."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          let activeUser = "User A";
          const sessions = {
            "User A": { state: "IDLE", qty: 0, lastStatus: "Mới bắt đầu" },
            "User B": { state: "IDLE", qty: 0, lastStatus: "Mới bắt đầu" }
          };
          const chatLogs = [];
          let lastTransition = { from: "IDLE", to: "IDLE", ok: true };

          function handleMsg(raw) {
            const msg = raw.trim();
            if (!msg) return;
            const lower = msg.toLowerCase();
            const s = sessions[activeUser];
            const prev = s.state;
            let reply = "";
            let ok = true;

            if (lower === "hủy" || lower === "huy") {
              s.state = "IDLE";
              s.qty = 0;
              s.lastStatus = "Đã hủy đơn về IDLE";
              reply = "Đã hủy yêu cầu. Gõ 'đặt trà' bất cứ lúc nào.";
            } else if (s.state === "IDLE") {
              if (lower.includes("đặt trà")) {
                s.state = "PICK";
                s.lastStatus = "Chờ nhập số lượng";
                reply = "Ok! Bạn muốn đặt mấy ly? (VD: '2 ly')";
              } else {
                ok = false;
                s.lastStatus = `Từ chối '${msg}' ở IDLE`;
                reply = "Lệnh không hợp lệ ở IDLE. Gõ 'đặt trà' để bắt đầu.";
              }
            } else if (s.state === "PICK") {
              const m = lower.match(/^(\d+)\s*(ly)?$/);
              if (m && Number(m[1]) >= 1 && Number(m[1]) <= 20) {
                s.qty = Number(m[1]);
                s.state = "CONFIRM";
                s.lastStatus = `Chờ xác nhận ${s.qty} ly`;
                reply = `Xác nhận đặt ${s.qty} ly trà sữa? Gõ 'ok' hoặc 'hủy'.`;
              } else {
                ok = false;
                s.lastStatus = `Từ chối '${msg}' ở PICK`;
                reply = "Số lượng không hợp lệ! Hãy nhập số từ 1–20 (VD: '2 ly').";
              }
            } else if (s.state === "CONFIRM") {
              if (lower === "ok") {
                s.state = "PAID";
                s.lastStatus = `Đã chốt ${s.qty} ly`;
                reply = `Thanh toán thành công đơn ${s.qty} ly! Cảm ơn bạn.`;
              } else {
                ok = false;
                s.lastStatus = `Từ chối '${msg}' ở CONFIRM`;
                reply = "Đang chờ xác nhận: chỉ nhận 'ok' hoặc 'hủy'.";
              }
            } else if (s.state === "PAID") {
              if (lower.includes("đặt trà")) {
                s.state = "PICK";
                s.qty = 0;
                s.lastStatus = "Đơn mới → PICK";
                reply = "Tạo đơn mới! Bạn muốn đặt mấy ly?";
              } else {
                ok = false;
                s.lastStatus = `Từ chối '${msg}' ở PAID`;
                reply = "Đơn đã hoàn tất. Gõ 'đặt trà' để tạo đơn mới.";
              }
            }

            lastTransition = { from: prev, to: s.state, ok };
            chatLogs.push(`[${activeUser} | ${prev}→${s.state}${ok ? "" : " (REJECT)"}] "${msg}" ⇒ Bot: "${reply}"`);
            if (chatLogs.length > 7) chatLogs.shift();
            render();
          }

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Order Bot FSM (Theo từng User Session)</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip js-usr" data-u="User A" aria-pressed="true">User A</button>
                <button type="button" class="btn-chip js-usr" data-u="User B" aria-pressed="false">User B</button>
              </div>
            </div>
            <div class="lab-controls">
              <button type="button" class="btn-primary js-msg" data-m="đặt trà">"đặt trà"</button>
              <button type="button" class="btn-primary js-msg" data-m="2 ly">"2 ly"</button>
              <button type="button" class="btn-primary js-msg" data-m="ok">"ok"</button>
              <button type="button" class="js-msg" data-m="hủy">"hủy"</button>
              <button type="button" class="btn-danger js-msg" data-m="blah linh tinh">"blah linh tinh"</button>
              <input type="text" class="lab-input js-chat-in" placeholder="Nhắn tùy ý..." style="width:140px;padding:0.35rem 0.55rem;" aria-label="Tin nhắn thử nghiệm">
              <button type="button" class="js-chat-send">Gửi</button>
            </div>
            <div class="svg-panel js-fsm-svg"></div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head"><strong>Bảng Session tách biệt theo User</strong></div>
                <table class="calc-table">
                  <thead><tr><th>User</th><th>State</th><th>SL</th><th>Ghi chú</th></tr></thead>
                  <tbody class="js-sess-body"></tbody>
                </table>
              </div>
              <div class="log-box js-chat-log">(Chưa có tin nhắn — hãy bấm nút chat thử ở trên)</div>
            </div>
          `;

          function render() {
            box.querySelectorAll(".js-usr").forEach((b) => {
              b.setAttribute("aria-pressed", String(b.dataset.u === activeUser));
            });

            const curState = sessions[activeUser].state;
            const pos = {
              IDLE: { x: 85, y: 78 },
              PICK: { x: 255, y: 78 },
              CONFIRM: { x: 425, y: 78 },
              PAID: { x: 595, y: 78 }
            };
            const order = ["IDLE", "PICK", "CONFIRM", "PAID"];

            let edges = `
              <line x1="130" y1="78" x2="205" y2="78" stroke="var(--brand)" stroke-width="2" marker-end="url(#fsm-arr)"/>
              <text x="167" y="68" text-anchor="middle" font-size="9.5" fill="var(--muted)">"đặt trà"</text>
              <line x1="300" y1="78" x2="375" y2="78" stroke="var(--brand)" stroke-width="2" marker-end="url(#fsm-arr)"/>
              <text x="337" y="68" text-anchor="middle" font-size="9.5" fill="var(--muted)">"N ly"</text>
              <line x1="470" y1="78" x2="545" y2="78" stroke="var(--brand)" stroke-width="2" marker-end="url(#fsm-arr)"/>
              <text x="507" y="68" text-anchor="middle" font-size="9.5" fill="var(--muted)">"ok"</text>
              <path d="M 425 102 Q 255 152 85 102" fill="none" stroke="var(--warn)" stroke-width="1.6" stroke-dasharray="4,2" marker-end="url(#fsm-arr)"/>
              <text x="255" y="140" text-anchor="middle" font-size="9.5" fill="var(--warn)">"hủy" từ bất kỳ đâu → IDLE</text>
            `;

            let nodes = "";
            for (const st of order) {
              const p = pos[st];
              const active = st === curState;
              const rejectedHere = active && !lastTransition.ok;
              const fill = rejectedHere
                ? "var(--danger-soft)"
                : active
                ? "var(--brand-soft)"
                : "var(--surface-alt)";
              const stroke = rejectedHere ? "var(--danger)" : active ? "var(--brand)" : "var(--border)";
              nodes += `
                <g transform="translate(${p.x}, ${p.y})">
                  <rect x="-45" y="-22" width="90" height="44" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="${active ? 2.5 : 1.5}"/>
                  <text y="4" text-anchor="middle" font-size="12" font-weight="700" class="mono" fill="var(--text)">${st}</text>
                </g>
              `;
            }

            box.querySelector(".js-fsm-svg").innerHTML = `
              <svg viewBox="0 0 680 155" width="680" height="155" role="img" aria-label="Biểu đồ FSM Bot">
                <defs>
                  <marker id="fsm-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--muted)"/>
                  </marker>
                </defs>
                ${edges}
                ${nodes}
              </svg>
            `;

            box.querySelector(".js-sess-body").innerHTML = Object.entries(sessions)
              .map(([u, s]) => `
                <tr class="${u === activeUser ? "is-top" : ""}">
                  <td><strong>${esc(u)}</strong></td>
                  <td class="mono">${esc(s.state)}</td>
                  <td class="mono">${s.qty}</td>
                  <td>${esc(s.lastStatus)}</td>
                </tr>
              `)
              .join("");

            if (chatLogs.length) {
              box.querySelector(".js-chat-log").textContent = chatLogs.join("\n");
            }
          }

          box.querySelectorAll(".js-usr").forEach((b) => {
            b.addEventListener("click", () => {
              activeUser = b.dataset.u;
              lastTransition = { from: sessions[activeUser].state, to: sessions[activeUser].state, ok: true };
              render();
            });
          });
          box.querySelectorAll(".js-msg").forEach((b) => {
            b.addEventListener("click", () => handleMsg(b.dataset.m));
          });
          const chatIn = box.querySelector(".js-chat-in");
          box.querySelector(".js-chat-send").addEventListener("click", () => {
            if (chatIn.value.trim()) {
              handleMsg(chatIn.value);
              chatIn.value = "";
            }
          });

          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Chống Retry Storm — Exponential Backoff + Full Jitter",
        problem:
          "Khi API nền tảng vừa chập chờn và phục hồi lại, 10 (hoặc 10.000) Bot đồng loạt thử lại đúng sau 1 giây sẽ tạo thành một cú đập đồng bộ đánh sập máy chủ thêm lần nữa (Thundering Herd).",
        theory: {
          summary: "Giãn thời gian lũy thừa kèm nhiễu ngẫu nhiên để làm phẳng đỉnh tải",
          formula: "Full Jitter Sleep = random(0, min(Cap, Base × 2^attempt))",
          cards: [
            {
              label: "Fixed Retry (1s)",
              desc: "Mọi client đều chờ đúng 1.0s → dồn toàn bộ lưu lượng vào một nhịp đồng bộ, vượt ngưỡng chịu tải Server."
            },
            {
              label: "Exp Backoff (No Jitter)",
              desc: "Thời gian chờ giãn ra (1s, 2s, 4s...) nhưng các client vẫn đồng loạt thức dậy đúng mốc t = 1, 3, 7s!"
            },
            {
              label: "Exp Backoff + Full Jitter",
              desc: "Chọn ngẫu nhiên đều trong [0, min(cap, base·2^k)] → phân tán đều lượng request dưới ngưỡng Server."
            }
          ],
          steps: [
            "Khởi tạo N client đồng loạt gặp lỗi 503 ở t = 0 trên trục thời gian 0..15s (chia thành từng khe 0.5s).",
            "Nếu tổng số request đổ vào một khe 0.5s vượt quá `Server Capacity`, khe đó bị quá tải (đỏ) và toàn bộ client thất bại tiếp.",
            "So sánh số lần Server bị đánh sập lại và tỷ lệ client phục hồi thành công giữa 3 chiến lược."
          ]
        },
        points: [
          "Exponential Backoff mà thiếu Jitter vẫn gây bão đồng bộ (synchronized waves) vào các mốc lũy thừa 2.",
          "Full Jitter biến các mũi nhọn dựng đứng thành dòng tải phẳng nằm gọn dưới ngưỡng chịu tải Server.",
          "Luôn kết hợp giới hạn số lần thử tối đa (Max Retries) hoặc Circuit Breaker để tránh treo vĩnh viễn."
        ],
        quiz: {
          q: "Tại sao `Exponential Backoff` thuần (1s → 2s → 4s → 8s) vẫn chưa giải quyết triệt để bài toán Thundering Herd khi 1.000 Bot cùng mất kết nối một lúc?",
          options: [
            "Vì phép tính 2^k quá chậm đối với CPU.",
            "Vì tất cả 1.000 Bot vẫn dùng chung chuỗi mốc thời gian giống hệt nhau, nên chúng lại cùng thức dậy một lúc vào t=1s, t=3s, t=7s.",
            "Vì Exponential Backoff chỉ hoạt động với giao thức UDP."
          ],
          answer: 1,
          explain:
            "Chính xác! Không có Jitter (nhiễu ngẫu nhiên), 1.000 Bot vẫn di chuyển thành một khối đồng bộ y hệt nhau."
        },
        mount(box, helpers) {
          let strat = "fixed"; // "fixed" | "exp" | "jitter"
          let nClients = 10;
          let capacity = 4;
          let seed = 1337;

          const BINS = 30; // 0..15s at 0.5s per bin

          function simulate() {
            const rng = mulberry32(seed);
            const load = new Array(BINS).fill(0);
            const clients = Array.from({ length: nClients }, () => ({ nextBin: 0, attempt: 0, done: false }));

            for (let b = 0; b < BINS; b++) {
              const due = [];
              for (const c of clients) {
                if (!c.done && c.nextBin === b) due.push(c);
              }
              load[b] = due.length;
              const overloaded = due.length > capacity;
              for (const c of due) {
                if (!overloaded && b >= 1) {
                  c.done = true;
                } else {
                  c.attempt++;
                  let waitBins = 2; // 1.0s
                  if (strat === "exp") {
                    waitBins = Math.min(16, Math.pow(2, c.attempt));
                  } else if (strat === "jitter") {
                    const maxW = Math.min(16, Math.pow(2, c.attempt));
                    waitBins = 1 + Math.floor(rng() * maxW);
                  }
                  c.nextBin = b + waitBins;
                }
              }
            }

            const collapsed = load.filter((x) => x > capacity).length;
            const peak = Math.max(...load);
            const succeeded = clients.filter((c) => c.done).length;
            return { load, collapsed, peak, succeeded };
          }

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Mô phỏng Retry Storm trên trục 0..15 giây</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip js-st" data-s="fixed" aria-pressed="true">Fixed Retry 1s</button>
                <button type="button" class="btn-chip js-st" data-s="exp" aria-pressed="false">Exp Backoff (No Jitter)</button>
                <button type="button" class="btn-chip js-st" data-s="jitter" aria-pressed="false">Exp + Full Jitter</button>
                <button type="button" class="js-seed">Đổi Seed</button>
              </div>
            </div>
            <div class="slider-row">
              <label for="rb-cli">Số Bot kết nối lại:</label>
              <input id="rb-cli" type="range" class="js-cli" min="5" max="20" value="10">
              <span class="mono js-cli-lbl">10 clients</span>
            </div>
            <div class="slider-row">
              <label for="rb-cap">Ngưỡng Server (req/0.5s):</label>
              <input id="rb-cap" type="range" class="js-cap" min="2" max="8" value="4">
              <span class="mono js-cap-lbl">4 req</span>
            </div>
            <div class="svg-panel">
              <canvas class="js-cv" width="660" height="210" style="width:100%;max-width:660px;"></canvas>
            </div>
            <div class="lab-controls js-stats"></div>
          `;

          const cliIn = box.querySelector(".js-cli");
          const capIn = box.querySelector(".js-cap");
          const canvas = box.querySelector(".js-cv");

          function render() {
            box.querySelectorAll(".js-st").forEach((b) => {
              b.setAttribute("aria-pressed", String(b.dataset.s === strat));
            });
            box.querySelector(".js-cli-lbl").textContent = `${nClients} clients`;
            box.querySelector(".js-cap-lbl").textContent = `${capacity} req`;

            const res = simulate();
            const dark = helpers.isDark();
            const ctx = canvas.getContext("2d");
            const W = canvas.width;
            const H = canvas.height;
            ctx.clearRect(0, 0, W, H);

            const bg = dark ? "#131b24" : "#ffffff";
            const grid = dark ? "#263445" : "#e2e8f0";
            const txtCol = dark ? "#cbd5e1" : "#334155";
            const okCol = dark ? "#34d399" : "#047857";
            const badCol = dark ? "#f87171" : "#b91c1c";
            const capCol = dark ? "#fbbf24" : "#b45309";

            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, W, H);

            const padL = 36, padR = 14, padT = 20, padB = 28;
            const plotW = W - padL - padR;
            const plotH = H - padT - padB;
            const maxY = Math.max(nClients, capacity + 2);

            // Grid
            ctx.strokeStyle = grid;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(padL, padT);
            ctx.lineTo(padL, H - padB);
            ctx.lineTo(W - padR, H - padB);
            ctx.stroke();

            // Capacity line
            const capY = H - padB - (capacity / maxY) * plotH;
            ctx.strokeStyle = capCol;
            ctx.setLineDash([5, 4]);
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(padL, capY);
            ctx.lineTo(W - padR, capY);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = capCol;
            ctx.font = "bold 11px ui-monospace, monospace";
            ctx.fillText(`Ngưỡng Server (${capacity} req)`, padL + 6, capY - 5);

            const bw = plotW / BINS;
            for (let i = 0; i < BINS; i++) {
              const v = res.load[i];
              if (v > 0) {
                const bh = (v / maxY) * plotH;
                const x = padL + i * bw + 2;
                const y = H - padB - bh;
                ctx.fillStyle = v > capacity ? badCol : okCol;
                ctx.fillRect(x, y, Math.max(4, bw - 4), bh);
                ctx.fillStyle = txtCol;
                ctx.font = "10px ui-monospace, monospace";
                ctx.textAlign = "center";
                ctx.fillText(String(v), x + (bw - 4) / 2, y - 3);
              }
              if (i % 4 === 0) {
                ctx.fillStyle = txtCol;
                ctx.font = "10px ui-monospace, monospace";
                ctx.textAlign = "center";
                ctx.fillText(`${(i * 0.5).toFixed(0)}s`, padL + i * bw + bw / 2, H - 10);
              }
            }
            ctx.textAlign = "left";

            box.querySelector(".js-stats").innerHTML = `
              <span class="badge ${res.succeeded === nClients ? "badge-brand" : "badge-danger"} mono">
                Thành công: ${res.succeeded} / ${nClients} clients
              </span>
              <span class="badge ${res.collapsed === 0 ? "badge-brand" : "badge-danger"} mono">
                Số lần sập Server: ${res.collapsed} (Đỉnh tải: ${res.peak} req)
              </span>
            `;
          }

          box.querySelectorAll(".js-st").forEach((b) => {
            b.addEventListener("click", () => {
              strat = b.dataset.s;
              render();
            });
          });
          box.querySelector(".js-seed").addEventListener("click", () => {
            seed = (seed + 7919) % 100000;
            render();
          });
          cliIn.addEventListener("input", () => {
            nClients = Number(cliIn.value);
            render();
          });
          capIn.addEventListener("input", () => {
            capacity = Number(capIn.value);
            render();
          });

          helpers.onThemeChange(render);
          render();
        }
      }
    ]
  };

  // =========================================================================
  // 5. UNCATEGORIZED
  // =========================================================================
  window.BYOX_LABS["uncategorized"] = {
    summary:
      "Nhóm kỹ nghệ cốt lõi hội tụ những cấu trúc giải thuật nền tảng tạo nên mọi công cụ hiện đại: nén không mất dữ liệu bằng cây tiền tố Huffman Coding, lập lịch thời gian O(log N) với Binary Min-Heap, và phân mảnh tải ít xáo trộn qua Consistent Hashing Ring.",
    chapters: [
      {
        id: "step-1",
        num: 1,
        title: "Nén dữ liệu trực tiếp — Cây Huffman & Mã tiền tố tối ưu",
        problem:
          "Bảng mã ASCII gán cố định 8 bit cho mọi ký tự, kể cả chữ `'A'` xuất hiện 500 lần hay chữ `'Z'` chỉ xuất hiện 1 lần, gây lãng phí băng thông lưu trữ và truyền tải.",
        theory: {
          summary: "Thuật toán tham lam dựng cây mã độ dài biến thiên không nhập nhằng (Prefix-Free)",
          formula: "Compressed_Bits = Σ (freq(c) × codeLen(c))   |   Ratio = (1 - Compressed / (8 × N)) × 100%",
          cards: [
            {
              label: "Prefix-Free Property",
              desc: "Không mã nhị phân của ký tự nào là tiền tố của ký tự khác (vì mọi ký tự nằm ở nút lá của cây nhị phân)."
            },
            {
              label: "Quy tắc dựng cây",
              desc: "Liên tục gộp 2 nút có tần suất nhỏ nhất thành nút cha mới; nhánh trái gán bit '0', nhánh phải gán bit '1'."
            }
          ],
          steps: [
            "Đếm tần suất xuất hiện của từng ký tự trong chuỗi đầu vào.",
            "Đưa mọi ký tự vào hàng đợi ưu tiên và lặp lại bước gộp 2 nút nhẹ nhất cho tới khi còn 1 cây gốc duy nhất.",
            "Đọc chuỗi bit từ gốc xuống lá: ký tự xuất hiện nhiều tự nhiên nằm gần gốc (mã 1–2 bit), ký tự hiếm nằm sâu hơn."
          ]
        },
        points: [
          "Ký tự tần suất cao nhận mã bit ngắn (1–2 bit), ký tự hiếm nhận mã dài hơn → tổng bit giảm mạnh so với 8 bit cố định.",
          "Tính chất Prefix-Free giúp giải mã từng bit liên tiếp từ trái sang phải mà không cần dấu phân cách giữa các ký tự.",
          "Huffman là viên gạch nền tảng bên trong chuẩn nén DEFLATE (`gzip`, `PNG`, `ZIP`) và nhiều codec đa phương tiện."
        ],
        quiz: {
          q: "Tại sao trong bộ mã Huffman của chuỗi 'ABRACADABRA', không thể có chuyện `'A'` mang mã `0` mà `'B'` lại mang mã `01`?",
          options: [
            "Vì ký tự nằm ở các nút lá của cây nhị phân nên không có đường đi tới lá này lại đi xuyên qua một lá khác.",
            "Vì mã Huffman bắt buộc mọi ký tự phải có độ dài chẵn.",
            "Vì chỉ có tối đa 2 ký tự được phép bắt đầu bằng số 0."
          ],
          answer: 0,
          explain:
            "Chính xác! Vì mọi ký tự chỉ nằm ở nút lá, không mã nào có thể là phần đầu (tiền tố) của mã khác — đảm bảo giải mã duy nhất."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          const presets = ["ABRACADABRA", "AAAAABBC", "XIN CHAO VIET NAM"];

          function buildHuffman(text) {
            if (!text) return null;
            const freq = new Map();
            for (const ch of text) freq.set(ch, (freq.get(ch) || 0) + 1);

            let nodes = Array.from(freq.entries()).map(([ch, f]) => ({ ch, f, left: null, right: null }));
            nodes.sort((a, b) => a.f - b.f || a.ch.localeCompare(b.ch));

            if (nodes.length === 1) {
              const only = nodes[0];
              const codes = new Map([[only.ch, "0"]]);
              return { root: only, codes, freq };
            }

            while (nodes.length > 1) {
              nodes.sort((a, b) => a.f - b.f);
              const left = nodes.shift();
              const right = nodes.shift();
              nodes.push({ ch: null, f: left.f + right.f, left, right });
            }
            const root = nodes[0];
            const codes = new Map();
            const walk = (node, prefix) => {
              if (!node) return;
              if (node.ch !== null) {
                codes.set(node.ch, prefix || "0");
                return;
              }
              walk(node.left, prefix + "0");
              walk(node.right, prefix + "1");
            };
            walk(root, "");
            return { root, codes, freq };
          }

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Máy nén Huffman trực tiếp</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip js-pre" data-s="ABRACADABRA">ABRACADABRA</button>
                <button type="button" class="btn-chip js-pre" data-s="AAAAABBC">AAAAABBC</button>
                <button type="button" class="btn-chip js-pre" data-s="XIN CHAO VIET NAM">XIN CHAO VIET NAM</button>
              </div>
            </div>
            <input type="text" class="lab-input mono js-huf-in" value="ABRACADABRA" maxlength="60" aria-label="Chuỗi nén Huffman">
            <div class="lab-controls js-huf-stats"></div>
            <div class="svg-panel js-huf-tree"></div>
            <div class="split-2">
              <div class="calc-wrap">
                <div class="calc-head"><strong>Bảng tần suất &amp; Mã bit</strong></div>
                <table class="calc-table">
                  <thead><tr><th>Ký tự</th><th>Tần suất</th><th>Mã Huffman</th><th>Bit tổng</th></tr></thead>
                  <tbody class="js-huf-body"></tbody>
                </table>
              </div>
              <div class="calc-wrap" style="padding:0.65rem 0.75rem;">
                <strong style="font-size:0.8rem;">Chuỗi Bitstream sau nén</strong>
                <div class="log-box js-bits" style="margin-top:0.4rem;word-break:break-all;"></div>
              </div>
            </div>
          `;

          const hufIn = box.querySelector(".js-huf-in");

          function render() {
            const text = hufIn.value;
            const res = buildHuffman(text);
            if (!res) {
              box.querySelector(".js-huf-stats").innerHTML = `<span class="badge badge-warn">Nhập ít nhất 1 ký tự</span>`;
              box.querySelector(".js-huf-tree").innerHTML = "";
              box.querySelector(".js-huf-body").innerHTML = "";
              box.querySelector(".js-bits").textContent = "";
              return;
            }

            const asciiBits = text.length * 8;
            let compBits = 0;
            let bitstream = "";
            for (const ch of text) {
              const c = res.codes.get(ch);
              compBits += c.length;
              bitstream += c;
            }
            const ratio = asciiBits > 0 ? ((1 - compBits / asciiBits) * 100).toFixed(1) : "0.0";

            box.querySelector(".js-huf-stats").innerHTML = `
              <span class="badge badge-blue mono">ASCII (8-bit): ${asciiBits} bits</span>
              <span class="badge badge-brand mono">Huffman: ${compBits} bits</span>
              <span class="badge ${Number(ratio) > 0 ? "badge-brand" : "badge-warn"} mono">Tiết kiệm: ${ratio}%</span>
            `;

            const rows = Array.from(res.freq.entries())
              .sort((a, b) => b[1] - a[1])
              .map(([ch, f]) => {
                const code = res.codes.get(ch);
                const disp = ch === " " ? "␣ (space)" : esc(ch);
                return `
                  <tr>
                    <td class="mono"><strong>${disp}</strong></td>
                    <td class="mono">${f}</td>
                    <td class="mono" style="color:var(--brand);font-weight:700;">${esc(code)}</td>
                    <td class="mono">${f * code.length}</td>
                  </tr>
                `;
              })
              .join("");
            box.querySelector(".js-huf-body").innerHTML = rows;
            box.querySelector(".js-bits").textContent = bitstream;

            // Layout SVG binary tree using inorder leaf x coordinates
            let leafX = 0;
            const totalLeaves = res.freq.size;
            let maxDepth = 0;
            function assignPos(node, depth) {
              if (!node) return;
              maxDepth = Math.max(maxDepth, depth);
              if (!node.left && !node.right) {
                node.x = ++leafX;
                node.y = depth;
              } else {
                assignPos(node.left, depth + 1);
                assignPos(node.right, depth + 1);
                const lx = node.left ? node.left.x : leafX;
                const rx = node.right ? node.right.x : leafX;
                node.x = (lx + rx) / 2;
                node.y = depth;
              }
            }
            assignPos(res.root, 0);

            const W = Math.max(460, totalLeaves * 68);
            const H = Math.max(150, (maxDepth + 1) * 52 + 34);
            const mapX = (nx) => (nx / (totalLeaves + 1)) * W;
            const mapY = (ny) => 28 + ny * 48;

            let svgEdges = "";
            let svgNodes = "";
            function drawNode(node) {
              if (!node) return;
              const px = mapX(node.x);
              const py = mapY(node.y);
              if (node.left) {
                const cx = mapX(node.left.x);
                const cy = mapY(node.left.y);
                svgEdges += `<line x1="${px}" y1="${py}" x2="${cx}" y2="${cy}" stroke="var(--blue)" stroke-width="1.6"/>`;
                svgEdges += `<text x="${(px + cx) / 2 - 6}" y="${(py + cy) / 2}" font-size="10" font-weight="700" class="mono" fill="var(--blue)">0</text>`;
                drawNode(node.left);
              }
              if (node.right) {
                const cx = mapX(node.right.x);
                const cy = mapY(node.right.y);
                svgEdges += `<line x1="${px}" y1="${py}" x2="${cx}" y2="${cy}" stroke="var(--brand)" stroke-width="1.6"/>`;
                svgEdges += `<text x="${(px + cx) / 2 + 5}" y="${(py + cy) / 2}" font-size="10" font-weight="700" class="mono" fill="var(--brand)">1</text>`;
                drawNode(node.right);
              }
              const isLeaf = node.ch !== null;
              const lbl = isLeaf ? (node.ch === " " ? "␣" : node.ch) : String(node.f);
              svgNodes += `
                <g transform="translate(${px}, ${py})">
                  <circle r="${isLeaf ? 16 : 13}" fill="${isLeaf ? "var(--brand-soft)" : "var(--surface-alt)"}" stroke="${isLeaf ? "var(--brand)" : "var(--border)"}" stroke-width="1.8"/>
                  <text y="4" text-anchor="middle" font-size="${isLeaf ? 11.5 : 10}" font-weight="700" class="mono" fill="var(--text)">${esc(lbl)}</text>
                  ${isLeaf ? `<text y="28" text-anchor="middle" font-size="9.5" class="mono" fill="var(--muted)">f=${node.f}</text>` : ""}
                </g>
              `;
            }
            drawNode(res.root);

            box.querySelector(".js-huf-tree").innerHTML = `
              <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Cây nhị phân Huffman">
                ${svgEdges}
                ${svgNodes}
              </svg>
            `;
          }

          hufIn.addEventListener("input", render);
          box.querySelectorAll(".js-pre").forEach((b) => {
            b.addEventListener("click", () => {
              hufIn.value = b.dataset.s;
              render();
            });
          });
          render();
        }
      },
      {
        id: "step-2",
        num: 2,
        title: "Bộ lập lịch Timer — Binary Min-Heap O(log N)",
        problem:
          "Vòng lặp sự kiện (Event Loop) như Node.js hay Linux Kernel quản lý hàng nghìn bộ đếm `setTimeout`; nếu mỗi tick phải quét mảng O(N) để tìm timer sắp tới hạn nhất, CPU sẽ nghẽn nặng.",
        theory: {
          summary: "Cây nhị phân hoàn chỉnh lưu trên mảng phẳng để lấy hạn chót gần nhất trong O(1)",
          formula: "parent(i) = floor((i-1)/2)   |   left(i) = 2i+1, right(i) = 2i+2   |   Heap[parent] ≤ Heap[child]",
          cards: [
            {
              label: "Peek Root O(1)",
              desc: "Phần tử nhỏ nhất (timer hết hạn sớm nhất) luôn nằm ngay tại `heap[0]` — đọc không cần tìm kiếm."
            },
            {
              label: "Sift-Up & Sift-Down O(log N)",
              desc: "Chèn timer mới đẩy nổi lên gốc (Sift-Up); rút gốc xong đưa phần tử cuối lên đỉnh và chìm xuống (Sift-Down)."
            }
          ],
          steps: [
            "Nhấn thêm các công việc với độ trễ (+20ms, +50ms, +80ms, +120ms) → tính `due = now + delay` và đẩy vào cuối mảng rồi Sift-Up.",
            "Quan sát `heap[0]` luôn tự động cập nhật thành công việc có `due` nhỏ nhất.",
            "Nhấn `Pop Next Due` để thực thi `heap[0]`, dịch đồng hồ `now` tới đúng thời điểm đó và xem Sift-Down tái cân bằng cây."
          ]
        },
        points: [
          "Min-Heap không sắp xếp toàn bộ mảng (không cần O(N log N)), chỉ giữ bất biến cha luôn nhỏ hơn hoặc bằng con.",
          "Chèn và lấy timer gần nhất đều tốn tối đa ⌊log₂ N⌋ phép hoán đổi.",
          "Nhờ lưu trên một mảng phẳng liên tục (không dùng con trỏ đối tượng), Binary Heap cực kỳ thân thiện với CPU cache."
        ],
        quiz: {
          q: "Trong một Binary Min-Heap có 1.024 timer đang chờ, khi thêm một timer mới có hạn sớm hơn mọi timer cũ, số lần hoán đổi (sift-up) tối đa để nó leo lên đỉnh `heap[0]` là bao nhiêu?",
          options: [
            "1.024 lần (duyệt cả mảng).",
            "10 lần (bằng chiều cao ⌊log₂ 1024⌋ của cây).",
            "512 lần."
          ],
          answer: 1,
          explain:
            "Chính xác! Vì cây nhị phân hoàn chỉnh 1.024 nút chỉ cao 10 tầng, Sift-Up đi từ lá lên gốc tối đa 10 bước."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          let nowMs = 0;
          let nextId = 1;
          let heap = [];
          const logs = [];

          function pushJob(delayMs) {
            const job = { id: `T${nextId++}`, due: nowMs + delayMs };
            heap.push(job);
            let i = heap.length - 1;
            let swaps = 0;
            while (i > 0) {
              const p = Math.floor((i - 1) / 2);
              if (heap[p].due <= heap[i].due) break;
              [heap[p], heap[i]] = [heap[i], heap[p]];
              i = p;
              swaps++;
            }
            logs.push(`[+ ${job.id}] due=${job.due}ms (now+${delayMs}) → Sift-Up ${swaps} swap(s).`);
            if (logs.length > 7) logs.shift();
            render();
          }

          function popNext() {
            if (!heap.length) return;
            const top = heap[0];
            nowMs = Math.max(nowMs, top.due);
            const last = heap.pop();
            let swaps = 0;
            if (heap.length > 0) {
              heap[0] = last;
              let i = 0;
              while (true) {
                const l = 2 * i + 1;
                const r = 2 * i + 2;
                let smallest = i;
                if (l < heap.length && heap[l].due < heap[smallest].due) smallest = l;
                if (r < heap.length && heap[r].due < heap[smallest].due) smallest = r;
                if (smallest === i) break;
                [heap[i], heap[smallest]] = [heap[smallest], heap[i]];
                i = smallest;
                swaps++;
              }
            }
            logs.push(`[POP ${top.id}] Chạy ở t=${nowMs}ms → Sift-Down ${swaps} swap(s).`);
            if (logs.length > 7) logs.shift();
            render();
          }

          function initDefault() {
            nowMs = 0;
            nextId = 1;
            heap = [];
            logs.length = 0;
            [50, 120, 20, 80].forEach((d) => {
              const job = { id: `T${nextId++}`, due: nowMs + d };
              heap.push(job);
              let i = heap.length - 1;
              while (i > 0) {
                const p = Math.floor((i - 1) / 2);
                if (heap[p].due <= heap[i].due) break;
                [heap[p], heap[i]] = [heap[i], heap[p]];
                i = p;
              }
            });
            logs.push("[init] Đã nạp 4 timer (+50, +120, +20, +80ms). Đỉnh heap[0] là 20ms.");
          }
          initDefault();

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Binary Min-Heap Timer Scheduler</span>
              <div class="lab-controls">
                <button type="button" class="btn-chip js-add" data-d="20">+20ms</button>
                <button type="button" class="btn-chip js-add" data-d="50">+50ms</button>
                <button type="button" class="btn-chip js-add" data-d="80">+80ms</button>
                <button type="button" class="btn-chip js-add" data-d="120">+120ms</button>
                <input type="number" class="lab-input mono js-delay-in" min="1" max="500" value="35" style="width:78px;padding:0.35rem 0.45rem;" aria-label="Độ trễ ms tùy chọn">
                <button type="button" class="js-add-custom">+ Lên lịch</button>
                <button type="button" class="btn-primary js-pop">Pop Next Due (O(log N))</button>
                <button type="button" class="js-reset">Đặt lại</button>
              </div>
            </div>
            <div class="lab-controls js-badges"></div>
            <div class="svg-panel js-heap-svg"></div>
            <div style="font-size:0.78rem;font-weight:700;color:var(--muted);">Mảng phẳng lưu Heap trong RAM (index 0 .. N-1):</div>
            <div class="mem-bar js-arr-bar"></div>
            <div class="log-box js-hlog"></div>
          `;

          function render() {
            const nextDue = heap.length ? `${heap[0].id} @ ${heap[0].due}ms` : "(trống)";
            box.querySelector(".js-badges").innerHTML = `
              <span class="badge badge-blue mono">Đồng hồ now = ${nowMs} ms</span>
              <span class="badge badge-brand mono">Next Due (heap[0]): ${esc(nextDue)}</span>
              <span class="badge mono">Size N = ${heap.length}</span>
            `;

            box.querySelector(".js-pop").disabled = heap.length === 0;

            // Render SVG Binary Tree
            const n = heap.length;
            if (n === 0) {
              box.querySelector(".js-heap-svg").innerHTML =
                `<div style="text-align:center;color:var(--muted);padding:1.5rem 0;font-size:0.86rem;">Heap rỗng — hãy thêm timer mới!</div>`;
            } else {
              const depth = Math.floor(Math.log2(n)) + 1;
              const W = 640;
              const H = Math.max(130, depth * 56 + 26);
              const coords = heap.map((_, i) => {
                const lvl = Math.floor(Math.log2(i + 1));
                const firstInLvl = (1 << lvl) - 1;
                const posInLvl = i - firstInLvl;
                const slots = 1 << lvl;
                return {
                  x: ((posInLvl + 0.5) / slots) * W,
                  y: 28 + lvl * 52
                };
              });

              let edges = "";
              let nodes = "";
              for (let i = 0; i < n; i++) {
                const c = coords[i];
                if (i > 0) {
                  const p = coords[Math.floor((i - 1) / 2)];
                  edges += `<line x1="${p.x}" y1="${p.y}" x2="${c.x}" y2="${c.y}" stroke="var(--muted)" stroke-width="1.6"/>`;
                }
                const isRoot = i === 0;
                nodes += `
                  <g transform="translate(${c.x}, ${c.y})">
                    <rect x="-34" y="-17" width="68" height="34" rx="8" fill="${isRoot ? "var(--brand-soft)" : "var(--surface-alt)"}" stroke="${isRoot ? "var(--brand)" : "var(--blue)"}" stroke-width="${isRoot ? 2.2 : 1.5}"/>
                    <text y="-2" text-anchor="middle" font-size="10" font-weight="700" class="mono" fill="var(--text)">${esc(heap[i].id)} [${i}]</text>
                    <text y="11" text-anchor="middle" font-size="10" font-weight="700" class="mono" fill="${isRoot ? "var(--brand)" : "var(--blue)"}">${heap[i].due}ms</text>
                  </g>
                `;
              }
              box.querySelector(".js-heap-svg").innerHTML = `
                <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Cây Binary Min-Heap">
                  ${edges}
                  ${nodes}
                </svg>
              `;
            }

            box.querySelector(".js-arr-bar").innerHTML = heap.length
              ? heap
                  .map(
                    (it, idx) =>
                      `<div class="mem-seg" style="flex:1 1 0;background:${idx === 0 ? "var(--brand-soft)" : "var(--surface)"};font-weight:${idx === 0 ? "700" : "500"};">[${idx}] ${esc(it.id)}:${it.due}ms</div>`
                  )
                  .join("")
              : `<div class="mem-seg" style="flex:1;color:var(--muted);">[] (rỗng)</div>`;

            box.querySelector(".js-hlog").textContent = logs.join("\n");
          }

          box.querySelectorAll(".js-add").forEach((b) => {
            b.addEventListener("click", () => pushJob(Number(b.dataset.d)));
          });
          box.querySelector(".js-add-custom").addEventListener("click", () => {
            const v = Math.max(1, Math.min(999, Number(box.querySelector(".js-delay-in").value) || 35));
            pushJob(v);
          });
          box.querySelector(".js-pop").addEventListener("click", popNext);
          box.querySelector(".js-reset").addEventListener("click", () => {
            initDefault();
            render();
          });
          render();
        }
      },
      {
        id: "step-3",
        num: 3,
        title: "Consistent Hashing Ring (0..360°) — Chống xáo trộn Cache khi đổi số Server",
        problem:
          "Nếu dùng công thức ngây thơ `server = hash(key) % N`, chỉ cần thêm hoặc bớt 1 máy chủ (`N → N+1`), gần như toàn bộ 75–90% khóa cache bị ánh xạ sang máy khác gây bão truy vấn vào database.",
        theory: {
          summary: "Đặt cả Server và Key lên cùng một vòng tròn góc 0..359°",
          formula: "Owner(key) = first Server với angle(Server) ≥ angle(key) (quay theo chiều kim đồng hồ)",
          cards: [
            {
              label: "Naive Modulo (hash % N)",
              desc: "Thay đổi mẫu số N làm kết quả chia lấy dư của đa số khóa đổi theo → xáo trộn ~75–92% dữ liệu."
            },
            {
              label: "Consistent Hashing Ring",
              desc: "Khi thêm/xóa 1 Server, chỉ các khóa nằm trong cung tròn liền trước Server đó phải di chuyển (~1/N tổng số khóa)."
            }
          ],
          steps: [
            "Băm N máy chủ (`S1..SN`) và 12 khóa dữ liệu (`k01..k12`) vào không gian vòng tròn [0..359°].",
            "Mỗi khóa đi theo chiều kim đồng hồ và thuộc về máy chủ đầu tiên nó gặp trên vòng tròn.",
            "Nhấn `+ Thêm Server` hoặc `- Xoá 1 Server` để đo trực tiếp tỷ lệ % khóa phải di chuyển của Consistent Hashing so với `hash % N`."
          ]
        },
        points: [
          "Consistent Hashing giới hạn tỷ lệ di chuyển khóa quanh mức tối ưu lý thuyết ~1/N khi thêm/bớt 1 node.",
          "Trong thực tế (Dynamo, Cassandra, Memcached), mỗi Server tạo thêm nhiều Virtual Nodes để các cung tròn chia đều tải hơn.",
          "Khác với modulo thuần, thêm 1 Server không làm đứt liên kết của các cặp (key, server) ở những cung còn lại."
        ],
        quiz: {
          q: "Một cụm Redis có 4 node đang lưu 1 triệu key bằng Consistent Hashing (có virtual nodes chia đều). Nếu 1 node bị sập (còn 3 node), ước lượng có bao nhiêu phần trăm key bị đổi sang node khác?",
          options: [
            "Khoảng 75% số key vì phép chia modulo 4 đổi thành modulo 3.",
            "Khoảng 25% (1/4) số key — chỉ đúng phần dữ liệu từng thuộc về node vừa sập.",
            "100% số key phải tính lại vị trí từ đầu."
          ],
          answer: 1,
          explain:
            "Chính xác! Chỉ các khóa nằm trên cung của node bị sập mới trượt theo chiều kim đồng hồ sang node kế tiếp (~1/N = 25%), 75% còn lại đứng yên."
        },
        mount(box, helpers) {
          const esc = helpers.escHtml;
          const serverAngles = [35, 155, 275, 95, 215, 330];
          const serverColors = ["var(--brand)", "var(--blue)", "var(--warn)", "#8b5cf6", "#ec4899", "#06b6d4"];
          const rawKeys = Array.from({ length: 12 }, (_, i) => {
            const id = `k${String(i + 1).padStart(2, "0")}`;
            // Deterministic hash + angle well spread
            const hashVal = ((i * 2654435761 + 97) >>> 0);
            const angle = (i * 30 + ((hashVal % 19) - 9) + 360) % 360;
            return { id, hashVal, angle };
          });

          let nServers = 3;
          let prevRingMap = null;
          let prevModMap = null;

          function assignRing(count) {
            const servers = [];
            for (let i = 0; i < count; i++) {
              servers.push({ id: `S${i + 1}`, idx: i, angle: serverAngles[i], color: serverColors[i] });
            }
            servers.sort((a, b) => a.angle - b.angle);
            const map = new Map();
            for (const k of rawKeys) {
              let owner = servers[0];
              for (const s of servers) {
                if (s.angle >= k.angle) {
                  owner = s;
                  break;
                }
              }
              map.set(k.id, owner.id);
            }
            return { servers, map };
          }

          function assignMod(count) {
            const map = new Map();
            for (const k of rawKeys) {
              map.set(k.id, `S${(k.hashVal % count) + 1}`);
            }
            return map;
          }

          // Initial state
          prevRingMap = assignRing(nServers).map;
          prevModMap = assignMod(nServers);

          box.innerHTML = `
            <div class="lab-header">
              <span class="lab-title">Consistent Hashing Ring (0..360° · 12 Keys)</span>
              <div class="lab-controls">
                <button type="button" class="btn-primary act-add">+ Thêm Server</button>
                <button type="button" class="act-rem">− Xoá 1 Server</button>
                <button type="button" class="act-reset">Reset (3 Servers)</button>
              </div>
            </div>
            <div class="lab-controls js-ring-stats"></div>
            <div class="split-2">
              <div class="svg-panel js-ring-svg"></div>
              <div class="calc-wrap">
                <div class="calc-head"><strong>Ánh xạ 12 Keys sau thao tác vừa rồi</strong></div>
                <table class="calc-table">
                  <thead><tr><th>Key</th><th>Góc</th><th>Ring Owner</th><th>Naive % N</th></tr></thead>
                  <tbody class="js-ring-body"></tbody>
                </table>
              </div>
            </div>
          `;

          function updateServers(nextN) {
            if (nextN < 2 || nextN > 6 || nextN === nServers) return;
            prevRingMap = assignRing(nServers).map;
            prevModMap = assignMod(nServers);
            nServers = nextN;
            render();
          }

          function render() {
            const { servers, map: curRingMap } = assignRing(nServers);
            const curModMap = assignMod(nServers);

            let ringMoved = 0;
            let modMoved = 0;
            for (const k of rawKeys) {
              if (prevRingMap.get(k.id) !== curRingMap.get(k.id)) ringMoved++;
              if (prevModMap.get(k.id) !== curModMap.get(k.id)) modMoved++;
            }
            const ringPct = ((ringMoved / rawKeys.length) * 100).toFixed(0);
            const modPct = ((modMoved / rawKeys.length) * 100).toFixed(0);

            box.querySelector(".js-ring-stats").innerHTML = `
              <span class="badge badge-blue mono">Servers: ${nServers}</span>
              <span class="badge badge-brand mono">Consistent Ring di chuyển: ${ringMoved}/12 keys (${ringPct}%)</span>
              <span class="badge ${modMoved > ringMoved ? "badge-danger" : "badge-warn"} mono">Naive hash%N di chuyển: ${modMoved}/12 keys (${modPct}%)</span>
            `;

            box.querySelector(".act-add").disabled = nServers >= 6;
            box.querySelector(".act-rem").disabled = nServers <= 2;

            // Draw SVG Ring
            const CX = 155, CY = 155, R = 108;
            const pt = (deg, rad) => {
              const a = ((deg - 90) * Math.PI) / 180;
              return { x: CX + Math.cos(a) * rad, y: CY + Math.sin(a) * rad };
            };

            let svgItems = `<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="var(--border)" stroke-width="2.5"/>`;
            [0, 90, 180, 270].forEach((d) => {
              const p = pt(d, R + 24);
              svgItems += `<text x="${p.x}" y="${p.y + 4}" text-anchor="middle" font-size="10" class="mono" fill="var(--muted)">${d}°</text>`;
            });

            const sColorMap = new Map(servers.map((s) => [s.id, s.color]));
            for (const k of rawKeys) {
              const kp = pt(k.angle, R);
              const ownerId = curRingMap.get(k.id);
              const moved = prevRingMap.get(k.id) !== ownerId;
              const col = sColorMap.get(ownerId) || "var(--text)";
              const lp = pt(k.angle, R - 18);
              svgItems += `
                <circle cx="${kp.x}" cy="${kp.y}" r="${moved ? 6.5 : 4.5}" fill="${col}" stroke="${moved ? "var(--danger)" : "var(--surface)"}" stroke-width="${moved ? 2.2 : 1.2}"/>
                <text x="${lp.x}" y="${lp.y + 3}" text-anchor="middle" font-size="8.5" font-weight="${moved ? "700" : "500"}" class="mono" fill="${moved ? "var(--danger)" : "var(--muted)"}">${esc(k.id)}</text>
              `;
            }

            for (const s of servers) {
              const sp = pt(s.angle, R);
              svgItems += `
                <g transform="translate(${sp.x}, ${sp.y})">
                  <rect x="-15" y="-12" width="30" height="24" rx="6" fill="var(--surface)" stroke="${s.color}" stroke-width="2.4"/>
                  <text y="4" text-anchor="middle" font-size="10.5" font-weight="700" class="mono" fill="${s.color}">${esc(s.id)}</text>
                </g>
              `;
            }

            box.querySelector(".js-ring-svg").innerHTML = `
              <svg viewBox="0 0 310 310" width="310" height="310" role="img" aria-label="Vòng Consistent Hashing">
                ${svgItems}
              </svg>
              <div style="text-align:center;font-size:0.74rem;color:var(--muted);">Viền đỏ = Key vừa phải di chuyển sang Server khác</div>
            `;

            box.querySelector(".js-ring-body").innerHTML = rawKeys
              .map((k) => {
                const rOwn = curRingMap.get(k.id);
                const rMoved = prevRingMap.get(k.id) !== rOwn;
                const mOwn = curModMap.get(k.id);
                const mMoved = prevModMap.get(k.id) !== mOwn;
                return `
                  <tr class="${rMoved ? "is-top" : ""}">
                    <td class="mono"><strong>${esc(k.id)}</strong></td>
                    <td class="mono">${k.angle}°</td>
                    <td class="mono">${esc(rOwn)}${rMoved ? ` <span style="color:var(--danger);">←${esc(prevRingMap.get(k.id))}</span>` : ""}</td>
                    <td class="mono">${esc(mOwn)}${mMoved ? ` <span style="color:var(--danger);">←${esc(prevModMap.get(k.id))}</span>` : ""}</td>
                  </tr>
                `;
              })
              .join("");
          }

          box.querySelector(".act-add").addEventListener("click", () => updateServers(nServers + 1));
          box.querySelector(".act-rem").addEventListener("click", () => updateServers(nServers - 1));
          box.querySelector(".act-reset").addEventListener("click", () => {
            nServers = 3;
            prevRingMap = assignRing(3).map;
            prevModMap = assignMod(3);
            render();
          });

          render();
        }
      }
    ]
  };
})();
