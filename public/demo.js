"use strict";

/*
 * Classroom DOM-manipulation demo.
 * This operates only on the sample element created below on this proxy's
 * own home page. It does not inspect tabs, alter browser extensions, or
 * interact with school filtering/monitoring software.
 */

(() => {
  const style = document.createElement("style");
  style.textContent = `
    #js-lab {
      max-width: 760px;
      margin: 24px auto;
      padding: 18px;
      border: 1px solid #444;
      border-radius: 10px;
      color: #eee;
      background: #111;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    #js-lab h2 { margin: 0 0 8px; font-size: 18px; }
    #js-lab p { color: #bbb; }
    #js-lab .lab-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    #js-lab button {
      padding: 8px 12px;
      border: 1px solid #666;
      border-radius: 6px;
      color: #fff;
      background: #242424;
      cursor: pointer;
    }
    #js-lab button:hover { background: #383838; }
    #js-lab .lab-stage {
      position: relative;
      min-height: 100px;
      margin-top: 14px;
      padding: 14px;
      border: 1px dashed #666;
      border-radius: 8px;
    }
    #js-lab .lab-overlay {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      padding: 12px;
      border-radius: 8px;
      color: #fff;
      background: rgb(120 25 25 / 94%);
      text-align: center;
    }
    #js-lab-log {
      max-height: 110px;
      overflow: auto;
      padding: 10px;
      color: #a9e6a9;
      background: #080808;
      white-space: pre-wrap;
    }
  `;
  document.head.appendChild(style);

  const lab = document.createElement("section");
  lab.id = "js-lab";
  lab.innerHTML = `
    <h2>JavaScript DOM Lab</h2>
    <p>Practice changing elements on this page. The overlay below is a
       classroom-only sample, not a real filtering or monitoring component.</p>
    <div class="lab-actions">
      <button type="button" id="lab-add">Add sample overlay</button>
      <button type="button" id="lab-remove">Remove sample overlay</button>
    </div>
    <div class="lab-stage" id="lab-stage">
      <strong>Demo content</strong>
      <p>This is the page element that the sample overlay covers.</p>
    </div>
    <h3>Activity log</h3>
    <pre id="js-lab-log" aria-live="polite">Waiting for an action…</pre>
  `;

  const anchor = document.getElementById("dir-wrap");
  if (anchor) anchor.before(lab);
  else document.body.prepend(lab);

  const stage = lab.querySelector("#lab-stage");
  const log = lab.querySelector("#js-lab-log");

  function record(message) {
    const timestamp = new Date().toLocaleTimeString();
    log.textContent = `[${timestamp}] ${message}\n` + log.textContent;
    console.info("[DOM Lab]", message);
  }

  function addSampleOverlay() {
    if (stage.querySelector(".lab-overlay")) {
      record("Overlay already exists; no change made.");
      return;
    }

    const overlay = document.createElement("div");
    overlay.className = "lab-overlay";
    overlay.textContent = "SAMPLE OVERLAY — classroom demonstration only";
    stage.appendChild(overlay);
    record("Created a sample overlay with document.createElement() and appendChild().");
  }

  function removeSampleOverlay() {
    const overlay = stage.querySelector(".lab-overlay");
    if (!overlay) {
      record("No sample overlay was present.");
      return;
    }

    overlay.remove();
    record("Removed the sample overlay with Element.remove().");
  }

  lab.querySelector("#lab-add").addEventListener("click", addSampleOverlay);
  lab.querySelector("#lab-remove").addEventListener("click", removeSampleOverlay);

  record("Demo script loaded on the proxy home page.");
})();
