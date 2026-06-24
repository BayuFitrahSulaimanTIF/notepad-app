const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

const DB_KEY = "catatan-saya-mini-db-v2";
const AUTH_KEY = "catatan-saya-current-session-v2";
const SETTINGS_KEY = "catatan-saya-system-settings-v2";
const LAST_LOGIN_NAME_KEY = "catatan-saya-last-login-name-v2";

// Kunci lama tetap dibaca agar data dari versi sebelumnya tidak langsung hilang.
const LEGACY_NOTES_KEY = "catatan-saya-notes-v1";
const LEGACY_SETTINGS_KEY = "catatan-saya-settings-v1";
const LEGACY_LOGIN_KEY = "catatan-saya-login-v1";
const LEGACY_USER_KEY = "catatan-saya-user-v1";

const categoryColors = {
  Tugas: "#5865ff",
  Ide: "#6b6fff",
  Penting: "#7f67ff",
  Arsip: "#7b8199",
};

let db = loadDatabase();
let settings = loadSettings();
let currentUser = getCurrentUserFromSession();
let notes = currentUser?.notes ? [...currentUser.notes] : [];
let currentPage = "home";
let activeHomeFilter = "Semua";
let activeNotesFilter = "Semua";
let selectedDate = todayISO();
let calendarDate = new Date();
let sortNewest = true;
let pendingProfilePhoto = "";
let splashDone = false;
let sheetDragState = null;

const els = {
  appScreen: $("#appScreen"),
  splashView: $("#splashView"),
  loginForm: $("#loginForm"),
  loginName: $("#loginName"),
  loginPin: $("#loginPin"),
  loginError: $("#loginError"),
  greetingText: $("#greetingText"),
  avatarButton: $("#avatarButton"),
  avatarImage: $("#avatarImage"),
  avatarInitial: $("#avatarInitial"),
  searchInput: $("#searchInput"),
  notesSearchInput: $("#notesSearchInput"),
  clearSearch: $("#clearSearch"),
  featuredNote: $("#featuredNote"),
  homeNoteGrid: $("#homeNoteGrid"),
  notesList: $("#notesList"),
  liveDateText: $("#liveDateText"),
  liveClockText: $("#liveClockText"),
  liveDayText: $("#liveDayText"),
  todayLongText: $("#todayLongText"),
  monthLabel: $("#monthLabel"),
  calendarGrid: $("#calendarGrid"),
  selectedDateTitle: $("#selectedDateTitle"),
  selectedDateNotes: $("#selectedDateNotes"),
  noteDialog: $("#noteDialog"),
  noteForm: $("#noteForm"),
  modalTitle: $("#modalTitle"),
  noteId: $("#noteId"),
  noteTitle: $("#noteTitle"),
  noteBody: $("#noteBody"),
  noteCategory: $("#noteCategory"),
  noteDate: $("#noteDate"),
  deleteNoteButton: $("#deleteNoteButton"),
  noteSheetHandle: $("#noteSheetHandle"),
  themeSetting: $("#themeSetting"),
  textSizeSetting: $("#textSizeSetting"),
  profileDialog: $("#profileDialog"),
  profileForm: $("#profileForm"),
  closeProfileDialog: $("#closeProfileDialog"),
  choosePhotoButton: $("#choosePhotoButton"),
  removePhotoButton: $("#removePhotoButton"),
  profilePhotoInput: $("#profilePhotoInput"),
  profilePreview: $("#profilePreview"),
  profileInitial: $("#profileInitial"),
  profileName: $("#profileName"),
  profileDescription: $("#profileDescription"),
  profileLogoutButton: $("#profileLogoutButton"),
  accountInfo: $("#accountInfo"),
  removePhotoDialog: $("#removePhotoDialog"),
  notificationSound: $("#notificationSound"),
  enableNotificationsButton: $("#enableNotificationsButton"),
  testNotificationButton: $("#testNotificationButton"),
  notificationStatus: $("#notificationStatus"),
  cancelRemovePhoto: $("#cancelRemovePhoto"),
  confirmRemovePhoto: $("#confirmRemovePhoto"),
  toast: $("#toast"),
};

init();

function init() {
  bindEvents();
  applySettings();
  applyAuthState();
  startRealtimeClock();
  renderAll();
  registerServiceWorker();
  startInpageLoading();
}

