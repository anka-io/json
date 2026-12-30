import { diffLines } from 'diff';

export interface TextDiffOptions {
  ignoreWhitespace?: boolean;
  ignoreCase?: boolean;
}

export interface TextDiffRow {
  kind: 'unchanged' | 'added' | 'removed' | 'modified';
  leftLineNo: number | null;
  leftText: string;
  rightLineNo: number | null;
  rightText: string;
}

export interface UnifiedDiffLine {
  kind: 'unchanged' | 'added' | 'removed';
  leftLineNo: number | null;
  rightLineNo: number | null;
  text: string;
}

export interface TextDiffResult {
  splitRows: TextDiffRow[];
  unifiedLines: UnifiedDiffLine[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
  isEqual: boolean;
}

export const SAMPLE_TEXT_LEFT = `# OpenJson Release v1.0
- JSON Formatter & Tree Editor
- BigInt 64-bit precision support
- Light & Dark theme toggle
- Deploy on Cloudflare Pages`;

export const SAMPLE_TEXT_RIGHT = `# OpenJson Release v2.0
- JSON Formatter & Interactive Tree Editor
- BigInt 64-bit precision support
- Semantic JSON Diff & Code Generator
- Light & Dark theme toggle
- Deploy on Cloudflare Workers & Pages`;

function splitIntoLines(value: string): string[] {
  const lines = value.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

export function computeTextDiff(
  leftText: string,
  rightText: string,
  options: TextDiffOptions = {},
): TextDiffResult {
  const normalizedLeft = leftText.replace(/\r\n/g, '\n');
  const normalizedRight = rightText.replace(/\r\n/g, '\n');
  const origLeftLines = splitIntoLines(normalizedLeft);
  const origRightLines = splitIntoLines(normalizedRight);

  const cmpLeft = options.ignoreCase ? normalizedLeft.toLowerCase() : normalizedLeft;
  const cmpRight = options.ignoreCase ? normalizedRight.toLowerCase() : normalizedRight;

  const parts = diffLines(cmpLeft, cmpRight, {
    ignoreWhitespace: Boolean(options.ignoreWhitespace),
  });

  const unifiedLines: UnifiedDiffLine[] = [];
  const splitRows: TextDiffRow[] = [];

  let leftNo = 1;
  let rightNo = 1;
  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  let i = 0;
  while (i < parts.length) {
    const part = parts[i];
    if (!part.added && !part.removed) {
      const lines = splitIntoLines(part.value);
      for (const line of lines) {
        const displayLeft = origLeftLines[leftNo - 1] ?? line;
        const displayRight = origRightLines[rightNo - 1] ?? line;
        unifiedLines.push({ kind: 'unchanged', leftLineNo: leftNo, rightLineNo: rightNo, text: displayRight });
        splitRows.push({
          kind: 'unchanged',
          leftLineNo: leftNo,
          leftText: displayLeft,
          rightLineNo: rightNo,
          rightText: displayRight,
        });
        leftNo++;
        rightNo++;
        unchangedCount++;
      }
      i++;
      continue;
    }

    const removedLines: { no: number; text: string }[] = [];
    const addedLines: { no: number; text: string }[] = [];

    while (i < parts.length && (parts[i].added || parts[i].removed)) {
      const cur = parts[i];
      const lines = splitIntoLines(cur.value);
      if (cur.removed) {
        for (const line of lines) {
          const display = origLeftLines[leftNo - 1] ?? line;
          removedLines.push({ no: leftNo, text: display });
          unifiedLines.push({ kind: 'removed', leftLineNo: leftNo, rightLineNo: null, text: display });
          leftNo++;
          removedCount++;
        }
      } else if (cur.added) {
        for (const line of lines) {
          const display = origRightLines[rightNo - 1] ?? line;
          addedLines.push({ no: rightNo, text: display });
          unifiedLines.push({ kind: 'added', leftLineNo: null, rightLineNo: rightNo, text: display });
          rightNo++;
          addedCount++;
        }
      }
      i++;
    }

    const maxLen = Math.max(removedLines.length, addedLines.length);
    for (let k = 0; k < maxLen; k++) {
      const rem = removedLines[k];
      const add = addedLines[k];
      if (rem && add) {
        splitRows.push({
          kind: 'modified',
          leftLineNo: rem.no,
          leftText: rem.text,
          rightLineNo: add.no,
          rightText: add.text,
        });
      } else if (rem) {
        splitRows.push({
          kind: 'removed',
          leftLineNo: rem.no,
          leftText: rem.text,
          rightLineNo: null,
          rightText: '',
        });
      } else if (add) {
        splitRows.push({
          kind: 'added',
          leftLineNo: null,
          leftText: '',
          rightLineNo: add.no,
          rightText: add.text,
        });
      }
    }
  }

  return {
    splitRows,
    unifiedLines,
    addedCount,
    removedCount,
    unchangedCount,
    isEqual: addedCount === 0 && removedCount === 0,
  };
}
