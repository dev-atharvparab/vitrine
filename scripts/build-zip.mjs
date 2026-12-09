// Packages src/ into dist/vitrine-v<version>.zip, ready for "Load unpacked" or the Chrome Web Store.
//   node scripts/build-zip.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const src = fileURLToPath(new URL("../src", import.meta.url));
const dist = fileURLToPath(new URL("../dist", import.meta.url));
const { version } = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));
const out = join(dist, `vitrine-v${version}.zip`);

mkdirSync(dist, { recursive: true });
rmSync(out, { force: true });

if (process.platform === "win32") {
  // Windows 10+ ships bsdtar, which writes standard zip paths (Compress-Archive uses backslashes,
  // which the Chrome Web Store rejects). Call it by full path so Git's GNU tar isn't picked up.
  const tar = join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
  execFileSync(tar, ["-a", "-c", "-f", out, ...readdirSync(src)], { cwd: src, stdio: "inherit" });
} else {
  execFileSync("zip", ["-qr", out, "."], { cwd: src, stdio: "inherit" });
}
console.log(`dist/vitrine-v${version}.zip`);
