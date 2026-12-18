// Recovery screen. A plain script (not a module) loaded before everything else, so it still runs when
// the page's own code fails to load or start. If the page isn't ready after a few seconds, or a script
// error happens before it is, it offers to reload, export your data, or reset settings. It never
// deletes anything by itself, and it does nothing once the page has started.
(() => {
  const base = document.currentScript.src;
  let shown = false;

  function show(reason) {
    // main.js sets data-started when it finishes starting (not on the next frame, which a
    // background tab may never draw)
    if (shown || document.documentElement.dataset.started) return;
    shown = true;
    const box = document.createElement("div");
    box.id = "recover";
    box.innerHTML =
      '<div class="rc-card">' +
      "<h2>Vitrine couldn't start</h2>" +
      "<p>Your shortcuts, reminders and notes are still saved. Try reloading first. If that doesn't help, export a backup and then reset your settings.</p>" +
      '<p class="rc-why"></p>' +
      '<div class="rc-btns">' +
      '<button data-a="reload" class="rc-main">Reload</button>' +
      '<button data-a="export">Export Backup</button>' +
      '<button data-a="reset">Reset Settings</button>' +
      "</div></div>";
    box.querySelector(".rc-why").textContent = reason ? `Details: ${reason}` : "";
    box.addEventListener("click", async (e) => {
      const a = e.target.dataset?.a;
      if (a === "reload") location.reload();
      if (a === "export") {
        try {
          (await import(new URL("backup.js", base).href)).exportBackup();
        } catch {
          e.target.textContent = "Export isn't available";
        }
      }
      if (a === "reset" && confirm("Reset Vitrine's settings? Your shortcuts, reminders and notes are kept.")) {
        if (globalThis.chrome?.storage?.local) await chrome.storage.local.remove(["settings", "timer", "upd"]);
        else ["settings", "timer", "upd"].forEach((k) => localStorage.removeItem(k));
        location.reload();
      }
    });
    document.body.appendChild(box);
  }

  // Script errors and scripts or styles that fail to load, but only before the page is ready.
  // Images that fail (an offline logo, a broken wallpaper link) are expected and ignored.
  addEventListener("error", (e) => {
    const t = e.target;
    if (t instanceof HTMLScriptElement) show(`couldn't load ${t.src.split("/").pop()}`);
    else if (t === window || !t?.tagName) show(e.message);
  }, true);
  addEventListener("unhandledrejection", (e) => show(String(e.reason?.message || e.reason || "")));
  addEventListener("vitrine-failed", (e) => show(e.detail));

  // A module that fails to import never raises an error on the page, so also check after a while.
  addEventListener("load", () => setTimeout(() => show(""), 6000));
})();
