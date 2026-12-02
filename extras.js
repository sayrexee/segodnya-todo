const app = window.todoApp;
const ROUTINES_KEY = 'segodnya.routines.v1';
const GOALS_KEY = 'segodnya.goals.v1';
const ACTIVITY_KEY = 'segodnya.activity.v1';
const FOCUS_LOG_KEY = 'segodnya.focus-log.v1';
const FOCUS_SESSION_KEY = 'segodnya.focus-session.v1';
const REPORT_START_KEY = 'segodnya.report-start.v1';
const BACKUP_KEYS = {
  tasks: 'segodnya.tasks.v1', projects: 'segodnya.projects.v1', theme: 'segodnya.theme',
  streakDays: 'segodnya.streak-days.v1', routines: ROUTINES_KEY, goals: GOALS_KEY,
  activity: ACTIVITY_KEY, focusLog: FOCUS_LOG_KEY, reportStart: REPORT_START_KEY,
};
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const cleanDate = (value) => typeof value === 'string' && datePattern.test(value);
const safe = app.escapeHtml;
const $extra = (selector) => document.querySelector(selector);
const dateAt = (iso) => new Date(`${iso}T12:00:00`);
const dayKey = (offset = 0) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const shortDate = (iso) => new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(dateAt(iso));
const shortWeekday = (iso) => new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(dateAt(iso));
const save = (key, value) => app.writeJson(key, value);

function normalizeRoutine(item) {
  if (!item || typeof item.id !== 'string' || typeof item.title !== 'string' || !item.title.trim()) return null;
  return {
    id: item.id, title: item.title.slice(0, 100),
    frequency: ['daily', 'weekdays', 'weekly'].includes(item.frequency) ? item.frequency : 'daily',
    weekday: Number.isInteger(item.weekday) && item.weekday >= 0 && item.weekday <= 6 ? item.weekday : 1,
    completedDays: Array.isArray(item.completedDays) ? [...new Set(item.completedDays.filter(cleanDate))].sort() : [],
  };
}
function normalizeGoal(item) {
  if (!item || typeof item.id !== 'string' || typeof item.title !== 'string' || !item.title.trim()) return null;
  return {
    id: item.id, title: item.title.slice(0, 120),
    steps: Array.isArray(item.steps) ? item.steps.filter((step) => step && typeof step.id === 'string' && typeof step.title === 'string' && step.title.trim()).map((step) => ({ id: step.id, title: step.title.slice(0, 120), done: step.done === true, completedAt: typeof step.completedAt === 'string' ? step.completedAt : '' })) : [],
  };
}
function normalizeActivity(item) {
  return item && typeof item.id === 'string' && ['task', 'routine', 'step'].includes(item.kind) && typeof item.refId === 'string' && cleanDate(item.date) ? { id: item.id, kind: item.kind, refId: item.refId, title: typeof item.title === 'string' ? item.title.slice(0, 160) : '', date: item.date, at: typeof item.at === 'string' ? item.at : '' } : null;
}
function normalizeFocusLog(item) {
  return item && typeof item.id === 'string' && cleanDate(item.date) && Number.isFinite(item.minutes) && item.minutes >= 0 && item.minutes <= 1440 ? { id: item.id, taskId: typeof item.taskId === 'string' ? item.taskId : '', title: typeof item.title === 'string' ? item.title.slice(0, 160) : '', date: item.date, minutes: item.minutes, at: typeof item.at === 'string' ? item.at : '' } : null;
}
function readList(key, normalize) {
  const saved = app.readJson(key, []);
  return Array.isArray(saved) ? saved.map(normalize).filter(Boolean) : [];
}
let routines = readList(ROUTINES_KEY, normalizeRoutine);
let goals = readList(GOALS_KEY, normalizeGoal);
let activity = readList(ACTIVITY_KEY, normalizeActivity);
let focusLog = readList(FOCUS_LOG_KEY, normalizeFocusLog);
let reportStart = app.readJson(REPORT_START_KEY, app.today());
if (!cleanDate(reportStart)) reportStart = app.today();
if (app.readJson(REPORT_START_KEY, null) === null) save(REPORT_START_KEY, reportStart);
let reportDays = 7;
let pendingImport = null;

