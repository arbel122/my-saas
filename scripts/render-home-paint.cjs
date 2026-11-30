// יוצר מחדש את ציורי הרקע של דף הבית (public/home/paint-*.webp). מריצים רק כשרוצים לשנות צבע או תנועה:
//   node scripts/render-home-paint.cjs
// דורש Chrome מותקן (אפשר לשנות את הנתיב בעזרת CHROME_PATH). הצבעים ב-RAMP, מהכהה לבהיר.
const fs = require('fs');
const { execFileSync } = require('child_process');
const os = require('os');
const path = require('path');
const outDir = path.join(__dirname, '..', 'public', 'home');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'opnyx-paint-')).split(path.sep).join('/');

function paint(job) {
  const RAMP = ['#03100b', '#0c3524', '#1d6b47', '#86bd8f'];
  const W = job.w, H = job.h;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const toGam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  const lab = (hex) => { const n = parseInt(hex.slice(1), 16); const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => toLin(c / 255)); const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
  const stops = RAMP.map(lab);
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; };
  const fbm = (x, y, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, y); x = x * 2.03 + 11.7; y = y * 2.01 + 5.3; a *= 0.5; } return s; };
  const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const img = ctx.createImageData(W, H);
  const HV = H / W;
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const u = px / W, v = py / W;
      const q1 = fbm(u * 1.8 + job.seed, v * 1.8) - 0.47, q2 = fbm(u * 1.8 + 5.2, v * 1.8 + 1.3 + job.seed) - 0.47;
      const wu = u + q1 * 0.28, wv = v + q2 * 0.28;
      let t = 0.06 + 0.3 * fbm(wu * 1.3 + 3, wv * 1.3 + 7);
      for (const [cy, slope, wave, phase, width, strength] of job.sweeps) {
        const d = wv - (cy + slope * (wu - 0.5) + wave * Math.sin(wu * 5 + phase));
        if (Math.abs(d) > width * 3.2) continue;
        const bristle = fbm(wu * 3.2 + phase * 7, d * 62, 3) - 0.44;
        t += Math.exp(-Math.pow(d / width, 2)) * strength * (0.78 + bristle * 1.15);
      }
      // הקצוות נמסים לצבע הבסיס, כדי שלא יהיה תפר בין חלקי הדף
      const fade = (job.fadeTop ? smooth(0, job.fadeTop, v) : 1) * smooth(0, job.fadeBottom, HV - v);
      t = Math.max(0, Math.min(1, t)) * fade;
      const seg = Math.min(2.999, t * 3), i0 = Math.floor(seg), f = seg - i0;
      let L = stops[i0][0] + (stops[i0 + 1][0] - stops[i0][0]) * f;
      const A = stops[i0][1] + (stops[i0 + 1][1] - stops[i0][1]) * f, B = stops[i0][2] + (stops[i0 + 1][2] - stops[i0][2]) * f;
      L += (hash(px, py) - 0.5) * 0.008 * fade;
      const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
      const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((c) => Math.max(0, Math.min(1, c)));
      const i = (py * W + px) * 4;
      img.data[i] = Math.round(toGam(rgb[0]) * 255); img.data[i + 1] = Math.round(toGam(rgb[1]) * 255); img.data[i + 2] = Math.round(toGam(rgb[2]) * 255); img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const pre = document.createElement('pre');
  pre.id = 'data';
  pre.textContent = cv.toDataURL('image/webp', 0.8);
  document.body.appendChild(pre);
}

// [גובה במרכז (ביחידות רוחב), שיפוע, גל, מופע, עובי, עוצמה]
const jobs = {
  'paint-top-wide': { w: 1440, h: 1080, seed: 0, fadeBottom: 0.07, sweeps: [[0.47, -0.2, 0.07, 0.6, 0.14, 1.0], [0.7, 0.16, 0.05, 2.4, 0.07, 0.45]] },
  'paint-top-tall': { w: 600, h: 1500, seed: 0, fadeBottom: 0.2, sweeps: [[1.5, -0.34, 0.12, 0.6, 0.27, 1.0], [2.15, 0.25, 0.08, 2.4, 0.14, 0.45]] },
  'paint-how-wide': { w: 1440, h: 680, seed: 3.1, fadeTop: 0.08, fadeBottom: 0.08, sweeps: [[0.37, -0.28, 0.07, 4.1, 0.1, 0.78], [0.04, 0.14, 0.05, 2.0, 0.06, 0.45]] },
  'paint-how-tall': { w: 600, h: 1100, seed: 3.1, fadeTop: 0.18, fadeBottom: 0.18, sweeps: [[1.5, -0.5, 0.1, 4.1, 0.2, 0.7], [0.2, 0.3, 0.08, 2.0, 0.12, 0.45]] },
  'paint-end-wide': { w: 1440, h: 720, seed: 7.7, fadeTop: 0.08, fadeBottom: 0.06, sweeps: [[0.09, 0.2, 0.06, 1.4, 0.08, 0.8], [0.43, -0.26, 0.06, 4.4, 0.08, 0.85]] },
  'paint-end-tall': { w: 600, h: 1100, seed: 7.7, fadeTop: 0.18, fadeBottom: 0.12, sweeps: [[0.25, 0.35, 0.09, 1.4, 0.13, 0.7], [1.55, -0.45, 0.09, 4.4, 0.18, 0.8]] },
};

const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
for (const [name, job] of Object.entries(jobs)) {
  const file = `${work}/${name}.html`;
  fs.writeFileSync(file, `<!doctype html><meta charset="utf-8"><body><script>(${paint.toString()})(${JSON.stringify(job)})</script>`);
  const dom = execFileSync(chrome, ['--headless=new', '--disable-gpu', `--user-data-dir=${work}/profile`, '--virtual-time-budget=60000', '--dump-dom', `file:///${file}`], { maxBuffer: 80 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  const m = /<pre id="data">data:image\/webp;base64,([A-Za-z0-9+/=]+)<\/pre>/.exec(dom);
  if (!m) throw new Error('no image for ' + name);
  const buf = Buffer.from(m[1], 'base64');
  fs.writeFileSync(`${outDir}/${name}.webp`, buf);
  console.log(name, Math.round(buf.length / 1024) + 'KB');
}
