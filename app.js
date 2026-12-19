(() => {
  "use strict";

  const STORAGE_KEY = "pulselist_tasks_v1";
  const GLOW_KEY = "pulselist_glow_mode_v1";
  const RING_CIRCUMFERENCE = 2 * Math.PI * 42;

  const todayISO = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const addDaysISO = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const makeSampleTasks = () => [
    {
      id: crypto.randomUUID ? crypto.randomUUID() : `t-${Date.now()}-1`,
      title: "Launch neon dashboard concept",
      notes: "Finalize purple, blue, and orange glow tokens before team review.",
      category: "work",
      priority: "high",
      due: todayISO(),
      completed: false,
      createdAt: Date.now() - 40000,
    },
    {
      id: crypto.randomUUID ? crypto.randomUUID() : `t-${Date.now()}-2`,
      title: "Evening run & stretch playlist",
      notes: "30 min tempo run at sunset.",
      category: "personal",
      priority: "medium",
      due: todayISO(),
      completed: false,
      createdAt: Date.now() - 30000,
    },
    {
      id: crypto.randomUUID ? crypto.randomUUID() : `t-${Date.now()}-3`,
      title: "Pay cloud hosting invoice",
      notes: "Check monthly usage spikes first.",
      category: "urgent",
      priority: "high",
      due: addDaysISO(1),
      completed: false,
      createdAt: Date.now() - 20000,
    },
    {
      id: crypto.randomUUID ? crypto.randomUUID() : `t-${Date.now()}-4`,
      title: "Sketch interactive habit tracker ideas",
      notes: "Experiment with radial streak rings.",
      category: "ideas",
      priority: "low",
      due: addDaysISO(3),
      completed: true,
      createdAt: Date.now() - 10000,
    },
  ];

  // State
  let tasks = loadTasks();
  let filter = "all";
  let categoryFilter = "all";
  let searchQuery = "";
  let sortMode = "manual";
  let lastDeleted = null; // { items: [], type: 'single' | 'clear' }
  let toastTimer = null;
  let draggedId = null;
  let previousPercent = null;

  // DOM References
  const el = {
    todayDate: document.getElementById("today-date"),
    glowToggle: document.getElementById("glow-toggle"),
    glowLabel: document.getElementById("glow-label"),
    ringFill: document.getElementById("ring-fill"),
    ringPercent: document.getElementById("ring-percent"),
    statTotal: document.getElementById("stat-total"),
    statActive: document.getElementById("stat-active"),
    statUrgent: document.getElementById("stat-urgent"),
    statDone: document.getElementById("stat-done"),

    form: document.getElementById("task-form"),
    input: document.getElementById("task-input"),
    toggleDetailsBtn: document.getElementById("toggle-details-btn"),
    composerDetails: document.getElementById("composer-details"),
    catInput: document.getElementById("task-category"),
    prioInput: document.getElementById("task-priority"),
    dueInput: document.getElementById("task-due"),
    notesInput: document.getElementById("task-notes"),

    tabs: document.querySelectorAll(".tab-btn"),
    chips: document.querySelectorAll(".chip"),
    searchInput: document.getElementById("search-input"),
    sortSelect: document.getElementById("sort-select"),
    listSummary: document.getElementById("list-summary"),
    clearCompletedBtn: document.getElementById("clear-completed-btn"),
    list: document.getElementById("task-list"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptySubtitle: document.getElementById("empty-subtitle"),

    exportBtn: document.getElementById("export-btn"),
    resetDemoBtn: document.getElementById("reset-demo-btn"),

    editModal: document.getElementById("edit-modal"),
    editForm: document.getElementById("edit-form"),
    editId: document.getElementById("edit-id"),
    editTitle: document.getElementById("edit-title"),
    editCategory: document.getElementById("edit-category"),
    editPriority: document.getElementById("edit-priority"),
    editDue: document.getElementById("edit-due"),
    editNotes: document.getElementById("edit-notes"),
    modalCloseBtn: document.getElementById("modal-close-btn"),
    modalCancelBtn: document.getElementById("modal-cancel-btn"),

    toast: document.getElementById("toast"),
    toastMessage: document.getElementById("toast-message"),
    toastUndoBtn: document.getElementById("toast-undo-btn"),

    fxCanvas: document.getElementById("fx-canvas"),
  };

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return makeSampleTasks();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : makeSampleTasks();
    } catch {
      return makeSampleTasks();
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }

  function initGlowPreference() {
    const mode = localStorage.getItem(GLOW_KEY) || "vibrant";
    applyGlow(mode);
  }

  function applyGlow(mode) {
    const calm = mode === "calm";
    document.body.classList.toggle("calm-glow", calm);
    el.glowLabel.textContent = calm ? "Subtle" : "Vibrant";
    localStorage.setItem(GLOW_KEY, calm ? "calm" : "vibrant");
  }

  function formatDateHeader() {
    const now = new Date();
    const formatted = now.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    el.todayDate.textContent = formatted;
  }

  function formatDueBadge(due) {
    if (!due) return null;
    const today = todayISO();
    const tomorrow = addDaysISO(1);
    if (due === today) return { label: "Today", cls: "is-today" };
    if (due === tomorrow) return { label: "Tomorrow", cls: "" };

    const [y, m, d] = due.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d);
    const label = dateObj.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    return {
      label: due < today ? `Overdue · ${label}` : label,
      cls: due < today ? "is-overdue" : "",
    };
  }

  function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function getFilteredTasks() {
    const today = todayISO();
    const q = searchQuery.trim().toLowerCase();

    let result = tasks.filter((t) => {
      if (filter === "active" && t.completed) return false;
      if (filter === "completed" && !t.completed) return false;
      if (filter === "today" && t.due !== today) return false;
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.notes || ""} ${t.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const prioWeight = { high: 0, medium: 1, low: 2 };
    if (sortMode === "priority") {
      result = [...result].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return (prioWeight[a.priority] ?? 1) - (prioWeight[b.priority] ?? 1);
      });
    } else if (sortMode === "due") {
      result = [...result].sort((a, b) => {
        if (!a.due && !b.due) return 0;
        if (!a.due) return 1;
        if (!b.due) return -1;
        return a.due.localeCompare(b.due);
      });
    } else if (sortMode === "newest") {
      result = [...result].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    return result;
  }

  function updateStats() {
    const total = tasks.length;
    const done = tasks.filter((t) => t.completed).length;
    const active = total - done;
    const urgent = tasks.filter((t) => !t.completed && t.priority === "high").length;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);

    el.statTotal.textContent = String(total);
    el.statActive.textContent = String(active);
    el.statUrgent.textContent = String(urgent);
    el.statDone.textContent = String(done);
    el.ringPercent.textContent = `${percent}%`;

    const offset = RING_CIRCUMFERENCE * (1 - percent / 100);
    el.ringFill.style.strokeDashoffset = String(offset);

    el.clearCompletedBtn.disabled = done === 0;

    if (previousPercent !== null && previousPercent < 100 && percent === 100 && total > 0) {
      burstNeonParticles(window.innerWidth / 2, window.innerHeight * 0.28, 70);
      showToast("All tasks completed! Nice work.", false);
    }
    previousPercent = percent;
  }

  function render() {
    const visible = getFilteredTasks();
    const canDrag = sortMode === "manual" && filter === "all" && categoryFilter === "all" && !searchQuery.trim();

    el.listSummary.textContent = `Showing ${visible.length} ${visible.length === 1 ? "task" : "tasks"}`;
    el.list.innerHTML = "";

    if (visible.length === 0) {
      el.emptyState.hidden = false;
      if (tasks.length === 0) {
        el.emptyTitle.textContent = "Your list is clear";
        el.emptySubtitle.textContent = "Add a task above to light up your workspace.";
      } else {
        el.emptyTitle.textContent = "No matching tasks";
        el.emptySubtitle.textContent = "Try switching filters or clearing your search.";
      }
    } else {
      el.emptyState.hidden = true;
      const frag = document.createDocumentFragment();

      visible.forEach((task) => {
        const li = document.createElement("li");
        li.className = `task-card prio-${task.priority}${task.completed ? " is-completed" : ""}`;
        li.dataset.id = task.id;
        li.draggable = canDrag;

        const dueInfo = formatDueBadge(task.due);
        const catLabel = task.category.charAt(0).toUpperCase() + task.category.slice(1);
        const prioLabel = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);

        li.innerHTML = `
          <span class="drag-handle${canDrag ? "" : " is-disabled"}" title="${canDrag ? "Drag to reorder" : "Switch to Manual Order & All filters to drag"}" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
              <circle cx="5" cy="3.5" r="1.25" /><circle cx="11" cy="3.5" r="1.25" />
              <circle cx="5" cy="8" r="1.25" /><circle cx="11" cy="8" r="1.25" />
              <circle cx="5" cy="12.5" r="1.25" /><circle cx="11" cy="12.5" r="1.25" />
            </svg>
          </span>
          <button type="button" class="check-btn" data-action="toggle" aria-label="${task.completed ? "Mark task incomplete" : "Mark task complete"}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 12.5L10 17.5L19 7" />
            </svg>
          </button>
          <div class="task-body" data-action="dbl-edit">
            <p class="task-title">${escapeHTML(task.title)}</p>
            ${task.notes ? `<p class="task-notes">${escapeHTML(task.notes)}</p>` : ""}
            <div class="task-badges">
              <span class="badge badge-${task.category}">${escapeHTML(catLabel)}</span>
              <span class="badge badge-prio-${task.priority}">${escapeHTML(prioLabel)}</span>
              ${dueInfo ? `<span class="badge badge-due ${task.completed ? "" : dueInfo.cls}">${escapeHTML(dueInfo.label)}</span>` : ""}
            </div>
          </div>
          <div class="task-actions">
            <button type="button" class="icon-btn" data-action="edit" aria-label="Edit task" title="Edit">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </button>
            <button type="button" class="icon-btn btn-del" data-action="delete" aria-label="Delete task" title="Delete">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 6h18" />
                <path d="M8 6V4h8v2" />
                <path d="M19 6l-1 14H6L5 6" />
              </svg>
            </button>
          </div>
        `;

        if (canDrag) attachDragHandlers(li);
        frag.appendChild(li);
      });

      el.list.appendChild(frag);
    }

    updateStats();
  }

  function attachDragHandlers(li) {
    li.addEventListener("dragstart", (e) => {
      draggedId = li.dataset.id;
      li.classList.add("is-dragging");
      e.dataTransfer.effectAllowed = "move";
      try {
        e.dataTransfer.setData("text/plain", draggedId);
      } catch {
        // Fallback for older browsers
      }
    });

    li.addEventListener("dragend", () => {
      draggedId = null;
      document.querySelectorAll(".task-card").forEach((card) => {
        card.classList.remove("is-dragging", "is-drag-over");
      });
    });

    li.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (!draggedId || draggedId === li.dataset.id) return;
      li.classList.add("is-drag-over");
    });

    li.addEventListener("dragleave", () => {
      li.classList.remove("is-drag-over");
    });

    li.addEventListener("drop", (e) => {
      e.preventDefault();
      li.classList.remove("is-drag-over");
      const targetId = li.dataset.id;
      if (!draggedId || draggedId === targetId) return;

      const fromIdx = tasks.findIndex((t) => t.id === draggedId);
      const toIdx = tasks.findIndex((t) => t.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return;

      const [moved] = tasks.splice(fromIdx, 1);
      tasks.splice(toIdx, 0, moved);
      saveTasks();
      render();
    });
  }

  function addTask(e) {
    e.preventDefault();
    const title = el.input.value.trim();
    if (!title) return;

    const newTask = {
      id: crypto.randomUUID ? crypto.randomUUID() : `t-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      title,
      notes: el.notesInput.value.trim(),
      category: el.catInput.value,
      priority: el.prioInput.value,
      due: el.dueInput.value,
      completed: false,
      createdAt: Date.now(),
    };

    tasks.unshift(newTask);
    saveTasks();

    el.input.value = "";
    el.notesInput.value = "";
    el.dueInput.value = "";

    // If currently looking at Completed, switch to All so user sees the new task
    if (filter === "completed") {
      setFilter("all");
    } else {
      render();
    }
    el.input.focus();
  }

  function toggleTask(id, btnEl) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    saveTasks();

    if (task.completed && btnEl) {
      const rect = btnEl.getBoundingClientRect();
      burstNeonParticles(rect.left + rect.width / 2, rect.top + rect.height / 2, 18);
    }
    render();
  }

  function deleteTask(id) {
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const [removed] = tasks.splice(idx, 1);
    lastDeleted = { items: [{ task: removed, index: idx }], type: "single" };
    saveTasks();
    render();
    showToast("Task deleted", true);
  }

  function clearCompleted() {
    const removed = [];
    tasks.forEach((task, index) => {
      if (task.completed) removed.push({ task, index });
    });
    if (removed.length === 0) return;
    tasks = tasks.filter((t) => !t.completed);
    lastDeleted = { items: removed, type: "clear" };
    saveTasks();
    render();
    showToast(`Cleared ${removed.length} completed ${removed.length === 1 ? "task" : "tasks"}`, true);
  }

  function undoDelete() {
    if (!lastDeleted) return;
    const restored = [...lastDeleted.items].sort((a, b) => a.index - b.index);
    restored.forEach(({ task, index }) => {
      const safeIndex = Math.min(index, tasks.length);
      tasks.splice(safeIndex, 0, task);
    });
    lastDeleted = null;
    saveTasks();
    hideToast();
    render();
  }

  function showToast(message, canUndo) {
    clearTimeout(toastTimer);
    el.toastMessage.textContent = message;
    el.toastUndoBtn.hidden = !canUndo;
    el.toast.hidden = false;
    toastTimer = setTimeout(hideToast, canUndo ? 5000 : 2800);
  }

  function hideToast() {
    el.toast.hidden = true;
    clearTimeout(toastTimer);
  }

  function openEditModal(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    el.editId.value = task.id;
    el.editTitle.value = task.title;
    el.editCategory.value = task.category;
    el.editPriority.value = task.priority;
    el.editDue.value = task.due || "";
    el.editNotes.value = task.notes || "";
    el.editModal.hidden = false;
    setTimeout(() => el.editTitle.focus(), 40);
  }

  function closeEditModal() {
    el.editModal.hidden = true;
  }

  function saveEdit(e) {
    e.preventDefault();
    const id = el.editId.value;
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    const title = el.editTitle.value.trim();
    if (!title) return;

    task.title = title;
    task.category = el.editCategory.value;
    task.priority = el.editPriority.value;
    task.due = el.editDue.value;
    task.notes = el.editNotes.value.trim();

    saveTasks();
    closeEditModal();
    render();
    showToast("Task updated", false);
  }

  function setFilter(next) {
    filter = next;
    el.tabs.forEach((btn) => {
      const active = btn.dataset.filter === next;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    render();
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pulselist-tasks-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported tasks as JSON", false);
  }

  function resetSample() {
    tasks = makeSampleTasks();
    saveTasks();
    previousPercent = null;
    setFilter("all");
    showToast("Sample tasks restored", false);
  }

  // ---------- Subtle Neon Particle FX ----------
  const fxCtx = el.fxCanvas.getContext("2d");
  const FX_COLORS = ["#a855f7", "#c084fc", "#00d4ff", "#5ce1ff", "#ff6b2b", "#ff9457"];
  let particles = [];
  let fxRunning = false;

  function resizeFx() {
    el.fxCanvas.width = window.innerWidth;
    el.fxCanvas.height = window.innerHeight;
  }

  function burstNeonParticles(x, y, count) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    resizeFx();
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 2.2 + Math.random() * 5.2;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 2.5 + Math.random() * 3.5,
        color: FX_COLORS[Math.floor(Math.random() * FX_COLORS.length)],
        life: 1,
        decay: 0.018 + Math.random() * 0.018,
      });
    }
    if (!fxRunning) {
      fxRunning = true;
      requestAnimationFrame(stepFx);
    }
  }

  function stepFx() {
    fxCtx.clearRect(0, 0, el.fxCanvas.width, el.fxCanvas.height);
    particles = particles.filter((p) => p.life > 0);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.life -= p.decay;
      fxCtx.globalAlpha = Math.max(0, p.life);
      fxCtx.fillStyle = p.color;
      fxCtx.shadowColor = p.color;
      fxCtx.shadowBlur = 10;
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      fxCtx.fill();
    }
    fxCtx.globalAlpha = 1;
    if (particles.length > 0) {
      requestAnimationFrame(stepFx);
    } else {
      fxRunning = false;
      fxCtx.clearRect(0, 0, el.fxCanvas.width, el.fxCanvas.height);
    }
  }

  // ---------- Event Wiring ----------
  el.form.addEventListener("submit", addTask);

  el.toggleDetailsBtn.addEventListener("click", () => {
    const isOpen = !el.composerDetails.hidden;
    el.composerDetails.hidden = isOpen;
    el.toggleDetailsBtn.setAttribute("aria-expanded", String(!isOpen));
  });

  el.glowToggle.addEventListener("click", () => {
    const isCalm = document.body.classList.contains("calm-glow");
    applyGlow(isCalm ? "vibrant" : "calm");
  });

  el.tabs.forEach((btn) => {
    btn.addEventListener("click", () => setFilter(btn.dataset.filter));
  });

  el.chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      categoryFilter = chip.dataset.cat;
      el.chips.forEach((c) => c.classList.toggle("is-active", c === chip));
      render();
    });
  });

  el.searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    render();
  });

  el.sortSelect.addEventListener("change", (e) => {
    sortMode = e.target.value;
    render();
  });

  el.clearCompletedBtn.addEventListener("click", clearCompleted);
  el.toastUndoBtn.addEventListener("click", undoDelete);
  el.exportBtn.addEventListener("click", exportJSON);
  el.resetDemoBtn.addEventListener("click", resetSample);

  // Task list delegation
  el.list.addEventListener("click", (e) => {
    const actionEl = e.target.closest("[data-action]");
    if (!actionEl) return;
    const card = e.target.closest(".task-card");
    if (!card) return;
    const id = card.dataset.id;
    const action = actionEl.dataset.action;

    if (action === "toggle") toggleTask(id, actionEl);
    else if (action === "edit") openEditModal(id);
    else if (action === "delete") deleteTask(id);
  });

  el.list.addEventListener("dblclick", (e) => {
    const body = e.target.closest(".task-body");
    if (!body) return;
    const card = e.target.closest(".task-card");
    if (card) openEditModal(card.dataset.id);
  });

  // Modal events
  el.editForm.addEventListener("submit", saveEdit);
  el.modalCloseBtn.addEventListener("click", closeEditModal);
  el.modalCancelBtn.addEventListener("click", closeEditModal);
  el.editModal.addEventListener("click", (e) => {
    if (e.target === el.editModal) closeEditModal();
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

    if (e.key === "Escape" && !el.editModal.hidden) {
      closeEditModal();
      return;
    }

    if ((e.key === "/" || (e.key === "n" && !isTyping)) && !isTyping && el.editModal.hidden) {
      e.preventDefault();
      el.input.focus();
    }
  });

  window.addEventListener("resize", resizeFx);

  // Initial render
  formatDateHeader();
  initGlowPreference();
  resizeFx();
  render();
})();
