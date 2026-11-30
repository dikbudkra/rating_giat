/**
 * RATING GIAT - LOGIKA DASHBOARD MARSHAL (ADMIN)
 */

let marshalPassword = sessionStorage.getItem("marshal_token") || "";
let currentDashboardData = null;
let latestAiSummary = "";

/**
 * Pengaturan Auto-Logout & Logout Manual (30 Menit Tidak Aktif)
 */
const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 Menit
let idleLogoutTimer = null;

function handleMarshalLogout(isAuto = false) {
  if (idleLogoutTimer) clearTimeout(idleLogoutTimer);
  sessionStorage.removeItem("marshal_token");
  marshalPassword = "";

  if (isAuto) {
    alert("Sesi Anda telah berakhir karena tidak ada aktivitas selama 30 menit. Anda akan dialihkan ke halaman utama.");
  } else {
    showToast("Anda telah keluar dari Panel Marshal.", "info", "Logout Sukses");
  }

  setTimeout(() => {
    window.location.href = "../";
  }, isAuto ? 100 : 400);
}
window.handleMarshalLogout = handleMarshalLogout;

function resetIdleTimer() {
  if (!marshalPassword) return;
  if (idleLogoutTimer) clearTimeout(idleLogoutTimer);
  idleLogoutTimer = setTimeout(() => {
    handleMarshalLogout(true);
  }, IDLE_TIMEOUT_MS);
}

function startIdleAutoLogout() {
  resetIdleTimer();
  const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"];
  let throttled = false;
  events.forEach(evt => {
    window.addEventListener(evt, () => {
      if (!throttled) {
        throttled = true;
        resetIdleTimer();
        setTimeout(() => { throttled = false; }, 2000);
      }
    }, { passive: true });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initMarshal();
});

function initMarshal() {
  const splashScreen = document.getElementById("splash-screen");

  // Animasi Splash Screen Dinamis & Cepat
  setTimeout(() => {
    if (splashScreen) splashScreen.classList.add("fade-out");

    if (!marshalPassword) {
      showLoginModal();
    } else {
      startIdleAutoLogout();
      loadDashboardData();
    }
  }, 800);

  setupEventListeners();
  initMarshalTooltip();
}

/**
 * Custom Tooltip Modern & Cepat (~300ms) untuk Tabel Pratinjau Marshal
 */
function initMarshalTooltip() {
  if (document.getElementById("marshal-custom-tooltip")) return;

  const tooltip = document.createElement("div");
  tooltip.id = "marshal-custom-tooltip";
  tooltip.className = "fixed z-50 hidden max-w-md w-max bg-slate-900/95 text-slate-100 border border-slate-700/80 border-l-4 border-l-amber-400 rounded-xl shadow-2xl p-3.5 backdrop-blur-md pointer-events-none transition-all duration-150 opacity-0 scale-95";
  tooltip.innerHTML = `
    <div id="marshal-tooltip-title" class="text-[10px] font-black uppercase tracking-wider text-amber-400 border-b border-white/10 pb-1.5 mb-2 flex items-center gap-1.5"></div>
    <div id="marshal-tooltip-body" class="text-xs text-slate-100 leading-relaxed whitespace-pre-line"></div>
  `;
  document.body.appendChild(tooltip);

  const titleEl = tooltip.querySelector("#marshal-tooltip-title");
  const bodyEl = tooltip.querySelector("#marshal-tooltip-body");
  let showTimer = null;
  let activeTarget = null;

  const positionTooltip = (anchorEl) => {
    const rect = anchorEl.getBoundingClientRect();
    const pad = 12;
    const tipRect = tooltip.getBoundingClientRect();
    let left = rect.left;
    if (left + tipRect.width > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - tipRect.width - pad);
    }
    let top = rect.bottom + 8;
    if (top + tipRect.height > window.innerHeight - pad) {
      top = Math.max(pad, rect.top - tipRect.height - 8);
    }
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  };

  const hideTooltip = () => {
    clearTimeout(showTimer);
    activeTarget = null;
    tooltip.classList.remove("opacity-100", "scale-100");
    tooltip.classList.add("opacity-0", "scale-95");
    setTimeout(() => {
      if (!activeTarget) tooltip.classList.add("hidden");
    }, 150);
  };

  document.addEventListener("mouseover", (e) => {
    const cell = e.target.closest("[data-tooltip]");
    if (!cell || cell === activeTarget) return;
    const content = cell.getAttribute("data-tooltip") || "";
    if (!content || content === "-") return;

    clearTimeout(showTimer);
    activeTarget = cell;
    const title = cell.getAttribute("data-tooltip-title") || "Detail";

    showTimer = setTimeout(() => {
      if (activeTarget !== cell) return;
      titleEl.textContent = title;
      bodyEl.textContent = content;
      tooltip.classList.remove("hidden");
      positionTooltip(cell);
      requestAnimationFrame(() => {
        tooltip.classList.remove("opacity-0", "scale-95");
        tooltip.classList.add("opacity-100", "scale-100");
      });
    }, 300);
  });

  document.addEventListener("mouseout", (e) => {
    const cell = e.target.closest("[data-tooltip]");
    if (cell && cell === activeTarget && !cell.contains(e.relatedTarget)) {
      hideTooltip();
    }
  });

  window.addEventListener("scroll", hideTooltip, true);
  document.addEventListener("mousedown", hideTooltip);
}

/**
 * Autentikasi Modal
 */
function showLoginModal() {
  document.getElementById("modal-login").classList.remove("hidden");
  document.getElementById("input-login-password").focus();
}

