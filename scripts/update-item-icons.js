#!/usr/bin/env node
'use strict';

// Add missing icons of tradable items to site/assets/item_icons from the game's items sprite.
// Existing icons are never overwritten.
// Usage: node scripts/update-item-icons.js <items_sprite.svg> <init_client_data.json>

const fs = require('fs');
const path = require('path');

const ICON_DIR = path.join(__dirname, '..', 'site', 'assets', 'item_icons');

function main() {
  const [spriteFile, dataFile] = process.argv.slice(2);
  if (!spriteFile || !dataFile) {
    console.error('Usage: node scripts/update-item-icons.js <items_sprite.svg> <init_client_data.json>');
    process.exit(1);
  }

  let data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  data = data.initClientData || data;
  if (typeof data === 'string') data = JSON.parse(data);
  if (!data.itemDetailMap) {
    console.error('No itemDetailMap found in', dataFile);
    process.exit(1);
  }

  const symbols = {};
  for (const [, attrs, body] of fs.readFileSync(spriteFile, 'utf8').matchAll(/<symbol\b([^>]*)>([\s\S]*?)<\/symbol>/g)) {
    const id = /\bid="([^"]+)"/.exec(attrs)?.[1];
    const viewBox = /\bviewBox="([^"]+)"/.exec(attrs)?.[1];
    if (id && viewBox) symbols[id] = { viewBox, body };
  }

  const existing = new Set(fs.readdirSync(ICON_DIR).map((f) => path.parse(f).name.toLowerCase()));
  const added = [];
  const missing = [];
  for (const [hrid, item] of Object.entries(data.itemDetailMap).sort(([a], [b]) => a.localeCompare(b))) {
    if (!item.isTradable) continue;
    const slug = hrid.replace('/items/', '');
    if (existing.has(slug)) continue;
    const symbol = symbols[slug];
    if (!symbol) { missing.push(slug); continue; }
    const [, , width, height] = symbol.viewBox.split(/\s+/);
    const xlink = symbol.body.includes('xlink:') ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : '';
    const svg = `<svg width="${width}" height="${height}" viewBox="${symbol.viewBox}" fill="none" xmlns="http://www.w3.org/2000/svg"${xlink}>${symbol.body}</svg>\n`;
    fs.writeFileSync(path.join(ICON_DIR, `${slug[0].toUpperCase()}${slug.slice(1)}.svg`), svg);
    added.push(slug);
  }

  console.log(`[item-icons] ${added.length} added${added.length ? ': ' + added.join(', ') : ''}`);
  if (missing.length) console.warn(`[item-icons] not in the sprite: ${missing.join(', ')}`);
}

main();
