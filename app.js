const api = "/api/tasks";
const list = document.querySelector("#task-list");
const statusBox = document.querySelector("#status");
const form = document.querySelector("#task-form");
const titleInput = document.querySelector("#title");
const titleError = document.querySelector("#title-error");
const template = document.querySelector("#task-template");
const filters = document.querySelectorAll(".filter");
const counts = {
  total: document.querySelector("#total-count"),
  open: document.querySelector("#open-count"),
  done: document.querySelector("#done-count"),
};

let tasks = [];
let activeFilter = "all";

const showStatus = (message) => {
  statusBox.textContent = message;
  statusBox.classList.add("visible");
};

const hideStatus = () => {
  statusBox.classList.remove("visible");
};

const request = async (url, options = {}) => {
  const response = await fetch(url, {
    headers: { "content-type": "application/json" },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
};

const formatDueDate = (value) => {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  return `Due ${date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
};

const currentTasks = () =>
  tasks.filter((task) => {
    if (activeFilter === "open") return !task.completed;
    if (activeFilter === "done") return task.completed;
    return true;
  });

const updateCounts = () => {
  const done = tasks.filter((task) => task.completed).length;
  counts.total.textContent = tasks.length;
  counts.done.textContent = done;
  counts.open.textContent = tasks.length - done;
};

const render = () => {
  updateCounts();
  list.replaceChildren();

  const visibleTasks = currentTasks();
  if (!visibleTasks.length) {
    const message = tasks.length ? "No tasks match this filter." : "No tasks yet. Add the first one to start the day.";
    showStatus(message);
    return;
  }

  hideStatus();
  for (const task of visibleTasks) {
    const node = template.content.firstElementChild.cloneNode(true);
    node.classList.toggle("done", task.completed);
    node.dataset.id = task.id;
    node.querySelector("strong").textContent = task.title;
    node.querySelector("p").textContent = task.notes || "No notes added.";

    const priority = node.querySelector(".priority");
    priority.textContent = task.priority;
    priority.classList.add(task.priority);

    const time = node.querySelector("time");
    const due = formatDueDate(task.dueDate);
    time.textContent = due || "No due date";

    node.querySelector(".check").addEventListener("click", () => toggleTask(task));
    node.querySelector(".delete").addEventListener("click", () => deleteTask(task));
    node.querySelector(".edit").addEventListener("click", () => editTask(task));
    list.append(node);
  }
};

const loadTasks = async () => {
  showStatus("Loading tasks...");
  try {
    const data = await request(api);
    tasks = data.tasks || [];
    render();
  } catch (error) {
    showStatus(error.message);
  }
};

const validate = () => {
  const valid = titleInput.value.trim().length > 0;
  titleError.textContent = valid ? "" : "A task title is required.";
  titleInput.toggleAttribute("aria-invalid", !valid);
  return valid;
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!validate()) return;

  const formData = new FormData(form);
  const payload = {
    title: formData.get("title"),
    notes: formData.get("notes"),
    priority: formData.get("priority"),
    dueDate: formData.get("dueDate"),
  };

  const button = form.querySelector(".submit");
  button.disabled = true;
  try {
    const data = await request(api, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    tasks = [data.task, ...tasks];
    form.reset();
    titleInput.focus();
    render();
  } catch (error) {
    titleError.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

titleInput.addEventListener("input", validate);

filters.forEach((button) => {
  button.addEventListener("click", () => {
    filters.forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    activeFilter = button.dataset.filter;
    render();
  });
});

async function toggleTask(task) {
  const previous = task.completed;
  task.completed = !previous;
  render();
  try {
    const data = await request(`${api}/${task.id}`, {
      method: "PATCH",
      body: JSON.stringify({ completed: task.completed }),
    });
    tasks = tasks.map((item) => (item.id === task.id ? data.task : item));
    render();
  } catch (error) {
    task.completed = previous;
    showStatus(error.message);
    render();
  }
}

async function deleteTask(task) {
  const previous = tasks;
  tasks = tasks.filter((item) => item.id !== task.id);
  render();
  try {
    await request(`${api}/${task.id}`, { method: "DELETE" });
  } catch (error) {
    tasks = previous;
    showStatus(error.message);
    render();
  }
}

async function editTask(task) {
  const title = window.prompt("Update task title", task.title);
  if (title === null) return;

  const trimmed = title.trim();
  if (!trimmed) {
    titleError.textContent = "A task title is required.";
    titleInput.focus();
    return;
  }

  const previous = task.title;
  task.title = trimmed;
  render();
  try {
    const data = await request(`${api}/${task.id}`, {
      method: "PATCH",
      body: JSON.stringify({ title: trimmed }),
    });
    tasks = tasks.map((item) => (item.id === task.id ? data.task : item));
    render();
  } catch (error) {
    task.title = previous;
    showStatus(error.message);
    render();
  }
}

loadTasks();
