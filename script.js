const $ = s => document.querySelector(s);

const listsEl = $('#lists');
const tasksEl = $('#tasks');
const storageKey = 'todo-pro-data-v1';

const state = {
  theme: 'light',
  search: '',
  filterStatus: 'all',
  filterPriority: 'all',
  activeListId: null,
  data: { lists: [] }
};

const uid = () => crypto.randomUUID();
const save = () => localStorage.setItem(storageKey, JSON.stringify(state.data));

const load = () => {
  const raw = localStorage.getItem(storageKey);
  state.data = raw
    ? JSON.parse(raw)
    : { lists: [{ id: uid(), name: 'My Tasks', tasks: [] }] };

  state.activeListId ||= state.data.lists[0]?.id;
};

const activeList = () =>
  state.data.lists.find(l => l.id === state.activeListId);

const fmt = d =>
  d ? new Date(d).toLocaleDateString() : 'No due date';

const persist = () => {
  save();
  render();
};

const updateProgress = () => {
  const list = activeList();
  const total = list?.tasks.length || 0;
  const done = list?.tasks.filter(t => t.done).length || 0;
  const pct = total ? Math.round((done / total) * 100) : 0;

  $('#progressBar').style.width = pct + '%';
  $('#progressText').textContent = `${pct}% complete`;
  $('#storageInfo').textContent = `${state.data.lists.length} list(s) • ${total} task(s)`;
};

const renderLists = () => {
  listsEl.innerHTML = '';

  state.data.lists.forEach(list => {
    const el = document.createElement('div');
    el.className = 'list-item' + (list.id === state.activeListId ? ' active' : '');
    el.innerHTML = `
      <span>${list.name}</span>
      <div class="list-actions">
        <button class="icon-btn editList">✎</button>
        <button class="icon-btn delList">🗑</button>
      </div>
    `;

    el.onclick = e => {
      if (e.target.closest('button')) return;
      state.activeListId = list.id;
      $('#listName').value = list.name;
      render();
    };

    el.querySelector('.editList').onclick = () => {
      const name = prompt('Rename list', list.name);
      if (name?.trim()) {
        list.name = name.trim();
        if (list.id === state.activeListId) $('#listName').value = list.name;
        persist();
      }
    };

    el.querySelector('.delList').onclick = () => {
      if (confirm('Delete this list?')) {
        state.data.lists = state.data.lists.filter(x => x.id !== list.id);
        if (!state.data.lists.length) {
          state.data.lists.push({ id: uid(), name: 'My Tasks', tasks: [] });
        }
        state.activeListId = state.data.lists[0].id;
        persist();
      }
    };

    listsEl.appendChild(el);
  });
};

const renderTasks = () => {
  const list = activeList();
  const tpl = $('#taskTpl');

  tasksEl.innerHTML = '';

  const tasks = (list?.tasks || []).filter(t =>
    (state.search ? t.text.toLowerCase().includes(state.search.toLowerCase()) : true) &&
    (state.filterStatus === 'all' || (state.filterStatus === 'completed') === t.done) &&
    (state.filterPriority === 'all' || t.priority === state.filterPriority)
  );

  if (!tasks.length) {
    tasksEl.innerHTML = '<div class="empty">No tasks here yet.</div>';
    updateProgress();
    return;
  }

  tasks.forEach(task => {
    const node = tpl.content.firstElementChild.cloneNode(true);
    node.dataset.id = task.id;

    node.querySelector('.check').checked = task.done;
    node.querySelector('.task-content').classList.toggle('completed', task.done);
    node.querySelector('.task-title').textContent = task.text;
    node.querySelector('.task-details').textContent = task.details || '';
    node.querySelector('.task-sub').innerHTML = `
      <span class="chip">${task.priority}</span>
      <span class="chip">${fmt(task.due)}</span>
      <span class="chip">${task.subtasks.filter(s => s.done).length}/${task.subtasks.length} subtasks</span>
    `;

    const subs = node.querySelector('.subtasks');
    task.subtasks.forEach(s => {
      const row = document.createElement('label');
      row.className = 'subtask';
      row.innerHTML = `
        <input type="checkbox" ${s.done ? 'checked' : ''}>
        <span>${s.text}</span>
      `;

      row.querySelector('input').onchange = () => {
        s.done = !s.done;
        persist();
      };

      subs.appendChild(row);
    });

    const editor = node.querySelector('.task-editor');
    node.querySelector('.editText').value = task.text;
    node.querySelector('.editDetails').value = task.details || '';
    node.querySelector('.editDue').value = task.due || '';
    node.querySelector('.editPriority').value = task.priority;

    node.querySelector('.check').onchange = () => {
      task.done = !task.done;
      persist();
    };

    node.querySelector('.delBtn').onclick = () => {
      list.tasks.splice(list.tasks.findIndex(t => t.id === task.id), 1);
      persist();
    };

    node.querySelector('.editBtn').onclick = () => {
      editor.classList.toggle('active');
    };

    node.querySelector('.saveEdit').onclick = () => {
      task.text = node.querySelector('.editText').value.trim() || task.text;
      task.details = node.querySelector('.editDetails').value.trim();
      task.due = node.querySelector('.editDue').value;
      task.priority = node.querySelector('.editPriority').value;
      persist();
    };

    node.querySelector('.subBtn').onclick = () => {
      const sub = prompt('New subtask');
      if (sub?.trim()) {
        task.subtasks.push({ text: sub.trim(), done: false });
        persist();
      }
    };

    node.addEventListener('dragstart', () => node.classList.add('dragging'));
    node.addEventListener('dragend', () => node.classList.remove('dragging'));

    tasksEl.appendChild(node);
  });

  updateProgress();
};

