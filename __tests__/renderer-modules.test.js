'use strict';

const fs = require('fs');
const path = require('path');
const espree = require('espree');

const rendererDir = path.join(__dirname, '..', 'renderer');

function listScripts(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listScripts(full);
    return entry.name.endsWith('.js') ? [full] : [];
  });
}

function patternNames(pattern, out) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') out.push(pattern.name);
  else if (pattern.type === 'ObjectPattern') pattern.properties.forEach(p => patternNames(p.type === 'RestElement' ? p.argument : p.value, out));
  else if (pattern.type === 'ArrayPattern') pattern.elements.forEach(e => patternNames(e, out));
  else if (pattern.type === 'AssignmentPattern') patternNames(pattern.left, out);
}

describe('Renderer-Modulgrenzen (gemeinsamer Skript-Scope)', () => {
  test('kein Top-Level-Name ist in zwei Dateien deklariert', () => {
    const owners = new Map();
    for (const file of listScripts(rendererDir)) {
      const ast = espree.parse(fs.readFileSync(file, 'utf8'), { ecmaVersion: 2022, sourceType: 'script' });
      for (const node of ast.body) {
        const names = [];
        if ((node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') && node.id) names.push(node.id.name);
        if (node.type === 'VariableDeclaration') node.declarations.forEach(d => patternNames(d.id, names));
        for (const name of names) owners.set(name, [...(owners.get(name) || []), path.relative(rendererDir, file)]);
      }
    }
    const duplicates = [...owners].filter(([, files]) => files.length > 1).map(([name, files]) => `${name}: ${files.join(', ')}`);
    expect(duplicates).toEqual([]);
  });

  test('kein Top-Level-Name ist ungenutzt (dateiübergreifend)', () => {
    const files = [...listScripts(rendererDir), path.join(rendererDir, 'index.html')];
    const texts = new Map(files.map(file => [file, fs.readFileSync(file, 'utf8')]));
    const all = [...texts.values()].join('\n');
    const unused = [];
    for (const file of files.filter(f => f.endsWith('.js'))) {
      const ast = espree.parse(texts.get(file), { ecmaVersion: 2022, sourceType: 'script' });
      for (const node of ast.body) {
        const names = [];
        if ((node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') && node.id) names.push(node.id.name);
        if (node.type === 'VariableDeclaration') node.declarations.forEach(d => patternNames(d.id, names));
        for (const name of names) {
          const uses = all.match(new RegExp(`(?<![\\w$])${name.replace(/\$/g, '\\$')}(?![\\w$])`, 'g')) || [];
          if (uses.length <= 1) unused.push(`${path.relative(rendererDir, file)}: ${name}`);
        }
      }
    }
    expect(unused).toEqual([]);
  });

  test('Top-Level-Code nutzt beim Laden nur Namen aus früher geladenen Skripten', () => {
    const html = fs.readFileSync(path.join(rendererDir, 'index.html'), 'utf8');
    const order = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => path.normalize(path.join(rendererDir, m[1])))
      .filter(f => f.startsWith(rendererDir) && fs.existsSync(f));
    expect(order.length).toBeGreaterThan(10);
    const parsed = order.map(file => ({ file, ast: espree.parse(fs.readFileSync(file, 'utf8'), { ecmaVersion: 2022, sourceType: 'script' }) }));
    const declaredAt = new Map();
    parsed.forEach(({ ast }, index) => {
      for (const node of ast.body) {
        const names = [];
        if ((node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') && node.id) names.push(node.id.name);
        if (node.type === 'VariableDeclaration') node.declarations.forEach(d => patternNames(d.id, names));
        names.forEach(name => declaredAt.set(name, index));
      }
    });
    const isFunction = node => /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(node.type);
    const violations = [];
    function visit(node, index, file) {
      if (!node || typeof node.type !== 'string') return;
      if (isFunction(node)) return;
      if (node.type === 'Identifier' && declaredAt.has(node.name) && declaredAt.get(node.name) > index) {
        violations.push(`${path.relative(rendererDir, file)}: ${node.name} (Zeile ${node.loc ? node.loc.start.line : '?'})`);
      }
      for (const [key, value] of Object.entries(node)) {
        if (key === 'property' && node.type === 'MemberExpression' && !node.computed) continue;
        if (key === 'key' && !node.computed) continue;
        if (key === 'label') continue;
        if (Array.isArray(value)) value.forEach(child => visit(child, index, file));
        else if (value && typeof value === 'object') visit(value, index, file);
      }
    }
    parsed.forEach(({ file }, index) => {
      const ast = espree.parse(fs.readFileSync(file, 'utf8'), { ecmaVersion: 2022, sourceType: 'script', loc: true });
      ast.body.forEach(node => visit(node, index, file));
    });
    expect(violations).toEqual([]);
  });

  test('jedes Rendermodul wird von index.html geladen', () => {
    const html = fs.readFileSync(path.join(rendererDir, 'index.html'), 'utf8');
    const loaded = new Set([...html.matchAll(/<script src="([^"]+)"/g)].map(m => path.normalize(m[1])));
    const modules = fs.readdirSync(path.join(rendererDir, 'modules')).filter(f => f.endsWith('.js'));
    expect(modules.filter(f => !loaded.has(path.normalize(`modules/${f}`)))).toEqual([]);
  });
});