function bindEvents() {
  els.loginForm.addEventListener("submit", handleLogin);

  $$(".nav-item").forEach(button => {
    button.addEventListener("click", () => setPage(button.dataset.target));
  });

  $$("[data-go]").forEach(button => {
    button.addEventListener("click", () => setPage(button.dataset.go));
  });

  $$(".chip:not(.notes-chip)").forEach(chip => {
    chip.addEventListener("click", () => {
      activeHomeFilter = chip.dataset.filter;
      $$(".chip:not(.notes-chip)").forEach(c => c.classList.toggle("active", c === chip));
      renderHome();
    });
  });

  $$(".notes-chip").forEach(chip => {
    chip.addEventListener("click", () => {
      activeNotesFilter = chip.dataset.filter;
      $$(".notes-chip").forEach(c => c.classList.toggle("active", c === chip));
      renderNotesList();
    });
  });

  els.searchInput.addEventListener("input", () => {
    updateSearchBoxState();
    renderHome();
  });
  els.notesSearchInput.addEventListener("input", renderNotesList);
  els.clearSearch.addEventListener("click", () => {
    els.searchInput.value = "";
    updateSearchBoxState();
    renderHome();
  });

  $("#openNoteModal").addEventListener("click", () => openNoteModal());
  $("#closeModal").addEventListener("click", () => closeNoteModal());
  els.noteDialog.addEventListener("cancel", event => {
    event.preventDefault();
    closeNoteModal();
  });
  bindNoteSheetDrag();
  els.noteForm.addEventListener("submit", saveNoteFromForm);
  els.deleteNoteButton.addEventListener("click", deleteCurrentNote);

  $("#sortButton").addEventListener("click", () => {
    sortNewest = !sortNewest;
    renderNotesList();
    showToast(sortNewest ? "Diurutkan dari terbaru" : "Diurutkan dari terlama");
  });

  $("#prevMonth").addEventListener("click", () => {
    calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1);
    renderCalendar();
  });
  $("#nextMonth").addEventListener("click", () => {
    calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1);
    renderCalendar();
  });
  $("#goTodayButton").addEventListener("click", () => {
    calendarDate = new Date();
    selectedDate = todayISO();
    renderCalendar();
    renderSelectedDateNotes();
  });

  els.themeSetting.addEventListener("change", () => {
    settings.theme = els.themeSetting.value;
    saveSettings();
    applySettings();
    showToast(settings.theme === "dark" ? "Mode gelap aktif" : "Mode terang aktif");
  });

  els.textSizeSetting.addEventListener("change", () => {
    settings.textSize = els.textSizeSetting.value;
    saveSettings();
    applySettings();
    showToast(settings.textSize === "large" ? "Ukuran teks besar aktif" : "Ukuran teks normal aktif");
  });

  els.avatarButton.addEventListener("click", openProfileDialog);
  els.closeProfileDialog.addEventListener("click", closeProfileDialog);
  els.choosePhotoButton.addEventListener("click", () => els.profilePhotoInput.click());
  els.removePhotoButton.addEventListener("click", openRemovePhotoDialog);
  els.cancelRemovePhoto.addEventListener("click", closeRemovePhotoDialog);
  els.confirmRemovePhoto.addEventListener("click", confirmRemoveProfilePhoto);
  els.profilePhotoInput.addEventListener("change", handleProfilePhotoChange);
  els.profileName.addEventListener("input", () => setProfilePreview(pendingProfilePhoto, els.profileName.value || currentUser?.name || "User"));
  els.profileForm.addEventListener("submit", saveProfileFromForm);
  els.profileLogoutButton.addEventListener("click", logoutCurrentUser);

  els.enableNotificationsButton?.addEventListener("click", requestNotificationPermission);
  els.testNotificationButton?.addEventListener("click", testNotapadNotification);
  document.addEventListener("visibilitychange", updateNotificationStatus);
}

function startInpageLoading() {
  // Loading in-page sebelum login/halaman utama muncul.
  window.setTimeout(() => {
    splashDone = true;
    els.appScreen.classList.remove("is-loading");
    if (!currentUser) window.setTimeout(() => els.loginName.focus(), 120);
  }, 2200);
}