function handleLoginSubmit() {
  const pwdInput = document.getElementById("input-login-password");
  const pwd = pwdInput.value.trim();
  const errorText = document.getElementById("login-error");
  const btn = document.getElementById("btn-login-submit");

  if (!pwd) {
    errorText.innerText = "Password tidak boleh kosong!";
    errorText.classList.remove("hidden");
    showToast("Password tidak boleh kosong!", "warning", "Perhatian");
    return;
  }

  // Tampilkan indikator proses
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span class="inline-block animate-spin mr-2">🔄</span> Memeriksa...`;
  }
  showLoader("Memverifikasi kata sandi Marshal...");

  // Verifikasi ke GAS via POST (keamanan sandi terlindungi dalam payload)
  fetch(CONFIG.GAS_WEB_APP_URL, {
    method: "POST",
    body: JSON.stringify({
      action: "checkLogin",
      password: pwd
    })
  })
    .then(res => res.json())
    .then(data => {
      hideLoader();
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<span>Masuk ke Panel</span><span>➔</span>`;
      }

      if (data.authenticated) {
        marshalPassword = pwd;
        sessionStorage.setItem("marshal_token", pwd);
        document.getElementById("modal-login").classList.add("hidden");
        errorText.classList.add("hidden");
        showToast("Login berhasil! Menyiapkan panel kendali...", "success", "Selamat Datang");
        startIdleAutoLogout();
        loadDashboardData();
      } else {
        errorText.innerText = "Password salah! Silakan coba lagi.";
        errorText.classList.remove("hidden");
        showToast("Kata sandi yang Anda masukkan salah.", "error", "Akses Ditolak");
      }
    })
    .catch(err => {
      console.error(err);
      hideLoader();
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<span>Masuk ke Panel</span><span>➔</span>`;
      }
      errorText.innerText = "Gagal terhubung ke Google Apps Script.";
      errorText.classList.remove("hidden");
      showToast("Gagal terhubung ke server. Periksa koneksi internet.", "error", "Koneksi Bermasalah");
    });
}

/**
 * Muat Data Dashboard via POST
 */
async function loadDashboardData() {
  try {
    const res = await fetch(CONFIG.GAS_WEB_APP_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "getMarshalData",
        password: marshalPassword
      })
    });
    const data = await res.json();

    if (data.status === "error") {
      showToast(data.message, "error", "Sesi Berakhir");
      sessionStorage.removeItem("marshal_token");
      setTimeout(() => location.reload(), 1500);
      return;
    }

    currentDashboardData = data;

    if (data.status === "ACTIVE") {
      renderActiveDashboard(data);
    } else {
      renderStandbyDashboard();
    }
  } catch (err) {
    console.error("Gagal memuat dashboard:", err);
  }
}

/**
 * Tampilan Dashboard saat STANDBY (Belum ada kegiatan aktif)
 */
function renderStandbyDashboard() {
  document.getElementById("dashboard-active").classList.add("hidden");
  document.getElementById("dashboard-standby").classList.remove("hidden");
  document.getElementById("badge-status-kegiatan").innerText = "STATUS: STANDBY";
  document.getElementById("badge-status-kegiatan").className = "px-3 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-full";
}

/**
 * Tampilan Dashboard saat ADA KEGIATAN AKTIF
 */
function renderActiveDashboard(data) {
  document.getElementById("dashboard-standby").classList.add("hidden");
  document.getElementById("dashboard-active").classList.remove("hidden");

  const event = data.event;
  const metrics = data.metrics;

  document.getElementById("badge-status-kegiatan").innerText = "STATUS: AKTIF BERJALAN";
  document.getElementById("badge-status-kegiatan").className = "px-3 py-1 bg-green-100 text-green-800 text-xs font-bold rounded-full animate-pulse";
  updatePublicFormToggleUI(event.is_form_open !== false);

  // Data Kegiatan
  document.getElementById("dash-event-title").innerText = event.nama_kegiatan;
  document.getElementById("dash-event-meta").innerText = `📅 ${formatDateIndo(event.tanggal)}  •  📍 ${event.tempat}`;

  // Live Counter
  document.getElementById("metric-total-responden").innerText = metrics.total_responden;

  // Bintang Besar Kegiatan
  renderStarRatingDisplay("dash-stars-kegiatan", metrics.avg_bintang_kegiatan);
  document.getElementById("dash-score-kegiatan").innerText = `${metrics.avg_bintang_kegiatan} / 5.00`;

  // Bintang Besar Tempat (Jika aktif)
  const placeBox = document.getElementById("box-metric-tempat");
  if (metrics.is_lokasi_active) {
    placeBox.classList.remove("hidden");
    renderStarRatingDisplay("dash-stars-tempat", metrics.avg_bintang_tempat);
    document.getElementById("dash-score-tempat").innerText = `${metrics.avg_bintang_tempat} / 5.00`;
  } else {
    placeBox.classList.add("hidden");
  }

  // Tabel Respon Terbaru
  renderResponsesTable(data.responses);

  // Setup Link QR Code
  setupQrCode(event);
}

/**
 * Render Tabel Responden
 */
function renderResponsesTable(responses) {
  const tbody = document.getElementById("table-responses-body");
  tbody.innerHTML = "";

  if (!responses || responses.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-6 text-slate-400">Belum ada respon yang masuk.</td></tr>`;
    return;
  }

  responses.forEach((r, idx) => {
    const tr = document.createElement("tr");
    tr.className = "border-b border-slate-100 hover:bg-slate-50 transition text-sm";
    const qStats = currentDashboardData ? currentDashboardData.question_stats : null;
    const feedbackText = (window.ExportEngine && typeof window.ExportEngine.formatFeedback === "function")
      ? window.ExportEngine.formatFeedback(r, qStats)
      : (r.saran || "-");
    const saranRekomText = (window.ExportEngine && typeof window.ExportEngine.formatSaranAndRekomendasi === "function")
      ? window.ExportEngine.formatSaranAndRekomendasi(r)
      : (r.rekomendasi || "-");

    tr.innerHTML = `
      <td class="py-3 px-3 text-slate-500 font-semibold">${idx + 1}</td>
      <td class="py-3 px-3">
        <div class="font-bold text-slate-800">${r.mode === "ANONYMOUS" ? "<span class='text-amber-600 font-normal italic'>(Anonim)</span>" : r.nama}</div>
        <div class="text-xs text-slate-500">${r.mode === "ANONYMOUS" ? "-" : `${r.sekolah} • ${r.jabatan}`}</div>
      </td>
      <td class="py-3 px-3">
        <span class="inline-flex items-center gap-1 font-bold text-amber-600">★ ${r.bintang_kegiatan}</span>
      </td>
      <td class="py-3 px-3 text-slate-700 max-w-xs truncate cursor-help" data-tooltip-title="Komentar Peserta" data-tooltip="${feedbackText.replace(/"/g, '&quot;')}">${feedbackText}</td>
      <td class="py-3 px-3 text-slate-700 max-w-xs truncate cursor-help" data-tooltip-title="Saran, Masukan & Rekomendasi Topik" data-tooltip="${saranRekomText.replace(/"/g, '&quot;')}">${saranRekomText}</td>
    `;
    tbody.appendChild(tr);
  });
}

/**
 * QR Code Generator
 */
