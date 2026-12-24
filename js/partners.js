/* =========================================================
   APC 2027 - Partners page
   ========================================================= */
(function () {
  const input = document.getElementById("demoFile");
  if (!input) return;
  const logos = document.querySelectorAll(".demo-logo");
  const state = document.getElementById("demoState");
  const reset = document.getElementById("demoReset");
  const SAMPLE = "Using a sample logo. A PNG with a transparent background looks best.";
  let url = null;


  const sample = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"><rect x="6" y="14" width="52" height="52" rx="14" fill="#CC0001"/>' +
    '<circle cx="32" cy="40" r="12" fill="#FFCC00"/><text x="70" y="38" font-family="Arial,sans-serif" font-size="22" font-weight="700" fill="#010066">Your</text>' +
    '<text x="70" y="62" font-family="Arial,sans-serif" font-size="22" font-weight="700" fill="#010066">Company</text></svg>');

  function show(src) { logos.forEach(function (img) { img.src = src; }); }
  show(sample);

  input.addEventListener("change", function () {
    const file = input.files && input.files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
      state.textContent = "Please choose a PNG, JPG, WebP or SVG picture.";
      input.value = "";
      return;
    }
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(file);
    show(url);
    state.textContent = "Showing " + file.name + ". It stays on your device.";
    reset.hidden = false;
  });

  reset.addEventListener("click", function () {
    if (url) URL.revokeObjectURL(url);
    url = null; input.value = ""; show(sample);
    state.textContent = SAMPLE; reset.hidden = true;
  });
})();


/* Click a slide screenshot to see it large */
(function () {
  const box = document.getElementById("ptLightbox");
  if (!box || !box.showModal) return;
  const img = document.getElementById("ptLightboxImg");
  document.querySelectorAll("[data-zoom]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      img.style.setProperty("--photo", getComputedStyle(btn).getPropertyValue("--photo"));
      box.showModal();
    });
  });
  box.addEventListener("click", function (e) { if (e.target === box || e.target.classList.contains("pt-lightbox__close")) box.close(); });
})();