function applyAuthState() {
  const loggedIn = Boolean(currentUser);
  els.appScreen.classList.toggle("is-locked", !loggedIn);

  if (!loggedIn) {
    notes = [];
    els.loginName.value = localStorage.getItem(LAST_LOGIN_NAME_KEY) || "";
    els.loginPin.value = "";
    els.loginError.textContent = "";
    if (splashDone) setTimeout(() => els.loginName.focus(), 120);
  } else {
    localStorage.setItem(LAST_LOGIN_NAME_KEY, currentUser.name);
    notes = [...(currentUser.notes || [])];
  }

  updateProfileUI();
  renderAll();
}

function handleLogin(event) {
  event.preventDefault();
  const name = els.loginName.value.trim();
  const pin = els.loginPin.value.trim();

  if (!name) {
    els.loginError.textContent = "Nama pengguna wajib diisi.";
    els.loginName.focus();
    return;
  }

  if (pin.length < 4) {
    els.loginError.textContent = "PIN minimal 4 angka.";
    els.loginPin.focus();
    return;
  }

  let user = findUserByName(name);
  if (user && user.pin !== pin) {
    els.loginError.textContent = "PIN salah untuk akun tersebut.";
    els.loginPin.focus();
    return;
  }

  if (!user) {
    user = createUser(name, pin);
    db.users[user.id] = user;
    saveDatabase();
  }

  currentUser = user;
  localStorage.setItem(AUTH_KEY, JSON.stringify({ loggedIn: true, userId: user.id, loggedAt: new Date().toISOString() }));
  localStorage.setItem(LAST_LOGIN_NAME_KEY, user.name);
  els.loginError.textContent = "";
  els.loginPin.value = "";
  applyAuthState();
  showToast(`Selamat datang, ${user.name}`);
}

function logoutCurrentUser() {
  if (currentUser) syncCurrentUserNotes();
  const lastName = currentUser?.name || "";
  localStorage.removeItem(AUTH_KEY);
  if (lastName) localStorage.setItem(LAST_LOGIN_NAME_KEY, lastName);
  currentUser = null;
  notes = [];
  closeProfileDialog();
  setPage("home");
  applyAuthState();
  showToast("Berhasil logout");
}

