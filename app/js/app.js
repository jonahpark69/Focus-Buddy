document.addEventListener("DOMContentLoaded", () => {
  const left = {
    timer: document.getElementById("timer"),
    intention: document.getElementById("intention"),
    checklist: document.getElementById("checklist"),
    durationOptions: document.getElementById("durationOptions"),
    durationCustom: document.getElementById("customDuration"),
    startBtn: document.getElementById("startBtn"),
    stopBtn: document.getElementById("stopBtn")
  };

  const right = {
    currentTask: document.getElementById("currentTask"),
    currentTaskTitle: document.getElementById("currentTaskTitle"),
    currentTaskStatus: document.getElementById("currentTaskStatus"),
    todayList: document.getElementById("todayList"),
    backlogList: document.getElementById("backlogList"),
    addTaskInput: document.getElementById("addTaskInput"),
    addTaskBtn: document.getElementById("addTaskBtn"),
    statsBtn: document.getElementById("statsBtn")
  };

  const leftReady = Object.values(left).every(Boolean);
  const rightReady = Object.values(right).every(Boolean);

  if (!leftReady && !rightReady) {
    return;
  }

  if (leftReady) {
    console.log("Partie gauche prete");
  }

  const LEFT_STORAGE_KEY = "focus-left-state";
  const RIGHT_STORAGE_KEY = "focus-right-state";

  const clampMinutes = (value) => {
    const parsed = parseInt(value, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      return 1;
    }
    return parsed;
  };

  const formatTime = (totalSeconds) => {
    const safeSeconds = Math.max(0, totalSeconds);
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const seconds = safeSeconds % 60;
    const pad = (num) => String(num).padStart(2, "0");
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  };

  const readLeftState = () => {
    const raw = localStorage.getItem(LEFT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  };

  const updateCurrentTaskFromLeft = (state) => {
    if (!rightReady) {
      return;
    }
    const data = state || readLeftState() || {};
    const title = typeof data.intention === "string" && data.intention.trim()
      ? data.intention.trim()
      : "Aucune intention";
    right.currentTaskTitle.textContent = title;

    const statusMap = {
      "en attente": "En attente",
      "en cours": "En cours",
      "terminee": "Terminee"
    };
    const statusText = statusMap[data.sessionState] || "En attente";
    right.currentTaskStatus.textContent = statusText;

    const box = right.currentTask.querySelector(".box");
    if (box) {
      box.classList.toggle("box--done", data.sessionState === "terminee");
    }
  };

  if (leftReady) {
    const durationButtons = Array.from(left.durationOptions.querySelectorAll("[data-min]"));

    let sessionState = "en attente";
    let intervalId = null;
    let selectedMode = "90";
    let selectedDurationMin = 90;
    let remainingSeconds = selectedDurationMin * 60;

    const updateTimerDisplay = (seconds) => {
      left.timer.textContent = formatTime(seconds);
    };

    const setDurationLocked = (locked) => {
      durationButtons.forEach((btn) => {
        btn.disabled = locked;
      });
      left.durationCustom.disabled = locked;
    };

    const setActiveDurationButton = (mode) => {
      durationButtons.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.min === mode);
      });
    };

    const getChecklistState = () => {
      return Array.from(left.checklist.querySelectorAll(".focus-check")).map((item) => {
        const textEl = item.querySelector(".focus-check__text");
        return {
          text: textEl ? textEl.textContent.trim() : "",
          done: item.classList.contains("focus-check--done")
        };
      });
    };

    const buildLeftPayload = () => {
      return {
        intention: left.intention.value,
        selectedMode,
        selectedDurationMin,
        customDuration: clampMinutes(left.durationCustom.value),
        checklist: getChecklistState(),
        sessionState,
        remainingSeconds
      };
    };

    const saveLeftState = (options = {}) => {
      const payload = buildLeftPayload();
      localStorage.setItem(LEFT_STORAGE_KEY, JSON.stringify(payload));
      if (options.syncRight) {
        updateCurrentTaskFromLeft(payload);
      }
    };

    const clearSessionInterval = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const startInterval = () => {
      clearSessionInterval();
      intervalId = setInterval(() => {
        remainingSeconds -= 1;
        if (remainingSeconds <= 0) {
          remainingSeconds = 0;
          updateTimerDisplay(remainingSeconds);
          clearSessionInterval();
          sessionState = "terminee";
          setDurationLocked(false);
          saveLeftState({ syncRight: true });
          return;
        }
        updateTimerDisplay(remainingSeconds);
        saveLeftState();
      }, 1000);
    };

    const setSelectedDuration = (mode, minutes) => {
      selectedMode = mode;
      selectedDurationMin = minutes;
      if (sessionState !== "en cours") {
        remainingSeconds = selectedDurationMin * 60;
        updateTimerDisplay(remainingSeconds);
      }
      saveLeftState({ syncRight: true });
    };

    const applyCustomDuration = () => {
      if (sessionState === "en cours") {
        return;
      }
      const value = clampMinutes(left.durationCustom.value);
      left.durationCustom.value = value;
      setActiveDurationButton("custom");
      setSelectedDuration("custom", value);
    };

    const startSession = () => {
      if (sessionState === "en cours") {
        return;
      }

      if (!left.intention.value.trim()) {
        left.intention.setCustomValidity("Veuillez renseigner une intention");
        left.intention.reportValidity();
        left.intention.focus();
        return;
      }

      left.intention.setCustomValidity("");

      sessionState = "en cours";
      remainingSeconds = Math.max(1, selectedDurationMin) * 60;
      updateTimerDisplay(remainingSeconds);
      setDurationLocked(true);
      saveLeftState({ syncRight: true });
      startInterval();
    };

    const stopSession = () => {
      clearSessionInterval();
      sessionState = "en attente";
      remainingSeconds = selectedDurationMin * 60;
      setDurationLocked(false);
      updateTimerDisplay(remainingSeconds);
      saveLeftState({ syncRight: true });
    };

    const initSelectedFromDom = () => {
      const activeBtn = left.durationOptions.querySelector(".is-active[data-min]");
      if (!activeBtn) {
        return;
      }
      const mode = activeBtn.dataset.min;
      if (!mode) {
        return;
      }
      if (mode === "custom") {
        selectedMode = "custom";
        selectedDurationMin = clampMinutes(left.durationCustom.value);
        return;
      }
      selectedMode = mode;
      selectedDurationMin = parseInt(mode, 10);
    };

    const restoreLeftState = () => {
      const data = readLeftState();
      if (!data) {
        return;
      }

      if (typeof data.intention === "string") {
        left.intention.value = data.intention;
      }

      if (typeof data.customDuration === "number") {
        left.durationCustom.value = clampMinutes(data.customDuration);
      }

      if (typeof data.selectedMode === "string") {
        selectedMode = data.selectedMode;
      }

      if (typeof data.selectedDurationMin === "number") {
        selectedDurationMin = clampMinutes(data.selectedDurationMin);
      }

      if (typeof data.sessionState === "string") {
        sessionState = data.sessionState;
      }

      if (typeof data.remainingSeconds === "number") {
        remainingSeconds = Math.max(0, data.remainingSeconds);
      }

      if (selectedMode === "custom") {
        const customValue = clampMinutes(left.durationCustom.value);
        left.durationCustom.value = customValue;
        selectedDurationMin = customValue;
        setActiveDurationButton("custom");
      } else if (selectedMode === "25" || selectedMode === "50" || selectedMode === "90") {
        selectedDurationMin = parseInt(selectedMode, 10);
        setActiveDurationButton(selectedMode);
      }

      if (sessionState === "en cours" && remainingSeconds > 0) {
        setDurationLocked(true);
        updateTimerDisplay(remainingSeconds);
        startInterval();
      } else if (sessionState === "terminee") {
        setDurationLocked(false);
        updateTimerDisplay(remainingSeconds);
      } else {
        sessionState = "en attente";
        remainingSeconds = selectedDurationMin * 60;
        setDurationLocked(false);
        updateTimerDisplay(remainingSeconds);
      }

      if (Array.isArray(data.checklist)) {
        const nodes = Array.from(left.checklist.querySelectorAll(".focus-check"));
        nodes.forEach((node, index) => {
          const item = data.checklist[index];
          if (!item) {
            return;
          }
          const textEl = node.querySelector(".focus-check__text");
          if (textEl && typeof item.text === "string") {
            textEl.textContent = item.text;
          }
          node.classList.toggle("focus-check--done", Boolean(item.done));
        });
      }
    };

    durationButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (sessionState === "en cours") {
          return;
        }
        const mode = btn.dataset.min;
        if (!mode) {
          return;
        }
        if (mode === "custom") {
          applyCustomDuration();
          left.durationCustom.focus();
          return;
        }
        setActiveDurationButton(mode);
        setSelectedDuration(mode, parseInt(mode, 10));
      });
    });

    left.durationCustom.addEventListener("input", () => {
      if (sessionState === "en cours") {
        return;
      }
      if (selectedMode === "custom") {
        applyCustomDuration();
        return;
      }
      saveLeftState();
    });

    left.intention.addEventListener("input", () => {
      left.intention.setCustomValidity("");
      saveLeftState({ syncRight: sessionState === "en attente" });
    });

    left.checklist.addEventListener("click", (event) => {
      const item = event.target.closest(".focus-check");
      if (!item || !left.checklist.contains(item)) {
        return;
      }
      item.classList.toggle("focus-check--done");
      saveLeftState();
    });

    left.startBtn.addEventListener("click", () => {
      startSession();
    });

    left.stopBtn.addEventListener("click", () => {
      stopSession();
    });

    initSelectedFromDom();
    restoreLeftState();
    saveLeftState({ syncRight: true });
  }

  if (rightReady) {
    const makeId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

    const loadRightState = () => {
      const raw = localStorage.getItem(RIGHT_STORAGE_KEY);
      if (!raw) {
        return {
          today: [
            { id: makeId(), titre: "Repondre aux emails", terminee: false, creeLe: Date.now() },
            { id: makeId(), titre: "Mettre a jour le portfolio", terminee: false, creeLe: Date.now() + 1 },
            { id: makeId(), titre: "Lire un livre de design", terminee: false, creeLe: Date.now() + 2 }
          ],
          backlog: []
        };
      }
      try {
        const data = JSON.parse(raw);
        return {
          today: Array.isArray(data.today) ? data.today : [],
          backlog: Array.isArray(data.backlog) ? data.backlog : []
        };
      } catch (error) {
        return { today: [], backlog: [] };
      }
    };

    let rightState = loadRightState();

    const saveRightState = () => {
      localStorage.setItem(RIGHT_STORAGE_KEY, JSON.stringify(rightState));
    };

    const renderEmpty = (container) => {
      const empty = document.createElement("div");
      empty.className = "task";
      const title = document.createElement("div");
      title.className = "task__title";
      title.textContent = "Aucune tache";
      empty.appendChild(title);
      container.appendChild(empty);
    };

    const createTaskElement = (task, listName) => {
      const row = document.createElement("div");
      row.className = "task";
      row.dataset.id = task.id;
      row.dataset.list = listName;

      const box = document.createElement("span");
      box.className = "box";
      box.setAttribute("aria-hidden", "true");
      if (task.terminee) {
        box.classList.add("box--done");
      }

      const title = document.createElement("div");
      title.className = "task__title";
      title.textContent = task.titre;

      const actions = document.createElement("div");
      actions.className = "task__actions";

      const moveBtn = document.createElement("button");
      moveBtn.type = "button";
      moveBtn.className = "badge";
      moveBtn.dataset.action = "move";
      moveBtn.textContent = listName === "today" ? "Backlog" : "Aujourd'hui";

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "badge";
      deleteBtn.dataset.action = "delete";
      deleteBtn.textContent = "Supprimer";

      actions.appendChild(moveBtn);
      actions.appendChild(deleteBtn);

      row.appendChild(box);
      row.appendChild(title);
      row.appendChild(actions);

      return row;
    };

    const renderList = (container, tasks, listName) => {
      container.innerHTML = "";
      if (!tasks.length) {
        renderEmpty(container);
        return;
      }
      tasks.forEach((task) => {
        container.appendChild(createTaskElement(task, listName));
      });
    };

    const renderRight = () => {
      renderList(right.todayList, rightState.today, "today");
      renderList(right.backlogList, rightState.backlog, "backlog");
    };

    const findTask = (listName, taskId) => {
      const list = listName === "today" ? rightState.today : rightState.backlog;
      const index = list.findIndex((task) => task.id === taskId);
      return { list, index };
    };

    const toggleTaskDone = (listName, taskId) => {
      const { list, index } = findTask(listName, taskId);
      if (index === -1) {
        return;
      }
      list[index].terminee = !list[index].terminee;
      saveRightState();
      renderRight();
    };

    const deleteTask = (listName, taskId) => {
      const { list, index } = findTask(listName, taskId);
      if (index === -1) {
        return;
      }
      list.splice(index, 1);
      saveRightState();
      renderRight();
    };

    const moveTask = (listName, taskId) => {
      const { list, index } = findTask(listName, taskId);
      if (index === -1) {
        return;
      }
      const [task] = list.splice(index, 1);
      if (listName === "today") {
        rightState.backlog.push(task);
      } else {
        rightState.today.push(task);
      }
      saveRightState();
      renderRight();
    };

    const handleListClick = (event, container) => {
      const actionBtn = event.target.closest("button[data-action]");
      const row = event.target.closest(".task");
      if (!row || !container.contains(row) || !row.dataset.id) {
        return;
      }
      const listName = row.dataset.list;
      const taskId = row.dataset.id;

      if (actionBtn) {
        const action = actionBtn.dataset.action;
        if (action === "delete") {
          deleteTask(listName, taskId);
          return;
        }
        if (action === "move") {
          moveTask(listName, taskId);
          return;
        }
        return;
      }

      toggleTaskDone(listName, taskId);
    };

    const addTask = () => {
      const title = right.addTaskInput.value.trim();
      if (!title) {
        right.addTaskInput.focus();
        return;
      }
      rightState.today.push({
        id: makeId(),
        titre: title,
        terminee: false,
        creeLe: Date.now()
      });
      right.addTaskInput.value = "";
      saveRightState();
      renderRight();
      right.addTaskInput.focus();
    };

    right.todayList.addEventListener("click", (event) => {
      handleListClick(event, right.todayList);
    });

    right.backlogList.addEventListener("click", (event) => {
      handleListClick(event, right.backlogList);
    });

    right.addTaskBtn.addEventListener("click", () => {
      addTask();
    });

    right.addTaskInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        addTask();
      }
    });

    right.statsBtn.addEventListener("click", () => {
      const totalToday = rightState.today.length;
      const doneToday = rightState.today.filter((task) => task.terminee).length;
      const totalBacklog = rightState.backlog.length;
      alert(
        `Taches aujourd'hui: ${totalToday}\nTerminees aujourd'hui: ${doneToday}\nBacklog: ${totalBacklog}`
      );
    });

    updateCurrentTaskFromLeft();
    saveRightState();
    renderRight();
  }
});