function setupQrCode(event) {
  // Ambil URL root publik
  const publicUrl = window.location.origin + window.location.pathname.replace(/\/marshal\/?.*$/, "") + "/";
  document.getElementById("link-publik-url").innerText = publicUrl;

  const qrImg = document.getElementById("qr-image-display");
  qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${encodeURIComponent(publicUrl)}`;
}

/**
 * ============================================================================
 * PENGATURAN PERTANYAAN (STANDAR / CUSTOM) PADA FORM BUKA KEGIATAN BARU
 * ============================================================================
 */
const DEFAULT_QUESTIONS = {
  mutu: [
    "Kualitas Narasumber / Fasilitator",
    "Materi & Kemanfaatan",
    "Pelayanan & Penyelenggaraan Panitia",
    "Kepuasan Menyeluruh (Overall)"
  ],
  tempat: [
    "Fasilitas Tempat Acara",
    "Pelayanan & Konsumsi Tempat"
  ]
};

const MAX_Q_MUTU = 10;
const MAX_Q_TEMPAT = 5;

let customQuestions = {
  mutu: [...DEFAULT_QUESTIONS.mutu],
  tempat: [...DEFAULT_QUESTIONS.tempat]
};

function hurufUrut(idx) {
  return String.fromCharCode(65 + idx); // 0 -> A, 1 -> B, dst.
}

function renderQuestionListUI(type) {
  const isMutu = type === "mutu";
  const listEl = document.getElementById(isMutu ? "list-pertanyaan-mutu" : "list-pertanyaan-tempat");
  const badgeEl = document.getElementById(isMutu ? "badge-count-mutu" : "badge-count-tempat");
  const maxLimit = isMutu ? MAX_Q_MUTU : MAX_Q_TEMPAT;
  const questions = customQuestions[type];

  if (badgeEl) {
    badgeEl.innerText = `${questions.length} / ${maxLimit} Pertanyaan`;
  }

  if (!listEl) return;
  listEl.innerHTML = "";

  questions.forEach((qText, idx) => {
    const item = document.createElement("div");
    item.className = "flex items-center justify-between gap-2 p-2.5 bg-white border border-slate-200 rounded-xl shadow-xs transition";
    item.id = `q-item-${type}-${idx}`;

    // Mode Normal Teks
    item.innerHTML = `
      <div class="flex items-center gap-2.5 flex-1 min-w-0">
        <span class="w-6 h-6 rounded-lg bg-orange-100 text-orange-700 font-extrabold text-xs flex items-center justify-center flex-shrink-0">${hurufUrut(idx)}</span>
        <span class="text-xs font-semibold text-slate-800 truncate question-display-text" title="${qText}">${qText}</span>
      </div>
      <div class="flex items-center gap-1 flex-shrink-0">
        <button type="button" class="btn-edit-q p-1.5 rounded-lg text-slate-500 hover:text-orange-600 hover:bg-orange-50 transition" title="Edit Pertanyaan">✏️</button>
        <button type="button" class="btn-del-q p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition" title="Hapus Pertanyaan">🗑️</button>
      </div>
    `;

    // Tombol Edit (Opsi A: Baris berubah menjadi input inline)
    const btnEdit = item.querySelector(".btn-edit-q");
    btnEdit.onclick = () => {
      item.innerHTML = `
        <div class="flex items-center gap-2 flex-1 w-full">
          <span class="w-6 h-6 rounded-lg bg-orange-100 text-orange-700 font-extrabold text-xs flex items-center justify-center flex-shrink-0">${hurufUrut(idx)}</span>
          <input type="text" data-type="${type}" data-idx="${idx}" class="input-inline-edit flex-1 text-xs px-2.5 py-1.5 border border-orange-400 rounded-lg outline-none focus:ring-1 focus:ring-orange-500 bg-white font-medium" value="${qText}">
          <button type="button" class="btn-save-inline text-xs font-bold text-white bg-green-600 hover:bg-green-700 px-2.5 py-1.5 rounded-lg transition cursor-pointer" title="Simpan (✓)">✓</button>
          <button type="button" class="btn-cancel-inline text-xs font-bold text-slate-500 hover:bg-slate-100 px-2 py-1.5 rounded-lg transition cursor-pointer" title="Batal (✕)">✕</button>
        </div>
      `;

      const input = item.querySelector(".input-inline-edit");
      const btnSave = item.querySelector(".btn-save-inline");
      const btnCancel = item.querySelector(".btn-cancel-inline");

      input.focus();
      input.select();

      let isFinished = false;

      const save = () => {
        if (isFinished) return;
        isFinished = true;
        const val = input.value.trim();
        if (val) {
          customQuestions[type][idx] = val;
        }
        renderQuestionListUI(type);
      };

      const cancel = () => {
        if (isFinished) return;
        isFinished = true;
        renderQuestionListUI(type);
      };

      // Mousedown pada tombol agar tidak terinterupsi event onblur
      btnSave.onmousedown = (e) => e.preventDefault();
      btnSave.onclick = save;

      btnCancel.onmousedown = (e) => e.preventDefault();
      btnCancel.onclick = cancel;

      // Auto-Save 1: Saat klik di luar kotak / kursor berpindah (blur)
      input.onblur = () => {
        save();
      };

      input.onkeydown = (e) => {
        if (e.key === "Enter") { e.preventDefault(); save(); }
        if (e.key === "Escape") { e.preventDefault(); cancel(); }
      };
    };

    // Tombol Hapus
    const btnDel = item.querySelector(".btn-del-q");
    btnDel.onclick = () => {
      if (customQuestions[type].length <= 1) {
        showToast("Minimal harus menyisakan 1 pertanyaan!", "warning", "Tidak Bisa Dihapus");
        return;
      }
      customQuestions[type].splice(idx, 1);
      renderQuestionListUI(type);
    };

    listEl.appendChild(item);
  });
}

function setupQuestionBuilder() {
  // Toggle Mode Mutu: Standar vs Custom
  const radMutuStandar = document.getElementById("mode-mutu-standar");
  const radMutuCustom = document.getElementById("mode-mutu-custom");
  const boxCustomMutu = document.getElementById("container-custom-mutu");

  const updateMutuView = () => {
    if (radMutuCustom && radMutuCustom.checked) {
      if (boxCustomMutu) boxCustomMutu.classList.remove("hidden");
      renderQuestionListUI("mutu");
    } else {
      if (boxCustomMutu) boxCustomMutu.classList.add("hidden");
    }
  };
  if (radMutuStandar) radMutuStandar.onchange = updateMutuView;
  if (radMutuCustom) radMutuCustom.onchange = updateMutuView;

  // Tombol Tambah Mutu
  const btnTambahMutu = document.getElementById("btn-tambah-mutu");
  if (btnTambahMutu) {
    btnTambahMutu.onclick = () => {
      if (customQuestions.mutu.length >= MAX_Q_MUTU) {
        showToast(`Maksimal ${MAX_Q_MUTU} pertanyaan untuk Mutu Kegiatan.`, "warning", "Batas Maksimal");
        return;
      }
      const newIdx = customQuestions.mutu.length;
      customQuestions.mutu.push(`Pertanyaan Mutu Baru ${hurufUrut(newIdx)}`);
      renderQuestionListUI("mutu");
      // Auto trigger edit pada item baru
      setTimeout(() => {
        const newItem = document.getElementById(`q-item-mutu-${newIdx}`);
        if (newItem) {
          const editBtn = newItem.querySelector(".btn-edit-q");
          if (editBtn) editBtn.click();
        }
      }, 50);
    };
  }

  // Tombol Reset Mutu
  const btnResetMutu = document.getElementById("btn-reset-mutu");
  if (btnResetMutu) {
    btnResetMutu.onclick = () => {
      customQuestions.mutu = [...DEFAULT_QUESTIONS.mutu];
      renderQuestionListUI("mutu");
      showToast("Pertanyaan Mutu dikembalikan ke standar.", "info", "Dipulihkan");
    };
  }

  // Toggle Tempat Acara ON/OFF
  const chkLokasi = document.getElementById("create-is-lokasi");
  const boxPengaturanTempat = document.getElementById("box-pengaturan-tempat");

  if (chkLokasi) {
    chkLokasi.onchange = () => {
      if (chkLokasi.checked) {
        if (boxPengaturanTempat) boxPengaturanTempat.classList.remove("hidden");
        updateTempatView();
      } else {
        if (boxPengaturanTempat) boxPengaturanTempat.classList.add("hidden");
      }
    };
  }

  // Toggle Mode Tempat: Standar vs Custom
  const radTempatStandar = document.getElementById("mode-tempat-standar");
  const radTempatCustom = document.getElementById("mode-tempat-custom");
  const boxCustomTempat = document.getElementById("container-custom-tempat");

  const updateTempatView = () => {
    if (radTempatCustom && radTempatCustom.checked) {
      if (boxCustomTempat) boxCustomTempat.classList.remove("hidden");
      renderQuestionListUI("tempat");
    } else {
      if (boxCustomTempat) boxCustomTempat.classList.add("hidden");
    }
  };
  if (radTempatStandar) radTempatStandar.onchange = updateTempatView;
  if (radTempatCustom) radTempatCustom.onchange = updateTempatView;

  // Tombol Tambah Tempat
  const btnTambahTempat = document.getElementById("btn-tambah-tempat");
  if (btnTambahTempat) {
    btnTambahTempat.onclick = () => {
      if (customQuestions.tempat.length >= MAX_Q_TEMPAT) {
        showToast(`Maksimal ${MAX_Q_TEMPAT} pertanyaan untuk Tempat Acara.`, "warning", "Batas Maksimal");
        return;
      }
      const newIdx = customQuestions.tempat.length;
      customQuestions.tempat.push(`Pertanyaan Tempat Baru ${hurufUrut(newIdx)}`);
      renderQuestionListUI("tempat");
      setTimeout(() => {
        const newItem = document.getElementById(`q-item-tempat-${newIdx}`);
        if (newItem) {
          const editBtn = newItem.querySelector(".btn-edit-q");
          if (editBtn) editBtn.click();
        }
      }, 50);
    };
  }

  // Tombol Reset Tempat
  const btnResetTempat = document.getElementById("btn-reset-tempat");
  if (btnResetTempat) {
    btnResetTempat.onclick = () => {
      customQuestions.tempat = [...DEFAULT_QUESTIONS.tempat];
      renderQuestionListUI("tempat");
      showToast("Pertanyaan Tempat dikembalikan ke standar.", "info", "Dipulihkan");
    };
  }
}

/**
 * Auto-Save 2: Menyerap seluruh teks input inline yang masih belum dicentang
 */
function autoSaveAllOpenInlineInputs() {
  document.querySelectorAll(".input-inline-edit").forEach(input => {
    const type = input.getAttribute("data-type");
    const idx = parseInt(input.getAttribute("data-idx"), 10);
    const val = input.value.trim();
    if (type && !isNaN(idx) && val && customQuestions[type]) {
      customQuestions[type][idx] = val;
    }
  });
}

/**
 * Event Listeners Dashboard
 */
function setupEventListeners() {
  // Setup Question Builder
  setupQuestionBuilder();

  // Form Buat Kegiatan Baru
  const formCreate = document.getElementById("form-create-event");
  if (formCreate) {
    formCreate.onsubmit = async (e) => {
      e.preventDefault();

      // Auto-Save 2: Jika masih ada kotak edit yang terbuka saat tombol submit ditekan, simpan otomatis nilainya
      autoSaveAllOpenInlineInputs();

      const isLokasi = document.getElementById("create-is-lokasi").checked;
      const isCustomMutu = document.getElementById("mode-mutu-custom") && document.getElementById("mode-mutu-custom").checked;
      const isCustomTempat = document.getElementById("mode-tempat-custom") && document.getElementById("mode-tempat-custom").checked;
      const chkWajibSemua = document.getElementById("create-wajib-semua-catatan");
      const wajibSemuaCatatan = chkWajibSemua ? chkWajibSemua.checked : false;

      const finalMutu = isCustomMutu ? customQuestions.mutu : DEFAULT_QUESTIONS.mutu;
      const finalTempat = isLokasi ? (isCustomTempat ? customQuestions.tempat : DEFAULT_QUESTIONS.tempat) : [];

      const btn = document.getElementById("btn-submit-create-event");
      btn.disabled = true;
      btn.innerHTML = `<span class="inline-block animate-spin mr-2">🔄</span> Membuka Sesi...`;
      showLoader("Membuka sesi penilaian kegiatan baru...");

      const payload = {
        action: "openEvent",
        password: marshalPassword,
        nama_kegiatan: document.getElementById("create-nama-kegiatan").value.trim(),
        tanggal: document.getElementById("create-tanggal").value,
        tempat: document.getElementById("create-tempat").value.trim(),
        is_lokasi_active: isLokasi,
        wajib_semua_catatan: wajibSemuaCatatan,
        pertanyaan: {
          mutu: finalMutu,
          tempat: finalTempat,
          wajib_semua_catatan: wajibSemuaCatatan
        }
      };

      try {
        const res = await fetch(CONFIG.GAS_WEB_APP_URL, {
          method: "POST",
          body: JSON.stringify(payload)
        });
        const result = await res.json();
        hideLoader();

        if (result.status === "success") {
          showToast("Kegiatan resmi dibuka! Formulir responden kini aktif.", "success", "Berhasil");
          // Reset form dan state
          formCreate.reset();
          customQuestions.mutu = [...DEFAULT_QUESTIONS.mutu];
          customQuestions.tempat = [...DEFAULT_QUESTIONS.tempat];
          setupQuestionBuilder();
          loadDashboardData();
        } else {
          showToast(result.message || "Gagal membuka kegiatan.", "error", "Gagal");
        }
      } catch (err) {
        console.error(err);
        hideLoader();
        showToast("Terjadi kesalahan jaringan saat membuka kegiatan.", "error", "Koneksi Bermasalah");
      } finally {
        btn.disabled = false;
        btn.innerHTML = "🚀 Buka Sesi Penilaian Sekarang";
      }
    };
  }

  // Tombol Export
  const btnPdf = document.getElementById("btn-export-pdf");
  if (btnPdf) {
    btnPdf.onclick = async () => {
      await ensureAiSummaryBeforeExport();
      showToast("Sedang menyiapkan berkas laporan PDF...", "info", "Mengekspor");
      ExportEngine.downloadPDF(currentDashboardData, latestAiSummary);
    };
  }

  const btnDocx = document.getElementById("btn-export-docx");
  if (btnDocx) {
    btnDocx.onclick = async () => {
      await ensureAiSummaryBeforeExport();
      showToast("Sedang menyiapkan berkas laporan DOCX...", "info", "Mengekspor");
      ExportEngine.downloadDOCX(currentDashboardData, latestAiSummary);
    };
  }

  // Tombol Buka Modal Ganti Kegiatan
  const btnOpenGanti = document.getElementById("btn-open-ganti-modal");
  if (btnOpenGanti) {
    btnOpenGanti.onclick = () => {
      if (currentDashboardData && currentDashboardData.event) {
        document.getElementById("modal-ganti-active-title").innerText = currentDashboardData.event.nama_kegiatan;
      }
      window.updateModalGantiStatus();
      document.getElementById("modal-ganti-kegiatan").classList.remove("hidden");
    };
  }

  // Tombol Unduh di dalam Modal Ganti Kegiatan
  const btnModalPdf = document.getElementById("btn-modal-unduh-pdf");
  if (btnModalPdf) {
    btnModalPdf.onclick = async () => {
      await ensureAiSummaryBeforeExport();
      showToast("Sedang menyiapkan berkas laporan PDF...", "info", "Mengekspor");
      ExportEngine.downloadPDF(currentDashboardData, latestAiSummary);
    };
  }

  const btnModalDocx = document.getElementById("btn-modal-unduh-docx");
  if (btnModalDocx) {
    btnModalDocx.onclick = async () => {
      await ensureAiSummaryBeforeExport();
      showToast("Sedang menyiapkan berkas laporan DOCX...", "info", "Mengekspor");
      ExportEngine.downloadDOCX(currentDashboardData, latestAiSummary);
    };
  }

  // Enter Key Listener untuk Input Password Login
  const loginInput = document.getElementById("input-login-password");
  if (loginInput) {
    loginInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleLoginSubmit();
      }
    });
  }

  // Enter Key Listener untuk Input Password Reset
  const resetInput = document.getElementById("input-reset-password");
  if (resetInput) {
    resetInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const confirmBtn = document.getElementById("btn-confirm-reset-submit");
        if (confirmBtn) confirmBtn.click();
      }
    });
  }

  // Gemini Assistant Interactions
  setupGeminiAssistant();
}

// State Saklar ON/OFF Web Publik & Helper Rangkuman Ekspor
let isCurrentPublicFormOpen = true;

function updatePublicFormToggleUI(isOpen) {
  isCurrentPublicFormOpen = !!isOpen;
  const btn = document.getElementById("btn-toggle-public-form");
  const dot = document.getElementById("dot-public-form");
  const label = document.getElementById("label-public-form");
  const stateBadge = document.getElementById("badge-dash-event-state");

  if (btn && dot && label) {
    if (isCurrentPublicFormOpen) {
      btn.className = "px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-sm transition cursor-pointer";
      dot.className = "w-2.5 h-2.5 rounded-full bg-white animate-pulse";
      label.innerText = "Web Publik: ON";
    } else {
      btn.className = "px-3.5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-sm transition cursor-pointer";
      dot.className = "w-2.5 h-2.5 rounded-full bg-red-200";
      label.innerText = "Web Publik: OFF";
    }
  }

  if (stateBadge) {
    if (isCurrentPublicFormOpen) {
      stateBadge.className = "inline-block bg-green-100 text-green-800 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-1";
      stateBadge.innerText = "● SEDANG BERLANGSUNG";
    } else {
      stateBadge.className = "inline-block bg-red-100 text-red-800 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-1";
      stateBadge.innerText = "● FORM DITUTUP (ARSIP SIAP)";
    }
  }
}

window.togglePublicFormState = async function () {
  const targetState = !isCurrentPublicFormOpen;
  const btn = document.getElementById("btn-toggle-public-form");
  if (btn) btn.disabled = true;
  showLoader(targetState ? "Membuka Web Publik Responden (ON)..." : "Menutup Web Publik Responden (OFF)...");

  try {
    const res = await fetch(CONFIG.GAS_WEB_APP_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "togglePublicForm",
        password: marshalPassword,
        is_open: targetState
      })
    });
    const result = await res.json();
    hideLoader();
    if (btn) btn.disabled = false;

    if (result.status === "success") {
      updatePublicFormToggleUI(result.is_form_open);
      if (currentDashboardData && currentDashboardData.event) {
        currentDashboardData.event.is_form_open = result.is_form_open;
      }
      showToast(result.message, result.is_form_open ? "success" : "warning", result.is_form_open ? "Web Publik Dibuka" : "Web Publik Ditutup");
    } else {
      showToast(result.message || "Gagal mengubah status web publik.", "error", "Gagal");
    }
  } catch (e) {
    console.error(e);
    hideLoader();
    if (btn) btn.disabled = false;
    showToast("Gagal menghubungi server Google Apps Script.", "error", "Koneksi Bermasalah");
  }
};

// Helper memastikan Rangkuman Penilaian R.A.D.I.T. otomatis dibuat sebelum ekspor/backup
async function ensureAiSummaryBeforeExport() {
  if (!latestAiSummary && currentDashboardData && currentDashboardData.metrics && currentDashboardData.metrics.total_responden > 0) {
    try {
      showLoader("Menyusun Rangkuman Penilaian resmi via R.A.D.I.T....");
      const res = await fetch(CONFIG.GAS_WEB_APP_URL, {
        method: "POST",
        body: JSON.stringify({
          action: "askGemini",
          password: marshalPassword,
          question: "Buatkan ringkasan eksekutif resmi 1-2 paragraf padat mengenai capaian evaluasi kegiatan ini, poin terkuat, dan aspek yang perlu ditingkatkan."
        })
      });
      const result = await res.json();
      if (result.status === "success" && result.answer) {
        latestAiSummary = result.answer;
      }
    } catch (e) {
      console.warn("Gagal auto-generate R.A.D.I.T. summary:", e);
    } finally {
      hideLoader();
    }
  }
}

/**
 * Logika R.A.D.I.T. (Robot Asisten Data dan Informasi Terpusat)
 */
function getGeminiWelcomeCardHtml() {
  return `
    <div class="flex items-start gap-3">
      <div class="w-8 h-8 rounded-full bg-slate-950 overflow-hidden shadow-xs flex-shrink-0 mt-0.5">
        <img src="../assets/img/radit-icon.png" alt="R.A.D.I.T." class="w-full h-full object-cover">
      </div>
      <div class="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3 flex-1 max-w-2xl">
        <div class="font-bold text-sm text-slate-800">R.A.D.I.T. — Robot Asisten Data dan Informasi Terpusat</div>
        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Halo Panitia! Saya siap membantu menjawab pertanyaan seputar hasil evaluasi dan penilaian kegiatan yang sedang aktif saat ini.
        </p>
        <div class="border-t border-slate-100 pt-3">
          <div class="text-xs font-bold text-slate-700 mb-2.5">Contoh pertanyaan siap klik:</div>
          <div class="flex flex-wrap gap-2">
            <button class="gemini-chip-btn rounded-full border border-slate-300 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-700 hover:text-purple-700 text-xs px-3.5 py-1.5 font-medium shadow-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer" data-prompt="Siapa saja nama responden dan dari sekolah mana yang sudah mengisi form penilaian ini?">
              <span>👥</span> Siapa saja yang sudah mengisi?
            </button>
            <button class="gemini-chip-btn rounded-full border border-slate-300 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-700 hover:text-purple-700 text-xs px-3.5 py-1.5 font-medium shadow-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer" data-prompt="Berapa rata-rata nilai evaluasi untuk narasumber dan materi kegiatan?">
              <span>⭐</span> Nilai narasumber & materi?
            </button>
            <button class="gemini-chip-btn rounded-full border border-slate-300 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-700 hover:text-purple-700 text-xs px-3.5 py-1.5 font-medium shadow-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer" data-prompt="Apa keluhan atau catatan fasilitas tempat acara dan makanan/konsumsi?">
              <span>🏨</span> Catatan tempat & konsumsi?
            </button>
            <button class="gemini-chip-btn rounded-full border border-slate-300 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-700 hover:text-purple-700 text-xs px-3.5 py-1.5 font-medium shadow-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer" data-prompt="Rangkum topik pelatihan atau materi apa yang paling banyak diusulkan peserta untuk kegiatan berikutnya?">
              <span>💡</span> Rekomendasi topik berikutnya?
            </button>
            <button class="gemini-chip-btn rounded-full border border-slate-300 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-700 hover:text-purple-700 text-xs px-3.5 py-1.5 font-medium shadow-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer" data-prompt="Buatkan ringkasan eksekutif komprehensif dari hasil evaluasi kegiatan ini!">
              <span>📋</span> Ringkasan eksekutif kegiatan
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

let geminiChatSessionId = 0;
let raditChatHistory = [];

function resetGeminiChatUI() {
  geminiChatSessionId++;
  raditChatHistory = [];
  const chatLog = document.getElementById("gemini-chat-log");
  if (chatLog) {
    chatLog.innerHTML = getGeminiWelcomeCardHtml();
    chatLog.scrollTop = 0;
    // Pasang event listener ke tombol contoh pertanyaan siap klik
    chatLog.querySelectorAll(".gemini-chip-btn").forEach(btn => {
      btn.onclick = () => {
        const prompt = btn.getAttribute("data-prompt");
        sendPromptToGemini(prompt);
      };
    });
  }
  const input = document.getElementById("input-gemini-query");
  if (input) input.value = "";
}

function closeAndClearGeminiChat() {
  const modal = document.getElementById("modal-gemini-chat");
  if (modal) {
    modal.classList.add("hidden");
  }
  // Auto-clear obrolan saat chat ditutup
  resetGeminiChatUI();
}

// Buka akses ke window agar bisa dipanggil langsung dari onclick HTML
window.resetGeminiChatUI = resetGeminiChatUI;
window.closeAndClearGeminiChat = closeAndClearGeminiChat;

function setupGeminiAssistant() {
  const geminiCard = document.getElementById("gemini-widget-trigger");
  const modal = document.getElementById("modal-gemini-chat");
  const closeBtn = document.getElementById("btn-close-gemini-modal");

  if (geminiCard) {
    geminiCard.onclick = () => {
      // Sinkronkan data kegiatan aktif & badge jumlah responden
      const eventName = (currentDashboardData && currentDashboardData.event && currentDashboardData.event.nama_kegiatan) ? currentDashboardData.event.nama_kegiatan : "KEGIATAN BIDANG SMP";
      const count = (currentDashboardData && currentDashboardData.count) ? currentDashboardData.count : 0;
      
      const nameEl = document.getElementById("gemini-modal-event-name");
      if (nameEl) nameEl.innerText = eventName;
      
      const badgeEl = document.getElementById("gemini-modal-count-badge");
      if (badgeEl) badgeEl.innerText = `${count} Responden`;

      // Auto-clear obrolan saat dibuka baru
      resetGeminiChatUI();
      modal.classList.remove("hidden");
    };
  }

  if (closeBtn) {
    closeBtn.onclick = closeAndClearGeminiChat;
  }

  // Tutup & Clear jika klik backdrop di luar box
  if (modal) {
    modal.onclick = (e) => {
      if (e.target === modal) {
        closeAndClearGeminiChat();
      }
    };
  }

  // Tutup & Clear jika tekan tombol Escape keyboard
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const m = document.getElementById("modal-gemini-chat");
      if (m && !m.classList.contains("hidden")) {
        closeAndClearGeminiChat();
      }
    }
  });

  // Kirim Pertanyaan Custom
  const formChat = document.getElementById("form-gemini-chat");
  if (formChat) {
    formChat.onsubmit = (e) => {
      e.preventDefault();
      const input = document.getElementById("input-gemini-query");
      const query = input.value.trim();
      if (query) {
        sendPromptToGemini(query);
        input.value = "";
      }
    };
  }
}