function createUser(name, pin) {
  const firstAccount = Object.keys(db.users).length === 0;
  return {
    id: makeId("user"),
    name,
    normalizedName: normalizeName(name),
    pin,
    description: "",
    photo: "",
    notes: firstAccount ? createStarterNotes() : [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function findUserByName(name) {
  const normalized = normalizeName(name);
  return Object.values(db.users || {}).find(user => (user.normalizedName || normalizeName(user.name)) === normalized) || null;
}

function getCurrentUserFromSession() {
  const session = parseJSON(localStorage.getItem(AUTH_KEY));
  if (session?.loggedIn && session.userId && db.users?.[session.userId]) return db.users[session.userId];
  return null;
}

function loadDatabase() {
  const stored = parseJSON(localStorage.getItem(DB_KEY));
  if (stored && stored.users && typeof stored.users === "object") return stored;

  const migrated = migrateLegacyData();
  localStorage.setItem(DB_KEY, JSON.stringify(migrated));
  return migrated;
}

function migrateLegacyData() {
  const legacyUser = parseJSON(localStorage.getItem(LEGACY_USER_KEY));
  const legacySettings = parseJSON(localStorage.getItem(LEGACY_SETTINGS_KEY));
  const legacyLogin = parseJSON(localStorage.getItem(LEGACY_LOGIN_KEY));
  const legacyNotes = parseJSON(localStorage.getItem(LEGACY_NOTES_KEY));
  const hasLegacyUser = legacyUser?.name || legacySettings?.name || legacyLogin?.name;

  if (!hasLegacyUser) return { users: {} };

  const id = makeId("user");
  const name = legacyUser?.name || legacySettings?.name || legacyLogin?.name || "Wawan";
  const user = {
    id,
    name,
    normalizedName: normalizeName(name),
    pin: legacyUser?.pin || "1234",
    description: legacyUser?.description || "",
    photo: legacyUser?.photo || "",
    notes: Array.isArray(legacyNotes) ? legacyNotes : createStarterNotes(),
    createdAt: legacyUser?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (legacyLogin?.loggedIn) {
    localStorage.setItem(AUTH_KEY, JSON.stringify({ loggedIn: true, userId: id, loggedAt: new Date().toISOString() }));
  }

  return { users: { [id]: user } };
}

function saveDatabase() {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function syncCurrentUserNotes() {
  if (!currentUser) return;
  currentUser.notes = [...notes];
  currentUser.updatedAt = new Date().toISOString();
  db.users[currentUser.id] = currentUser;
  saveDatabase();
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function loadSettings() {
  const stored = parseJSON(localStorage.getItem(SETTINGS_KEY));
  if (stored) return {
    theme: stored.theme || "light",
    textSize: stored.textSize || "normal",
    notificationsEnabled: Boolean(stored.notificationsEnabled),
  };

  const legacy = parseJSON(localStorage.getItem(LEGACY_SETTINGS_KEY));
  return {
    theme: legacy?.theme || "light",
    textSize: legacy?.textSize || "normal",
    notificationsEnabled: false,
  };
}

function setPage(page) {
  currentPage = page;
  $$(".page").forEach(section => {
    const active = section.dataset.page === page;
    section.classList.toggle("active", active);
    if (active) section.scrollTo({ top: 0, behavior: "smooth" });
  });
  $$(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.target === page));
  renderAll();
}

function renderAll() {
  renderHome();
  renderNotesList();
  renderCalendar();
  renderSelectedDateNotes();
}

function renderHome() {
  const filtered = filterNotes(notes, activeHomeFilter, els.searchInput.value).slice(0, 3);
  if (!filtered.length) {
    els.featuredNote.innerHTML = emptyHTML("Belum ada catatan yang cocok. Tekan tombol + untuk membuat catatan akun ini.");
    els.homeNoteGrid.innerHTML = "";
    return;
  }
  els.featuredNote.innerHTML = noteHTML(filtered[0], true);
  els.featuredNote.onclick = () => openNoteModal(filtered[0]);
  els.homeNoteGrid.innerHTML = filtered.slice(1, 3).map(note => noteHTML(note)).join("");
  $$("[data-note-card]", els.homeNoteGrid).forEach(card => {
    const note = notes.find(item => item.id === card.dataset.noteCard);
    card.addEventListener("click", () => openNoteModal(note));
  });
}

function renderNotesList() {
  const query = els.notesSearchInput.value;
  const filtered = filterNotes(notes, activeNotesFilter, query, sortNewest);
  els.notesList.innerHTML = filtered.length
    ? filtered.map(note => noteHTML(note, false, true)).join("")
    : emptyHTML("Belum ada catatan pada akun ini. Tekan tombol + untuk menambahkan catatan baru.");

  $$("[data-edit-note]", els.notesList).forEach(button => {
    button.addEventListener("click", event => {
      event.stopPropagation();
      const note = notes.find(item => item.id === button.dataset.editNote);
      openNoteModal(note);
    });
  });

  $$("[data-note-card]", els.notesList).forEach(card => {
    const note = notes.find(item => item.id === card.dataset.noteCard);
    card.addEventListener("click", () => openNoteModal(note));
  });
}

function renderCalendar() {
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  els.monthLabel.textContent = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(calendarDate);

  const firstDay = new Date(year, month, 1);
  const startDate = new Date(year, month, 1 - firstDay.getDay());
  const cells = [];
  const today = todayISO();
  const noteDates = new Set(notes.map(note => note.date));

  for (let i = 0; i < 42; i++) {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + i);
    const iso = toISODate(date);
    const isCurrentMonth = date.getMonth() === month;
    cells.push(`
      <button type="button" class="day-cell ${isCurrentMonth ? "" : "is-other"} ${iso === today ? "is-today" : ""} ${iso === selectedDate ? "is-selected" : ""} ${noteDates.has(iso) ? "has-note" : ""}" data-date="${iso}">
        ${date.getDate()}
      </button>
    `);
  }
  els.calendarGrid.innerHTML = cells.join("");
  $$(".day-cell", els.calendarGrid).forEach(cell => {
    cell.addEventListener("click", () => {
      selectedDate = cell.dataset.date;
      const [y, m] = selectedDate.split("-").map(Number);
      calendarDate = new Date(y, m - 1, 1);
      renderCalendar();
      renderSelectedDateNotes();
    });
  });
}

function renderSelectedDateNotes() {
  const date = parseISODate(selectedDate);
  els.selectedDateTitle.textContent = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);

  const dateNotes = notes
    .filter(note => note.date === selectedDate)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  els.selectedDateNotes.innerHTML = dateNotes.length
    ? dateNotes.map(note => noteHTML(note, false, true)).join("")
    : emptyHTML("Tidak ada catatan pada tanggal ini untuk akun ini.");

  $$("[data-edit-note]", els.selectedDateNotes).forEach(button => {
    button.addEventListener("click", event => {
      event.stopPropagation();
      const note = notes.find(item => item.id === button.dataset.editNote);
      openNoteModal(note);
    });
  });
  $$("[data-note-card]", els.selectedDateNotes).forEach(card => {
    const note = notes.find(item => item.id === card.dataset.noteCard);
    card.addEventListener("click", () => openNoteModal(note));
  });
}

function noteHTML(note, featured = false, withActions = false) {
  const cleanTitle = escapeHTML(note.title);
  const cleanBody = escapeHTML(note.body);
  const tag = escapeHTML(note.category);
  const date = parseISODate(note.date);
  const relativeDate = relativeDateText(date);
  const time = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(note.createdAt));
  const tagStyle = `style="color:${categoryColors[note.category] || "#5865ff"}"`;
  const shell = featured ? "" : "note-card";
  return `
    <article class="${shell}" data-note-card="${note.id}">
      <strong class="note-title">${cleanTitle}</strong>
      <p class="note-body">${cleanBody}</p>
      <div class="note-meta-row">
        <span class="note-time">${relativeDate} · ${time}</span>
        <span class="note-tag" ${tagStyle}>${tag}</span>
      </div>
      ${withActions ? `<div class="note-meta-row"><span class="note-time">${formatLongDate(date)}</span><div class="note-list-actions"><button class="mini-button" type="button" data-edit-note="${note.id}">Edit</button></div></div>` : ""}
    </article>
  `;
}

function emptyHTML(text) {
  return `<div class="empty-state">${escapeHTML(text)}</div>`;
}

function filterNotes(list, category = "Semua", query = "", newest = true) {
  const q = query.trim().toLowerCase();
  return [...list]
    .filter(note => category === "Semua" || note.category === category)
    .filter(note => !q || `${note.title} ${note.body} ${note.category}`.toLowerCase().includes(q))
    .sort((a, b) => newest ? new Date(b.createdAt) - new Date(a.createdAt) : new Date(a.createdAt) - new Date(b.createdAt));
}

function openNoteModal(note = null) {
  if (!currentUser) return;
  const now = new Date();
  els.noteForm.reset();
  els.noteDate.value = selectedDate || todayISO();
  els.deleteNoteButton.classList.remove("show");

  if (note) {
    els.modalTitle.textContent = "Edit Catatan";
    els.noteId.value = note.id;
    els.noteTitle.value = note.title;
    els.noteBody.value = note.body;
    els.noteCategory.value = note.category;
    els.noteDate.value = note.date;
    els.deleteNoteButton.classList.add("show");
  } else {
    els.modalTitle.textContent = "Tambah Catatan";
    els.noteId.value = "";
    els.noteDate.value = currentPage === "calendar" ? selectedDate : toISODate(now);
  }
  els.noteDialog.classList.remove("closing");
  els.noteForm.classList.remove("dragging");
  els.noteForm.style.transform = "";
  els.noteDialog.showModal();
  setTimeout(() => els.noteTitle.focus(), 120);
}

function closeNoteModal() {
  if (!els.noteDialog.open || els.noteDialog.classList.contains("closing")) return;
  els.noteForm.classList.remove("dragging");
  els.noteForm.style.transform = "";
  els.noteDialog.classList.add("closing");
  window.setTimeout(() => {
    els.noteDialog.classList.remove("closing");
    if (els.noteDialog.open) els.noteDialog.close();
    els.noteForm.style.transform = "";
  }, 240);
}

function saveNoteFromForm(event) {
  event.preventDefault();
  if (!currentUser) return;

  const id = els.noteId.value;
  const payload = {
    title: els.noteTitle.value.trim(),
    body: els.noteBody.value.trim(),
    category: els.noteCategory.value,
    date: els.noteDate.value,
  };

  if (!payload.title || !payload.body || !payload.date) {
    showToast("Lengkapi judul, isi, dan tanggal catatan");
    return;
  }

  if (id) {
    notes = notes.map(note => note.id === id ? { ...note, ...payload, updatedAt: new Date().toISOString() } : note);
    showToast("Catatan berhasil diperbarui");
  } else {
    notes.unshift({
      id: makeId("note"),
      ...payload,
      createdAt: new Date().toISOString(),
    });
    showToast("Catatan baru berhasil dibuat");
  }
  saveNotes();
  notifyNotapad("Catatan tersimpan", `Catatan "${payload.title}" berhasil disimpan di NOTAPAD.`);
  closeNoteModal();
  renderAll();
}

function deleteCurrentNote() {
  const id = els.noteId.value;
  if (!id || !currentUser) return;
  notes = notes.filter(note => note.id !== id);
  saveNotes();
  closeNoteModal();
  renderAll();
  showToast("Catatan dihapus");
}

function saveNotes() {
  syncCurrentUserNotes();
}

function openProfileDialog() {
  if (!currentUser) return;
  pendingProfilePhoto = currentUser.photo || "";
  els.profileName.value = currentUser.name || "";
  els.profileDescription.value = currentUser.description || "";
  setProfilePreview(pendingProfilePhoto, currentUser.name);
  updateAccountInfo();
  els.profileDialog.showModal();
  setTimeout(() => els.profileName.focus(), 80);
}

function closeProfileDialog() {
  if (els.profileDialog.open) els.profileDialog.close();
}

function handleProfilePhotoChange(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showToast("Pilih file gambar dari galeri");
    event.target.value = "";
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    showToast("Ukuran foto maksimal 2 MB");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    pendingProfilePhoto = String(reader.result || "");
    setProfilePreview(pendingProfilePhoto, els.profileName.value || currentUser?.name || "User");
  };
  reader.onerror = () => showToast("Foto gagal dibaca");
  reader.readAsDataURL(file);
}

function openRemovePhotoDialog(event) {
  event?.stopPropagation();
  if (!pendingProfilePhoto) {
    showToast("Belum ada foto profil yang bisa dihapus");
    return;
  }
  els.removePhotoDialog.showModal();
}

function closeRemovePhotoDialog() {
  if (els.removePhotoDialog.open) els.removePhotoDialog.close();
}

function confirmRemoveProfilePhoto() {
  pendingProfilePhoto = "";
  els.profilePhotoInput.value = "";
  setProfilePreview("", els.profileName.value || currentUser?.name || "User");
  closeRemovePhotoDialog();
  showToast("Foto profil dihapus dari tampilan");
}

function saveProfileFromForm(event) {
  event.preventDefault();
  if (!currentUser) return;

  const nextName = els.profileName.value.trim();
  const description = els.profileDescription.value.trim();

  if (!nextName) {
    showToast("Nama pengguna wajib diisi");
    els.profileName.focus();
    return;
  }

  const duplicateUser = findUserByName(nextName);
  if (duplicateUser && duplicateUser.id !== currentUser.id) {
    showToast("Nama pengguna sudah dipakai akun lain");
    return;
  }

  currentUser = {
    ...currentUser,
    name: nextName,
    normalizedName: normalizeName(nextName),
    description,
    photo: pendingProfilePhoto,
    updatedAt: new Date().toISOString(),
  };
  db.users[currentUser.id] = currentUser;
  saveDatabase();
  localStorage.setItem(LAST_LOGIN_NAME_KEY, currentUser.name);
  updateProfileUI();
  updateRealtimeClock();
  closeProfileDialog();
  showToast("Profil akun berhasil disimpan");
}

function updateProfileUI() {
  const name = currentUser?.name || "User";
  const photo = currentUser?.photo || "";
  els.avatarInitial.textContent = getInitial(name);
  els.avatarButton.classList.toggle("has-photo", Boolean(photo));

  if (photo) {
    els.avatarImage.src = photo;
    els.avatarImage.removeAttribute("hidden");
  } else {
    els.avatarImage.removeAttribute("src");
    els.avatarImage.setAttribute("hidden", "");
  }

  setProfilePreview(photo, name);
}

function setProfilePreview(photo, name) {
  const hasPhoto = Boolean(photo);
  els.profileInitial.textContent = getInitial(name);
  els.profilePreview.parentElement.classList.toggle("has-photo", hasPhoto);
  els.removePhotoButton.classList.toggle("visible", hasPhoto);
  if (photo) {
    els.profilePreview.src = photo;
    els.profilePreview.removeAttribute("hidden");
  } else {
    els.profilePreview.removeAttribute("src");
    els.profilePreview.setAttribute("hidden", "");
  }
}

function updateAccountInfo() {
  if (!currentUser) return;
  const totalNotes = currentUser.notes?.length || 0;
  const createdDate = formatLongDate(new Date(currentUser.createdAt));
  els.accountInfo.innerHTML = `
    <strong>Database akun lokal</strong>
    <span>${escapeHTML(totalNotes)} catatan tersimpan untuk akun ini.</span>
    <span>Akun dibuat: ${escapeHTML(createdDate)}</span>
  `;
}

function startRealtimeClock() {
  updateRealtimeClock();
  setInterval(updateRealtimeClock, 1000);
}

function updateRealtimeClock() {
  const now = new Date();
  const time = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(now);
  const longDate = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }).format(now);
  const day = new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(now);
  const hour = now.getHours();
  let greet = "Selamat malam";
  if (hour >= 4 && hour < 11) greet = "Selamat pagi";
  else if (hour >= 11 && hour < 15) greet = "Selamat siang";
  else if (hour >= 15 && hour < 18) greet = "Selamat sore";

  els.liveClockText.textContent = time + ":" + String(now.getSeconds()).padStart(2, "0");
  els.liveDateText.textContent = longDate;
  els.liveDayText.textContent = day;
  els.todayLongText.textContent = `Hari ini · ${longDate}`;
  els.greetingText.textContent = `${greet}, ${currentUser?.name || "Pengguna"}`;
}

