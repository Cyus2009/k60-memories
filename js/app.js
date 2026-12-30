(() => {
  "use strict";

  const config = window.K60_CONFIG || {};
  const STORAGE_KEY = "k60_visitor_v1";
  const SESSION_ENTERED_KEY = "k60_entered_session_v1";
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const driveUrl = id => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1600`;
  const assetUrl = item => item.imageUrl || (item.driveId ? driveUrl(item.driveId) : (item.src || ""));

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------
  const $ = id => document.getElementById(id);

  function safeReadStorage(store, key) {
    try {
      return store.getItem(key);
    } catch {
      return null;
    }
  }

  function safeWriteStorage(store, key, value) {
    try {
      store.setItem(key, value);
    } catch {
      // Ignore storage quota / privacy-mode errors
    }
  }

  function setStatus(el, text, state = "") {
    if (!el) return;
    el.textContent = text;
    el.classList.remove("is-success", "is-error");
    if (state === "success") el.classList.add("is-success");
    if (state === "error") el.classList.add("is-error");
  }

  function formatDateVi(value) {
    if (!value) return "";
    const parsed = String(value).includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }).format(parsed);
  }

  function formatEventMeta(isoString) {
    const fallback = { date: "31/01/2027", weekdayTime: "Chủ Nhật · 08:00" };
    if (!isoString) return fallback;
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return fallback;
    const date = new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "Asia/Ho_Chi_Minh"
    }).format(d);
    const weekday = new Intl.DateTimeFormat("vi-VN", {
      weekday: "long",
      timeZone: "Asia/Ho_Chi_Minh"
    }).format(d);
    const time = new Intl.DateTimeFormat("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Ho_Chi_Minh"
    }).format(d);
    const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
    return { date, weekdayTime: `${capWeekday} · ${time}` };
  }

  function loadVisitor() {
    let saved = { name: "", className: "", attendance: "Chưa xác nhận" };
    try {
      const raw = safeReadStorage(window.localStorage, STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          saved = {
            name: String(parsed.name || "").trim().slice(0, 60),
            className: String(parsed.className || "").trim().slice(0, 30),
            attendance: String(parsed.attendance || "Chưa xác nhận")
          };
        }
      }
    } catch {
      // Ignore malformed JSON
    }
    const urlTo = new URLSearchParams(window.location.search).get("to");
    if (urlTo && urlTo.trim()) {
      saved.name = urlTo.trim().slice(0, 60);
    }
    return saved;
  }

  function saveVisitor(visitor) {
    safeWriteStorage(window.localStorage, STORAGE_KEY, JSON.stringify({
      name: visitor.name,
      className: visitor.className,
      attendance: visitor.attendance
    }));
  }

  // -------------------------------------------------------------------------
  // Ambient Starfield & Portal Sparkle Canvases
  // -------------------------------------------------------------------------
  function createStarfield(canvas, options = {}) {
    if (!canvas) return { start() {}, stop() {} };
    const ctx = canvas.getContext("2d");
    if (!ctx) return { start() {}, stop() {} };

    const density = options.density || 0.00012;
    const maxStars = options.maxStars || 140;
    const shooting = Boolean(options.shooting);
    let width = 0;
    let height = 0;
    let stars = [];
    let meteors = [];
    let rafId = 0;
    let running = false;
    let lastTime = 0;

    function initStars() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(maxStars, Math.max(36, Math.floor(width * height * density)));
      stars = Array.from({ length: count }, () => {
        const isGold = Math.random() < (options.goldRatio || 0.38);
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r: Math.random() * (options.maxRadius || 1.65) + 0.35,
          baseAlpha: Math.random() * 0.55 + 0.25,
          twinkleSpeed: Math.random() * 1.8 + 0.6,
          phase: Math.random() * Math.PI * 2,
          driftY: (Math.random() - 0.5) * (options.drift || 6),
          driftX: (Math.random() - 0.5) * (options.drift || 4),
          color: isGold ? "246, 224, 174" : "232, 238, 250",
          cross: options.crossSparkles && Math.random() < 0.14
        };
      });
    }

    function spawnMeteor() {
      meteors.push({
        x: Math.random() * width * 0.85 + width * 0.1,
        y: Math.random() * height * 0.32,
        len: 75 + Math.random() * 80,
        vx: -280 - Math.random() * 140,
        vy: 155 + Math.random() * 80,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.45
      });
    }

    function drawFrame(now) {
      if (!lastTime) lastTime = now;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      const t = now * 0.001;

      for (const s of stars) {
        if (!REDUCED_MOTION) {
          s.x += s.driftX * dt;
          s.y += s.driftY * dt;
          if (s.x < -4) s.x = width + 4;
          if (s.x > width + 4) s.x = -4;
          if (s.y < -4) s.y = height + 4;
          if (s.y > height + 4) s.y = -4;
        }
        const twinkle = REDUCED_MOTION ? 1 : (0.58 + 0.42 * Math.sin(t * s.twinkleSpeed + s.phase));
        const alpha = s.baseAlpha * twinkle;

        ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();

        if (s.cross && alpha > 0.38) {
          const arm = s.r * 3.8;
          ctx.strokeStyle = `rgba(${s.color}, ${(alpha * 0.55).toFixed(3)})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(s.x - arm, s.y);
          ctx.lineTo(s.x + arm, s.y);
          ctx.moveTo(s.x, s.y - arm);
          ctx.lineTo(s.x, s.y + arm);
          ctx.stroke();
        }
      }

      if (shooting && !REDUCED_MOTION) {
        if (meteors.length < 2 && Math.random() < dt * 0.22) spawnMeteor();
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.life += dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          const p = m.life / m.maxLife;
          if (p >= 1) {
            meteors.splice(i, 1);
            continue;
          }
          const alpha = Math.sin(p * Math.PI) * 0.75;
          const mag = Math.hypot(m.vx, m.vy);
          const tx = m.x - (m.vx / mag) * m.len;
          const ty = m.y - (m.vy / mag) * m.len;
          const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
          grad.addColorStop(0, `rgba(246, 230, 193, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, "rgba(246, 230, 193, 0)");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        }
      }

      if (running && !REDUCED_MOTION) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    }

    initStars();
    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        initStars();
        if (REDUCED_MOTION) drawFrame(0);
      }, 150);
    });

    return {
      start() {
        if (running) return;
        running = true;
        lastTime = 0;
        drawFrame(performance.now());
      },
      stop() {
        running = false;
        if (rafId) window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
  }

  const skyField = createStarfield($("starCanvas"), {
    density: 0.00011,
    maxStars: 130,
    goldRatio: 0.34,
    drift: 3.5,
    shooting: true,
    crossSparkles: true
  });
  skyField.start();

  const portalField = createStarfield($("portalCanvas"), {
    density: 0.00016,
    maxStars: 110,
    goldRatio: 0.62,
    maxRadius: 2.1,
    drift: 9,
    shooting: true,
    crossSparkles: true
  });

  // Cursor Aura (fine pointers only)
  const cursorAura = $("cursorAura");
  if (cursorAura && !REDUCED_MOTION && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let auraVisible = false;
    let rafPending = false;
    let px = 0;
    let py = 0;
    window.addEventListener("pointermove", event => {
      px = event.clientX;
      py = event.clientY;
      if (!auraVisible) {
        auraVisible = true;
        cursorAura.classList.add("active");
      }
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(() => {
          cursorAura.style.transform = `translate3d(${px}px, ${py}px, 0)`;
          rafPending = false;
        });
      }
    }, { passive: true });
    document.addEventListener("pointerleave", () => {
      auraVisible = false;
      cursorAura.classList.remove("active");
    });
  }

  // -------------------------------------------------------------------------
  // Apply Config Metadata (Event Name, Date, Inviter)
  // -------------------------------------------------------------------------
  const eventMeta = formatEventMeta(config.eventDate);
  if (config.eventName && $("inviteEventName")) $("inviteEventName").textContent = config.eventName;
  if ($("inviteEventDate")) $("inviteEventDate").textContent = eventMeta.date;
  if ($("inviteEventWeekday")) $("inviteEventWeekday").textContent = eventMeta.weekdayTime;
  if (config.inviter && $("inviteInviter")) $("inviteInviter").textContent = config.inviter;
  if (config.inviterClass && $("inviteInviterClass")) $("inviteInviterClass").textContent = config.inviterClass;

  // -------------------------------------------------------------------------
  // Visitor Personalization State
  // -------------------------------------------------------------------------
  let visitor = loadVisitor();

  function applyVisitorPersonalization() {
    const heroGreeting = $("heroGreeting");
    const recName = $("inviteRecipientName");
    const recMeta = $("inviteRecipientMeta");
    const rsvpEcho = $("inviteRsvpEcho");

    if (visitor.name) {
      if (heroGreeting) {
        heroGreeting.textContent = visitor.className
          ? `Chào mừng ${visitor.name} (${visitor.className}) đến với K60 Memories`
          : `Chào mừng ${visitor.name} đến với K60 Memories`;
        heroGreeting.classList.add("is-visible");
      }
      if (recName) recName.textContent = visitor.name;
      if (recMeta) {
        recMeta.textContent = visitor.className
          ? `Lớp ${visitor.className} · một mảnh ghép đặc biệt của K60`
          : "một mảnh ghép đặc biệt trong thanh xuân K60";
      }
    } else {
      if (heroGreeting) heroGreeting.classList.remove("is-visible");
      if (recName) recName.textContent = "Bạn thân mến";
      if (recMeta) recMeta.textContent = "một mảnh ghép đặc biệt của thanh xuân K60";
    }

    if (rsvpEcho) {
      if (visitor.name && visitor.attendance && visitor.attendance !== "Chưa xác nhận") {
        rsvpEcho.hidden = false;
        rsvpEcho.textContent = `✦ Phản hồi của bạn: ${visitor.attendance}`;
      } else {
        rsvpEcho.hidden = true;
      }
    }

    // Keep portal and drawer form fields synchronized
    if ($("portalName") && document.activeElement !== $("portalName")) $("portalName").value = visitor.name;
    if ($("portalClass") && document.activeElement !== $("portalClass")) $("portalClass").value = visitor.className;
    if ($("portalAttendance") && document.activeElement !== $("portalAttendance")) $("portalAttendance").value = visitor.attendance;
    if ($("drawerName") && document.activeElement !== $("drawerName")) $("drawerName").value = visitor.name;
    if ($("drawerClass") && document.activeElement !== $("drawerClass")) $("drawerClass").value = visitor.className;
    if ($("drawerAttendance") && document.activeElement !== $("drawerAttendance")) $("drawerAttendance").value = visitor.attendance;
  }

  // -------------------------------------------------------------------------
  // Opening Portal (Mở đầu + Integrated Guestbook)
  // -------------------------------------------------------------------------
  const portal = $("openingPortal");
  const portalForm = $("portalForm");
  const portalStatus = $("portalStatus");
  const portalMessage = $("portalMessage");
  const portalSubmitBtn = $("portalSubmitBtn");
  const portalSubmitLabel = $("portalSubmitLabel");
  const portalSkipBtn = $("portalSkipBtn");

  function openPortal() {
    if (!portal) return;
    applyVisitorPersonalization();
    portal.classList.remove("is-hidden");
    portal.setAttribute("aria-hidden", "false");
    document.body.classList.add("portal-locked");
    portalField.start();
    window.setTimeout(() => $("portalName")?.focus({ preventScroll: true }), 120);
  }

  function closePortal() {
    if (!portal) return;
    portal.classList.add("is-hidden");
    portal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("portal-locked");
    safeWriteStorage(window.sessionStorage, SESSION_ENTERED_KEY, "1");
    window.setTimeout(() => portalField.stop(), 950);
  }

  function updatePortalButtonLabel() {
    if (!portalSubmitLabel || !portalMessage) return;
    const hasMessage = portalMessage.value.trim().length > 0;
    portalSubmitLabel.textContent = hasMessage ? "Gửi lưu bút & Bước vào" : "Mở cánh cửa kỷ niệm";
  }

  portalMessage?.addEventListener("input", updatePortalButtonLabel);
  updatePortalButtonLabel();

  portalSkipBtn?.addEventListener("click", () => {
    const draftName = String($("portalName")?.value || "").trim().slice(0, 60);
    const draftClass = String($("portalClass")?.value || "").trim().slice(0, 30);
    const draftAttendance = String($("portalAttendance")?.value || "Chưa xác nhận");
    if (draftName) {
      visitor = { name: draftName, className: draftClass, attendance: draftAttendance };
      saveVisitor(visitor);
      applyVisitorPersonalization();
    }
    closePortal();
  });

  // Decide initial portal state
  const enteredThisSession = safeReadStorage(window.sessionStorage, SESSION_ENTERED_KEY) === "1";
  applyVisitorPersonalization();
  if (!enteredThisSession) {
    document.body.classList.add("portal-locked");
    portal?.setAttribute("aria-hidden", "false");
    portalField.start();
  } else if (portal) {
    portal.classList.add("is-hidden");
    portal.setAttribute("aria-hidden", "true");
  }

  // -------------------------------------------------------------------------
  // Guestbook Backend (Google Sheets GET / POST)
  // -------------------------------------------------------------------------
  const guestbookEndpoint = String(config.guestbookEndpoint || "").trim();
  const drawer = $("guestbookDrawer");
  const drawerBackdrop = $("drawerBackdrop");
  const drawerClose = $("drawerClose");
  const openGuestbookBtn = $("openGuestbookBtn");
  const finaleGuestbookBtn = $("finaleGuestbookBtn");
  const portalOpenNotes = $("portalOpenNotes");
  const replayPortalBtn = $("replayPortalBtn");
  const editVisitorBtn = $("editVisitorBtn");
  const tabNotes = $("tabNotes");
  const tabWrite = $("tabWrite");
  const panelNotes = $("panelNotes");
  const panelWrite = $("panelWrite");
  const notesWall = $("notesWall");
  const guestCount = $("guestCount");
  const navNoteBadge = $("navNoteBadge");
  const portalNoteCount = $("portalNoteCount");
  const refreshNotesBtn = $("refreshNotesBtn");
  const drawerForm = $("drawerForm");
  const drawerStatus = $("drawerStatus");
  const drawerSubmitBtn = $("drawerSubmitBtn");
  let notesData = [];
  let lastFocusedBeforeDrawer = null;

  function renderNotes(items) {
    notesData = Array.isArray(items) ? items : [];
    const total = String(notesData.length);
    if (guestCount) guestCount.textContent = `${total} LỜI NHẮN`;
    if (navNoteBadge) navNoteBadge.textContent = total;
    if (portalNoteCount) portalNoteCount.textContent = total;
    if (!notesWall) return;

    notesWall.innerHTML = "";
    if (!notesData.length) {
      const empty = document.createElement("div");
      empty.className = "notes-empty";
      empty.textContent = "Những lời nhắn đầu tiên đang chờ bạn gửi đến K60.";
      notesWall.append(empty);
      return;
    }

    notesData.slice().reverse().forEach(entry => {
      const card = document.createElement("article");
      card.className = "note-card";

      const head = document.createElement("div");
      head.className = "note-card-head";

      const name = document.createElement("strong");
      name.textContent = entry.name || "Một người bạn K60";

      const meta = document.createElement("div");
      meta.className = "note-card-meta";
      const cls = document.createElement("span");
      cls.textContent = entry.className || "K60 FRIEND";
      meta.append(cls);
      if (entry.timestamp) {
        const timeEl = document.createElement("span");
        timeEl.textContent = formatDateVi(entry.timestamp);
        meta.append(timeEl);
      }

      head.append(name, meta);

      const attendance = document.createElement("span");
      attendance.className = "attendance-pill";
      attendance.textContent = entry.attendance || "Chưa xác nhận";

      const message = document.createElement("p");
      message.textContent = entry.message || "";

      card.append(head, attendance, message);
      notesWall.append(card);
    });
  }

  async function loadNotes(showSpinner = false) {
    if (!guestbookEndpoint) return;
    if (showSpinner && refreshNotesBtn) {
      refreshNotesBtn.disabled = true;
      refreshNotesBtn.classList.add("is-spinning");
    }
    try {
      const response = await fetch(guestbookEndpoint, { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load guestbook");
      const result = await response.json();
      if (Array.isArray(result)) {
        renderNotes(result);
      }
    } catch {
      if (notesWall && !notesData.length) {
        notesWall.innerHTML = "";
        const err = document.createElement("div");
        err.className = "notes-empty";
        err.textContent = "Chưa tải được lưu bút từ Google Sheets. Vui lòng thử lại sau.";
        notesWall.append(err);
      }
    } finally {
      if (refreshNotesBtn) {
        refreshNotesBtn.disabled = false;
        refreshNotesBtn.classList.remove("is-spinning");
      }
    }
  }

  async function submitGuestbookEntry(formDataObj) {
    if (!guestbookEndpoint) {
      return { ok: false, error: "Lưu bút chưa được kết nối với Google Apps Script." };
    }
    const response = await fetch(guestbookEndpoint, {
      method: "POST",
      body: new URLSearchParams(formDataObj)
    });
    if (!response.ok) throw new Error("Không thể kết nối máy chủ lưu bút.");
    const result = await response.json();
    if (!result || result.ok !== true) {
      throw new Error((result && result.error) || "Lời nhắn chưa được chấp nhận.");
    }
    return result;
  }

  function mapGuestbookError(message) {
    const raw = String(message || "");
    if (/wait before sending/i.test(raw)) {
      return "Bạn gửi hơi nhanh rồi, vui lòng đợi khoảng 1 phút rồi thử lại nhé.";
    }
    if (/missing fields/i.test(raw)) {
      return "Vui lòng nhập đầy đủ tên và lời nhắn trước khi gửi.";
    }
    return raw || "Chưa gửi được lời nhắn. Vui lòng thử lại sau.";
  }

  // Opening Portal Submit
  portalForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(portalForm).entries());
    const name = String(raw.name || "").trim().slice(0, 60);
    const className = String(raw.className || "").trim().slice(0, 30);
    const attendance = String(raw.attendance || "Chưa xác nhận");
    const message = String(raw.message || "").trim().slice(0, 500);
    const website = String(raw.website || "").trim();

    if (!name) {
      setStatus(portalStatus, "Hãy nhập tên của bạn để mở tấm thư mời dành riêng cho bạn nhé.", "error");
      $("portalName")?.focus();
      return;
    }

    visitor = { name, className, attendance };
    saveVisitor(visitor);
    applyVisitorPersonalization();

    // No message written: unlock smoothly with personalized invitation
    if (!message) {
      setStatus(portalStatus, `Chào mừng ${name}! Đang mở cánh cửa kỷ niệm…`, "success");
      window.setTimeout(closePortal, 260);
      return;
    }

    // Honeypot triggered: mimic quiet close without posting
    if (website) {
      closePortal();
      return;
    }

    portalSubmitBtn.disabled = true;
    portalSubmitLabel.textContent = "Đang gửi lưu bút...";
    setStatus(portalStatus, "Đang gửi lời nhắn của bạn đến lưu bút K60…");

    try {
      await submitGuestbookEntry({ name, className, attendance, message, website });
      if (portalMessage) portalMessage.value = "";
      updatePortalButtonLabel();
      setStatus(
        portalStatus,
        "Đã nhận lời nhắn! Sau khi chủ website duyệt, lời nhắn sẽ hiển thị công khai trên lưu bút K60.",
        "success"
      );
      window.setTimeout(closePortal, 1050);
    } catch (error) {
      setStatus(portalStatus, mapGuestbookError(error.message), "error");
    } finally {
      portalSubmitBtn.disabled = false;
      updatePortalButtonLabel();
    }
  });

  // Drawer Submit (Write another note anytime)
  drawerForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(drawerForm).entries());
    const name = String(raw.name || "").trim().slice(0, 60);
    const className = String(raw.className || "").trim().slice(0, 30);
    const attendance = String(raw.attendance || "Chưa xác nhận");
    const message = String(raw.message || "").trim().slice(0, 500);
    const website = String(raw.website || "").trim();

    if (!name || !message) {
      setStatus(drawerStatus, "Vui lòng nhập đầy đủ tên và lời nhắn.", "error");
      return;
    }
    if (website) return;

    visitor = { name, className, attendance };
    saveVisitor(visitor);
    applyVisitorPersonalization();

    drawerSubmitBtn.disabled = true;
    drawerSubmitBtn.textContent = "Đang gửi...";
    setStatus(drawerStatus, "Đang gửi lời nhắn…");

    try {
      await submitGuestbookEntry({ name, className, attendance, message, website });
      if ($("drawerMessage")) $("drawerMessage").value = "";
      setStatus(
        drawerStatus,
        "Đã nhận lời nhắn! Sau khi được chủ website duyệt, lời nhắn sẽ xuất hiện công khai tại mục Lời nhắn công khai.",
        "success"
      );
    } catch (error) {
      setStatus(drawerStatus, mapGuestbookError(error.message), "error");
    } finally {
      drawerSubmitBtn.disabled = false;
      drawerSubmitBtn.innerHTML = 'Gửi lời nhắn <span aria-hidden="true">↗</span>';
    }
  });

  // Drawer controls
  function switchDrawerTab(tab) {
    const showNotes = tab === "notes";
    tabNotes?.classList.toggle("is-active", showNotes);
    tabNotes?.setAttribute("aria-selected", String(showNotes));
    tabWrite?.classList.toggle("is-active", !showNotes);
    tabWrite?.setAttribute("aria-selected", String(!showNotes));
    if (panelNotes) panelNotes.hidden = !showNotes;
    if (panelWrite) panelWrite.hidden = showNotes;
  }

  function openDrawer(initialTab = "notes") {
    if (!drawer) return;
    lastFocusedBeforeDrawer = document.activeElement;
    applyVisitorPersonalization();
    switchDrawerTab(initialTab);
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    drawerBackdrop?.classList.add("is-open");
    drawerBackdrop?.setAttribute("aria-hidden", "false");
    openGuestbookBtn?.setAttribute("aria-expanded", "true");
    document.body.classList.add("modal-open");
    window.setTimeout(() => drawerClose?.focus({ preventScroll: true }), 100);
  }

  function closeDrawer() {
    if (!drawer) return;
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    drawerBackdrop?.classList.remove("is-open");
    drawerBackdrop?.setAttribute("aria-hidden", "true");
    openGuestbookBtn?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("modal-open");
    if (lastFocusedBeforeDrawer && typeof lastFocusedBeforeDrawer.focus === "function") {
      lastFocusedBeforeDrawer.focus({ preventScroll: true });
    }
  }

  openGuestbookBtn?.addEventListener("click", () => openDrawer("notes"));
  finaleGuestbookBtn?.addEventListener("click", () => openDrawer("write"));
  portalOpenNotes?.addEventListener("click", () => openDrawer("notes"));
  drawerClose?.addEventListener("click", closeDrawer);
  drawerBackdrop?.addEventListener("click", closeDrawer);
  tabNotes?.addEventListener("click", () => switchDrawerTab("notes"));
  tabWrite?.addEventListener("click", () => switchDrawerTab("write"));
  refreshNotesBtn?.addEventListener("click", () => loadNotes(true));
  replayPortalBtn?.addEventListener("click", () => {
    closeDrawer();
    openPortal();
  });
  editVisitorBtn?.addEventListener("click", () => openPortal());

  loadNotes(false);

  // -------------------------------------------------------------------------
  // Gallery & Google Drive Auto-Sync (JSONP)
  // -------------------------------------------------------------------------
  let photos = Array.isArray(window.K60_PHOTOS) ? window.K60_PHOTOS.slice() : [];
  let visiblePhotos = photos.slice();
  let currentIndex = 0;
  let driveSyncing = false;
  let lastFocusedBeforeLightbox = null;

  const gallery = $("gallery");
  const photoCount = $("photoCount");
  const syncStatus = $("gallerySyncStatus");
  const syncRefreshBtn = $("syncRefreshBtn");
  const lightbox = $("lightbox");
  const lightboxImg = $("lightboxImage");
  const lightboxFallback = $("lightboxFallback");
  const lightboxCounter = $("lightboxCounter");
  const lightboxCaption = $("lightboxCaption");
  const lightboxNote = $("lightboxNote");

  function renderGallery(filter = "all") {
    if (!gallery) return;
    visiblePhotos = photos.filter(photo => filter === "all" || photo.category === filter);
    gallery.innerHTML = "";

    if (!visiblePhotos.length) {
      const empty = document.createElement("div");
      empty.className = "gallery-empty";
      empty.textContent = "Chưa có bức ảnh nào trong danh mục này. Những khoảnh khắc mới sẽ sớm xuất hiện.";
      gallery.append(empty);
    } else {
      visiblePhotos.forEach((photo, index) => {
        const card = document.createElement("button");
        card.className = "photo-card";
        card.type = "button";
        card.style.animationDelay = `${Math.min(index * 45, 360)}ms`;
        card.setAttribute("aria-label", `Mở ảnh: ${photo.title || "Kỷ niệm K60"}`);

        const image = document.createElement("img");
        image.src = assetUrl(photo);
        image.alt = photo.title || "Kỷ niệm K60";
        image.loading = "lazy";
        image.decoding = "async";
        image.onerror = () => {
          image.remove();
          const placeholder = document.createElement("div");
          placeholder.className = "gallery-placeholder";
          placeholder.textContent = "K60 · MEMORY";
          card.prepend(placeholder);
        };

        const overlay = document.createElement("span");
        overlay.className = "photo-overlay";
        const text = document.createElement("span");
        const title = document.createElement("strong");
        title.textContent = photo.title || "Một kỷ niệm";
        const note = document.createElement("small");
        note.textContent = photo.note || "K60 MEMORIES";
        text.append(title, note);

        const expand = document.createElement("span");
        expand.className = "photo-expand";
        expand.setAttribute("aria-hidden", "true");
        expand.textContent = "↗";

        overlay.append(text, expand);
        card.append(image, overlay);
        card.addEventListener("click", () => openLightbox(index, card));
        gallery.append(card);
      });
    }

    if (photoCount) {
      photoCount.textContent = `${visiblePhotos.length} KHOẢNH KHẮC`;
    }
  }

  function loadDrivePhotos() {
    const endpoint = String(config.drivePhotoEndpoint || "").trim();
    if (!endpoint) {
      if (syncStatus) syncStatus.textContent = "ALBUM DEMO · CHƯA KẾT NỐI GOOGLE DRIVE";
      return;
    }
    if (driveSyncing) return;
    driveSyncing = true;
    if (syncRefreshBtn) {
      syncRefreshBtn.disabled = true;
      syncRefreshBtn.classList.add("is-spinning");
    }
    if (syncStatus) syncStatus.textContent = "ĐANG ĐỒNG BỘ GOOGLE DRIVE…";

    const callbackName = "K60DriveCallback";
    const script = document.createElement("script");
    const separator = endpoint.includes("?") ? "&" : "?";
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      driveSyncing = false;
      if (syncRefreshBtn) {
        syncRefreshBtn.disabled = false;
        syncRefreshBtn.classList.remove("is-spinning");
      }
      delete window[callbackName];
      script.remove();
    };

    const timeout = window.setTimeout(() => {
      finish();
      if (syncStatus) syncStatus.textContent = "CHƯA ĐỒNG BỘ ĐƯỢC · ĐANG HIỂN THỊ DỮ LIỆU DỰ PHÒNG";
    }, 20000);

    window[callbackName] = payload => {
      if (finished) return;
      window.clearTimeout(timeout);
      if (!payload || payload.ok !== true || !Array.isArray(payload.photos)) {
        finish();
        if (syncStatus) syncStatus.textContent = "LỖI DỮ LIỆU GOOGLE DRIVE · ĐANG HIỂN THỊ DỮ LIỆU DỰ PHÒNG";
        return;
      }
      const activeFilter = document.querySelector(".filter.active")?.dataset.filter || "all";
      if (payload.photos.length > 0) {
        photos = payload.photos;
        renderGallery(activeFilter);
        if (syncStatus) syncStatus.textContent = `ĐÃ ĐỒNG BỘ ${photos.length} ẢNH TỪ GOOGLE DRIVE`;
      } else {
        // Keep demo placeholders visible if Drive folders are currently empty
        if (syncStatus) syncStatus.textContent = "GOOGLE DRIVE ĐÃ KẾT NỐI · HIỆN CHƯA CÓ ẢNH (HIỂN THỊ MẪU)";
      }
      finish();
    };

    script.onerror = () => {
      window.clearTimeout(timeout);
      finish();
      if (syncStatus) syncStatus.textContent = "KHÔNG KẾT NỐI ĐƯỢC GOOGLE DRIVE · ĐANG HIỂN THỊ DỮ LIỆU DỰ PHÒNG";
    };

    script.src = `${endpoint}${separator}action=photos&callback=${callbackName}&_=${Date.now()}`;
    document.head.appendChild(script);
  }

  renderGallery("all");
  loadDrivePhotos();

  syncRefreshBtn?.addEventListener("click", loadDrivePhotos);

  document.querySelectorAll(".filter").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".filter").forEach(item => {
        item.classList.remove("active");
        item.setAttribute("aria-pressed", "false");
      });
      button.classList.add("active");
      button.setAttribute("aria-pressed", "true");
      renderGallery(button.dataset.filter || "all");
    });
  });

  // -------------------------------------------------------------------------
  // Fullscreen Lightbox (Fade Transition, Focus Trap, Swipe Support)
  // -------------------------------------------------------------------------
  function showLightboxPhoto(index) {
    if (!visiblePhotos.length || !lightboxImg) return;
    currentIndex = (index + visiblePhotos.length) % visiblePhotos.length;
    const photo = visiblePhotos[currentIndex];
    const url = assetUrl(photo);

    if (lightboxFallback) lightboxFallback.hidden = true;
    lightboxImg.hidden = false;
    lightboxImg.classList.add("is-loading");
    lightboxImg.alt = photo.title || "K60 memory";
    if (lightboxCounter) {
      lightboxCounter.textContent = `${String(currentIndex + 1).padStart(2, "0")} / ${String(visiblePhotos.length).padStart(2, "0")}`;
    }
    if (lightboxCaption) lightboxCaption.textContent = photo.title || "Một kỷ niệm K60";
    if (lightboxNote) lightboxNote.textContent = photo.note || "K60 MEMORIES";

    lightboxImg.onload = () => lightboxImg.classList.remove("is-loading");
    lightboxImg.onerror = () => {
      lightboxImg.hidden = true;
      lightboxImg.classList.remove("is-loading");
      if (lightboxFallback) lightboxFallback.hidden = false;
    };
    lightboxImg.src = url;
  }

  function openLightbox(index, triggerEl = null) {
    if (!lightbox) return;
    lastFocusedBeforeLightbox = triggerEl || document.activeElement;
    showLightboxPhoto(index);
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    window.setTimeout(() => $("lightboxClose")?.focus({ preventScroll: true }), 80);
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    if (lightboxImg) {
      lightboxImg.removeAttribute("src");
      lightboxImg.classList.remove("is-loading");
    }
    if (lastFocusedBeforeLightbox && typeof lastFocusedBeforeLightbox.focus === "function") {
      lastFocusedBeforeLightbox.focus({ preventScroll: true });
    }
  }

  $("lightboxClose")?.addEventListener("click", closeLightbox);
  $("lightboxPrev")?.addEventListener("click", () => showLightboxPhoto(currentIndex - 1));
  $("lightboxNext")?.addEventListener("click", () => showLightboxPhoto(currentIndex + 1));
  lightbox?.addEventListener("click", event => {
    if (event.target === lightbox) closeLightbox();
  });

  // Mobile touch swipe inside lightbox
  let touchStartX = 0;
  lightbox?.addEventListener("touchstart", event => {
    touchStartX = event.changedTouches[0]?.clientX || 0;
  }, { passive: true });
  lightbox?.addEventListener("touchend", event => {
    const dx = (event.changedTouches[0]?.clientX || 0) - touchStartX;
    if (Math.abs(dx) > 50) {
      showLightboxPhoto(dx > 0 ? currentIndex - 1 : currentIndex + 1);
    }
  }, { passive: true });

  // Global keyboard shortcuts (Lightbox, Drawer, Mobile Nav)
  const nav = $("mainNav");
  const menuToggle = $("menuToggle");

  document.addEventListener("keydown", event => {
    if (lightbox?.classList.contains("is-open")) {
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowLeft") showLightboxPhoto(currentIndex - 1);
      if (event.key === "ArrowRight") showLightboxPhoto(currentIndex + 1);
      if (event.key === "Tab") {
        const focusables = lightbox.querySelectorAll("button:not([disabled])");
        if (focusables.length) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }
      return;
    }

    if (event.key === "Escape") {
      if (drawer?.classList.contains("is-open")) {
        closeDrawer();
      } else if (nav?.classList.contains("open")) {
        nav.classList.remove("open");
        menuToggle?.setAttribute("aria-expanded", "false");
      }
    }
  });

  // -------------------------------------------------------------------------
  // Chronological Memory Timeline
  // -------------------------------------------------------------------------
  const timeline = $("timeline");
  const memories = (Array.isArray(window.K60_MEMORIES) ? window.K60_MEMORIES : [])
    .slice()
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));

  if (timeline) {
    timeline.innerHTML = "";
    memories.forEach(memory => {
      const item = document.createElement("article");
      item.className = "timeline-item reveal";

      const year = document.createElement("div");
      year.className = "timeline-year-badge";
      year.textContent = memory.year || String(memory.date || "").slice(0, 4);

      const node = document.createElement("div");
      node.className = "timeline-node";
      node.setAttribute("aria-hidden", "true");
      const dot = document.createElement("div");
      dot.className = "timeline-dot";
      node.append(dot);

      const card = document.createElement("div");
      card.className = "timeline-card";

      if (memory.src || memory.driveId || memory.imageUrl) {
        const imgWrap = document.createElement("div");
        imgWrap.className = "timeline-image-wrap";
        const image = document.createElement("img");
        image.className = "timeline-image";
        image.src = assetUrl(memory);
        image.alt = memory.title || "Cột mốc K60";
        image.loading = "lazy";
        image.decoding = "async";
        image.onerror = () => imgWrap.remove();
        imgWrap.append(image);
        card.append(imgWrap);
      }

      const content = document.createElement("div");
      content.className = "timeline-content";

      const label = document.createElement("p");
      label.className = "timeline-label";
      label.textContent = `${memory.category || "A MEMORY"} · ${formatDateVi(memory.date)}`;

      const title = document.createElement("h3");
      title.textContent = memory.title || "Một cột mốc";

      const story = document.createElement("p");
      story.className = "timeline-story";
      story.textContent = memory.story || "";

      content.append(label, title, story);
      card.append(content);
      item.append(card, node, year);
      timeline.append(item);
    });
  }

  // -------------------------------------------------------------------------
  // Countdown Timer (with Post-Event State)
  // -------------------------------------------------------------------------
  const targetTime = new Date(config.eventDate || "2027-01-31T08:00:00+07:00").getTime();
  const countdownNote = $("countdownNote");

  function updateCountdown() {
    const rawDiff = targetTime - Date.now();
    let diff = Math.max(0, rawDiff);
    const days = Math.floor(diff / 86400000); diff %= 86400000;
    const hours = Math.floor(diff / 3600000); diff %= 3600000;
    const minutes = Math.floor(diff / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);

    if ($("days")) $("days").textContent = String(days).padStart(3, "0");
    if ($("hours")) $("hours").textContent = String(hours).padStart(2, "0");
    if ($("minutes")) $("minutes").textContent = String(minutes).padStart(2, "0");
    if ($("seconds")) $("seconds").textContent = String(seconds).padStart(2, "0");

    if (countdownNote) {
      if (rawDiff <= 0) {
        countdownNote.textContent = "✦ Ngày hội ngộ K60A1 đã đến — cảm ơn bạn vì đã là một phần của thanh xuân này.";
        countdownNote.classList.add("is-visible");
      } else {
        countdownNote.classList.remove("is-visible");
      }
    }
  }
  updateCountdown();
  window.setInterval(updateCountdown, 1000);

  // -------------------------------------------------------------------------
  // Responsive Navigation, Scroll State & Active Section Spy
  // -------------------------------------------------------------------------
  const topbar = $("topbar");
  const navLinks = Array.from(document.querySelectorAll(".main-nav a"));

  menuToggle?.addEventListener("click", () => {
    const open = nav?.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(Boolean(open)));
  });

  navLinks.forEach(link => {
    link.addEventListener("click", () => {
      nav?.classList.remove("open");
      menuToggle?.setAttribute("aria-expanded", "false");
    });
  });

  document.addEventListener("click", event => {
    if (nav?.classList.contains("open") && !nav.contains(event.target) && !menuToggle?.contains(event.target)) {
      nav.classList.remove("open");
      menuToggle?.setAttribute("aria-expanded", "false");
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 820 && nav?.classList.contains("open")) {
      nav.classList.remove("open");
      menuToggle?.setAttribute("aria-expanded", "false");
    }
  });

  window.addEventListener("scroll", () => {
    topbar?.classList.toggle("is-scrolled", window.scrollY > 24);
  }, { passive: true });

  // Active nav highlighting
  const trackedSections = ["home", "invitation", "memories", "journey"]
    .map(id => $(id))
    .filter(Boolean);

  if ("IntersectionObserver" in window && trackedSections.length) {
    const navObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const activeId = entry.target.id;
          navLinks.forEach(link => {
            link.classList.toggle("is-active", link.getAttribute("href") === `#${activeId}`);
          });
        }
      });
    }, { rootMargin: "-40% 0px -48% 0px", threshold: 0 });
    trackedSections.forEach(sec => navObserver.observe(sec));
  }

  // Scroll Reveal Observer
  const revealEls = document.querySelectorAll(".reveal");
  if (!REDUCED_MOTION && "IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -60px 0px", threshold: 0.08 });
    revealEls.forEach(el => revealObserver.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add("is-visible"));
  }
})();
