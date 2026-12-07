const projectRows = [...document.querySelectorAll("#project-list .project-row")];
const filterButtons = [...document.querySelectorAll(".filter-tab")];
const searchInput = document.querySelector("#project-search");
const emptyState = document.querySelector("#empty-state");
const toast = document.querySelector("#toast");
const pageViews = [...document.querySelectorAll("[data-page]")];
const navItems = [...document.querySelectorAll(".main-nav .nav-item")];
const breadcrumb = document.querySelector("#breadcrumb-current");
const projectEditDialog = document.querySelector("#project-edit-dialog");
const projectEditForm = document.querySelector("#project-edit-form");
const taskCreateDialog = document.querySelector("#task-create-dialog");
const taskCreateForm = document.querySelector("#task-create-form");
const taskEditDialog = document.querySelector("#task-edit-dialog");
const taskEditForm = document.querySelector("#task-edit-form");
const taskDeleteDialog = document.querySelector("#task-delete-dialog");
const taskStatusLabels = {
  todo: "Belum dimulai",
  in_progress: "Berjalan",
  done: "Selesai",
};
const projectDescriptions = {
  "market-research": {
    summary: "Research Agent menyelesaikan analisis awal dan menunggu pemeriksaan manusia.",
    objective: "Mengumpulkan informasi pasar, merangkum temuan, dan menyiapkan dasar untuk rancangan teknis.",
    instruction: "Riset kebutuhan dan ukuran pasar untuk produk baru; sertakan sumber serta batasan.",
    currentStage: "Review hasil riset",
    agents: [
      ["Menunggu review", "Hasil riset siap diperiksa", "pending"],
      ["Menunggu Research", "Dimulai setelah review disetujui", "waiting"],
      ["Menunggu Tech", "Pemeriksaan kualitas tahap akhir", "waiting"],
    ],
  },
  "fintech-competitors": {
    summary: "Analisis kompetitor sedang berjalan dan sudah memasuki tahap rancangan teknis.",
    objective: "Membandingkan produk fintech di pasar dan menyusun rekomendasi teknis berdasarkan temuan.",
    instruction: "Bandingkan fitur, positioning, dan model bisnis kompetitor fintech utama.",
    currentStage: "Tech Agent",
    agents: [
      ["Selesai", "Analisis pasar tersedia", "done"],
      ["Berjalan", "Menyusun solusi teknis", "running"],
      ["Menunggu Tech", "Pemeriksaan setelah rancangan siap", "waiting"],
    ],
  },
  "content-strategy": {
    summary: "Strategi konten kuartal 1 telah melewati Research, Tech, dan QA.",
    objective: "Menyusun rencana konten kuartal yang siap ditinjau dan dijalankan oleh tim.",
    instruction: "Susun strategi konten kuartal 1 dengan tema, kanal, dan rencana publikasi.",
    currentStage: "Selesai",
    agents: [
      ["Selesai", "Temuan riset tersimpan", "done"],
      ["Selesai", "Rancangan teknis tersimpan", "done"],
      ["Lolos", "Semua pemeriksaan terpenuhi", "done"],
    ],
  },
  "regional-expansion": {
    summary: "Proyek masih berupa draft dan belum memulai eksekusi agents.",
    objective: "Menyiapkan rencana ekspansi regional setelah instruksi proyek disetujui.",
    instruction: "Buat rencana ekspansi regional, termasuk prioritas pasar dan kebutuhan operasional.",
    currentStage: "Belum dimulai",
    agents: [
      ["Belum dimulai", "Menunggu instruksi proyek", "waiting"],
      ["Menunggu Research", "Belum ada hasil riset", "waiting"],
      ["Menunggu Tech", "Belum ada rancangan", "waiting"],
    ],
  },
};

const PROJECT_FIELDS_KEY = "blay.project-fields.v1";
let savedProjectFields = {};
try {
  const storedFields = JSON.parse(window.localStorage.getItem(PROJECT_FIELDS_KEY) || "{}");
  if (storedFields && typeof storedFields === "object" && !Array.isArray(storedFields)) {
    savedProjectFields = storedFields;
  }
} catch {
  savedProjectFields = {};
}

let activeFilter = "all";
let toastTimer;