function applySettings() {
  document.body.classList.toggle("dark", settings.theme === "dark");
  document.body.classList.toggle("text-large", settings.textSize === "large");
  els.themeSetting.value = settings.theme || "light";
  els.textSizeSetting.value = settings.textSize || "normal";
  updateSearchBoxState();
  updateNotificationStatus();
  updateProfileUI();
  updateRealtimeClock();
}

function updateSearchBoxState() {
  const hasHomeQuery = Boolean(els.searchInput?.value.trim());
  els.searchInput?.closest(".search-box")?.classList.toggle("has-query", hasHomeQuery);
}

function bindNoteSheetDrag() {
  const handle = els.noteSheetHandle;
  const sheet = els.noteForm;
  if (!handle || !sheet) return;

  handle.addEventListener("pointerdown", event => {
    if (!els.noteDialog.open) return;
    sheetDragState = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      startTime: performance.now(),
    };
    handle.setPointerCapture(event.pointerId);
    sheet.classList.add("dragging");
    sheet.style.transform = "translateY(0px)";
  });

  handle.addEventListener("pointermove", event => {
    if (!sheetDragState || sheetDragState.pointerId !== event.pointerId) return;
    const deltaY = Math.max(0, event.clientY - sheetDragState.startY);
    sheetDragState.lastY = event.clientY;
    sheet.style.transform = `translateY(${deltaY}px)`;
  });

  const finishDrag = event => {
    if (!sheetDragState || sheetDragState.pointerId !== event.pointerId) return;
    const deltaY = Math.max(0, sheetDragState.lastY - sheetDragState.startY);
    const elapsed = Math.max(1, performance.now() - sheetDragState.startTime);
    const velocity = deltaY / elapsed;
    sheetDragState = null;
    sheet.classList.remove("dragging");

    if (deltaY > 95 || velocity > 0.65) {
      closeNoteModal();
      return;
    }

    sheet.style.transition = "transform .22s ease";
    sheet.style.transform = "translateY(0px)";
    window.setTimeout(() => {
      sheet.style.transition = "";
      sheet.style.transform = "";
    }, 230);
  };

  handle.addEventListener("pointerup", finishDrag);
  handle.addEventListener("pointercancel", finishDrag);
}