function routineDue(routine, iso = app.today()) {
  const weekday = dateAt(iso).getDay();
  return routine.frequency === 'daily' || (routine.frequency === 'weekdays' && weekday >= 1 && weekday <= 5) || (routine.frequency === 'weekly' && weekday === routine.weekday);
}
function nextRoutineDay(routine) {
  for (let offset = 0; offset <= 7; offset++) if (routineDue(routine, dayKey(offset))) return dayKey(offset);
  return app.today();
}
function routineSchedule(routine) {
  if (routine.frequency === 'daily') return 'Каждый день';
  if (routine.frequency === 'weekdays') return 'По будням';
  return `Раз в неделю · ${new Intl.DateTimeFormat('ru-RU', { weekday: 'long' }).format(new Date(2026, 10, 30 + (routine.weekday + 6) % 7))}`;
}
function renderRoutines() {
  $extra('#routine-count').textContent = routines.length;
  $extra('#routine-list').innerHTML = routines.length ? routines.map((routine) => {
    const due = routineDue(routine);
    const done = routine.completedDays.includes(app.today());
    const status = done ? 'Сегодня выполнено' : due ? 'Сегодня в планах' : `Следующий раз: ${shortDate(nextRoutineDay(routine))}`;
    return `<article class="routine-item${done ? ' is-done' : ''}" data-routine-id="${safe(routine.id)}"><div class="routine-info"><strong>${safe(routine.title)}</strong><span>${safe(routineSchedule(routine))} · ${safe(status)}</span></div><div class="routine-actions"><button type="button" data-routine-action="done" ${!due || done ? 'disabled' : ''} aria-label="Выполнить рутину: ${safe(routine.title)}">${done ? 'Готово' : 'Выполнить'}</button><button type="button" data-routine-action="delete" aria-label="Удалить рутину: ${safe(routine.title)}">×</button></div></article>`;
  }).join('') : '<p class="feature-empty">Создайте первую рутину. Сегодняшнее выполнение поддержит огонёк.</p>';
}
function renderGoals() {
  $extra('#goals-list').innerHTML = goals.length ? goals.map((goal) => {
    const done = goal.steps.filter((step) => step.done).length;
    const percent = goal.steps.length ? Math.round(done / goal.steps.length * 100) : 0;
    return `<article class="goal-card${goal.steps.length && done === goal.steps.length ? ' is-complete' : ''}" data-goal-id="${safe(goal.id)}"><div class="goal-top"><div><span class="goal-caption">Цель</span><h3>${safe(goal.title)}</h3></div><button type="button" data-goal-action="delete" aria-label="Удалить цель: ${safe(goal.title)}">Удалить</button></div><div class="goal-progress"><span>${done} из ${goal.steps.length} шагов</span><strong>${percent}%</strong></div><div class="goal-track"><span style="width:${percent}%"></span></div><ul class="goal-steps">${goal.steps.map((step) => `<li class="goal-step${step.done ? ' is-done' : ''}" data-step-id="${safe(step.id)}"><button type="button" data-step-action="toggle" aria-pressed="${step.done}" aria-label="${step.done ? 'Вернуть' : 'Выполнить'} шаг: ${safe(step.title)}">${step.done ? '✓' : ''}</button><span>${safe(step.title)}</span><button type="button" data-step-action="edit" aria-label="Изменить шаг: ${safe(step.title)}">✎</button><button type="button" data-step-action="delete" aria-label="Удалить шаг: ${safe(step.title)}">×</button></li>`).join('')}</ul><form class="step-form" data-goal-id="${safe(goal.id)}"><label class="sr-only" for="step-${safe(goal.id)}">Новый шаг для цели ${safe(goal.title)}</label><input id="step-${safe(goal.id)}" maxlength="120" placeholder="Добавить шаг" required autocomplete="off"/><button type="submit">Добавить шаг</button><button type="button" data-step-cancel hidden>Отмена</button></form></article>`;
  }).join('') : '<p class="feature-empty goals-empty">Создайте цель и добавьте первый шаг. Прогресс появится здесь.</p>';
}
function renderReports() {
  const start = dayKey(1 - reportDays);
  const events = activity.filter((event) => event.date >= start && event.date <= app.today());
  const sessions = focusLog.filter((item) => item.date >= start && item.date <= app.today());
  const focusMinutes = sessions.reduce((sum, item) => sum + item.minutes, 0);
  const activeDays = new Set(events.map((event) => event.date)).size;
  $extra('#report-completions').textContent = events.length;
  $extra('#report-focus').textContent = focusMinutes >= 60 ? `${Math.floor(focusMinutes / 60)} ч ${focusMinutes % 60} мин` : `${focusMinutes} мин`;
  $extra('#report-active').textContent = activeDays;
  $extra('#report-routines').textContent = events.filter((event) => event.kind === 'routine').length;
  const bars = Array.from({ length: reportDays }, (_, index) => {
    const iso = dayKey(index + 1 - reportDays);
    return { iso, count: events.filter((event) => event.date === iso).length };
  });
  const max = Math.max(1, ...bars.map((bar) => bar.count));
  $extra('#report-chart').style.setProperty('--report-columns', String(reportDays));
  $extra('#report-chart').setAttribute('aria-label', `Выполнений за ${reportDays} дней: ${events.length}`);
  $extra('#report-chart').innerHTML = bars.map((bar, index) => `<div class="report-bar" title="${safe(shortDate(bar.iso))}: ${bar.count}"><div class="report-bar-track"><span style="height:${Math.max(bar.count ? 8 : 2, bar.count / max * 100)}%"></span></div><small>${reportDays === 7 || index % 5 === 0 || index === bars.length - 1 ? safe(shortWeekday(bar.iso)) : ''}</small></div>`).join('');
  $extra('#report-note').textContent = `Точный учёт ведётся с ${shortDate(reportStart)}. Ранее выполненные задачи не добавлены в отчёт задним числом.`;
}
function renderExtras() { renderRoutines(); renderGoals(); renderReports(); renderFocusOptions(); }
window.todoExtrasRender = renderExtras;
window.todoExtrasRecord = (event) => {
  activity.push({ id: crypto.randomUUID(), ...event });
  save(ACTIVITY_KEY, activity);
  renderReports();
};

