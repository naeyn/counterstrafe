import fs from 'fs/promises';
import fsSync from 'fs';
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
  parsedData: ParsedDemo
): Promise<string> {
  const demoDir = await ensureDemoDir(demoId);
  const parsedPath = path.join(demoDir, 'parsed.json');
  const stream = fsSync.createWriteStream(parsedPath, { encoding: 'utf-8' });
  stream.write('{"metadata":');
  stream.write(JSON.stringify(parsedData.metadata));
  stream.write(',"players":');
  stream.write(JSON.stringify(parsedData.players));
  stream.write(',"rounds":[');
  for (let i = 0; i < parsedData.rounds.length; i++) {
    if (i > 0) {
      stream.write(',');
    }
    stream.write(JSON.stringify(parsedData.rounds[i]));
  }
  stream.write('],"header":');
  stream.write(JSON.stringify(parsedData.header));
  stream.write('}');
  await new Promise<void>((resolve, reject) => {
    stream.on('error', reject);
    stream.on('finish', resolve);
    stream.end();
  });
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