function updateNotificationStatus() {
  if (!els.notificationStatus) return;

  if (!("Notification" in window)) {
    els.notificationStatus.textContent = "Browser/perangkat ini belum mendukung notifikasi web.";
    if (els.enableNotificationsButton) els.enableNotificationsButton.disabled = true;
    if (els.testNotificationButton) els.testNotificationButton.disabled = true;
    return;
  }

  const permission = Notification.permission;
  if (permission === "granted" && settings.notificationsEnabled) {
    els.notificationStatus.textContent = "Notifikasi NOTAPAD aktif. Jika izin dimatikan dari pengaturan Android, notifikasi tidak akan dikirim.";
    els.enableNotificationsButton.textContent = "Notifikasi aktif";
    els.testNotificationButton.disabled = false;
  } else if (permission === "denied") {
    els.notificationStatus.textContent = "Notifikasi diblokir. Aktifkan kembali lewat pengaturan aplikasi/browser Android untuk menerima notifikasi.";
    els.enableNotificationsButton.textContent = "Izin diblokir";
    els.testNotificationButton.disabled = true;
    settings.notificationsEnabled = false;
    saveSettings();
  } else {
    els.notificationStatus.textContent = "Notifikasi belum aktif. Tekan tombol aktifkan untuk meminta izin notifikasi Android.";
    els.enableNotificationsButton.textContent = "Aktifkan notifikasi";
    els.testNotificationButton.disabled = false;
  }
}

