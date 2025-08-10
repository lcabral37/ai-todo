let tasks = JSON.parse(localStorage.getItem("tasks")) || [];
let hideDoneTasks = localStorage.getItem("hideDoneTasks") === "true";

document.getElementById("droppable").addEventListener("dragover", handleDragOver, false)
document.getElementById("droppable").addEventListener("drop", handleJSONDrop, false);


function saveTasks() {
  localStorage.setItem("tasks", JSON.stringify(tasks.filter(task => !!task)));
}

function downloadTasks() {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "taskTracker.json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function handleDragOver(evt) {
  evt.stopPropagation();
  evt.preventDefault();
  evt.dataTransfer.dropEffect = 'copy'; // Explicitly show this is a copy.
}

function handleJSONDrop(evt) {
  evt.stopPropagation();
  evt.preventDefault();
  var files = evt.dataTransfer.files;
  for (var i = 0, f; f = files[i]; i++) {
    // Only process json files.
    if (!f.type.match('application/json')) {
      continue;
    }
    var reader = new FileReader();

    // Closure to capture the file information.
    reader.onload = (function (theFile) {
      return function (e) {
        try {
          const t = JSON.parse(e.target.result);
          if (!Array.isArray(t)) {
            throw new Error("Invalid JSON format. Expected an array of tasks.");
          }
          if (t.some(task => !task.title || !task.createdAt)) {
            throw new Error("Invalid task format. Each task must have a title and createdAt.");
          }

          updateTasks(t);
        } catch (error) {
          alert("Error reading file: " + error.message);
        }
      };
    })(f);

    reader.readAsText(f);
  }
}

function updateTasks(updatedTasks) {
  tasks = updatedTasks;
  saveTasks();
  renderTasks();
  alert("Tasks updated successfully!");
}

function renderTasks() {
  const list = document.getElementById("taskList");
  list.innerHTML = "";

  // Sort tasks: running > pending > completed
  const sortedTasks = [...tasks].filter(task => !!task).sort((a, b) => {
    if (a.running && !b.running) return -1;
    if (!a.running && b.running) return 1;
    if (!a.completed && b.completed) return -1;
    if (a.completed && !b.completed) return 1;
    return 1;
  });

  let hasInsertedSeparator = false;
  const countDoneTasks = () => sortedTasks.filter(task => task.completed).length;
  const hideDoneBtn = document.createElement("button");
  const updateHideBtn = () => hideDoneBtn.textContent = hideDoneTasks
    ? `Show Done Tasks (${countDoneTasks()})`
    : `Hide Done Tasks (${countDoneTasks()})`;

  sortedTasks.forEach((task, sortedIndex) => {
    const index = tasks.indexOf(task);

    // Insert separator before first completed task
    if (!hasInsertedSeparator && task.completed) {
      const separator = document.createElement("div");
      separator.className = "separator";
      list.appendChild(separator);
      hideDoneBtn.textContent = `Hide Done Tasks (${countDoneTasks()})`;
      hideDoneBtn.onclick = function () {
        document.querySelectorAll(".task.completed").forEach(el => {
          el.style.display = el.style.display === "none" ? "" : "none";
        });
        hideDoneTasks = !hideDoneTasks;
        localStorage.setItem("hideDoneTasks", hideDoneTasks);
        updateHideBtn();
      };
      list.appendChild(hideDoneBtn);
      hasInsertedSeparator = true;
    }

    const div = document.createElement("div");
    div.className = "task";

    if (task.completed) {
      div.classList.add("completed");
    } else if (task.running) {
      div.classList.add("running");
    }

    const now = Date.now();
    const liveTimeSpent = task.running
      ? task.timeSpent + (now - new Date(task.lastStartedAt))
      : task.timeSpent;

    div.innerHTML = `
      <strong class="editable" onclick="editTask(${index})">${task.title}</strong>
      <div class="meta">
        Created: ${new Date(task.createdAt).toLocaleString()}<br>
        ${task.completedAt ? "Completed: " + new Date(task.completedAt).toLocaleString() + "<br>" : ""}
        Time spent: ${formatTime(liveTimeSpent)}
      </div>
        ${!task.completed && !task.running
        ? `<button class='start' onclick="startTimer(${index})" ${task.running ? "disabled" : ""}>Start</button>`
        : ''}
         ${!task.completed && task.running
        ? `<button class='stop' onclick="stopTimer(${index})" ${!task.running ? "disabled" : ""}>Stop</button>`
        : ''
      }
    ${!task.completed ? `<button class='reset' onclick="ResetTask(${index})">Reset</button>` : ""}

      ${task.completed
        ? `<button class='reopen' onclick="reopenTask(${index})">Reopen</button>`
        : `<button class='complete' onclick="completeTask(${index})">Complete</button>`
      }

        <button class='delete' onclick="deleteTask(${index})">Delete</button>
    `;
    if (task.completed && hideDoneTasks) {
      div.style.display = "none"; // Hide completed tasks if the option is set
    }


    list.appendChild(div);
  });
}

