const STORAGE_KEY = 'segodnya.tasks.v1';
const PROJECTS_KEY = 'segodnya.projects.v1';
const THEME_KEY = 'segodnya.theme';
const STREAK_KEY = 'segodnya.streak-days.v1';
const STREAK_COLORS = [
  { name: 'янтарный', hue: 27 },
  { name: 'фиолетовый', hue: 272 },
  { name: 'голубой', hue: 196 },
  { name: 'изумрудный', hue: 153 },
  { name: 'золотой', hue: 47 },
  { name: 'розовый', hue: 335 },
];
const CATEGORIES = ['Задача', 'Встреча', 'Покупка', 'Идея'];
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const starterTasks = [
  { id: 'welcome-1', text: 'Записать важные дела на сегодня', done: true },
  { id: 'welcome-2', text: 'Сделать первый шаг к большой цели', done: false, date: today() },
  { id: 'welcome-3', text: 'Оставить время для себя', done: false },
];
const $ = (selector) => document.querySelector(selector);
const formatDate = (date, options) => new Intl.DateTimeFormat('ru-RU', options).format(date);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch { return fallback; }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { $('#save-status').textContent = 'Не удалось сохранить данные. Проверьте настройки браузера.'; return false; }
}
function normalizeTask(task) {
  if (!task || typeof task.id !== 'string' || typeof task.text !== 'string' || typeof task.done !== 'boolean') return null;
  return {
    id: task.id, text: task.text.slice(0, 160), done: task.done,
    date: /^\d{4}-\d{2}-\d{2}$/.test(task.date || '') ? task.date : '',
    time: /^\d{2}:\d{2}$/.test(task.time || '') ? task.time : '',
    priority: ['low', 'normal', 'high'].includes(task.priority) ? task.priority : 'normal',
    project: typeof task.project === 'string' ? task.project : 'Личное',
    category: CATEGORIES.includes(task.category) ? task.category : 'Задача',
    reminder: ['none', '0', '10', '60', '1440'].includes(String(task.reminder)) ? String(task.reminder) : 'none',
    notifiedAt: typeof task.notifiedAt === 'string' ? task.notifiedAt : '',
    completedAt: typeof task.completedAt === 'string' ? task.completedAt : '',
  };
}
let tasks = readJson(STORAGE_KEY, starterTasks);
tasks = Array.isArray(tasks) ? tasks.map(normalizeTask).filter(Boolean) : starterTasks.map(normalizeTask);
let projects = readJson(PROJECTS_KEY, ['Личное', 'Работа']);
projects = Array.isArray(projects) ? projects.filter((name) => typeof name === 'string' && name.trim()).slice(0, 30) : ['Личное', 'Работа'];
for (const task of tasks) if (!projects.includes(task.project)) projects.push(task.project);
if (!projects.includes('Личное')) projects.unshift('Личное');
let streakDays = readJson(STREAK_KEY, []);
streakDays = Array.isArray(streakDays) ? [...new Set(streakDays.filter((day) => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)))].sort() : [];
let filter = 'all';
let projectFilter = 'all';
let categoryFilter = 'all';
let selectedDate = '';
let editingId = '';
let calendarDate = new Date();
calendarDate.setDate(1);

