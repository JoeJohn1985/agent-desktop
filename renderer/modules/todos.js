// ── Todos Module ────────────────────────────────────────────
// Extracted from app.js — Todo list management
'use strict';

/** @type {Array<{id: string, text: string, status: 'open'|'done'}>} */
let currentTodos = [];
let todosLoadError = null; // Meldung, wenn das Laden fehlschlug (unterscheidet "Fehler" von "leer")
/** Project directory the currently shown todos belong to (or null). */
let todosCwd = null;
/**
 * Zählt jede Todo-Anfrage (Laden und Mutationen) hoch. Eine Antwort wird nur
 * angezeigt, wenn sie noch die neueste ist und ihr Projekt noch das gezeigte
 * ist — sonst würde eine späte Antwort für Projekt A die Liste von B ersetzen.
 */
let _todosRequestGen = 0;

/** Startet eine Anfrage für ein fest gehaltenes Projekt. */
function beginTodosRequest(cwd) {
  return { cwd, gen: ++_todosRequestGen };
}

function isCurrentTodosRequest(request) {
  return request.gen === _todosRequestGen && request.cwd === todosCwd;
}

/**
 * Lädt die Todos eines Projekts (cwd) vom Backend und rendert sie.
 * Die Todo-Sektion bleibt immer sichtbar, auch ohne aktives
 * Arbeitsverzeichnis oder ganz ohne Todos (dann leerer Zustand).
 *
 * Todos sind projekt- statt session-gebunden: sie liegen unter
 * <cwd>/todo/todos.md und überleben damit das Löschen einer Session.
 *
 * @param {string|null} cwd - Das aktive Arbeitsverzeichnis oder null
 * @returns {Promise<void>}
 */
async function loadTodos(cwd) {
  todosCwd = cwd || null;
  const request = beginTodosRequest(todosCwd);
  if (!cwd) {
    currentTodos = [];
    todosLoadError = null;
    renderTodos();
    return;
  }
  let loaded;
  let loadError = null;
  try {
    loaded = await desktop.todos.list(cwd) || [];
  } catch (e) {
    console.warn('[todos] Laden fehlgeschlagen:', e.message);
    loaded = [];
    loadError = e.message || 'Unbekannter Fehler';
  }
  if (!isCurrentTodosRequest(request)) return;
  currentTodos = loaded;
  todosLoadError = loadError;
  renderTodos();
}

/**
 * Rendert die Todo-Liste ins DOM.
 * Sortiert offene Todos vor erledigte und aktualisiert den Zähler.
 */
function renderTodos() {
  const container = document.getElementById('todoList');

  if (currentTodos.length === 0) {
    container.innerHTML = todosLoadError
      ? emptyStateHtml('⚠️', 'Todos konnten nicht geladen werden: ' + todosLoadError)
      : emptyStateHtml('✅', 'Keine Todos vorhanden');
    return;
  }

  // Open items first, then done
  const sorted = [...currentTodos].sort((a, b) => {
    if (a.status === 'open' && b.status !== 'open') return -1;
    if (a.status !== 'open' && b.status === 'open') return 1;
    return 0;
  });

  // No inline onchange/onclick with an interpolated id: todo ids are parsed
  // out of <cwd>/todo/todos.md (`<!-- id:(\S+) -->`), i.e. from a file any
  // agent — or a cloned repo — can write. Inside an inline handler the browser
  // HTML-decodes the attribute before JS parses it, so escapeAttr's &#39;
  // would turn back into a quote and let a crafted id run arbitrary code.
  // Delegated listeners read the same value as data, never as code.
  container.innerHTML = sorted.map(t => {
    const checked = t.status === 'done' ? 'checked' : '';
    const doneClass = t.status === 'done' ? 'todo-item--done' : '';
    return `
      <div class="todo-item ${doneClass}" data-id="${escapeAttr(t.id)}" draggable="true">
        <span class="todo-item__grip">⠿</span>
        <label class="todo-item__check">
          <input type="checkbox" ${checked} data-toggle-todo="${escapeAttr(t.id)}" />
        </label>
        <span class="todo-item__text" data-tooltip="${escapeHtml(t.text)}">${escapeHtml(t.text)}</span>
        <button class="todo-item__delete" data-delete-todo="${escapeAttr(t.id)}" data-tooltip="Löschen">🗑️</button>
      </div>
    `;
  }).join('');

  // Re-attached per render (innerHTML above replaced the previous nodes).
  container.onchange = (e) => {
    const box = e.target.closest('[data-toggle-todo]');
    if (box) toggleTodo(box.dataset.toggleTodo);
  };
  container.onclick = (e) => {
    const del = e.target.closest('[data-delete-todo]');
    if (del) deleteTodo(del.dataset.deleteTodo);
  };

  initTodoDragDrop(container);
}