async function sendPromptToGemini(questionText) {
  const sessionWhenSent = geminiChatSessionId;
  const chatLog = document.getElementById("gemini-chat-log");

  // Tambahkan bubble user
  const userMsg = document.createElement("div");
  userMsg.className = "flex justify-end mb-3";
  userMsg.innerHTML = `
    <div class="bg-blue-600 text-white rounded-2xl rounded-tr-none px-4 py-2.5 max-w-md text-xs sm:text-sm shadow-sm font-medium">
      ${questionText}
    </div>
  `;
  chatLog.appendChild(userMsg);

  // Tambahkan bubble loading bot
  const botLoading = document.createElement("div");
  botLoading.className = "flex items-start gap-3 mb-3";
  botLoading.innerHTML = `
    <div class="w-8 h-8 rounded-full bg-slate-950 overflow-hidden shadow-xs flex-shrink-0 mt-0.5">
      <img src="../assets/img/radit-icon.png" alt="R.A.D.I.T." class="w-full h-full object-cover animate-pulse">
    </div>
    <div class="bg-white border border-slate-200 text-slate-600 rounded-2xl rounded-tl-none px-4 py-3 max-w-lg text-xs sm:text-sm shadow-xs flex items-center gap-2">
      <span class="animate-spin text-purple-600 text-base">✦</span> R.A.D.I.T. sedang membaca data evaluasi...
    </div>
  `;
  chatLog.appendChild(botLoading);
  chatLog.scrollTop = chatLog.scrollHeight;

  try {
    const res = await fetch(CONFIG.GAS_WEB_APP_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "askGemini",
        password: marshalPassword,
        question: questionText,
        history: raditChatHistory.slice(-8)
      })
    });
    const result = await res.json();

    // Jika user sudah menutup atau mereset chat saat menunggu respons, abaikan respons
    if (sessionWhenSent !== geminiChatSessionId) return;

    botLoading.remove();

    const botMsg = document.createElement("div");
    botMsg.className = "flex items-start gap-3 mb-3";

    if (result.status === "success") {
      raditChatHistory.push({ role: "user", text: questionText });
      raditChatHistory.push({ role: "model", text: result.answer });
      if (raditChatHistory.length > 12) {
        raditChatHistory = raditChatHistory.slice(-12);
      }
      botMsg.innerHTML = `
        <div class="w-8 h-8 rounded-full bg-slate-950 overflow-hidden shadow-xs flex-shrink-0 mt-0.5">
          <img src="../assets/img/radit-icon.png" alt="R.A.D.I.T." class="w-full h-full object-cover">
        </div>
        <div class="bg-white border border-slate-200 text-slate-800 rounded-2xl rounded-tl-none p-4 sm:p-5 max-w-xl text-xs sm:text-sm shadow-xs leading-relaxed space-y-1.5 flex-1">
          <div class="font-bold text-purple-700 text-xs flex items-center gap-1.5 mb-1">
            <span>✦</span> R.A.D.I.T.
          </div>
          <div class="prose prose-sm text-slate-800 leading-relaxed text-xs sm:text-sm">
            ${formatMarkdown(result.answer)}
          </div>
        </div>
      `;
    } else {
      botMsg.innerHTML = `
        <div class="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold text-sm shadow-xs flex-shrink-0 mt-0.5">
          ⚠️
        </div>
        <div class="bg-red-50 border border-red-200 text-red-700 rounded-2xl rounded-tl-none px-4 py-3 max-w-lg text-xs sm:text-sm shadow-xs">
          ${result.message}
        </div>
      `;
    }

    chatLog.appendChild(botMsg);
    chatLog.scrollTop = chatLog.scrollHeight;

  } catch (e) {
    if (sessionWhenSent !== geminiChatSessionId) return;
    console.error(e);
    botLoading.remove();
    const botErr = document.createElement("div");
    botErr.className = "flex items-start gap-3 mb-3";
    botErr.innerHTML = `
      <div class="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold text-sm shadow-xs flex-shrink-0 mt-0.5">⚠️</div>
      <div class="bg-red-50 text-red-600 rounded-xl px-4 py-2 text-xs sm:text-sm">Gagal terhubung ke Asisten R.A.D.I.T..</div>
    `;
    chatLog.appendChild(botErr);
  }
}