$extra('#routine-frequency').addEventListener('change', (event) => {
  const weekly = event.target.value === 'weekly';
  $extra('#routine-weekday').hidden = !weekly;
  $extra('.routine-weekday-label').hidden = !weekly;
});
$extra('#routine-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const title = $extra('#routine-name').value.trim();
  if (!title) return;
  routines.unshift({ id: crypto.randomUUID(), title, frequency: $extra('#routine-frequency').value, weekday: Number($extra('#routine-weekday').value), completedDays: [] });
  save(ROUTINES_KEY, routines);
  event.target.reset();
  $extra('#routine-weekday').hidden = true;
  $extra('.routine-weekday-label').hidden = true;
  renderRoutines();
  app.showToast('Рутина создана');
});
$extra('#routine-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-routine-action]');
  if (!button) return;
  const routine = routines.find((item) => item.id === button.closest('[data-routine-id]').dataset.routineId);
  if (!routine) return;
  if (button.dataset.routineAction === 'done') {
    if (!routineDue(routine) || routine.completedDays.includes(app.today())) return;
    routine.completedDays.push(app.today());
    save(ROUTINES_KEY, routines);
    app.recordActivity('routine', routine.id, routine.title);
    renderExtras();
  } else {
    const index = routines.indexOf(routine);
    routines.splice(index, 1); save(ROUTINES_KEY, routines); renderRoutines();
    app.showToast('Рутина удалена', () => { routines.splice(Math.min(index, routines.length), 0, routine); save(ROUTINES_KEY, routines); renderRoutines(); });
  }
});
$extra('#goal-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const title = $extra('#goal-name').value.trim();
  if (!title) return;
  goals.unshift({ id: crypto.randomUUID(), title, steps: [] });
  save(GOALS_KEY, goals);
  event.target.reset();
  renderGoals();
  app.showToast('Цель создана. Добавьте первый шаг.');
});
$extra('#goals-list').addEventListener('submit', (event) => {
  const form = event.target.closest('.step-form');
  if (!form) return;
  event.preventDefault();
  const goal = goals.find((item) => item.id === form.dataset.goalId);
  const title = form.querySelector('input').value.trim();
  if (!goal || !title) return;
  const step = goal.steps.find((item) => item.id === form.dataset.editStepId);
  if (step) step.title = title;
  else goal.steps.push({ id: crypto.randomUUID(), title, done: false, completedAt: '' });
  save(GOALS_KEY, goals); renderGoals();
});
$extra('#goals-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-goal-action],[data-step-action],[data-step-cancel]');
  if (!button) return;
  const card = button.closest('[data-goal-id]');
  const goal = goals.find((item) => item.id === card.dataset.goalId);
  if (!goal) return;
  if (button.dataset.goalAction === 'delete') {
    const index = goals.indexOf(goal);
    goals.splice(index, 1); save(GOALS_KEY, goals); renderGoals();
    app.showToast('Цель удалена', () => { goals.splice(Math.min(index, goals.length), 0, goal); save(GOALS_KEY, goals); renderGoals(); });
    return;
  }
  if (button.hasAttribute('data-step-cancel')) { renderGoals(); return; }
  const step = goal.steps.find((item) => item.id === button.closest('[data-step-id]').dataset.stepId);
  if (!step) return;
  if (button.dataset.stepAction === 'toggle') {
    step.done = !step.done;
    step.completedAt = step.done ? new Date().toISOString() : '';
    save(GOALS_KEY, goals);
    if (step.done) app.recordActivity('step', `${goal.id}:${step.id}`, step.title);
    renderGoals(); renderReports();
  } else if (button.dataset.stepAction === 'edit') {
    const form = card.querySelector('.step-form');
    form.dataset.editStepId = step.id;
    form.querySelector('input').value = step.title;
    form.querySelector('button[type=submit]').textContent = 'Сохранить шаг';
    form.querySelector('[data-step-cancel]').hidden = false;
    form.querySelector('input').focus();
  } else {
    const index = goal.steps.indexOf(step);
    goal.steps.splice(index, 1); save(GOALS_KEY, goals); renderGoals();
    app.showToast('Шаг удалён', () => { goal.steps.splice(Math.min(index, goal.steps.length), 0, step); save(GOALS_KEY, goals); renderGoals(); });
  }
});
$extra('.report-switch').addEventListener('click', (event) => {
  const button = event.target.closest('[data-report-days]');
  if (!button) return;
  reportDays = Number(button.dataset.reportDays);
  document.querySelectorAll('[data-report-days]').forEach((item) => { const active = item === button; item.classList.toggle('is-active', active); item.setAttribute('aria-pressed', String(active)); });
  renderReports();
});