function getProjectFields(projectId) {
  const row = projectRows.find((item) => item.dataset.projectId === projectId);
  const defaults = projectDescriptions[projectId];
  const stored = savedProjectFields[projectId];
  const saved = stored && typeof stored === "object" ? stored : {};
  return {
    name: typeof saved.name === "string"
      ? saved.name
      : row.querySelector(".project-name strong").textContent.trim(),
    objective: typeof saved.objective === "string" ? saved.objective : defaults.objective,
    instruction: typeof saved.instruction === "string" ? saved.instruction : defaults.instruction,
    tasks: Array.isArray(saved.tasks)
      ? saved.tasks.filter((task) => task
        && typeof task.id === "string"
        && typeof task.name === "string"
        && typeof task.dueDate === "string"
        && Object.hasOwn(taskStatusLabels, task.status))
      : [],
  };
}

function persistProjectFields() {
  try {
    window.localStorage.setItem(PROJECT_FIELDS_KEY, JSON.stringify(savedProjectFields));
    return true;
  } catch {
    return false;
  }
}

function applyProjectFields(projectId) {
  const fields = getProjectFields(projectId);
  document.querySelectorAll("[data-project-id]").forEach((row) => {
    if (row.dataset.projectId !== projectId) return;
    const title = row.querySelector(".project-name strong");
    if (title) title.textContent = fields.name;
    row.dataset.name = fields.name.toLocaleLowerCase("id");
    if (row.hasAttribute("aria-label")) row.setAttribute("aria-label", `Buka proyek ${fields.name}`);
  });
}

for (const projectId of Object.keys(projectDescriptions)) {
  applyProjectFields(projectId);
}

function currentRoute() {
  const [path, section] = window.location.hash.slice(1).split("#", 2);
  if (path === "/projects") return { page: "projects", section: "" };

  const detailMatch = path.match(/^\/projects\/([a-z0-9-]+)$/);
  if (detailMatch && projectDescriptions[detailMatch[1]]) {
    return { page: "project-detail", projectId: detailMatch[1], section: "" };
  }

  return { page: "dashboard", section };
}

function renderProjectDetail(projectId) {
  const row = projectRows.find((item) => item.dataset.projectId === projectId);
  const description = projectDescriptions[projectId];
  if (!row || !description) return;

  const title = row.querySelector(".project-name strong").textContent.trim();
  const status = row.querySelector(".status-chip");
  const progress = row.querySelector(".project-progress");
  const progressValue = progress.querySelector(".progress-track span").style.width;
  const statusElement = document.querySelector("#detail-project-status");
  const statusDot = document.createElement("span");
  statusDot.setAttribute("aria-hidden", "true");

  document.querySelector("#detail-project-icon").textContent = row.querySelector(".project-icon").textContent.trim();
  document.querySelector("#detail-project-name").textContent = title;
  document.querySelector("#detail-updated").textContent = row.querySelector(".project-name small").textContent.trim();
  statusElement.className = `status-chip ${[...status.classList].find((name) => ["pending", "running", "done", "draft"].includes(name))}`;
  statusElement.replaceChildren(statusDot, document.createTextNode(status.textContent.trim()));
  document.querySelector("#detail-summary").textContent = description.summary;
  document.querySelector("#detail-progress-label").textContent = progress.querySelector("small").textContent.trim();
  document.querySelector("#detail-progress-bar").style.width = progressValue;
  document.querySelector("#detail-current-stage").textContent = description.currentStage;
  const fields = getProjectFields(projectId);
  document.querySelector("#detail-objective").textContent = fields.objective;
  document.querySelector("#detail-instruction").textContent = fields.instruction;
  renderProjectTasks(projectId);

  document.querySelectorAll("[data-agent-step]").forEach((step, index) => {
    const [label, note, state] = description.agents[index];
    step.classList.remove("step-done", "step-running", "step-pending", "step-waiting");
    step.classList.add(`step-${state}`);
    step.querySelector(".detail-agent-copy small").textContent = note;
    step.querySelector(".detail-agent-state").textContent = label;
  });
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidDateKey(dateKey) {
  const parts = dateKey.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part) || part < 1)) {
    return false;
  }
  return localDateKey(new Date(parts[0], parts[1] - 1, parts[2])) === dateKey;
}