/**
 * Simple Markdown Parser untuk Bullet Points dan Bold
 */
function formatMarkdown(text) {
  if (!text) return "";
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/\n\n/g, "<br/><br/>")
    .replace(/\n/g, "<br/>");
}

/**
 * Helper Generator Bintang
 */
function renderStarRatingDisplay(elementId, ratingScore) {
  const container = document.getElementById(elementId);
  if (!container) return;
  container.innerHTML = "";

  const score = parseFloat(ratingScore) || 0;

  for (let i = 1; i <= 5; i++) {
    const starBox = document.createElement("div");
    starBox.className = "star-box";

    if (score >= i) {
      starBox.classList.add("active");
      starBox.innerHTML = "★";
    } else if (score > i - 1 && score < i) {
      const fraction = (score - (i - 1)) * 100;
      starBox.innerHTML = `
        <span style="color: #E2E8F0;">★</span>
        <span class="star-fill-clip" style="width: ${fraction}%;">★</span>
      `;
    } else {
      starBox.innerHTML = "★";
    }

    container.appendChild(starBox);
  }
}

/**
 * Unduh QR Code Sebagai File JPG
 */
function downloadQrAsJpg() {
  if (!currentDashboardData || !currentDashboardData.event) {
    showToast("Tidak ada data kegiatan aktif.", "error", "Gagal");
    return;
  }

  const qrImg = document.getElementById("qr-image-display");
  if (!qrImg || !qrImg.src) {
    showToast("Gambar QR Code belum selesai dimuat.", "warning", "Perhatian");
    return;
  }

  showLoader("Membuat berkas JPG beresolusi tinggi...");

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = qrImg.src;

  img.onload = () => {
    // Dimensi Kanvas Poster Tajam (High Resolution)
    const width = 760;
    const height = 1040;
    canvas.width = width;
    canvas.height = height;

    // 1. Latar Belakang Putih Bersih
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    // 2. Bingkai Luar Terracotta
    ctx.strokeStyle = "#EA580C";
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, width - 14, height - 14);

    // 3. Garis Aksen Emas Tipis di Dalam
    ctx.strokeStyle = "#FED7AA";
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    // 4. Header Atas
    ctx.textAlign = "center";
    ctx.fillStyle = "#7A2000";
    ctx.font = "bold 30px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.fillText("SCAN PENILAIAN KEGIATAN", width / 2, 65);

    ctx.fillStyle = "#EA580C";
    ctx.font = "bold 15px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.fillText("BIDANG SMP DISDIKBUD KABUPATEN KARANGANYAR", width / 2, 95);

    // 5. Container & Gambar Barcode QR
    const qrSize = 520;
    const qrX = (width - qrSize) / 2;
    const qrY = 120;

    // Border kotak penampung QR
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);

    // Gambar QR
    ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

    // 6. Nama Kegiatan & Info Waktu/Tempat
    const eventName = currentDashboardData.event.nama_kegiatan || "Kegiatan SMP";
    const truncatedName = eventName.length > 45 ? eventName.substring(0, 42) + "..." : eventName;

    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 24px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.fillText(truncatedName.toUpperCase(), width / 2, 695);

    ctx.fillStyle = "#475569";
    ctx.font = "bold 15px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.fillText("📅 " + formatDateIndo(currentDashboardData.event.tanggal) + "  •  📍 " + (currentDashboardData.event.tempat || "-"), width / 2, 725);

    // 7. KOTAK PROMINEN ALAMAT WEB (SANGAT JELAS)
    const publicUrl = window.location.origin + window.location.pathname.replace(/\/marshal\/?.*$/, "") + "/";
    const urlBoxX = 50;
    const urlBoxY = 750;
    const urlBoxWidth = width - 100;
    const urlBoxHeight = 110;

    // Background Kotak URL
    ctx.fillStyle = "#FFF7ED";
    ctx.fillRect(urlBoxX, urlBoxY, urlBoxWidth, urlBoxHeight);
    ctx.strokeStyle = "#EA580C";
    ctx.lineWidth = 3;
    ctx.strokeRect(urlBoxX, urlBoxY, urlBoxWidth, urlBoxHeight);

    // Label dalam Kotak
    ctx.fillStyle = "#9A3412";
    ctx.font = "bold 13px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.fillText("🌐 LINK ALAMAT WEB PENILAIAN (JIKA TIDAK SCAN QR):", width / 2, urlBoxY + 32);

    // Alamat URL Tebal & Sangat Jelas
    ctx.fillStyle = "#C2410C";
    ctx.font = "bold 23px 'Courier New', monospace, sans-serif";
    ctx.fillText(publicUrl, width / 2, urlBoxY + 72);

    // 8. Petunjuk Singkat
    ctx.fillStyle = "#64748B";
    ctx.font = "14px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.fillText("Arahkan kamera HP ke Barcode di atas atau ketik alamat web tersebut.", width / 2, 905);

    // 9. Watermark / Footer JeMPROT
    ctx.fillStyle = "#94A3B8";
    ctx.font = "bold 12px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.fillText("⭐ PORTAL PENILAIAN KEGIATAN • BIDANG SMP KAB. KARANGANYAR ⭐", width / 2, 985);

    // Export sebagai JPG
    const jpgUrl = canvas.toDataURL("image/jpeg", 0.96);
    const link = document.createElement("a");
    const cleanFileName = `QR_Penilaian_${eventName.replace(/[\/\\?*\[\]:]/g, "-")}.jpg`;
    link.download = cleanFileName;
    link.href = jpgUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    hideLoader();
    showToast("Barcode JPG beresolusi tinggi berhasil diunduh!", "success", "Unduh Selesai");
  };

  img.onerror = () => {
    hideLoader();
    showToast("Gagal memproses gambar QR Code ke format JPG.", "error", "Gagal Unduh");
  };
}

