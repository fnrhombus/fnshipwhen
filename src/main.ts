import { simulate, type Task } from './simulation';
import { drawHistogram } from './chart';
import './styles.css';

// --- DOM refs ---
const taskBody = document.getElementById('task-body') as HTMLTableSectionElement;
const addTaskBtn = document.getElementById('add-task') as HTMLButtonElement;
const startDateInput = document.getElementById('start-date') as HTMLInputElement;
const simulateBtn = document.getElementById('simulate-btn') as HTMLButtonElement;
const copyLinkBtn = document.getElementById('copy-link-btn') as HTMLButtonElement;
const resultsSection = document.getElementById('results') as HTMLElement;
const summaryEl = document.getElementById('summary') as HTMLParagraphElement;
const percentileCardsEl = document.getElementById('percentile-cards') as HTMLDivElement;
const canvas = document.getElementById('histogram') as HTMLCanvasElement;

// --- Helpers ---
function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// --- Task rows ---
function createTaskRow(task?: Partial<Task>): HTMLTableRowElement {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" placeholder="Task name" class="task-name" value="${task?.name ?? ''}" /></td>
    <td><input type="number" placeholder="1" class="task-min" min="0" step="0.5" value="${task?.min ?? ''}" /></td>
    <td><input type="number" placeholder="5" class="task-max" min="0" step="0.5" value="${task?.max ?? ''}" /></td>
    <td><input type="number" placeholder="" class="task-likely" min="0" step="0.5" value="${task?.likely ?? ''}" /></td>
    <td><input type="checkbox" class="task-parallel" ${task?.parallel ? 'checked' : ''} /></td>
    <td><button type="button" class="remove-btn" title="Remove task">x</button></td>
  `;

  tr.querySelector('.remove-btn')!.addEventListener('click', () => {
    tr.remove();
    // Always keep at least one row
    if (taskBody.children.length === 0) addRow();
  });

  return tr;
}

function addRow(task?: Partial<Task>): void {
  taskBody.appendChild(createTaskRow(task));
}

function readTasks(): Task[] {
  return Array.from(taskBody.querySelectorAll('tr')).reduce<Task[]>((tasks, tr) => {
    const name = (tr.querySelector('.task-name') as HTMLInputElement).value.trim();
    const minVal = parseFloat((tr.querySelector('.task-min') as HTMLInputElement).value);
    const maxVal = parseFloat((tr.querySelector('.task-max') as HTMLInputElement).value);
    const likelyVal = parseFloat((tr.querySelector('.task-likely') as HTMLInputElement).value);
    const parallel = (tr.querySelector('.task-parallel') as HTMLInputElement).checked;

    if (!isNaN(minVal) && !isNaN(maxVal) && maxVal >= minVal) {
      const task: Task = {
        name: name || `Task ${tasks.length + 1}`,
        min: minVal,
        max: maxVal,
        parallel,
      };
      if (!isNaN(likelyVal) && likelyVal >= minVal && likelyVal <= maxVal) {
        task.likely = likelyVal;
      }
      tasks.push(task);
    }
    return tasks;
  }, []);
}

// --- URL state ---
interface AppState {
  tasks: Partial<Task>[];
  startDate: string;
}

function encodeState(): string {
  const tasks: Partial<Task>[] = Array.from(taskBody.querySelectorAll('tr')).map(tr => {
    const task: Partial<Task> = {};
    const name = (tr.querySelector('.task-name') as HTMLInputElement).value.trim();
    const minVal = (tr.querySelector('.task-min') as HTMLInputElement).value;
    const maxVal = (tr.querySelector('.task-max') as HTMLInputElement).value;
    const likelyVal = (tr.querySelector('.task-likely') as HTMLInputElement).value;
    const parallel = (tr.querySelector('.task-parallel') as HTMLInputElement).checked;

    if (name) task.name = name;
    if (minVal) task.min = parseFloat(minVal);
    if (maxVal) task.max = parseFloat(maxVal);
    if (likelyVal) task.likely = parseFloat(likelyVal);
    if (parallel) task.parallel = true;
    return task;
  });

  const state: AppState = { tasks, startDate: startDateInput.value };
  return btoa(JSON.stringify(state));
}

function decodeState(hash: string): AppState | null {
  try {
    const json = atob(hash);
    return JSON.parse(json) as AppState;
  } catch {
    return null;
  }
}

function loadFromHash(): boolean {
  const hash = window.location.hash.slice(1);
  if (!hash) return false;

  const state = decodeState(hash);
  if (!state) return false;

  // Clear existing rows
  taskBody.innerHTML = '';

  if (state.tasks.length > 0) {
    state.tasks.forEach(t => addRow(t));
  } else {
    addRow();
  }

  if (state.startDate) {
    startDateInput.value = state.startDate;
  }

  return true;
}

// --- Results rendering ---
function showResults(result: ReturnType<typeof simulate>): void {
  resultsSection.classList.remove('hidden');

  const { percentiles, startDate } = result;
  const p50Date = addDays(startDate, percentiles[50]);
  const p75Date = addDays(startDate, percentiles[75]);
  const p90Date = addDays(startDate, percentiles[90]);

  summaryEl.innerHTML =
    `There is a 50% chance you ship by <strong>${formatDate(p50Date)}</strong> ` +
    `and a 90% chance by <strong>${formatDate(p90Date)}</strong>.`;

  const cards = [
    { label: 'P50 (likely)', days: percentiles[50], date: p50Date, cls: 'p50' },
    { label: 'P75 (probable)', days: percentiles[75], date: p75Date, cls: 'p75' },
    { label: 'P90 (safe)', days: percentiles[90], date: p90Date, cls: 'p90' },
  ];

  percentileCardsEl.innerHTML = cards
    .map(
      c => `
    <div class="pcard ${c.cls}">
      <div class="pcard-label">${c.label}</div>
      <div class="pcard-date">${formatDate(c.date)}</div>
      <div class="pcard-days">${c.days} days</div>
    </div>`,
    )
    .join('');

  drawHistogram(canvas, result);
}

// --- Event handlers ---
addTaskBtn.addEventListener('click', () => addRow());

simulateBtn.addEventListener('click', () => {
  const tasks = readTasks();
  if (tasks.length === 0) {
    alert('Add at least one task with valid min/max estimates.');
    return;
  }

  const startDate = startDateInput.value ? new Date(startDateInput.value + 'T00:00:00') : new Date();
  const result = simulate(tasks, 10_000, startDate);
  showResults(result);

  // Update URL hash
  window.location.hash = encodeState();
});

copyLinkBtn.addEventListener('click', () => {
  window.location.hash = encodeState();
  navigator.clipboard.writeText(window.location.href).then(() => {
    const original = copyLinkBtn.textContent;
    copyLinkBtn.textContent = 'Copied!';
    setTimeout(() => {
      copyLinkBtn.textContent = original;
    }, 1500);
  });
});

// Redraw chart on resize
let resizeTimer: ReturnType<typeof setTimeout>;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!resultsSection.classList.contains('hidden')) {
      // Re-run simulation to redraw (cheap enough at 10k iterations)
      simulateBtn.click();
    }
  }, 200);
});

// --- Init ---
startDateInput.value = todayISO();

if (!loadFromHash()) {
  addRow();
}

// If loaded from hash, auto-simulate
if (window.location.hash.length > 1) {
  simulateBtn.click();
}