function formatTaskDate(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function renderProjectTasks(projectId) {
  const tasks = getProjectFields(projectId).tasks;
  const list = document.querySelector("#task-list");
  const emptyState = document.querySelector("#task-empty");
  document.querySelector("#task-count").textContent = String(tasks.length);
  list.replaceChildren();
  emptyState.hidden = tasks.length > 0;

  for (const task of tasks) {
    const item = document.createElement("article");
    item.className = "task-item";
    item.setAttribute("role", "listitem");

    const copy = document.createElement("div");
    copy.className = "task-copy";
    const name = document.createElement("strong");
    name.className = "task-name";
    name.textContent = task.name;
    const dueDate = document.createElement("span");
    dueDate.className = "task-due-date";
    dueDate.textContent = `Tenggat ${formatTaskDate(task.dueDate)}`;
    copy.append(name, dueDate);

    const status = document.createElement("select");
    status.className = `task-status-select ${task.status}`;
    status.dataset.taskId = task.id;
    status.dataset.previousStatus = task.status;
    status.setAttribute("aria-label", `Status tugas: ${task.name}`);
    for (const [value, label] of Object.entries(taskStatusLabels)) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      status.append(option);
    }
    status.value = task.status;
    const editButton = document.createElement("button");
    editButton.className = "task-edit-button";
    editButton.type = "button";
    editButton.dataset.taskId = task.id;
    editButton.setAttribute("aria-label", `Edit tugas ${task.name}`);
    editButton.textContent = "Edit";
    const deleteButton = document.createElement("button");
    deleteButton.className = "task-delete-button";
    deleteButton.type = "button";
    deleteButton.dataset.taskId = task.id;
    deleteButton.setAttribute("aria-label", `Hapus tugas ${task.name}`);
    deleteButton.textContent = "Hapus";
    item.append(copy, status, editButton, deleteButton);

    if (task.status !== "done" && task.dueDate < localDateKey()) {
      const overdue = document.createElement("span");
      overdue.className = "task-overdue";
      overdue.textContent = "Terlambat";
      item.append(overdue);
    }
    list.append(item);
  }
}

document.querySelector("#task-list").addEventListener("change", (event) => {
  const statusControl = event.target.closest("select[data-task-id]");
  if (!statusControl) return;

  const { projectId } = currentRoute();
  const taskId = statusControl.dataset.taskId;
  const nextStatus = statusControl.value;
  const fields = getProjectFields(projectId);
  const task = fields.tasks.find((item) => item.id === taskId);
  if (!task || !Object.hasOwn(taskStatusLabels, nextStatus)) {
    statusControl.value = statusControl.dataset.previousStatus;
    return;
  }

  const previousStatus = task.status;
  const previousProjectData = savedProjectFields[projectId];
  savedProjectFields[projectId] = {
    ...fields,
    tasks: fields.tasks.map((item) => item.id === taskId
      ? { ...item, status: nextStatus }
      : item),
  };

  if (!persistProjectFields()) {
    if (previousProjectData === undefined) delete savedProjectFields[projectId];
    else savedProjectFields[projectId] = previousProjectData;
    statusControl.value = previousStatus;
    showToast("Status tidak tersimpan. Periksa penyimpanan browser.");
    return;
  }

  renderProjectTasks(projectId);
  showToast("Status tugas disimpan di browser ini.");
});

function openTaskEditor(projectId, taskId) {
  const task = getProjectFields(projectId).tasks.find((item) => item.id === taskId);
  if (!task) {
    showToast("Tugas tidak ditemukan pada proyek ini.");
    return;
  }

  taskEditDialog.dataset.projectId = projectId;
  taskEditDialog.dataset.taskId = taskId;
  document.querySelector("#edit-task-name").value = task.name;
  document.querySelector("#edit-task-status").value = task.status;
  document.querySelector("#edit-task-due-date").value = task.dueDate;
  taskEditForm.querySelectorAll("input, select").forEach((field) => field.setCustomValidity(""));
  taskEditDialog.showModal();
  document.querySelector("#edit-task-name").focus();
}

