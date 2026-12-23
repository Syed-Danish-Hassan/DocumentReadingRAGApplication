import JSZip from 'jszip';
import { generateEnvFile } from '../data/configPresets';
import { ALL_PYTHON_FILES } from '../data/pythonProject';
import type { EnvConfig } from '../data/types';

export async function downloadProjectZip(envConfig: EnvConfig): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('hybrid-rag');
  if (!root) {
    throw new Error('Failed to initialize ZIP archive.');
  }

  for (const file of ALL_PYTHON_FILES) {
    root.file(file.path, file.content);
  }

  // Include active generated .env alongside .env.example for instant deployment
  root.file('.env', generateEnvFile(envConfig));

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `hybrid-rag-${envConfig.presetId}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