/**
 * Custom Toast Notifications
 */
function showToast(message, type = "info", title = "") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const item = document.createElement("div");
  item.className = `toast-item toast-${type}`;

  let iconText = "ℹ️";
  if (type === "success") iconText = "✓";
  if (type === "error") iconText = "✕";
  if (type === "warning") iconText = "⚠️";

  item.innerHTML = `
    <div class="toast-icon">${iconText}</div>
    <div class="flex-1 text-xs">
      ${title ? `<div class="font-extrabold text-slate-800 text-sm mb-0.5">${title}</div>` : ""}
      <div class="text-slate-600 leading-snug">${message}</div>
    </div>
  `;

  container.appendChild(item);

  setTimeout(() => {
    item.classList.add("toast-leave");
    setTimeout(() => item.remove(), 350);
  }, 4000);
}

function showLoader(text = "Memproses data...") {
  const loader = document.getElementById("global-loader");
  const loaderText = document.getElementById("global-loader-text");
  if (loaderText) loaderText.innerText = text;
  if (loader) loader.classList.remove("hidden");
}

function hideLoader() {
  const loader = document.getElementById("global-loader");
  if (loader) loader.classList.add("hidden");
}

/**
 * Format Tanggal Indonesia: hari, DD-MM-YYYY
 */
