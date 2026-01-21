import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import type { ParsedDemo } from '@counterstrafe/shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '../../data/demos');

export async function ensureDemoDir(demoId: string): Promise<string> {
  const demoDir = path.join(DATA_DIR, demoId);
  await fs.mkdir(demoDir, { recursive: true });
  return demoDir;
}

export async function saveDemoFile(
  demoId: string,
  fileBuffer: Buffer
): Promise<string> {
  const demoDir = await ensureDemoDir(demoId);
  const filePath = path.join(demoDir, 'original.dem');
  await fs.writeFile(filePath, fileBuffer);
  return filePath;
}

export async function saveParsedDemo(
  demoId: string,
  parsedData: unknown
): Promise<string> {
  const demoDir = await ensureDemoDir(demoId);
  const parsedPath = path.join(demoDir, 'parsed.json');
  await fs.writeFile(parsedPath, JSON.stringify(parsedData));
  return parsedPath;
}

export async function loadParsedDemo(parsedPath: string): Promise<ParsedDemo> {
  const content = await fs.readFile(parsedPath, 'utf-8');
  return JSON.parse(content) as ParsedDemo;
}

export async function deleteDemoFiles(demoId: string): Promise<void> {
  const demoDir = path.join(DATA_DIR, demoId);
  await fs.rm(demoDir, { recursive: true, force: true });
}

export function getDemoPath(demoId: string, filename: string): string {
  return path.join(DATA_DIR, demoId, filename);
}