let focusSession = app.readJson(FOCUS_SESSION_KEY, null);
if (!focusSession || typeof focusSession !== 'object' || typeof focusSession.id !== 'string' || typeof focusSession.taskId !== 'string' || ![25, 50].includes(focusSession.minutes) || !Number.isFinite(focusSession.remaining) || focusSession.remaining < 0 || focusSession.remaining > focusSession.minutes * 60 || typeof focusSession.running !== 'boolean' || (focusSession.running && !Number.isFinite(focusSession.endAt))) focusSession = null;
let focusMinutesChoice = focusSession?.minutes || 25;
function focusRemaining() { return focusSession ? focusSession.running ? Math.max(0, Math.ceil((focusSession.endAt - Date.now()) / 1000)) : focusSession.remaining : focusMinutesChoice * 60; }
function saveFocusSession() { save(FOCUS_SESSION_KEY, focusSession); }
function renderFocusOptions() {
  const select = $extra('#focus-task-select');
  const current = focusSession?.taskId || select.value;
  const pending = app.tasks.filter((task) => !task.done);
  select.innerHTML = pending.length ? pending.map((task) => `<option value="${safe(task.id)}">${safe(task.text)}</option>`).join('') : '<option value="">Нет активных задач</option>';
  if (pending.some((task) => task.id === current)) select.value = current;
  select.disabled = Boolean(focusSession?.running) || !pending.length;
  $extra('#focus-complete').disabled = !pending.some((task) => task.id === (focusSession?.taskId || select.value));
}
function startFocusSession() {
  const task = app.tasks.find((item) => item.id === $extra('#focus-task-select').value && !item.done);
  if (!task) return false;
  focusSession = { id: crypto.randomUUID(), taskId: task.id, title: task.text, minutes: focusMinutesChoice, remaining: focusMinutesChoice * 60, endAt: 0, running: false, finished: false };
  saveFocusSession();
  return true;
}
function logFocus(minutes) {
  if (!focusSession || focusSession.finished || minutes < 1) return;
  focusLog.push({ id: focusSession.id, taskId: focusSession.taskId, title: focusSession.title, date: app.today(), minutes, at: new Date().toISOString() });
  save(FOCUS_LOG_KEY, focusLog);
  focusSession.finished = true;
  saveFocusSession();
  renderReports();
}
function tickFocus() {
  if (focusSession?.running && focusRemaining() === 0) {
    focusSession.running = false;
    focusSession.remaining = 0;
    logFocus(focusSession.minutes);
    saveFocusSession();
    app.showToast('Фокус завершён. Можно отметить задачу.');
  }
  const remaining = focusRemaining();
  $extra('#focus-timer').textContent = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
  $extra('#focus-toggle').textContent = focusSession?.running ? 'Пауза' : remaining === 0 ? 'Новая сессия' : remaining < focusMinutesChoice * 60 ? 'Продолжить' : 'Начать фокус';
  $extra('#focus-task-select').disabled = Boolean(focusSession?.running);
  document.querySelectorAll('[data-focus-minutes]').forEach((button) => { const active = Number(button.dataset.focusMinutes) === focusMinutesChoice; button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active)); button.disabled = Boolean(focusSession?.running); });
}
$extra('#focus-open').addEventListener('click', () => {
  renderFocusOptions();
  if (!app.tasks.some((task) => !task.done)) return app.showToast('Добавьте активную задачу для режима фокуса.');
  if (!focusSession || focusSession.finished || !app.tasks.some((task) => task.id === focusSession.taskId && !task.done)) startFocusSession();
  renderFocusOptions(); tickFocus();
  $extra('#focus-dialog').showModal();
});
$extra('#focus-close').addEventListener('click', () => $extra('#focus-dialog').close());
$extra('#focus-task-select').addEventListener('change', () => { if (!focusSession?.running) { startFocusSession(); tickFocus(); } });
$extra('.focus-length').addEventListener('click', (event) => {
  const button = event.target.closest('[data-focus-minutes]');
  if (!button || focusSession?.running) return;
  focusMinutesChoice = Number(button.dataset.focusMinutes);
  startFocusSession(); tickFocus();
});
$extra('#focus-toggle').addEventListener('click', () => {
  if (!focusSession || focusSession.finished) { if (!startFocusSession()) return; }
  if (focusSession.running) { focusSession.remaining = focusRemaining(); focusSession.running = false; focusSession.endAt = 0; }
  else { focusSession.endAt = Date.now() + focusSession.remaining * 1000; focusSession.running = true; }
  saveFocusSession(); tickFocus();
});
$extra('#focus-reset').addEventListener('click', () => { startFocusSession(); tickFocus(); });
$extra('#focus-complete').addEventListener('click', () => {
  if (!focusSession) return;
  const elapsed = Math.floor((focusSession.minutes * 60 - focusRemaining()) / 60);
  if (elapsed > 0) logFocus(elapsed);
  app.completeTask(focusSession.taskId);
  focusSession.running = false; focusSession.finished = true; focusSession.remaining = 0;
  saveFocusSession(); tickFocus();
  $extra('#focus-dialog').close();
});
setInterval(tickFocus, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tickFocus(); renderRoutines(); } });