document.querySelector("#task-list").addEventListener("click", (event) => {
  const deleteButton = event.target.closest(".task-delete-button[data-task-id]");
  if (deleteButton) {
    const { projectId } = currentRoute();
    const task = projectId && getProjectFields(projectId).tasks.find((item) => item.id === deleteButton.dataset.taskId);
    if (!task) {
      showToast("Tugas tidak ditemukan pada proyek ini.");
      return;
    }
    taskDeleteDialog.dataset.projectId = projectId;
    taskDeleteDialog.dataset.taskId = task.id;
    document.querySelector("#task-delete-name").textContent = `“${task.name}”`;
    taskDeleteDialog.showModal();
    document.querySelector("#confirm-task-delete").focus();
    return;
  }

  const button = event.target.closest(".task-edit-button[data-task-id]");
  if (!button) return;
  const { projectId } = currentRoute();
  if (projectId) openTaskEditor(projectId, button.dataset.taskId);
});

document.querySelectorAll("#close-task-delete, #cancel-task-delete").forEach((button) => {
  button.addEventListener("click", () => taskDeleteDialog.close());
});

document.querySelector("#confirm-task-delete").addEventListener("click", () => {
  const projectId = taskDeleteDialog.dataset.projectId;
  const taskId = taskDeleteDialog.dataset.taskId;
  if (!projectDescriptions[projectId] || !taskId) {
    taskDeleteDialog.close();
    showToast("Tugas tidak ditemukan pada proyek ini.");
    return;
  }

  const fields = getProjectFields(projectId);
  const taskExists = fields.tasks.some((task) => task.id === taskId);
  if (!taskExists) {
    taskDeleteDialog.close();
    showToast("Tugas tidak ditemukan pada proyek ini.");
    return;
  }

  const previousProjectData = savedProjectFields[projectId];
  savedProjectFields[projectId] = {
    ...fields,
    tasks: fields.tasks.filter((task) => task.id !== taskId),
  };

  if (!persistProjectFields()) {
    if (previousProjectData === undefined) delete savedProjectFields[projectId];
    else savedProjectFields[projectId] = previousProjectData;
    showToast("Tugas tidak terhapus. Periksa penyimpanan browser.");
    return;
  }

  taskDeleteDialog.close();
  renderProjectTasks(projectId);
  showToast("Tugas dihapus dari proyek ini.");
});

document.querySelectorAll("#close-task-edit, #cancel-task-edit").forEach((button) => {
  button.addEventListener("click", () => taskEditDialog.close());
});

taskEditForm.querySelectorAll("input, select").forEach((field) => {
  field.addEventListener("input", () => field.setCustomValidity(""));
  field.addEventListener("change", () => field.setCustomValidity(""));
});

taskEditForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const projectId = taskEditDialog.dataset.projectId;
  const taskId = taskEditDialog.dataset.taskId;
  const nameField = document.querySelector("#edit-task-name");
  const statusField = document.querySelector("#edit-task-status");
  const dueDateField = document.querySelector("#edit-task-due-date");
  const name = nameField.value.trim();
  const status = statusField.value;
  const dueDate = dueDateField.value;

  nameField.setCustomValidity(
    name.length < 2 || name.length > 120 ? "Nama tugas harus terdiri dari 2–120 karakter." : "",
  );
  statusField.setCustomValidity(
    Object.hasOwn(taskStatusLabels, status) ? "" : "Pilih status tugas yang tersedia.",
  );
  dueDateField.setCustomValidity(dueDate ? "" : "Tenggat wajib diisi.");
  if (!taskEditForm.reportValidity()) return;
  if (!isValidDateKey(dueDate)) {
    dueDateField.setCustomValidity("Masukkan tanggal tenggat yang valid.");
    dueDateField.reportValidity();
    return;
  }

  const fields = getProjectFields(projectId);
  if (!projectDescriptions[projectId] || !fields.tasks.some((task) => task.id === taskId)) {
    showToast("Tugas tidak ditemukan pada proyek ini.");
    return;
  }

  const previousProjectData = savedProjectFields[projectId];
  savedProjectFields[projectId] = {
    ...fields,
    tasks: fields.tasks.map((task) => task.id === taskId
      ? { ...task, name, status, dueDate }
      : task),
  };

  if (!persistProjectFields()) {
    if (previousProjectData === undefined) delete savedProjectFields[projectId];
    else savedProjectFields[projectId] = previousProjectData;
    showToast("Perubahan tidak tersimpan. Periksa penyimpanan browser.");
    return;
  }

  renderProjectTasks(projectId);
  taskEditDialog.close();
  showToast("Perubahan tugas disimpan di browser ini.");
});

