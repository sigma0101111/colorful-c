import * as fs from 'fs';
import * as path from 'path';
import { Preset } from '../core/colors';

export interface Category {
  id: string;
  label: string;
  example: string;
}

export interface Catalog {
  categories: Category[];
  presets: Preset[];
}

/** Legge media/presets.json: la stessa fonte usata per generare i temi. */
export function loadCatalog(extensionPath: string): Catalog {
  const raw = fs.readFileSync(path.join(extensionPath, 'media', 'presets.json'), 'utf8');
  return JSON.parse(raw) as Catalog;
}