async function requestNotificationPermission() {
  if (!("Notification" in window)) {
    showToast("Perangkat ini belum mendukung notifikasi");
    updateNotificationStatus();
    return;
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }

  settings.notificationsEnabled = permission === "granted";
  saveSettings();
  updateNotificationStatus();

  if (permission === "granted") {
    showToast("Notifikasi NOTAPAD aktif");
    notifyNotapad("NOTAPAD", "Notifikasi aplikasi berhasil diaktifkan.", true);
  } else {
    showToast("Notifikasi belum diizinkan");
  }
}

async function testNotapadNotification() {
  if (!("Notification" in window)) {
    showToast("Perangkat ini belum mendukung notifikasi");
    return;
  }

  if (Notification.permission !== "granted" || !settings.notificationsEnabled) {
    await requestNotificationPermission();
    return;
  }

  notifyNotapad("NOTAPAD", "Ini adalah contoh notifikasi dari aplikasi catatan.", true);
}

async function notifyNotapad(title, body, force = false) {
  if (!("Notification" in window)) return;
  if (!force && !settings.notificationsEnabled) return;
  if (Notification.permission !== "granted") {
    updateNotificationStatus();
    return;
  }

  playNotificationSound();

  const options = {
    body,
    icon: "assets/icon-192.png",
    badge: "assets/icon-192.png",
    tag: "notapad-notification",
    renotify: true,
    vibrate: [90, 45, 90],
  };

  try {
    if (navigator.serviceWorker?.ready) {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification(title, options);
    } else {
      new Notification(title, options);
    }
  } catch {
    try { new Notification(title, options); } catch {}
  }
}

