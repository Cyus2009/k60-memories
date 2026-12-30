(() => {
  const config = window.K60_CONFIG || {};
  let photos = (window.K60_PHOTOS || []).slice();
  const memories = (window.K60_MEMORIES || []).slice().sort((a, b) => a.date.localeCompare(b.date));
  const driveUrl = id => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1600`;
  const assetUrl = item => item.imageUrl || (item.driveId ? driveUrl(item.driveId) : (item.src || ""));
  const gallery = document.getElementById("gallery");
  const lightbox = document.getElementById("lightbox");
  let visiblePhotos = photos.slice();
  let currentIndex = 0;

  // Gallery
  function renderGallery(filter = "all") {
    visiblePhotos = photos.filter(photo => filter === "all" || photo.category === filter);
    gallery.innerHTML = "";
    if (!visiblePhotos.length) {
      const empty = document.createElement("div");
      empty.className = "gallery-empty";
      empty.textContent = "Album đang chờ những bức ảnh đầu tiên từ K60.";
      gallery.append(empty);
    }
    visiblePhotos.forEach((photo, index) => {
      const card = document.createElement("button");
      card.className = "photo-card"; card.type = "button";
      card.setAttribute("aria-label", `Mở ảnh: ${photo.title}`);
      const image = document.createElement("img");
      image.src = assetUrl(photo); image.alt = photo.title || "Kỷ niệm K60"; image.loading = "lazy";
      image.onerror = () => {
        image.remove();
        const placeholder = document.createElement("div");
        placeholder.className = "gallery-placeholder"; placeholder.textContent = "K60 · MEMORY";
        card.prepend(placeholder);
      };
      const overlay = document.createElement("span"); overlay.className = "photo-overlay";
      const text = document.createElement("span");
      const title = document.createElement("strong"); title.textContent = photo.title || "Một kỷ niệm";
      const note = document.createElement("small"); note.textContent = photo.note || "K60 MEMORIES";
      text.append(title, note); overlay.append(text); card.append(image, overlay);
      card.addEventListener("click", () => openLightbox(index)); gallery.append(card);
    });
    document.getElementById("photoCount").textContent = `${visiblePhotos.length} KHOẢNH KHẮC`;
  }
  function openLightbox(index) {
    currentIndex = index; const photo = visiblePhotos[currentIndex];
    document.getElementById("lightboxImage").src = assetUrl(photo);
    document.getElementById("lightboxImage").alt = photo.title || "K60 memory";
    document.getElementById("lightboxCaption").textContent = photo.title || "";
    lightbox.classList.add("open"); lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  function closeLightbox() {
    lightbox.classList.remove("open"); lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }
  function moveLightbox(step) {
    if (!visiblePhotos.length) return;
    currentIndex = (currentIndex + step + visiblePhotos.length) % visiblePhotos.length;
    openLightbox(currentIndex);
  }
  renderGallery();

  // Google Drive auto-sync: lấy danh sách ảnh mỗi khi trang được tải lại (JSONP).
  function loadDrivePhotos() {
    const endpoint = (config.drivePhotoEndpoint || "").trim();
    const syncStatus = document.getElementById("gallerySyncStatus");
    if (!endpoint) {
      if (syncStatus) syncStatus.textContent = "ALBUM DEMO · CHƯA KẾT NỐI GOOGLE DRIVE";
      return;
    }
    if (syncStatus) syncStatus.textContent = "ĐANG ĐỒNG BỘ GOOGLE DRIVE…";

    const callbackName = "K60DriveCallback";
    const script = document.createElement("script");
    const separator = endpoint.includes("?") ? "&" : "?";
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      delete window[callbackName];
      script.remove();
    };

    const timeout = window.setTimeout(() => {
      finish();
      if (syncStatus) syncStatus.textContent = "CHƯA ĐỒNG BỘ ĐƯỢC · VUI LÒNG TẢI LẠI TRANG";
    }, 20000);

    window[callbackName] = payload => {
      if (finished) return;
      window.clearTimeout(timeout);
      if (!payload || payload.ok !== true || !Array.isArray(payload.photos)) {
        finish();
        if (syncStatus) syncStatus.textContent = "LỖI DỮ LIỆU GOOGLE DRIVE";
        return;
      }
      photos = payload.photos;
      renderGallery(document.querySelector(".filter.active")?.dataset.filter || "all");
      if (syncStatus) syncStatus.textContent = `ĐÃ ĐỒNG BỘ ${photos.length} ẢNH TỪ GOOGLE DRIVE`;
      finish();
    };

    script.onerror = () => {
      window.clearTimeout(timeout);
      finish();
      if (syncStatus) syncStatus.textContent = "KHÔNG KẾT NỐI ĐƯỢC GOOGLE DRIVE";
    };
    script.src = `${endpoint}${separator}action=photos&callback=${callbackName}&_=${Date.now()}`;
    document.head.appendChild(script);
  }
  loadDrivePhotos();

  document.querySelectorAll(".filter").forEach(button => button.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach(item => item.classList.remove("active"));
    button.classList.add("active"); renderGallery(button.dataset.filter);
  }));
  document.getElementById("lightboxClose").addEventListener("click", closeLightbox);
  document.getElementById("lightboxPrev").addEventListener("click", () => moveLightbox(-1));
  document.getElementById("lightboxNext").addEventListener("click", () => moveLightbox(1));
  lightbox.addEventListener("click", event => { if (event.target === lightbox) closeLightbox(); });
  document.addEventListener("keydown", event => {
    if (!lightbox.classList.contains("open")) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft") moveLightbox(-1);
    if (event.key === "ArrowRight") moveLightbox(1);
  });

  // Memory timeline
  const timeline = document.getElementById("timeline");
  const formatDate = value => {
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit", month: "2-digit", year: "numeric"
    }).format(date);
  };
  if (timeline) {
    timeline.innerHTML = "";
    memories.forEach(memory => {
      const item = document.createElement("article"); item.className = "timeline-item";
      const year = document.createElement("span"); year.className = "timeline-year"; year.textContent = memory.year || memory.date.slice(0, 4);
      const dot = document.createElement("div"); dot.className = "timeline-dot";
      const card = document.createElement("div"); card.className = "timeline-card timeline-memory-card";
      const label = document.createElement("p"); label.className = "timeline-label";
      label.textContent = `${memory.category || "A MEMORY"} · ${formatDate(memory.date)}`;
      const title = document.createElement("h3"); title.textContent = memory.title || "Một cột mốc";
      const story = document.createElement("p"); story.textContent = memory.story || "";
      card.append(label, title, story);
      if (memory.src || memory.driveId) {
        const image = document.createElement("img"); image.className = "timeline-image";
        image.src = assetUrl(memory); image.alt = memory.title || "Memory"; image.loading = "lazy";
        image.onerror = () => image.remove(); card.append(image);
      }
      item.append(year, dot, card); timeline.append(item);
    });
  }

  // Countdown
  function updateCountdown() {
    const target = new Date(config.eventDate || "2027-01-31T08:00:00+07:00").getTime();
    let diff = Math.max(0, target - Date.now());
    const days = Math.floor(diff / 86400000); diff %= 86400000;
    const hours = Math.floor(diff / 3600000); diff %= 3600000;
    const minutes = Math.floor(diff / 60000); const seconds = Math.floor((diff % 60000) / 1000);
    document.getElementById("days").textContent = String(days).padStart(3, "0");
    document.getElementById("hours").textContent = String(hours).padStart(2, "0");
    document.getElementById("minutes").textContent = String(minutes).padStart(2, "0");
    document.getElementById("seconds").textContent = String(seconds).padStart(2, "0");
  }
  updateCountdown(); setInterval(updateCountdown, 1000);

  // Responsive navigation
  const menuToggle = document.getElementById("menuToggle");
  const nav = document.getElementById("mainNav");
  menuToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open"); menuToggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("open"); menuToggle.setAttribute("aria-expanded", "false");
  }));

  // Public guestbook
  const guestForm = document.getElementById("guestForm");
  const status = document.getElementById("formStatus");
  const notesWall = document.getElementById("notesWall");
  const guestCount = document.getElementById("guestCount");
  const guestbookEndpoint = (config.guestbookEndpoint || "").trim();
  let notesData = [];
  function renderNotes(items) {
    notesData = Array.isArray(items) ? items : [];
    notesWall.innerHTML = "";
    guestCount.textContent = `${notesData.length} LỜI NHẮN`;
    if (!notesData.length) {
      const empty = document.createElement("div"); empty.className = "notes-empty";
      empty.textContent = "Những lời nhắn đầu tiên đang chờ bạn."; notesWall.append(empty); return;
    }
    notesData.slice().reverse().forEach(entry => {
      const card = document.createElement("article"); card.className = "note-card";
      const head = document.createElement("div"); head.className = "note-card-head";
      const name = document.createElement("strong"); name.textContent = entry.name || "Một người bạn K60";
      const cls = document.createElement("small"); cls.textContent = entry.className || "K60 FRIEND";
      head.append(name, cls);
      const attendance = document.createElement("span"); attendance.className = "attendance-pill";
      attendance.textContent = entry.attendance || "Chưa xác nhận";
      const message = document.createElement("p"); message.textContent = entry.message || "";
      card.append(head, attendance, message); notesWall.append(card);
    });
  }
  async function loadNotes() {
    if (!guestbookEndpoint) return;
    try {
      const response = await fetch(guestbookEndpoint, { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load guestbook");
      const result = await response.json();
      renderNotes(result);
    } catch (error) {
      status.textContent = "Chưa tải được lưu bút. Vui lòng tải lại trang sau.";
    }
  }
  guestForm.addEventListener("submit", async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(guestForm).entries());
    if (data.website) return; // honeypot field: bot submissions are ignored
    data.name = String(data.name || "").trim();
    data.className = String(data.className || "").trim();
    data.message = String(data.message || "").trim();
    if (!data.name || !data.message) return;
    if (!guestbookEndpoint) {
      status.textContent = "Lưu bút chưa được kết nối. Chủ website cần cấu hình Google Apps Script trong js/config.js.";
      return;
    }
    const submit = guestForm.querySelector('button[type="submit"]');
    submit.disabled = true; submit.textContent = "Đang gửi...";
    try {
      const response = await fetch(guestbookEndpoint, { method: "POST", body: new URLSearchParams(data) });
      if (!response.ok) throw new Error("Submit failed");
      const result = await response.json();
      if (!result.ok) throw new Error(result.error || "Submit rejected");
      guestForm.reset();
      status.textContent = "Đã nhận lời nhắn. Sau khi được chủ website duyệt, lời nhắn sẽ xuất hiện trên lưu bút K60.";
      status.style.color = "#b9d9c0";
      await loadNotes();
    } catch (error) {
      status.textContent = "Chưa gửi được lời nhắn. Hãy thử lại sau.";
      status.style.color = "#e5a7a7";
    } finally {
      submit.disabled = false; submit.innerHTML = 'Gửi lời nhắn <span>↗</span>';
    }
  });
  loadNotes();
})();
