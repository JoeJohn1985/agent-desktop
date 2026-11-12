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

  test('jedes Rendermodul wird von index.html geladen', () => {
    const html = fs.readFileSync(path.join(rendererDir, 'index.html'), 'utf8');
    const loaded = new Set([...html.matchAll(/<script src="([^"]+)"/g)].map(m => path.normalize(m[1])));
    const modules = fs.readdirSync(path.join(rendererDir, 'modules')).filter(f => f.endsWith('.js'));
    expect(modules.filter(f => !loaded.has(path.normalize(`modules/${f}`)))).toEqual([]);
  });
});
