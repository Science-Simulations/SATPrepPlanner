(() => {
  // Brief, one-time visual indicator that the homepage script loaded.
  function flashOnce() {
    const overlay = document.createElement("div");
    overlay.setAttribute("aria-hidden", "true");

    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      background: "#ff0000",
      opacity: "0",
      zIndex: "2147483646",
      pointerEvents: "none",
      transition: "opacity 120ms ease"
    });

    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      overlay.style.opacity = "0.45";
      setTimeout(() => {
        overlay.style.opacity = "0";
        setTimeout(() => overlay.remove(), 150);
      }, 120);
    });

    console.info("[SATPrepPlanner] Homepage script activated.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", flashOnce, { once: true });
  } else {
    flashOnce();
  }
})();