function editTask(index) {
  const task = tasks[index];
  const newTitle = prompt("Edit task title:", task.title);
  if (newTitle !== null && newTitle.trim() !== "") {
    task.title = newTitle.trim();
    saveTasks();
    renderTasks();
  }
}

function deleteTask(index) {
  if (index < 0 || index >= tasks.length) return;
  tasks.splice(index, 1);
  saveTasks();
  renderTasks();
}
function ResetTask(index) {
  const task = tasks[index];
  task.timeSpent = 0; // Reset time spent
  saveTasks();
  renderTasks();
}

function addTask() {
  const input = document.getElementById("taskInput");
  const title = input.value.trim();
  if (!title) return;

  tasks.push({
    title,
    createdAt: new Date().toISOString(),
    completedAt: null,
    timeSpent: 0,          // in milliseconds
    running: false,
    lastStartedAt: null    // time when timer was last started
  });

  saveTasks();
  renderTasks();
  input.value = "";
}

function startTimer(index) {
  const task = tasks[index];
  if (task.running || task.completed) return;

  task.running = true;
  task.lastStartedAt = new Date().toISOString();

  saveTasks();
  renderTasks();
}

function stopTimer(index) {
  const task = tasks[index];
  if (!task.running) return;

  const now = new Date();
  const startedAt = new Date(task.lastStartedAt);
  const elapsed = now - startedAt;

  task.timeSpent += elapsed;
  task.running = false;
  task.lastStartedAt = null;

  saveTasks();
  renderTasks();
}

function completeTask(index) {
  const task = tasks[index];
  if (task.completed) return;

  if (task.running) {
    stopTimer(index); // auto-stop if running
  }

  task.completed = true;
  task.completedAt = new Date().toISOString();

  saveTasks();
  renderTasks();
}

function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  return `${hrs}h ${mins}m ${secs}s`;
}

function updateRunningTaskTimers() {
  const elements = document.querySelectorAll(".task");

  tasks.forEach((task, index) => {
    if (task.running) {
      const timeDisplay = elements[index].querySelector(".meta");
      if (timeDisplay) {
        const now = new Date();
        const startedAt = new Date(task.lastStartedAt);
        const elapsed = now - startedAt;
        const total = task.timeSpent + elapsed;

        const lines = timeDisplay.innerHTML.split("<br>");
        lines[lines.length - 1] = `Time spent: ${formatTime(total)}`;
        timeDisplay.innerHTML = lines.join("<br>");
      }
    }
  });
}

function reopenTask(index) {
  const task = tasks[index];
  if (!task.completed) return;

  task.completed = false;
  task.completedAt = null;

  saveTasks();
  renderTasks();
}

// Initial render
renderTasks();
setInterval(updateRunningTaskTimers, 1000);
