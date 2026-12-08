import { readdirSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const appRoot = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const sourceRoots = [resolve(appRoot, 'src'), resolve(appRoot, 'public')];

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(?:[cm]?js|tsx?|html)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

it('does not reintroduce app-owned browser persistence writers or hydration paths', () => {
  const files = sourceRoots.flatMap(sourceFiles);
  const violations: string[] = [];
  for (const file of files) {
    const path = relative(appRoot, file).replaceAll('\\', '/');
    const source = readFileSync(file, 'utf8');
    const recoveryOnly = path === 'src/services/appData/localWorkbookBackupService.ts';
    const forbidden = [
      /\blocalStorage\s*\.\s*(?:setItem|clear)\s*\(/,
      /\bsessionStorage\s*\.\s*(?:setItem|clear)\s*\(/,
      /\b(?:localStorage|sessionStorage)\s*\[[^\]]+\]\s*=(?!=)/,
      /\bindexedDB\s*\.\s*(?:open|createObjectStore)\s*\(/,
      /\bcaches\s*\.\s*open\s*\(/,
      /createJSONStorage\s*\(/,
    ];
    for (const pattern of forbidden) if (pattern.test(source)) violations.push(path + ': ' + pattern);
    if (!recoveryOnly && /\b(?:localStorage|sessionStorage)\s*\.\s*(?:getItem|removeItem)\s*\(/.test(source)) {
      violations.push(path + ': browser storage access outside the explicit recovery/cleanup service');
    }
    if (!recoveryOnly && /\bindexedDB\s*\.\s*deleteDatabase\s*\(/.test(source)) {
      violations.push(path + ': legacy database cleanup outside the recovery/cleanup service');
    }
  }
  expect(violations).toEqual([]);
});