function saveTasks() { writeJson(STORAGE_KEY, tasks); }
function saveProjects() { writeJson(PROJECTS_KEY, projects); }
function saveStreak() { writeJson(STREAK_KEY, streakDays); }
function recordActivity(kind, refId, title) {
  const firstToday = !streakDays.includes(today());
  if (firstToday) { streakDays.push(today()); saveStreak(); }
  window.todoExtrasRecord?.({ kind, refId, title, date: today(), at: new Date().toISOString() });
  renderStreak(); renderCalendar();
  if (firstToday) {
    $('#streak-card').classList.remove('is-igniting');
    void $('#streak-card').offsetWidth;
    $('#streak-card').classList.add('is-igniting');
    const currentStreak = streakLength();
    const milestone = currentStreak % 50 === 0;
    const color = STREAK_COLORS[Math.floor(currentStreak / 50) % STREAK_COLORS.length];
    showToast(milestone ? `${currentStreak} дней подряд! Открылся ${color.name} огонь.` : `Огонёк горит: ${currentStreak} ${dayWord(currentStreak)}`);
  }
}
function previousDay(iso) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() - 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function streakLength() {
  const completed = new Set(streakDays);
  let day = completed.has(today()) ? today() : previousDay(today());
  let count = 0;
  while (completed.has(day)) { count++; day = previousDay(day); }
  return count;
}
function dayWord(count) {
  return count % 10 === 1 && count % 100 !== 11 ? 'день' : [2, 3, 4].includes(count % 10) && ![12, 13, 14].includes(count % 100) ? 'дня' : 'дней';
}
function showToast(message, onUndo) {
  const toast = $('#toast');
  toast.textContent = message;
  if (onUndo) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Отменить';
    button.addEventListener('click', () => { onUndo(); toast.hidden = true; }, { once: true });
    toast.append(button);
  }
  toast.hidden = false;
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => { toast.hidden = true; }, 5000);
}
function showError(message) { $('#form-error').textContent = message; $('#form-error').hidden = !message; }
function dueTimestamp(task) {
  if (!task.date) return NaN;
  return new Date(`${task.date}T${task.time || '23:59'}:00`).getTime();
}
function reminderTimestamp(task) { return new Date(`${task.date}T${task.time || '09:00'}:00`).getTime() - Number(task.reminder) * 60000; }
function priorityLabel(priority) { return ({ high: 'Высокий', normal: 'Обычный', low: 'Низкий' })[priority]; }
function dateLabel(task) {
  if (!task.date) return '';
  const date = new Date(`${task.date}T12:00:00`);
  return `${formatDate(date, { day: 'numeric', month: 'short' })}${task.time ? `, ${task.time}` : ''}`;
}
function syncTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('#theme-toggle').setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
  $('#theme-toggle').setAttribute('aria-pressed', String(dark));
  $('meta[name="theme-color"]').content = dark ? '#151a21' : '#f2f3ef';
}
function renderProjects() {
  const current = $('#task-project').value;
  $('#task-project').innerHTML = projects.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
  $('#task-project').value = projects.includes(current) ? current : 'Личное';
  $('#project-filter').innerHTML = '<option value="all">Все проекты</option>' + projects.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
  $('#project-filter').value = projects.includes(projectFilter) ? projectFilter : 'all';
  $('#project-list').innerHTML = projects.map((name) => `<li><span>${escapeHtml(name)}</span>${name === 'Личное' ? '<small>Основной</small>' : `<button type="button" data-delete-project="${escapeHtml(name)}" aria-label="Удалить проект ${escapeHtml(name)}">Удалить</button>`}</li>`).join('');
}
function renderCalendar() {
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  $('#calendar-month').textContent = formatDate(calendarDate, { month: 'long', year: 'numeric' });
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((day) => `<span class="calendar-weekday">${day}</span>`);
  for (let i = 0; i < offset; i++) cells.push('<span class="calendar-blank" aria-hidden="true"></span>');
  for (let day = 1; day <= days; day++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const onDay = tasks.filter((task) => task.date === iso);
    const activeDay = streakDays.includes(iso);
    const label = `${day} ${formatDate(new Date(`${iso}T12:00:00`), { month: 'long' })}, задач: ${onDay.length}${activeDay ? ', огонёк поддержан' : ''}`;
    cells.push(`<button type="button" class="calendar-day${iso === today() ? ' is-today' : ''}${iso === selectedDate ? ' is-selected' : ''}${onDay.length ? ' has-tasks' : ''}${activeDay ? ' has-streak' : ''}" data-date="${iso}" aria-label="${label}" aria-pressed="${iso === selectedDate}"><span>${day}</span>${onDay.length ? `<small>${onDay.length} ${onDay.length === 1 ? 'задача' : 'задачи'}</small>` : ''}</button>`);
  }
  $('#calendar-grid').innerHTML = cells.join('');
  const upcoming = tasks.filter((task) => !task.done && task.date && task.date >= today()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 4);
  $('#upcoming-list').innerHTML = upcoming.length ? upcoming.map((task) => `<button type="button" class="upcoming-item" data-upcoming-date="${task.date}"><span class="upcoming-date">${escapeHtml(dateLabel(task))}</span><strong>${escapeHtml(task.text)}</strong><small>${escapeHtml(task.project)}</small></button>`).join('') : '<p class="upcoming-empty">Пока нет задач со сроком. Выберите дату при добавлении задачи.</p>';
  $('#calendar-selection').textContent = selectedDate ? `Задачи на ${formatDate(new Date(`${selectedDate}T12:00:00`), { day: 'numeric', month: 'long' })}` : 'Выберите день, чтобы увидеть его задачи.';
  $('#calendar-reset').hidden = !selectedDate;
}
function renderStreak() {
  const streak = streakLength();
  const completedToday = streakDays.includes(today());
  const card = $('#streak-card');
  const color = STREAK_COLORS[Math.floor(streak / 50) % STREAK_COLORS.length];
  const nextColor = STREAK_COLORS[(Math.floor(streak / 50) + 1) % STREAK_COLORS.length];
  const nextMilestone = (Math.floor(streak / 50) + 1) * 50;
  const intensity = 1 - Math.exp(-streak / 80);
  card.classList.toggle('is-idle', streak === 0);
  card.classList.toggle('is-pending', streak > 0 && !completedToday);
  card.style.setProperty('--streak-hue', String(color.hue));
  card.style.setProperty('--streak-lightness', `${50 + 27 * intensity}%`);
  card.style.setProperty('--streak-glow', String(.15 + .6 * intensity));
  card.style.setProperty('--streak-border', String(.34 + .5 * intensity));
  card.style.setProperty('--streak-blur', `${8 + 24 * intensity}px`);
  card.style.setProperty('--streak-opacity', String(.58 + .42 * intensity));
  $('#streak-count').textContent = `${streak} ${dayWord(streak)}`;
  $('#flame-number').textContent = String(streak);
  $('#streak-message').textContent = !streak ? 'Выполните задачу сегодня, чтобы зажечь огонёк.' : completedToday ? streak % 50 === 0 ? `Новый цвет открыт: ${color.name} огонь.` : 'Сегодня огонёк поддержан. Возвращайтесь завтра.' : 'Выполните одну задачу сегодня, чтобы сохранить серию.';
  $('#streak-fill').style.width = `${streak ? (streak % 50) / 50 * 100 : 0}%`;
  $('#streak-next').textContent = `До ${nextColor.name} огня — ${nextMilestone - streak} ${dayWord(nextMilestone - streak)}`;
}
function renderTasks() {
  const done = tasks.filter((task) => task.done).length;
  const query = $('#task-search').value.trim().toLocaleLowerCase('ru-RU');
  const visible = tasks.filter((task) =>
    (filter === 'all' || (filter === 'done' ? task.done : !task.done)) &&
    (projectFilter === 'all' || task.project === projectFilter) &&
    (categoryFilter === 'all' || task.category === categoryFilter) &&
    (!selectedDate || task.date === selectedDate) &&
    (!query || `${task.text} ${task.project} ${task.category}`.toLocaleLowerCase('ru-RU').includes(query))
  ).sort((a, b) => Number(a.done) - Number(b.done) || (a.date || '9999').localeCompare(b.date || '9999') || ({ high: 0, normal: 1, low: 2 })[a.priority] - ({ high: 0, normal: 1, low: 2 })[b.priority]);
  $('#task-count').textContent = String(tasks.length).padStart(2, '0');
  $('#all-count').textContent = tasks.length;
  $('#progress-label').textContent = `${done} из ${tasks.length}`;
  $('#progress-note').textContent = !tasks.length ? 'Добавьте первую задачу, чтобы начать.' : done === tasks.length ? 'Все задачи выполнены. Отличная работа!' : 'Каждая выполненная задача — движение вперёд.';
  const percentage = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  $('#progress-fill').style.width = `${percentage}%`;
  $('#progress').setAttribute('aria-valuenow', String(percentage));
  $('#task-list').innerHTML = visible.map((task) => {
    const text = escapeHtml(task.text);
    const overdue = task.date && !task.done && dueTimestamp(task) < Date.now();
    const date = dateLabel(task);
    return `<li class="task-item${task.done ? ' is-done' : ''}" data-id="${escapeHtml(task.id)}"><button type="button" class="check" data-action="check" aria-label="${task.done ? 'Вернуть' : 'Выполнить'} задачу: ${text}" aria-pressed="${task.done}"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 8 3.2 3.2L13 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="task-content"><span class="task-text">${text}</span><div class="task-meta"><span class="project-tag">${escapeHtml(task.project)}</span>${task.category !== 'Задача' ? `<span class="category-tag">${escapeHtml(task.category)}</span>` : ''}${date ? `<span class="due-tag${overdue ? ' is-overdue' : ''}">${overdue ? 'Просрочено · ' : ''}${escapeHtml(date)}</span>` : ''}${task.priority !== 'normal' ? `<span class="priority-tag is-${task.priority}">${priorityLabel(task.priority)}</span>` : ''}${task.reminder !== 'none' && task.date ? '<span class="reminder-tag" aria-label="Напоминание включено">◷</span>' : ''}</div></div><button type="button" class="edit" data-action="edit" aria-label="Редактировать задачу: ${text}" title="Редактировать"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m4 20 4.5-1 10-10-3.5-3.5-10 10L4 20Zm9.5-13 3.5 3.5M14.5 5.5l1-1a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3l-1 1" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg></button><button type="button" class="delete" data-action="delete" aria-label="Удалить задачу: ${text}" title="Удалить"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button></li>`;
  }).join('');
  $('#empty-state').hidden = visible.length > 0;
  $('#empty-title').textContent = tasks.length ? 'Здесь пока пусто.' : 'Здесь пока тихо.';
  $('#empty-copy').textContent = tasks.length ? 'Измените поиск или фильтр.' : 'Добавьте задачу — и день начнёт складываться.';
}
function render() { renderProjects(); renderTasks(); renderCalendar(); renderStreak(); window.todoExtrasRender?.(); }
function setTaskDone(task, done) {
  if (!task || task.done === done) return false;
  task.done = done;
  task.completedAt = done ? new Date().toISOString() : '';
  saveTasks(); render();
  if (done) recordActivity('task', task.id, task.text);
  return true;
}
function clearEditor() {
  editingId = '';
  $('#task-form').reset();
  $('#task-project').value = 'Личное';
  $('#submit-task').setAttribute('aria-label', 'Добавить задачу');
  $('#submit-task span').textContent = '+';
  $('#cancel-edit').hidden = true;
  showError('');
}
function checkReminders() {
  const now = Date.now();
  for (const task of tasks) {
    if (task.done || !task.date || task.reminder === 'none' || task.notifiedAt) continue;
    const when = reminderTimestamp(task);
    if (Number.isNaN(when) || now < when) continue;
    task.notifiedAt = new Date(now).toISOString();
    saveTasks();
    showToast(`Напоминание: ${task.text}`);
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification('сегодня. — напоминание', { body: task.text, tag: task.id }); } catch { /* The in-page reminder is still shown. */ }
    }
  }
}