function playNotificationSound() {
  const audio = els.notificationSound;
  if (!audio) return;
  audio.currentTime = 0;
  audio.play().catch(() => {
    // Browser dapat menolak audio otomatis jika belum ada interaksi user.
  });
}

function createStarterNotes() {
  return [
    {
      id: makeId("note"),
      title: "Rencana aplikasi catatan",
      body: "Membuat aplikasi catatan offline dengan tanggal, waktu real-time, kategori, dan penyimpanan lokal di Android.",
      category: "Penting",
      date: todayISO(),
      createdAt: new Date().toISOString(),
    },
    {
      id: makeId("note"),
      title: "Ide fitur",
      body: "Tambahkan pencarian cepat, pin catatan, mode gelap, dan backup manual.",
      category: "Ide",
      date: addDaysISO(-1),
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: makeId("note"),
      title: "Checklist UI",
      body: "Pastikan ukuran teks, tombol, dan kartu otomatis mengikuti lebar layar user.",
      category: "Tugas",
      date: addDaysISO(-2),
      createdAt: new Date(Date.now() - 172800000).toISOString(),
    },
  ];
}

function makeId(prefix = "id") {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return `${prefix}-${crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeName(name) {
  return String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function getInitial(name) {
  return String(name || "U").trim().charAt(0).toUpperCase() || "U";
}

function todayISO() {
  return toISODate(new Date());
}

function addDaysISO(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseISODate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function relativeDateText(date) {
  const today = parseISODate(todayISO());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((target - today) / 86400000);
  if (diff === 0) return "Hari ini";
  if (diff === -1) return "Kemarin";
  if (diff === 1) return "Besok";
  return new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(date);
}

function formatLongDate(date) {
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric" }).format(date);
}

function parseJSON(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function escapeHTML(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove("show"), 1800);
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
