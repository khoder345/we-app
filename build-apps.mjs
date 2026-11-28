// يجيب تطبيقات مختارة من فهرس F-Droid ويكتب apps.json لمتجر We App
// التشغيل: node build-apps.mjs   (يحتاج Node 18 أو أحدث)
import { readFile, writeFile } from "node:fs/promises";

// لو الموقع الرسمي محظور عندك، حط رابط مرآة (mirror) هون أو بمتغير FDROID_REPO
const REPO = (process.env.FDROID_REPO || "https://f-droid.org/repo").replace(/\/$/, "");

// قائمة التطبيقات اللي بدك تعرضها (معرّف الحزمة). زيد أو شيل متل ما بدك.
const PACKAGES = [
  "org.schabi.newpipe",            // NewPipe
  "org.videolan.vlc",              // VLC
  "app.organicmaps",               // Organic Maps
  "com.termux",                    // Termux
  "com.beemdevelopment.aegis",     // Aegis Authenticator
  "de.danoeh.antennapod",          // AntennaPod
  "org.fossify.gallery",           // Fossify Gallery
  "org.fossify.messages",          // Fossify Messages
  "org.fossify.musicplayer",       // Fossify Music Player
  "com.github.libretube",          // LibreTube
  "org.mozilla.fennec_fdroid",     // Fennec (Firefox)
  "com.amaze.filemanager",         // Amaze File Manager
  "com.ichi2.anki",                // AnkiDroid
  "org.kde.kdeconnect_tp",         // KDE Connect
  "org.tasks",                     // Tasks
  "org.fdroid.fdroid"              // F-Droid
];

// تحويل تصنيفات F-Droid للعربي (التصنيف الأول المعروف بينربح)
const CAT_AR = {
  "Multimedia": "وسائط", "Games": "ألعاب", "Security": "أمان",
  "System": "أدوات", "Navigation": "أدوات", "Connectivity": "أدوات",
  "Phone & SMS": "تواصل", "Internet": "تطبيقات", "Reading": "تطبيقات",
  "Science & Education": "تطبيقات", "Writing": "تطبيقات", "Time": "تطبيقات",
  "Development": "أدوات", "Theming": "تخصيص", "Money": "تطبيقات", "Sports & Health": "تطبيقات"
};

// القيمة المناسبة من كائن لغات متل {"en-US": "..."} (بيفضّل العربي ثم الإنجليزي ثم أي لغة)
const pick = (o) => o ? (o["ar"] ?? o["en-US"] ?? o[Object.keys(o)[0]]) : undefined;

async function loadIndex() {
  if (process.env.FDROID_INDEX_FILE) {            // للتجربة المحلية
    return JSON.parse(await readFile(process.env.FDROID_INDEX_FILE, "utf8"));
  }
  const res = await fetch(`${REPO}/index-v2.json`);
  if (!res.ok) throw new Error(`فشل جلب الفهرس: ${res.status}`);
  return res.json();
}

const mb = (bytes) => bytes ? `${Math.round(bytes / 1048576 * 10) / 10} MB` : "";

const index = await loadIndex();
const out = [];
const missing = [];

for (const [i, id] of PACKAGES.entries()) {
  const pkg = index.packages?.[id];
  if (!pkg) { missing.push(id); continue; }
  const m = pkg.metadata || {};

  // أحدث نسخة = أكبر versionCode
  const versions = Object.values(pkg.versions || {});
  if (!versions.length) { missing.push(id); continue; }
  const latest = versions.sort((a, b) => (b.manifest?.versionCode || 0) - (a.manifest?.versionCode || 0))[0];

  const icon = pick(m.icon)?.name;
  const shots = (pick(m.phoneScreenshots) || []).slice(0, 6).map((s) => REPO + s.name);
  const cat = (m.categories || []).map((c) => CAT_AR[c]).find(Boolean) || "تطبيقات";

  out.push({
    id: i + 1,
    pkg: id,
    name: pick(m.name) || id,
    summary: pick(m.summary) || "",
    cat,
    version: latest.manifest?.versionName || "",
    size: mb(latest.file?.size),
    icon: icon ? REPO + icon : "",
    screenshots: shots,
    apk: latest.file?.name ? REPO + latest.file.name : "",
    sha256: latest.file?.sha256 || "",
    license: m.license || "",
    source: m.sourceCode || m.webSite || ""
  });
}

await writeFile("apps.json", JSON.stringify(out, null, 2));
console.log(`تم: ${out.length} تطبيق مكتوب بـ apps.json`);
if (missing.length) console.warn("ما انلقت بالفهرس:", missing.join(", "));