function formatDateIndo(dateInput) {
  if (!dateInput) return "-";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return String(dateInput);

  const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const dayName = days[date.getDay()];
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();

  return `${dayName}, ${dd}-${mm}-${yyyy}`;
}

/**
 * Status Update Modal Ganti Kegiatan (Langkah 1 & Langkah 2)
 */
window.updateModalGantiStatus = function() {
  const badgePdf = document.getElementById("modal-badge-pdf");
  const badgeDocx = document.getElementById("modal-badge-docx");
  const lockNote = document.getElementById("modal-ganti-lock-note");
  const step2 = document.getElementById("container-langkah-2");
  const btnSubmit = document.getElementById("btn-confirm-reset-submit");

  const totalRespon = (currentDashboardData && currentDashboardData.metrics) ? (parseInt(currentDashboardData.metrics.total_responden, 10) || 0) : 0;

  // Jika responden masih 0 (nol), otomatis buka Langkah 2 tanpa paksaan unduh berkas kosong
  if (totalRespon === 0) {
    if (step2) {
      step2.classList.remove("opacity-50", "pointer-events-none");
      step2.classList.add("bg-white", "shadow-sm");
    }
    if (lockNote) {
      lockNote.innerHTML = "<span class='text-amber-600 font-bold'>ℹ️ Kegiatan belum memiliki responden (0). Anda dapat langsung mereset/mengganti kegiatan tanpa mengunduh berkas arsip.</span>";
    }
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.className = "w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer";
    }
    return;
  }

  if (ExportEngine.pdfDownloaded && badgePdf) {
    badgePdf.innerText = "✓ Terunduh";
    badgePdf.className = "bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-md";
  }

  if (ExportEngine.docxDownloaded && badgeDocx) {
    badgeDocx.innerText = "✓ Terunduh";
    badgeDocx.className = "bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-md";
  }

  if (ExportEngine.pdfDownloaded && ExportEngine.docxDownloaded) {
    if (step2) {
      step2.classList.remove("opacity-50", "pointer-events-none");
      step2.classList.add("bg-white", "shadow-sm");
    }
    if (lockNote) {
      lockNote.innerHTML = "<span class='text-emerald-600 font-bold'>✓ Berkas arsip lengkap! Silakan masukkan password untuk konfirmasi ganti kegiatan.</span>";
    }
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.className = "w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer";
    }
  }
};

