import globals from 'globals';
import js from '@eslint/js';
import * as espree from 'espree';
import fs from 'node:fs';
import path from 'node:path';

// Die Rendererdateien teilen sich einen Skript-Scope (siehe index.html). Alle
// Top-Level-Deklarationen werden daher als Globals bekannt gemacht; damit
// findet `no-undef` fehlende Verdrahtung und Tippfehler zwischen den Dateien,
// ohne jede Datei einzeln zu migrieren.
function collectPatternNames(pattern, names) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') names[pattern.name] = 'writable';
  else if (pattern.type === 'ObjectPattern') {
    for (const property of pattern.properties) collectPatternNames(property.type === 'RestElement' ? property.argument : property.value, names);
  } else if (pattern.type === 'ArrayPattern') pattern.elements.forEach(element => collectPatternNames(element, names));
  else if (pattern.type === 'AssignmentPattern') collectPatternNames(pattern.left, names);
  else if (pattern.type === 'RestElement') collectPatternNames(pattern.argument, names);
}

function rendererScriptGlobals(dir) {
  const names = {};
  const visit = folder => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) { visit(full); continue; }
      if (!entry.name.endsWith('.js')) continue;
      let ast;
      try {
        ast = espree.parse(fs.readFileSync(full, 'utf8'), { ecmaVersion: 2022, sourceType: 'script' });
      } catch { continue; }
      for (const node of ast.body) {
        // `window.name = …` auf oberster Ebene definiert ebenfalls einen globalen Namen.
        if (node.type === 'ExpressionStatement' && node.expression.type === 'AssignmentExpression') {
          const target = node.expression.left;
          if (target.type === 'MemberExpression' && target.object.name === 'window' && !target.computed && target.property.type === 'Identifier') {
            names[target.property.name] = 'writable';
          }
        }
        if ((node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') && node.id) names[node.id.name] = 'writable';
        if (node.type === 'VariableDeclaration') {
          for (const declaration of node.declarations) collectPatternNames(declaration.id, names);
        }
      }
    }
  };
  visit(dir);
  return names;
}
const rendererGlobals = rendererScriptGlobals(path.resolve(import.meta.dirname, 'renderer'));

export default [
  js.configs.recommended,
  {
    files: ['main.js', 'preload.js', 'src/**/*.js', 'scripts/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: {
        ...globals.node,
      },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-console': 'off',
      'prefer-const': 'warn',
      'eqeqeq': ['warn', 'always', { null: 'ignore' }],
      'no-control-regex': 'off',
      'no-useless-escape': 'warn',
    },
  },
  {
    files: ['renderer/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...rendererGlobals,
        // Vom Preload bzw. von src/*.js (Browser-Skripte mit globalThis-Export) bereitgestellt.
        desktop: 'readonly',
        markdown: 'readonly',
        scheduled: 'readonly',
        RendererLogic: 'readonly',
        AutoCompactionPolicy: 'readonly',
        ContextUsage: 'readonly',
        SessionMetadata: 'readonly',
        ProviderRegistry: 'readonly',
        Shortcuts: 'readonly',
        copilot: 'readonly',
        marked: 'readonly',
        DOMPurify: 'readonly',
        hljs: 'readonly',
        Terminal: 'readonly',
        FitAddon: 'readonly',
      },
    },
    rules: {
      // Lokal ungenutzte Variablen; Top-Level-Namen prüft renderer-modules.test.js dateiübergreifend.
      'no-unused-vars': ['error', { vars: 'local', args: 'none', caughtErrors: 'none' }],
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-console': 'off',
      'prefer-const': 'warn',
      'eqeqeq': ['warn', 'always', { null: 'ignore' }],
      'no-undef': 'error',
      'no-redeclare': ['error', { builtinGlobals: false }],
    },
  },
  {
    files: ['__tests__/**/*.js', 'jest.config.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-control-regex': 'off',
    },
  },
  {
    files: ['e2e/**/*.js', 'playwright.config.js', 'playwright.ui.config.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: {
        ...globals.node,
      },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  {
    ignores: ['node_modules/', 'coverage/', 'dist/', 'vendor/', 'preload.bundle.js'],
  },
];
