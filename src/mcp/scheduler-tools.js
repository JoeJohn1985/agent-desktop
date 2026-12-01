'use strict';

const RECURRENCE_SCHEMA = {
  type: 'object',
  description: 'Wiederholung. Ohne Angabe: einmalig. weekdays 1=Montag..7=Sonntag.',
  properties: {
    type: { enum: ['once', 'daily', 'weekly', 'monthly', 'yearly'] },
    interval: { type: 'integer', minimum: 1, maximum: 520 },
    weekdays: { type: 'array', items: { type: 'integer', minimum: 1, maximum: 7 } },
    days: { type: 'array', items: { anyOf: [{ type: 'integer', minimum: 1, maximum: 31 }, { const: 'last' }] } },
    months: { type: 'array', items: { type: 'integer', minimum: 1, maximum: 12 } },
  },
  required: ['type'],
  additionalProperties: false,
};

const TASK_PROPERTIES = {
  name: { type: 'string', maxLength: 200 },
  prompt: { type: 'string', maxLength: 20000 },
  cwd: { type: 'string', description: 'Absoluter, vorhandener Projektordner.' },
  model: { type: 'string', description: 'Copilot-Modell-ID.' },
  effort: { enum: ['low', 'medium', 'high', 'xhigh', 'max'], description: 'Reasoning-Stufe. Ohne Angabe: Standard des Anbieters.' },
  localTime: { type: 'string', description: 'Lokaler Termin, Format YYYY-MM-DDTHH:mm.' },
  zone: { type: 'string', description: 'IANA-Zeitzone, z. B. Europe/Berlin.' },
  recurrence: RECURRENCE_SCHEMA,
};

const TOOLS = [
  {
    name: 'scheduled_task_list',
    description: 'Listet alle geplanten Aufgaben der App mit Terminen, Pausenstatus und Automodus.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'scheduled_task_create',
    description: 'Legt eine geplante Aufgabe an. Sie läuft mit manueller Werkzeugfreigabe; den Automodus kann nur der Nutzer in der App einschalten.',
    inputSchema: {
      type: 'object', properties: TASK_PROPERTIES,
      required: ['name', 'prompt', 'cwd', 'model', 'localTime', 'zone'], additionalProperties: false,
    },
  },
  {
    name: 'scheduled_task_update',
    description: 'Ändert Felder einer Aufgabe. Ein eingeschalteter Automodus wird dabei ausgeschaltet; der Nutzer muss ihn in der App erneut bestätigen.',
    inputSchema: {
      type: 'object', properties: { id: { type: 'string' }, ...TASK_PROPERTIES },
      required: ['id'], additionalProperties: false,
    },
  },
  {
    name: 'scheduled_task_pause',
    description: 'Pausiert oder setzt eine Aufgabe fort.',
    inputSchema: {
      type: 'object', properties: { id: { type: 'string' }, paused: { type: 'boolean' } },
      required: ['id', 'paused'], additionalProperties: false,
    },
  },
  {
    name: 'scheduled_task_delete',
    description: 'Löscht eine Aufgabe. Bereits vorhandener Verlauf bleibt erhalten.',
    inputSchema: {
      type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false,
    },
  },
];

const SUMMARY_FIELDS = ['id', 'name', 'prompt', 'cwd', 'model', 'effort', 'localTime', 'zone', 'paused',
  'nextAt', 'missed', 'autoApprove', 'changedBy'];

function summarize(task) {
  const summary = Object.fromEntries(SUMMARY_FIELDS.map(key => [key, task[key]]));
  summary.nextAtIso = task.nextAt ? new Date(task.nextAt).toISOString() : null;
  return summary;
}

function validateArguments(tool, args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Argumente müssen ein Objekt sein.');
  const allowed = Object.keys(tool.inputSchema.properties);
  for (const key of Object.keys(args)) {
    if (key === 'autoApprove') throw new Error('Automodus kann nur in der Oberfläche eingeschaltet werden.');
    if (!allowed.includes(key)) throw new Error(`Unbekanntes Feld: ${key}`);
  }
  for (const key of tool.inputSchema.required || []) {
    if (args[key] === undefined) throw new Error(`Pflichtfeld: ${key}`);
  }
  for (const key of ['id', 'name', 'prompt', 'cwd', 'model', 'localTime', 'zone']) {
    if (args[key] !== undefined && typeof args[key] !== 'string') throw new Error(`${key} muss Text sein.`);
  }
  if (typeof args.prompt === 'string' && args.prompt.length > 20000) throw new Error('prompt ist zu lang.');
  if (typeof args.name === 'string' && args.name.length > 200) throw new Error('name ist zu lang.');
}

function createSchedulerTools(scheduler, { validateModel = () => {} } = {}) {
  function run(name, args = {}) {
    const tool = TOOLS.find(t => t.name === name);
    if (!tool) throw new Error('Unbekanntes Werkzeug.');
    validateArguments(tool, args);
    if (args.model !== undefined) validateModel(args.model);
    switch (name) {
      case 'scheduled_task_list': return { tasks: scheduler.snapshot().tasks.map(summarize) };
      case 'scheduled_task_create': return { task: summarize(scheduler.createFromAgent(args)) };
      case 'scheduled_task_update': return { task: summarize(scheduler.updateFromAgent(args)) };
      case 'scheduled_task_pause': return { task: summarize(scheduler.pauseFromAgent(args.id, args.paused)) };
      default:
        scheduler.deleteFromAgent(args.id);
        return { deleted: args.id };
    }
  }
  return {
    list: () => ({ tools: TOOLS }),
    call(name, args) {
      try {
        return { content: [{ type: 'text', text: JSON.stringify(run(name, args), null, 2) }] };
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: error.message }] };
      }
    },
  };
}

module.exports = { createSchedulerTools, TOOLS };
