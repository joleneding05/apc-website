/* =========================================================
   APC 2027 — Two-step registration form (delegates.html only)
   Step 1 (About you, including the photo) is saved to the Google Sheet when the delegate clicks Next, and
   returns a registration ID. The photo is then uploaded to a Google Drive folder straight away.
   Step 2 (Preferences and expectations) is added to the same row when it is submitted, and finishes the
   registration. A delegate can leave after step 1 and come back with their ID + email.
   Settings live in js/config.js. Field names must match google-apps-script/Code.gs.
   ========================================================= */

(function () {
  const form1 = document.getElementById("regForm");
  if (!form1) return;

  const form2 = document.getElementById("regForm2");
  const resumeForm = document.getElementById("resumeForm");
  const notice = document.getElementById("regNotice");
  const success = document.getElementById("regSuccess");
  const later = document.getElementById("regLater");
  const steps = document.getElementById("regSteps");

  const SCRIPT_URL = (typeof APC_CONFIG !== "undefined" && APC_CONFIG.SCRIPT_URL) || "";
  const OPENS = REGISTRATION_OPENS; // set in js/config.js (REGISTRATION_OPENS)

  // Team testing before launch: open delegates.html?test=1 to unlock the form.
  const testMode = new URLSearchParams(window.location.search).get("test") === "1";
  const isOpen = new Date() >= OPENS || testMode;

  // The delegate currently filling in the form
  const me = { id: "", email: "", name: "" };
  const uploaded = { photo: false };
  let pendingPhoto = null; // picture chosen in step 1, waiting for a registration ID to upload against
  let photoOnly = false;   // true when someone comes back with only the photo missing
  let uploading = false;

  const MAX_FILE_MB = 4; // keep in sync with MAX_FILE_MB in Code.gs
  const MAX_IMAGE_SIDE = 1600; // photos are shrunk to this many pixels before uploading

  /* ---------- Locked until registration opens ---------- */
  if (!isOpen) {
    document.getElementById("regFields").disabled = true;
    document.getElementById("regSubmit").disabled = true;
    notice.hidden = false;
    notice.textContent =
      "Registration opens on " + OPENS_TEXT + ". The form will unlock automatically. You can read through the questions in the meantime.";
    // Unlock by itself the moment registration opens, even if this page is already open
    const unlockTimer = setInterval(function () {
      if (new Date() >= OPENS) { clearInterval(unlockTimer); window.location.reload(); }
    }, 5000);
  } else if (testMode && new Date() < OPENS) {
    notice.hidden = false;
    notice.textContent = "Test mode: the form is unlocked for the team. Submissions go to the real Sheet, so delete test rows afterwards.";
  }

  /* ---------- Small helpers ---------- */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function val(form, name) {
    const el = form.elements[name];
    return el ? String(el.value).trim() : "";
  }
  function digits(s) { return (s.match(/\d/g) || []).length; }
  function isRealDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const p = s.split("-").map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
  }
  function checkedValues(form, name) {
    return Array.prototype.map.call(form.querySelectorAll('input[name="' + name + '"]:checked'), function (el) { return el.value; });
  }

  function showErrors(form, errors) {
    form.querySelectorAll("[data-error-for]").forEach(function (el) {
      const msg = errors[el.getAttribute("data-error-for")] || "";
      el.textContent = msg;
      const field = el.closest(".field, .upload");
      if (field) field.classList.toggle("field--error", Boolean(msg));
    });
  }

  function focusFirstError(form, errors) {
    const first = Object.keys(errors)[0];
    if (!first) return false;
    const el = form.elements[first];
    if (el && el.focus) el.focus();
    else {
      const msg = form.querySelector('[data-error-for="' + first + '"]');
      if (msg) msg.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return true;
  }

  // Clear a field's error as soon as the person edits it
  [form1, form2, resumeForm].forEach(function (form) {
    form.addEventListener("input", clearError);
    form.addEventListener("change", clearError);
    function clearError(e) {
      const name = e.target && e.target.name;
      if (!name || e.target.type === "file") return; // file inputs manage their own messages
      const el = form.querySelector('[data-error-for="' + name + '"]');
      if (el) {
        el.textContent = "";
        const field = el.closest(".field");
        if (field) field.classList.remove("field--error");
      }
    }
  });

  // Fill the nationality dropdown from js/countries.js
  (function () {
    const sel = form2.elements.nationality;
    if (!sel || typeof APC_COUNTRIES === "undefined") return;
    APC_COUNTRIES.forEach(function (c) {
      const o = document.createElement("option");
      o.textContent = c;
      sel.appendChild(o);
    });
  })();

  /* ---------- Fields that only appear when needed ---------- */
  // Function: asked for every role except MCP and LCP
  function needsFunction(role) { return !!role && role !== "MCP" && role !== "LCP"; }
  const wrapFunction = document.getElementById("wrap-function");
  form1.elements.role.addEventListener("change", function () {
    const needs = needsFunction(val(form1, "role"));
    wrapFunction.hidden = !needs;
    if (!needs) form1.elements.function.value = "";
  });

  // "Others" meal preference and room preference ask for details
  const wrapMealOther = document.getElementById("wrap-mealOther");
  form2.querySelectorAll('input[name="meals"]').forEach(function (box) {
    box.addEventListener("change", function () {
      const other = checkedValues(form2, "meals").indexOf("Others") !== -1;
      wrapMealOther.hidden = !other;
      if (!other) form2.elements.mealOther.value = "";
    });
  });
  const wrapRoomOther = document.getElementById("wrap-roomOther");
  form2.elements.room.addEventListener("change", function () {
    const other = val(form2, "room") === "Others";
    wrapRoomOther.hidden = !other;
    if (!other) form2.elements.roomOther.value = "";
  });

  /* ---------- Validation ---------- */
  function validateStep1() {
    const e = {};
    if (!val(form1, "name")) e.name = "Enter your full name.";
    else if (val(form1, "name").split(/\s+/).length < 2) e.name = "Enter your first and last name.";
    if (!val(form1, "preferred")) e.preferred = "Enter the name you like to be called.";
    if (!val(form1, "gender")) e.gender = "Choose an answer.";
    if (!val(form1, "region")) e.region = "Choose your region.";
    if (!val(form1, "role")) e.role = "Choose your role.";
    if (needsFunction(val(form1, "role")) && !val(form1, "function")) {
      e.function = "Choose your function.";
    }
    if (!val(form1, "aiesecEmail")) e.aiesecEmail = "Enter your AIESEC email.";
    else if (!EMAIL_RE.test(val(form1, "aiesecEmail"))) e.aiesecEmail = "Enter a valid email address, like name@aiesec.net.";
    if (!val(form1, "phone")) e.phone = "Enter your contact number.";
    else if (digits(val(form1, "phone")) < 6) e.phone = "Enter a valid number, including the country code.";
    if (!val(form1, "telegram")) e.telegram = "Enter your Telegram ID.";
    else if (val(form1, "telegram").replace(/^@/, "").length < 3) e.telegram = "That Telegram ID looks too short.";
    if (!pendingPhoto && !uploaded.photo) e.photo = "Please choose your photo.";
    if (!val(form1, "consent")) e.consent = "Choose an answer.";
    else if (val(form1, "consent") !== "Yes") e.consent = "We can't register you unless you agree to this.";
    return e;
  }

  function validateStep2() {
    const e = {};
    const f = form2;
    // T-shirt size is only asked while the T-shirt field is on the page (merch is under construction)
    if (f.elements.tshirt && !val(f, "tshirt")) e.tshirt = "Choose a size.";
    if (!val(f, "nationality")) e.nationality = "Enter your nationality.";
    const dob = val(f, "dob");
    if (!dob || !isRealDate(dob)) e.dob = "Enter your date of birth.";
    else if (dob < "1940-01-01" || dob > "2015-12-31") e.dob = "Check your date of birth.";
    if (!val(f, "visa")) e.visa = "Choose an answer.";
    const meals = checkedValues(f, "meals");
    if (!meals.length) e.meals = "Choose at least one option.";
    else if (meals.indexOf("Others") !== -1 && !val(f, "mealOther")) e.mealOther = "Tell us about your other meal needs.";
    if (!val(f, "room")) e.room = "Choose a room preference.";
    else if (val(f, "room") === "Others" && !val(f, "roomOther")) e.roomOther = "Tell us your other room preference.";
    if (!val(f, "postTrip")) e.postTrip = "Choose an answer.";
    if (!val(f, "media")) e.media = "Choose an answer.";
    if (!val(f, "excited")) e.excited = "Choose a number from 1 to 10.";
    if (!document.getElementById("photoLate").hidden && !uploaded.photo) e.photo = "Please upload your photo.";
    return e;
  }

  /* ---------- Messages ---------- */
  const MESSAGES = {
    duplicate: "This AIESEC email is already registered. If you started a registration earlier, use \"Continue with your registration ID\" below. Otherwise contact us and quote your email address.",
    email: "That email address doesn't look right. Check it and try again.",
    missing: "Some required fields are missing. Check the form and try again.",
    choice: "One of your answers isn't one of the options. Refresh the page and try again.",
    date: "Your date of birth doesn't look right. Check it and try again.",
    consent: "We can't register you unless you agree to your information being processed.",
    incomplete: "Something is still missing: please answer the required questions and upload your photo, then try again.",
    notfound: "We couldn't find that registration ID together with that AIESEC email. Check both and try again.",
    busy: "Lots of people are registering right now. Wait a few seconds and try again.",
    closed: "Registration isn't open yet. It opens on " + OPENS_TEXT + ".",
    server: "Something went wrong on our side, and your answers may not have been saved. Try again in a minute, or contact us.",
    network: "We couldn't reach the registration server. Check your connection and try again. Your answers are still in the form.",
    toolarge: "That photo is too big. The limit is 4 MB. Try a smaller or lower-resolution photo.",
    filetype: "That file type isn't allowed here. Use a JPG or PNG.",
    notconfigured: "Photo uploads aren't connected to Google Drive yet. Follow google-apps-script/SETUP.md (DRIVE_FOLDER_ID).",
    drive: "We couldn't save your photo to Google Drive. Please try again, or contact us.",
    notconnected: "The registration form isn't connected to the Google Sheet yet. Follow google-apps-script/SETUP.md, then paste the Web app URL into js/config.js."
  };

  function showStatus(box, message) {
    box.hidden = false;
    box.textContent = message;
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function setBusy(button, busy, label, busyLabel) {
    button.disabled = busy;
    button.innerHTML = busy ? busyLabel : label;
  }

  /* ---------- Talking to the Google script ---------- */
  async function send(payload) {
    if (!SCRIPT_URL) return { ok: false, error: "notconnected" };
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 25000);
    try {
      // text/plain keeps this a "simple" request, which Google Apps Script accepts
      // from any website. The script still parses the body as JSON.
      const response = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      return await response.json();
    } catch (err) {
      return { ok: false, error: "network" };
    } finally {
      clearTimeout(timer);
    }
  }

  function collect(form, names) {
    const out = {};
    names.forEach(function (n) { out[n] = val(form, n); });
    out.website = val(form, "website"); // honeypot, should stay empty
    return out;
  }

  const submit2 = document.getElementById("regSubmit2");
  const LABEL2 = submit2.innerHTML;

  /* ---------- Which panel is showing ---------- */
  function setStep(n) {
    [1, 2].forEach(function (i) {
      const dot = document.getElementById("stepDot" + i);
      dot.classList.toggle("is-active", i === n);
      dot.classList.toggle("is-done", i < n);
    });
  }

  function showOnly(panel) {
    [form1, resumeForm, form2, later, success].forEach(function (p) { p.hidden = p !== panel; });
    steps.hidden = panel === later || panel === success;
    document.getElementById("register").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // opts.photoOnly: the delegate's answers are saved already and only the photo is missing
  function openStep2(banner, opts) {
    photoOnly = Boolean(opts && opts.photoOnly);
    document.getElementById("step2Id").textContent = me.id;
    document.getElementById("step2Title").textContent = banner;
    document.getElementById("regStatus2").hidden = true;
    // When only the photo is missing, show just the photo box
    Array.prototype.forEach.call(document.querySelectorAll("#regFields2 .reg-grid > *"), function (el) {
      el.hidden = photoOnly && el.id !== "photoLate" && el.id !== "photoLateHead";
    });
    // Someone who still has no photo gets a photo box at the top of this step
    const needPhoto = !uploaded.photo;
    document.getElementById("photoLate").hidden = !needPhoto;
    document.getElementById("photoLateHead").hidden = !needPhoto;
    submit2.innerHTML = photoOnly ? "Finish registration" : LABEL2;
    setStep(2);
    showOnly(form2);
  }

  /* ---------- Step 1: save and go to step 2 ---------- */
  const submit1 = document.getElementById("regSubmit");
  const LABEL1 = submit1.innerHTML;

  form1.addEventListener("submit", async function (e) {
    e.preventDefault();
    const status = document.getElementById("regStatus");
    status.hidden = true;
    if (!isOpen || uploading) return;

    const errors = validateStep1();
    showErrors(form1, errors);
    if (focusFirstError(form1, errors)) return;

    // 1) Save the answers (only once: if this already worked and only the photo failed, we skip it)
    if (!me.id) {
      const payload = collect(form1, ["name", "preferred", "gender", "region", "role", "function",
        "aiesecEmail", "phone", "telegram"]);
      payload.action = "step1";
      payload.consent = val(form1, "consent") === "Yes";

      setBusy(submit1, true, LABEL1, "Saving…");
      const result = await send(payload);
      if (!(result && result.ok)) {
        setBusy(submit1, false, LABEL1, "");
        return showStatus(status, MESSAGES[result && result.error] || MESSAGES.server);
      }
      me.id = result.id;
      me.email = payload.aiesecEmail;
      me.name = payload.name;
    }

    // 2) Upload the photo against the new registration ID
    if (pendingPhoto) {
      setBusy(submit1, true, LABEL1, "Uploading your photo…");
      const up = await uploadPhoto(pendingPhoto.blob);
      if (!(up && up.ok)) {
        setBusy(submit1, false, LABEL1, "");
        // Lock the answers (they are saved), but leave the photo box open so it can be changed
        Array.prototype.forEach.call(form1.elements, function (el) {
          if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.name !== "photo") el.disabled = true;
        });
        return showStatus(status, "Your answers are saved (registration ID " + me.id + "), but your photo didn't upload: " +
          (MESSAGES[up && up.error] || MESSAGES.server) + " Click the button again to retry, or choose a different photo.");
      }
      uploaded.photo = true;
      pendingPhoto = null;
    }
    setBusy(submit1, false, LABEL1, "");
    openStep2("Step 1 saved!");
  });

  /* ---------- Continue with an existing ID ---------- */
  document.getElementById("resumeOpen").addEventListener("click", function () {
    showOnly(resumeForm);
    document.getElementById("resumeStatus").hidden = true;
  });
  document.getElementById("resumeCancel").addEventListener("click", function () {
    showOnly(form1);
  });

  const resumeBtn = document.getElementById("resumeSubmit");
  resumeForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const status = document.getElementById("resumeStatus");
    status.hidden = true;

    const errors = {};
    if (!val(resumeForm, "resumeId")) errors.resumeId = "Enter your registration ID.";
    if (!val(resumeForm, "resumeEmail")) errors.resumeEmail = "Enter your AIESEC email.";
    else if (!EMAIL_RE.test(val(resumeForm, "resumeEmail"))) errors.resumeEmail = "Enter a valid email address.";
    showErrors(resumeForm, errors);
    if (focusFirstError(resumeForm, errors)) return;

    setBusy(resumeBtn, true, "Continue", "Checking…");
    const result = await send({
      action: "check",
      id: val(resumeForm, "resumeId").toUpperCase(),
      email: val(resumeForm, "resumeEmail"),
      website: val(resumeForm, "website")
    });
    setBusy(resumeBtn, false, "Continue", "");

    if (result && result.ok) {
      me.id = val(resumeForm, "resumeId").toUpperCase();
      me.email = val(resumeForm, "resumeEmail");
      me.name = result.name || "";
      uploaded.photo = Boolean(result.uploaded && result.uploaded.photo);
      pendingPhoto = null;
      if (result.step2Done && uploaded.photo) finishRegistration(status);
      else if (result.step2Done) openStep2("Welcome back! Your answers are saved. Only your photo is missing.", { photoOnly: true });
      else openStep2("Welcome back!");
    } else {
      showStatus(status, MESSAGES[result && result.error] || MESSAGES.server);
    }
  });

  /* ---------- Step 2: save everything else, then finish ---------- */
  form2.addEventListener("submit", async function (e) {
    e.preventDefault();
    const status = document.getElementById("regStatus2");
    status.hidden = true;
    if (uploading) return showStatus(status, "Please wait for your photo to finish uploading.");

    let errors;
    if (photoOnly) {
      errors = uploaded.photo ? {} : { photo: "Please upload your photo." };
    } else {
      errors = validateStep2();
    }
    showErrors(form2, errors);
    if (focusFirstError(form2, errors)) return;

    setBusy(submit2, true, submit2.innerHTML, "Submitting…");
    const label = photoOnly ? "Finish registration" : LABEL2;

    if (!photoOnly) {
      const payload = collect(form2, ["tshirt", "nationality", "dob", "visa", "mealOther", "room", "roomOther",
        "allergy", "expAPC", "expFacis", "expCC", "expLogistics", "expCulture", "postTrip", "media", "messageCC",
        "medical", "excited"]);
      payload.action = "step2";
      payload.id = me.id;
      payload.email = me.email;
      payload.meals = checkedValues(form2, "meals");
      const saved = await send(payload);
      if (!(saved && saved.ok)) {
        setBusy(submit2, false, label, "");
        return showStatus(status, MESSAGES[saved && saved.error] || MESSAGES.server);
      }
    }

    const ok = await finishRegistration(status);
    setBusy(submit2, false, label, "");
    return ok;
  });

  // Tells the server the delegate has finished. It checks that everything is really there and sends the
  // "registration submitted" email.
  async function finishRegistration(statusBox) {
    const result = await send({ action: "complete", id: me.id, email: me.email, website: "" });
    if (!(result && result.ok)) {
      showStatus(statusBox, (MESSAGES[result && result.error] || MESSAGES.server) +
        (result && result.missing ? " (Not found in the Sheet: " + result.missing.join(" and ") + ".)" : ""));
      return false;
    }
    document.getElementById("successName").textContent = me.name;
    document.getElementById("successEmail").textContent = me.email;
    document.getElementById("successId").textContent = me.id;
    showOnly(success);
    return true;
  }

  document.getElementById("finishLater").addEventListener("click", showLater);

  function showLater() {
    document.getElementById("laterName").textContent = me.name;
    document.getElementById("laterEmail").textContent = me.email;
    document.getElementById("laterId").textContent = me.id;
    showOnly(later);
  }

  /* ---------- The photo ---------- */
  function setState(block, kind, text, replaceable) {
    const state = block.querySelector(".upload__state");
    state.textContent = text || "";
    state.className = "upload__state" + (kind ? " upload__state--" + kind : "");
    block.querySelector(".upload__btntext").textContent = replaceable ? "Replace photo" : "Choose file";
  }

  function toBase64(blob) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result).split(",")[1] || ""); };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // Draws the picture smaller onto a canvas and returns it as a JPEG. Phone photos are often 5 MB or more.
  async function shrinkImage(file, quality) {
    let bitmap;
    if (window.createImageBitmap) {
      bitmap = await createImageBitmap(file);
    } else {
      bitmap = await new Promise(function (resolve, reject) {
        const img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
      });
    }
    const w = bitmap.width, h = bitmap.height;
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; // PNGs with see-through areas would turn black as JPEGs
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error("toBlob")); }, "image/jpeg", quality);
    });
  }

  async function uploadPhoto(blob) {
    uploading = true;
    try {
      return await send({ action: "upload", id: me.id, email: me.email, kind: "photo", data: await toBase64(blob), website: "" });
    } finally {
      uploading = false;
    }
  }

  // A picture was chosen. Before step 1 is saved there is no ID yet, so it waits in memory; afterwards
  // (the photo box in step 2) it uploads straight away.
  async function handleFile(input) {
    const block = input.closest(".upload");
    const file = input.files && input.files[0];
    if (!file) return;
    const isImage = /^image\/(jpeg|png)$/.test(file.type) || (!file.type && /\.(jpe?g|png)$/i.test(file.name));
    const errorBox = block.querySelector("[data-error-for]");
    const thumb = block.querySelector(".upload__thumb");
    const keep = uploaded.photo || Boolean(pendingPhoto);
    const fail = function (msg) {
      errorBox.textContent = msg;
      block.classList.add("field--error");
      input.value = "";
      setState(block, "", keep ? "Your earlier choice is still kept." : "", keep);
    };
    errorBox.textContent = "";
    block.classList.remove("field--error");

    if (!isImage) return fail(MESSAGES.filetype);

    setState(block, "busy", "Preparing…", keep);
    let blob, thumbUrl;
    try {
      blob = await shrinkImage(file, 0.85);
      thumbUrl = URL.createObjectURL(blob);
    } catch (err) {
      return fail("We couldn't read that picture. Try a JPG or PNG.");
    }
    if (blob.size > MAX_FILE_MB * 1024 * 1024) return fail(MESSAGES.toolarge);

    if (!me.id) {
      pendingPhoto = { blob: blob, name: file.name };
      thumb.src = thumbUrl; thumb.hidden = false;
      setState(block, "ok", "Ready: " + file.name + ". It uploads when you click Next.", true);
      return;
    }

    setState(block, "busy", "Uploading…", keep);
    submit2.disabled = true;
    const result = await uploadPhoto(blob);
    submit2.disabled = false;
    if (result && result.ok) {
      uploaded.photo = true;
      pendingPhoto = null;
      thumb.src = thumbUrl; thumb.hidden = false;
      setState(block, "ok", "Uploaded: " + file.name, true);
    } else {
      fail(MESSAGES[result && result.error] || MESSAGES.server);
    }
  }

  document.querySelectorAll(".upload__input").forEach(function (input) {
    input.addEventListener("change", function () { handleFile(input); });
  });
})();