/**
 * Konfirmasi Ganti Kegiatan & Arsip Data
 */
window.handleConfirmGantiSubmit = async function() {
  const totalRespon = (currentDashboardData && currentDashboardData.metrics) ? (parseInt(currentDashboardData.metrics.total_responden, 10) || 0) : 0;

  // Hanya wajib unduh berkas jika ada responden (> 0)
  if (totalRespon > 0 && (!ExportEngine.pdfDownloaded || !ExportEngine.docxDownloaded)) {
    showToast("Wajib mengunduh kedua berkas arsip (PDF dan DOCX) terlebih dahulu!", "warning", "Langkah 1 Belum Lengkap");
    return;
  }

  const pwdInput = document.getElementById("input-reset-password");
  const pwd = pwdInput ? pwdInput.value.trim() : "";
  const err = document.getElementById("reset-password-error");

  if (!pwd) {
    if (err) {
      err.innerText = "Masukkan password Marshal!";
      err.classList.remove("hidden");
    }
    showToast("Masukkan password Marshal untuk konfirmasi!", "warning", "Password Kosong");
    return;
  }

  const btnSubmit = document.getElementById("btn-confirm-reset-submit");
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<span class="inline-block animate-spin mr-2">🔄</span> Memproses Backup & Arsip...`;
  }

  try {
    // 1. Backup otomatis PDF & DOCX ke Google Drive sebelum mengarsipkan
    if (currentDashboardData && currentDashboardData.metrics && currentDashboardData.metrics.total_responden > 0 && window.ExportEngine) {
      await ensureAiSummaryBeforeExport();
      showLoader("Mencadangkan laporan PDF & DOCX ke Google Drive...");
      try {
        const payloads = ExportEngine.generateBackupPayloads(currentDashboardData, latestAiSummary);
        const backupRes = await fetch(CONFIG.GAS_WEB_APP_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "backupReportToDrive",
            password: pwd,
            pdfBase64: payloads.pdfBase64,
            pdfFilename: payloads.pdfFilename,
            docxHtml: payloads.docxHtml,
            docxFilename: payloads.docxFilename
          })
        });
        const backupJson = await backupRes.json();
        if (backupJson.status === "success") {
          showToast(backupJson.message, "success", "Backup Drive Sukses");
        } else {
          showToast(backupJson.message || "Backup Google Drive dilewati.", "warning", "Info Backup Drive");
        }
      } catch (backupErr) {
        console.warn("Backup Drive gagal:", backupErr);
        showToast("Gagal upload backup ke Drive, lanjut mengarsipkan Sheet...", "warning", "Info Backup Drive");
      }
    }

    // 2. Arsipkan Sheet RESPON & tutup kegiatan
    showLoader("Mengarsipkan data respon ke Google Sheets...");
    const res = await fetch(CONFIG.GAS_WEB_APP_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "closeAndArchiveEvent",
        password: pwd
      })
    });
    const result = await res.json();
    hideLoader();

    if (result.status === "success") {
      showToast(result.message, "success", "Pengarsipan Sukses");
      document.getElementById("modal-ganti-kegiatan").classList.add("hidden");
      // Reset status
      ExportEngine.pdfDownloaded = false;
      ExportEngine.docxDownloaded = false;
      if (pwdInput) pwdInput.value = "";
      if (err) err.classList.add("hidden");
      loadDashboardData();
    } else {
      if (err) {
        err.innerText = result.message;
        err.classList.remove("hidden");
      }
      showToast(result.message, "error", "Gagal Mengarsipkan");
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = "<span>🔄</span> Konfirmasi & Ganti Kegiatan";
      }
    }
  } catch (e) {
    console.error(e);
    hideLoader();
    if (err) {
      err.innerText = "Gagal menghubungi server.";
      err.classList.remove("hidden");
    }
    showToast("Gagal menghubungi server Google Apps Script.", "error", "Koneksi Bermasalah");
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = "<span>🔄</span> Konfirmasi & Ganti Kegiatan";
    }
  }
};