/**
 * Initialisiert Drag-and-Drop-Reordering für die Todo-Elemente.
 * Persistiert die neue Reihenfolge nach dem Drop via Backend-API.
 *
 * @param {HTMLElement} container - Das DOM-Element das die Todo-Items enthält
 */
function initTodoDragDrop(container) {
  let dragEl = null;

  container.querySelectorAll('.todo-item[draggable]').forEach(el => {
    el.addEventListener('dragstart', (e) => {
      dragEl = el;
      el.classList.add('todo-item--dragging');
      e.dataTransfer.effectAllowed = 'move';
    });

    el.addEventListener('dragend', () => {
      if (dragEl) dragEl.classList.remove('todo-item--dragging');
      dragEl = null;
      container.querySelectorAll('.todo-item--drag-over').forEach(x => x.classList.remove('todo-item--drag-over'));
      // Persist new order
      const orderedIds = [...container.querySelectorAll('.todo-item[data-id]')].map(x => x.dataset.id);
      // Update local array to match new order
      const byId = new Map(currentTodos.map(t => [t.id, t]));
      currentTodos = orderedIds.map(id => byId.get(id)).filter(Boolean);
      if (todosCwd) {
        const reorderCwd = todosCwd;
        Promise.resolve(desktop.todos.reorder(reorderCwd, orderedIds)).catch(e => {
          console.warn('[todos] Sortieren fehlgeschlagen:', e.message);
          showNotification('Reihenfolge konnte nicht gespeichert werden', 'error');
          if (reorderCwd === todosCwd) loadTodos(reorderCwd);
        });
      }
    });

    el.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (!dragEl || el === dragEl) return;
      const rect = el.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (e.clientY < midY) {
        container.insertBefore(dragEl, el);
      } else {
        container.insertBefore(dragEl, el.nextSibling);
      }
    });

    el.addEventListener('dragenter', (e) => {
      e.preventDefault();
      if (el !== dragEl) el.classList.add('todo-item--drag-over');
    });

    el.addEventListener('dragleave', () => {
      el.classList.remove('todo-item--drag-over');
    });
  });
}

/**
 * Liest den Text aus dem Eingabefeld und erstellt ein neues Todo.
 * Leert das Eingabefeld bei Erfolg und aktualisiert die Anzeige.
 *
 * @returns {Promise<void>}
 */
async function addTodo() {
  const input = document.getElementById('todoInput');
  const text = input.value.trim();
  if (!text || !todosCwd) return;
  const request = beginTodosRequest(todosCwd);

  let updated;
  try {
    updated = await desktop.todos.add(request.cwd, { text });
  } catch (e) {
    console.warn('[todos] Hinzufügen fehlgeschlagen:', e.message);
    showNotification('Todo konnte nicht hinzugefügt werden', 'error');
    return;
  }
  if (!isCurrentTodosRequest(request)) return;
  currentTodos = updated || currentTodos;
  input.value = '';
  renderTodos();
}

/**
 * Wechselt den Status eines Todos zwischen 'open' und 'done'.
 *
 * @param {string} todoId - Die ID des umzuschaltenden Todos
 * @returns {Promise<void>}
 */
async function toggleTodo(todoId) {
  const todo = currentTodos.find(t => t.id === todoId);
  if (!todo || !todosCwd) return;
  const newStatus = todo.status === 'done' ? 'open' : 'done';
  const request = beginTodosRequest(todosCwd);
  let updated;
  try {
    updated = await desktop.todos.update(request.cwd, todoId, { status: newStatus });
  } catch (e) {
    console.warn('[todos] Aktualisieren fehlgeschlagen:', e.message);
    showNotification('Todo konnte nicht aktualisiert werden', 'error');
    return;
  }
  if (!isCurrentTodosRequest(request)) return;
  currentTodos = updated || currentTodos;
  renderTodos();
}

/**
 * Löscht ein Todo aus der aktiven Session.
 *
 * @param {string} todoId - Die ID des zu löschenden Todos
 * @returns {Promise<void>}
 */
async function deleteTodo(todoId) {
  if (!todosCwd) return;
  const request = beginTodosRequest(todosCwd);
  let updated;
  try {
    updated = await desktop.todos.delete(request.cwd, todoId);
  } catch (e) {
    console.warn('[todos] Löschen fehlgeschlagen:', e.message);
    showNotification('Todo konnte nicht gelöscht werden', 'error');
    return;
  }
  if (!isCurrentTodosRequest(request)) return;
  currentTodos = updated || currentTodos;
  renderTodos();
}
