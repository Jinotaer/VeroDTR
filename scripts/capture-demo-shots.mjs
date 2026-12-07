import { spawn } from "child_process";
import fs from "fs";
import path from "path";

const BASE_URL = process.env.DEMO_BASE_URL || "https://verodtr.vercel.app";
const OUT_DIR = path.resolve("public/promo/shots");
const PORT = 9223;
const USER_DATA_DIR = "/tmp/verodtr-demo-cdp";

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.rmSync(USER_DATA_DIR, { recursive: true, force: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDevTools(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await sleep(250);
  }
  throw new Error("Timed out waiting for Chromium DevTools endpoint");
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
  }
  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.addEventListener("open", resolve);
      this.ws.addEventListener("error", reject);
      this.ws.addEventListener("message", (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.id && this.pending.has(msg.id)) {
          const { res, rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message));
          else res(msg.result);
        }
      });
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.text || JSON.stringify(r.exceptionDetails));
    }
    return r.result?.value;
  }
  async setViewport(width, height, mobile = false) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 2,
      mobile,
    });
  }
  async goto(url, waitPredicateJs = null, maxWaitMs = 12000) {
    await this.send("Page.navigate", { url });
    await sleep(1600);
    const start = Date.now();
    while (Date.now() - start < maxWaitMs) {
      const ready = await this.eval("document.readyState");
      if (ready === "complete") {
        if (!waitPredicateJs) break;
        const ok = await this.eval(waitPredicateJs);
        if (ok) break;
      }
      await sleep(350);
    }
    // Dismiss floating PWA install banner if present so sidebar footer is crisp
    await this.eval(`(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      for (const b of btns) {
        if (b.getAttribute('aria-label')?.toLowerCase().includes('dismiss') ||
            (b.closest('div')?.textContent?.includes('Install VeroDTR App') && b.textContent?.trim() === '')) {
          b.click();
        }
      }
    })()`).catch(() => {});
    await sleep(900);
  }
  async shot(filename) {
    const { data } = await this.send("Page.captureScreenshot", {
      format: "png",
      fromSurface: true,
    });
    const fullPath = path.join(OUT_DIR, filename);
    fs.writeFileSync(fullPath, Buffer.from(data, "base64"));
    console.log("Saved:", fullPath);
  }
  close() {
    this.ws?.close();
  }
}

async function login(cdp, email, password) {
  await cdp.goto(`${BASE_URL}/login`);
  const res = await cdp.eval(`(async () => {
    const r = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ${JSON.stringify(email)}, password: ${JSON.stringify(password)} })
    });
    const text = await r.text();
    return { status: r.status, body: text };
  })()`);
  console.log(`Login ${email}:`, res.status);
  return res;
}

async function logout(cdp) {
  await cdp.eval(`(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
  })()`);
}

async function main() {
  const chrome = spawn(
    "/usr/bin/chromium",
    [
      "--headless=new",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${USER_DATA_DIR}`,
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  try {
    const wsUrl = await waitForDevTools(PORT);
    const cdp = new CDPClient(wsUrl);
    await cdp.connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.setViewport(1440, 900, false);

    // 1. Landing Page
    await cdp.goto(`${BASE_URL}/`, `document.body.innerText.includes('Verified OJT Monitoring')`);
    await cdp.shot("01-landing.png");

    // 2. Coordinator Flow
    const coordLogin = await login(cdp, "coordinator@ojt.edu", "password123");
    if (coordLogin.status === 200) {
      await cdp.goto(
        `${BASE_URL}/coordinator`,
        `document.body.innerText.includes('Department Attendance Trend') && !document.body.innerText.includes('Loading')`
      );
      await sleep(1200);
      await cdp.shot("02-coord-overview.png");

      await cdp.goto(
        `${BASE_URL}/coordinator/cohorts`,
        `document.body.innerText.includes('BSIT 4-1')`
      );
      await cdp.shot("03-coord-cohorts.png");

      // Click Invite button on first cohort row to capture real Invite Students modal
      const clickedInvite = await cdp.eval(`(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const inv = btns.find(b => /invite/i.test(b.textContent || ''));
        if (inv) { inv.click(); return true; }
        return false;
      })()`);
      if (clickedInvite) {
        await sleep(1100);
        await cdp.shot("04-coord-invite.png");
      }

      await cdp.goto(
        `${BASE_URL}/coordinator/attendance`,
        `!document.body.innerText.includes('Loading attendance logs') && document.body.innerText.includes('Juan Dela Cruz')`
      );
      await cdp.shot("05-coord-attendance.png");

      await cdp.goto(
        `${BASE_URL}/coordinator/reports`,
        `!document.body.innerText.includes('Loading') && document.body.innerText.includes('Week')`
      );
      await cdp.shot("06-coord-reports.png");

      await logout(cdp);
    }

    // 3. Student Flow
    const stuLogin = await login(cdp, "student@ojt.edu", "password123");
    if (stuLogin.status === 200) {
      await cdp.goto(
        `${BASE_URL}/student`,
        `document.body.innerText.includes('Acme Tech') && !document.body.innerText.includes('No attendance shifts recorded')`
      );
      await sleep(1200);
      await cdp.shot("07-student-overview.png");

      await cdp.goto(
        `${BASE_URL}/student/attendance`,
        `document.body.innerText.includes('Daily Time Record') && !document.body.innerText.includes('No attendance records')`
      );
      await cdp.shot("08-student-attendance.png");

      await cdp.goto(
        `${BASE_URL}/student/reports`,
        `document.body.innerText.includes('Week')`
      );
      await cdp.shot("09-student-reports.png");

      // 4. Mobile Edge-to-Edge PWA View
      await cdp.setViewport(390, 844, true);
      await cdp.goto(
        `${BASE_URL}/student`,
        `document.body.innerText.includes('OJT Overview')`
      );
      await cdp.shot("10-student-mobile.png");
    }

    cdp.close();
  } finally {
    chrome.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