function renderRoute() {
  const { page, section, projectId } = currentRoute();

  for (const view of pageViews) {
    view.hidden = view.dataset.page !== page;
  }

  const navPage = page === "project-detail" ? "projects" : page;
  const detailRow = projectRows.find((row) => row.dataset.projectId === projectId);
  if (page === "project-detail") {
    const projectName = detailRow
      ? detailRow.querySelector(".project-name strong").textContent.trim()
      : "Detail proyek";
    breadcrumb.textContent = `Semua proyek / ${projectName}`;
  } else {
    breadcrumb.textContent = page === "projects" ? "Semua proyek" : "Ringkasan";
  }
  if (page === "project-detail") renderProjectDetail(projectId);
  const matchingSection = navItems.some((item) => item.dataset.section === section);

  for (const item of navItems) {
    const isActive = matchingSection
      ? item.dataset.section === section
      : item.dataset.route === navPage;
    item.classList.toggle("active", Boolean(isActive));
    if (isActive) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  }

  window.requestAnimationFrame(() => {
    if (section) {
      document.getElementById(section)?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });
}

if (!window.location.hash.startsWith("#/")) {
  window.history.replaceState(null, "", "#/dashboard");
}
window.addEventListener("hashchange", renderRoute);
renderRoute();

for (const row of projectRows) {
  row.setAttribute("tabindex", "0");
  row.setAttribute("role", "link");
  row.setAttribute("aria-label", `Buka proyek ${row.querySelector(".project-name strong").textContent.trim()}`);
  row.addEventListener("click", (event) => {
    if (event.target.closest("button, a")) return;
    window.location.hash = `#/projects/${row.dataset.projectId}`;
  });
  row.addEventListener("keydown", (event) => {
    if (event.target !== row || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    window.location.hash = `#/projects/${row.dataset.projectId}`;
  });
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2600);
}

function openProjectEditor(projectId) {
  const fields = getProjectFields(projectId);
  projectEditDialog.dataset.projectId = projectId;
  document.querySelector("#edit-project-name").value = fields.name;
  document.querySelector("#edit-project-objective").value = fields.objective;
  document.querySelector("#edit-project-instruction").value = fields.instruction;
  projectEditForm.querySelectorAll("input, textarea").forEach((field) => field.setCustomValidity(""));
  projectEditDialog.showModal();
  document.querySelector("#edit-project-name").focus();
}

document.querySelector("#edit-project-button").addEventListener("click", () => {
  const { projectId } = currentRoute();
  if (projectId) openProjectEditor(projectId);
});

document.querySelectorAll("#cancel-project-edit, #dismiss-project-edit").forEach((button) => {
  button.addEventListener("click", () => projectEditDialog.close());
});

projectEditForm.querySelectorAll("input, textarea").forEach((field) => {
  field.addEventListener("input", () => field.setCustomValidity(""));
});

projectEditForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const projectId = projectEditDialog.dataset.projectId;
  const fields = {
    name: document.querySelector("#edit-project-name").value.trim(),
    objective: document.querySelector("#edit-project-objective").value.trim(),
    instruction: document.querySelector("#edit-project-instruction").value.trim(),
  };
  const constraints = [
    ["#edit-project-name", fields.name, 2],
    ["#edit-project-objective", fields.objective, 5],
    ["#edit-project-instruction", fields.instruction, 5],
  ];
  let valid = true;
  for (const [selector, value, minimum] of constraints) {
    const field = document.querySelector(selector);
    field.setCustomValidity(value.length < minimum ? `Isi minimal ${minimum} karakter.` : "");
    if (!field.reportValidity()) valid = false;
  }
  if (!valid || !projectDescriptions[projectId]) return;

  savedProjectFields[projectId] = { ...getProjectFields(projectId), ...fields };
  const persisted = persistProjectFields();

  applyProjectFields(projectId);
  updateProjects();
  if (currentRoute().projectId === projectId) renderProjectDetail(projectId);
  projectEditDialog.close();
  showToast(persisted
    ? "Perubahan proyek disimpan di browser ini."
    : "Perubahan diterapkan sementara, tetapi browser tidak dapat menyimpannya.");
});