const render = () => {
  document.documentElement.dataset.theme = state.theme;
  $('#themeBtn').textContent = state.theme === 'dark' ? 'Light' : 'Dark';
  renderLists();
  renderTasks();
};

const addTask = () => {
  const list = activeList();
  const title = $('#taskTitleInput').value.trim();
  const details = $('#taskDetailsInput').value.trim();

  if (!title && !details) return;

  list.tasks.unshift({
    id: uid(),
    text: title || 'Untitled task',
    details,
    done: false,
    due: $('#dueInput').value,
    priority: $('#priorityInput').value,
    subtasks: []
  });

  $('#taskTitleInput').value = '';
  $('#taskDetailsInput').value = '';
  $('#dueInput').value = '';
  persist();
};

load();
$('#listName').value = activeList()?.name || 'My Tasks';

$('#newListBtn').onclick = () => {
  const name = prompt('List name', 'New List');
  if (name?.trim()) {
    const list = { id: uid(), name: name.trim(), tasks: [] };
    state.data.lists.push(list);
    state.activeListId = list.id;
    $('#listName').value = list.name;
    persist();
  }
};

$('#renameBtn').onclick = () => {
  const list = activeList();
  const name = $('#listName').value.trim();
  if (list && name) {
    list.name = name;
    persist();
  }
};

$('#addBtn').onclick = addTask;

$('#taskTitleInput').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    addTask();
  }
});

$('#themeBtn').onclick = () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  render();
};

$('#clearDoneBtn').onclick = () => {
  const list = activeList();
  list.tasks = list.tasks.filter(t => !t.done);
  persist();
};

$('#searchInput').oninput = e => {
  state.search = e.target.value;
  renderTasks();
};

$('#filterStatus').onchange = e => {
  state.filterStatus = e.target.value;
  renderTasks();
};

$('#filterPriority').onchange = e => {
  state.filterPriority = e.target.value;
  renderTasks();
};

$('#sortBtn').onclick = () => {
  const list = activeList();
  list.tasks.sort((a, b) =>
    (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31')
  );
  persist();
};

$('#exportBtn').onclick = () => {
  const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'todo-pro-data.json';
  a.click();
};

$('#importInput').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  const text = await file.text();
  state.data = JSON.parse(text);
  state.activeListId = state.data.lists[0]?.id || null;
  persist();
};

tasksEl.addEventListener('dragover', e => {
  e.preventDefault();
  const dragging = document.querySelector('.dragging');
  if (!dragging) return;

  const after = [...tasksEl.querySelectorAll('.task:not(.dragging)')].reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = e.clientY - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) return { offset, element: child };
    return closest;
  }, { offset: Number.NEGATIVE_INFINITY, element: null }).element;

  tasksEl.insertBefore(dragging, after);
});

tasksEl.addEventListener('drop', () => {
  const list = activeList();
  const ids = [...tasksEl.querySelectorAll('.task')].map(n => n.dataset.id);
  list.tasks = ids.map(id => list.tasks.find(t => t.id === id)).filter(Boolean);
  persist();
});

render();