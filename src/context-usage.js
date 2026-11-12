'use strict';

// Gemeinsamer Parser für die /context-Ausgabe. Wird vom Main-Prozess
// (automatische Komprimierung) und vom Renderer (Kontextanzeige) benutzt,
// damit beide dieselbe Fachregel anwenden. Läuft als CommonJS und als
// Browser-Skript (globalThis.ContextUsage).

function parseContextTokens(text) {
  const match = String(text || '').match(/([\d.,]+(?:[ \u00a0]\d{3})*)\s*([km]?)\s*\/\s*([\d.,]+(?:[ \u00a0]\d{3})*)\s*([km]?)\s*tokens/i);
  if (!match) return null;
  const number = (value, unit) => unit ? Number(value.replace(',', '.')) * (unit.toLowerCase() === 'k' ? 1000 : 1000000)
    : /^\d+(?:[.,\s]\d{3})*$/.test(value) ? Number(value.replace(/[.,\s]/g, '')) : NaN;
  const used = number(match[1], match[2]);
  const size = number(match[3], match[4]);
  return Number.isSafeInteger(used) && used >= 0 && Number.isSafeInteger(size) && size > 0 ? { used, size } : null;
}

function parseContextPercent(text) {
  const source = String(text || '');
  const match = source.match(/\((\d+(?:[.,]\d+)?)%\)/)
    || source.match(/(?:context|kontext)[^\n]*?\b(\d+(?:[.,]\d+)?)%/i);
  const value = match ? Number(match[1].replace(',', '.')) : null;
  return value != null && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}

const ContextUsage = { parseContextTokens, parseContextPercent };
if (typeof module !== 'undefined' && module.exports) module.exports = ContextUsage;
if (typeof window !== 'undefined') globalThis.ContextUsage = ContextUsage;