function openTaskDialog() {
  const { projectId } = currentRoute();
  if (!projectId || !projectDescriptions[projectId]) return;

  taskCreateDialog.dataset.projectId = projectId;
  taskCreateForm.reset();
  document.querySelector("#new-task-name").setCustomValidity("");
  document.querySelector("#new-task-due-date").setCustomValidity("");
  taskCreateDialog.showModal();
  document.querySelector("#new-task-name").focus();
}

document.querySelector("#add-task-button").addEventListener("click", openTaskDialog);
document.querySelectorAll("#cancel-task-dialog, #dismiss-task-dialog").forEach((button) => {
  button.addEventListener("click", () => taskCreateDialog.close());
});
taskCreateForm.querySelectorAll("input").forEach((field) => {
  field.addEventListener("input", () => field.setCustomValidity(""));
});

taskCreateForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const projectId = taskCreateDialog.dataset.projectId;
  const nameField = document.querySelector("#new-task-name");
  const dueDateField = document.querySelector("#new-task-due-date");
  const name = nameField.value.trim();
  const dueDate = dueDateField.value;
  const status = document.querySelector("#new-task-status").value;

  nameField.setCustomValidity(name.length < 2 ? "Nama tugas minimal 2 karakter." : "");
  dueDateField.setCustomValidity(dueDate ? "" : "Tenggat wajib diisi.");
  if (!taskCreateForm.reportValidity()) return;

  if (!isValidDateKey(dueDate)) {
    dueDateField.setCustomValidity("Masukkan tanggal tenggat yang valid.");
    dueDateField.reportValidity();
    return;
  }
  if (!projectDescriptions[projectId] || !Object.hasOwn(taskStatusLabels, status)) return;

  const fields = getProjectFields(projectId);
  const id = typeof window.crypto?.randomUUID === "function"
    ? window.crypto.randomUUID()
    : `task-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const task = { id, name, status, dueDate, createdAt: new Date().toISOString() };
  savedProjectFields[projectId] = { ...fields, tasks: [...fields.tasks, task] };
  const persisted = persistProjectFields();

  renderProjectTasks(projectId);
  taskCreateDialog.close();
  showToast(persisted
    ? "Tugas disimpan di browser ini."
    : "Tugas ditambahkan sementara, tetapi browser tidak dapat menyimpannya.");
});

function updateProjects() {
  const query = searchInput.value.trim().toLocaleLowerCase("id");
  let visibleCount = 0;
  const matchesName = (row) => row
    .querySelector(".project-name strong")
    .textContent
    .trim()
    .toLocaleLowerCase("id")
    .includes(query);

  for (const row of projectRows) {
    const matchesFilter = activeFilter === "all"
      || row.dataset.status === activeFilter;
    const matchesQuery = matchesName(row);
    const visible = matchesFilter && matchesQuery;
    row.hidden = !visible;
    if (visible) visibleCount += 1;
  }

  for (const button of filterButtons) {
    const filter = button.dataset.filter;
    const count = projectRows.filter((row) => {
      const matchesFilter = filter === "all" || row.dataset.status === filter;
      return matchesFilter && matchesName(row);
    }).length;
    const countLabel = button.querySelector("span");
    if (countLabel) countLabel.textContent = String(count);
  }

  emptyState.hidden = visibleCount !== 0;
}

for (const button of filterButtons) {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((item) => item.classList.toggle("active", item === button));
    updateProjects();
  });
}

searchInput.addEventListener("input", updateProjects);
updateProjects();

document.querySelectorAll("[data-preview-action]").forEach((button) => {
  button.addEventListener("click", () => {
    showToast(`${button.dataset.previewAction}: aksi ini hanya tampilan preview.`);
  });
});

document.querySelectorAll("#new-project, #new-project-all").forEach((button) => {
  button.addEventListener("click", () => {
    showToast("Form proyek baru belum terhubung pada kerangka statis ini.");
  });
});

document.querySelectorAll(".row-menu").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    showToast("Menu proyek tampil sebagai placeholder preview.");
  });
});