$('#date').textContent = formatDate(new Date(), { day: 'numeric', month: 'long', weekday: 'long' });
$('#theme-toggle').addEventListener('click', () => {
  document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(THEME_KEY, document.documentElement.dataset.theme); } catch { /* Theme remains active on this page. */ }
  syncTheme();
});
syncTheme();
$('#task-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = $('#task-input').value.trim();
  const date = $('#task-date').value;
  const time = $('#task-time').value;
  const reminder = $('#task-reminder').value;
  if (!text) return showError('Введите название задачи.');
  if (time && !date) return showError('Выберите дату для времени задачи.');
  if (reminder !== 'none' && !date) return showError('Выберите дату для напоминания.');
  const values = { text, date, time, priority: $('#task-priority').value, project: $('#task-project').value, category: $('#task-category').value, reminder };
  if (editingId) {
    const task = tasks.find((item) => item.id === editingId);
    if (task) Object.assign(task, values, { notifiedAt: '' });
    showToast('Задача обновлена');
  } else {
    tasks.unshift({ id: crypto.randomUUID(), done: false, notifiedAt: '', ...values });
    showToast('Задача добавлена');
  }
  saveTasks();
  clearEditor();
  filter = 'all';
  document.querySelectorAll('.filter').forEach((button) => { const active = button.dataset.filter === 'all'; button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active)); });
  render();
  $('#task-input').focus();
  checkReminders();
});
$('#cancel-edit').addEventListener('click', clearEditor);
$('#task-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const item = button.closest('[data-id]');
  const task = tasks.find((candidate) => candidate.id === item.dataset.id);
  if (!task) return;
  if (button.dataset.action === 'check') {
    const done = !task.done;
    setTaskDone(task, done);
    if (done && tasks.length && tasks.every((candidate) => candidate.done) && streakDays.includes(today())) showToast('Все задачи выполнены. Отличная работа!');
  } else if (button.dataset.action === 'edit') {
    editingId = task.id;
    $('#task-input').value = task.text;
    $('#task-date').value = task.date;
    $('#task-time').value = task.time;
    $('#task-priority').value = task.priority;
    $('#task-project').value = task.project;
    $('#task-category').value = task.category;
    $('#task-reminder').value = task.reminder;
    $('#submit-task').setAttribute('aria-label', 'Сохранить задачу');
    $('#submit-task span').textContent = '✓';
    $('#cancel-edit').hidden = false;
    showError('');
    $('#task-input').focus();
    $('#task-form').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
  } else {
    const index = tasks.indexOf(task);
    const finish = () => {
      tasks = tasks.filter((candidate) => candidate.id !== task.id);
      if (editingId === task.id) clearEditor();
      saveTasks(); render();
      showToast('Задача удалена', () => { tasks.splice(Math.min(index, tasks.length), 0, task); saveTasks(); render(); });
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
    else { item.classList.add('is-removing'); item.addEventListener('animationend', finish, { once: true }); }
  }
});
$('.filters').addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  filter = button.dataset.filter;
  document.querySelectorAll('.filter').forEach((choice) => { const active = choice === button; choice.classList.toggle('is-active', active); choice.setAttribute('aria-pressed', String(active)); });
  renderTasks();
});
$('#task-search').addEventListener('input', renderTasks);
$('#project-filter').addEventListener('change', (event) => { projectFilter = event.target.value; renderTasks(); });
$('#category-filter').addEventListener('change', (event) => { categoryFilter = event.target.value; renderTasks(); });
$('#calendar-grid').addEventListener('click', (event) => {
  const button = event.target.closest('[data-date]');
  if (!button) return;
  selectedDate = selectedDate === button.dataset.date ? '' : button.dataset.date;
  renderTasks(); renderCalendar();
  if (selectedDate) $('#task-date').value = selectedDate;
  window.todoNavigate?.('tasks', true);
});
$('#upcoming-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-upcoming-date]');
  if (!button) return;
  selectedDate = button.dataset.upcomingDate;
  calendarDate = new Date(`${selectedDate}T12:00:00`);
  calendarDate.setDate(1);
  renderTasks(); renderCalendar();
  window.todoNavigate?.('tasks', true);
});
$('#calendar-prev').addEventListener('click', () => { calendarDate.setMonth(calendarDate.getMonth() - 1); renderCalendar(); });
$('#calendar-next').addEventListener('click', () => { calendarDate.setMonth(calendarDate.getMonth() + 1); renderCalendar(); });
$('#calendar-reset').addEventListener('click', () => { selectedDate = ''; renderTasks(); renderCalendar(); });
$('#manage-projects').addEventListener('click', () => { $('#project-dialog').showModal(); $('#project-name').focus(); });
$('#close-projects').addEventListener('click', () => $('#project-dialog').close());
$('#project-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const name = $('#project-name').value.trim();
  if (!name) return;
  if (projects.some((project) => project.toLocaleLowerCase('ru-RU') === name.toLocaleLowerCase('ru-RU'))) { $('#project-error').textContent = 'Такой проект уже есть.'; $('#project-error').hidden = false; return; }
  projects.push(name); saveProjects(); renderProjects(); $('#task-project').value = name;
  $('#project-name').value = ''; $('#project-error').hidden = true;
  showToast('Проект добавлен');
});
$('#project-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-delete-project]');
  if (!button) return;
  const name = button.dataset.deleteProject;
  const index = projects.indexOf(name);
  const affected = tasks.filter((task) => task.project === name).map((task) => task.id);
  projects = projects.filter((project) => project !== name);
  for (const task of tasks) if (task.project === name) task.project = 'Личное';
  if (projectFilter === name) projectFilter = 'all';
  saveProjects(); saveTasks(); render();
  $('#project-dialog').close();
  showToast('Проект удалён. Задачи перенесены в «Личное».', () => {
    if (!projects.includes(name)) projects.splice(Math.min(index, projects.length), 0, name);
    for (const task of tasks) if (affected.includes(task.id)) task.project = name;
    saveProjects(); saveTasks(); render();
  });
});
$('#enable-notifications').addEventListener('click', async () => {
  if (!('Notification' in window)) return showToast('Этот браузер не поддерживает уведомления. Напоминания появятся на странице.');
  if (Notification.permission === 'granted') return showToast('Уведомления уже включены.');
  try {
    const permission = await Notification.requestPermission();
    showToast(permission === 'granted' ? 'Уведомления включены, пока сайт открыт.' : 'Напоминания будут показаны на странице.');
  } catch { showToast('Браузер не разрешил уведомления. Напоминания появятся на странице.'); }
});
render();
checkReminders();
setInterval(checkReminders, 30000);
let displayedDate = today();
function refreshDailyState() {
  if (today() !== displayedDate) {
    displayedDate = today();
    $('#date').textContent = formatDate(new Date(), { day: 'numeric', month: 'long', weekday: 'long' });
    renderTasks();
    renderCalendar();
  }
  renderStreak();
}
setInterval(refreshDailyState, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkReminders(); refreshDailyState(); } });
window.todoApp = {
  get tasks() { return tasks; },
  get projects() { return projects; },
  get streakDays() { return streakDays; },
  today,
  readJson,
  writeJson,
  escapeHtml,
  render,
  recordActivity,
  showToast,
  completeTask(id) { return setTaskDone(tasks.find((task) => task.id === id), true); },
};