function makeBackup() {
  return { format: 'segodnya-backup', version: 1, exportedAt: new Date().toISOString(), data: {
    tasks: app.tasks, projects: app.projects, theme: document.documentElement.dataset.theme,
    streakDays: app.streakDays, routines, goals, activity, focusLog, reportStart,
  } };
}
function validateBackup(value) {
  if (!value || value.format !== 'segodnya-backup' || value.version !== 1 || !value.data || typeof value.data !== 'object') throw new Error('Это не резервная копия сайта «сегодня.».');
  const data = value.data;
  const limits = { tasks: 5000, projects: 100, streakDays: 20000, routines: 1000, goals: 1000, activity: 20000, focusLog: 20000 };
  for (const [key, limit] of Object.entries(limits)) if (!Array.isArray(data[key]) || data[key].length > limit) throw new Error(`Неверные данные: ${key}.`);
  if (data.tasks.some((task) => !task || typeof task.id !== 'string' || typeof task.text !== 'string' || typeof task.done !== 'boolean' || task.text.length > 160)) throw new Error('В файле повреждены задачи.');
  if (data.projects.some((name) => typeof name !== 'string' || !name.trim() || name.length > 32)) throw new Error('В файле повреждены проекты.');
  if (data.streakDays.some((day) => !cleanDate(day))) throw new Error('В файле повреждена серия огонька.');
  if (data.routines.some((item) => !normalizeRoutine(item) || !Array.isArray(item.completedDays) || item.completedDays.length > 20000 || item.completedDays.some((day) => !cleanDate(day)))) throw new Error('В файле повреждены рутины.');
  if (data.goals.some((item) => !normalizeGoal(item) || !Array.isArray(item.steps) || item.steps.length > 1000 || item.steps.some((step) => !step || typeof step.id !== 'string' || typeof step.title !== 'string' || !step.title.trim() || step.title.length > 120 || typeof step.done !== 'boolean'))) throw new Error('В файле повреждены цели.');
  if (data.activity.some((item) => !normalizeActivity(item))) throw new Error('В файле повреждён журнал действий.');
  if (data.focusLog.some((item) => !normalizeFocusLog(item))) throw new Error('В файле повреждён журнал фокуса.');
  if (!['light', 'dark'].includes(data.theme) || !cleanDate(data.reportStart)) throw new Error('В файле повреждены настройки.');
  return data;
}
$extra('#export-data').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(makeBackup(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `segodnya-backup-${app.today()}.json`;
  document.body.append(link);
  link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$extra('#import-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  pendingImport = null;
  $extra('#import-preview').hidden = true;
  $extra('#import-error').hidden = true;
  if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error('Файл слишком большой. Выберите копию до 10 МБ.');
    pendingImport = validateBackup(JSON.parse(await file.text()));
    $extra('#import-summary').textContent = `В копии: ${pendingImport.tasks.length} задач, ${pendingImport.routines.length} рутин, ${pendingImport.goals.length} целей. Замена перезапишет текущие данные.`;
    $extra('#import-preview').hidden = false;
  } catch (error) { $extra('#import-error').textContent = error.message || 'Не удалось прочитать файл.'; $extra('#import-error').hidden = false; }
});
$extra('#import-cancel').addEventListener('click', () => { pendingImport = null; $extra('#import-file').value = ''; $extra('#import-preview').hidden = true; });
$extra('#import-apply').addEventListener('click', () => {
  if (!pendingImport) return;
  const previous = Object.fromEntries([...Object.values(BACKUP_KEYS), FOCUS_SESSION_KEY].map((key) => [key, localStorage.getItem(key)]));
  try {
    for (const [field, key] of Object.entries(BACKUP_KEYS)) localStorage.setItem(key, field === 'theme' ? pendingImport[field] : JSON.stringify(pendingImport[field]));
    localStorage.removeItem(FOCUS_SESSION_KEY);
    location.reload();
  } catch {
    try { for (const [key, value] of Object.entries(previous)) value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); }
    catch { $extra('#import-error').textContent = 'Не удалось восстановить часть данных. Сохраните текущую копию и проверьте хранилище браузера.'; $extra('#import-error').hidden = false; return; }
    $extra('#import-error').textContent = 'Импорт не завершён. Текущие данные восстановлены; проверьте свободное место браузера.';
    $extra('#import-error').hidden = false;
  }
});
renderExtras();
tickFocus();
