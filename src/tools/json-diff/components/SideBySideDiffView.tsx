import type { SideBySideRow } from '../engine/diff';

interface SideBySideDiffViewProps {
  rows: SideBySideRow[];
}

export function SideBySideDiffView({ rows }: SideBySideDiffViewProps) {
  return (
    <div className="h-full w-full overflow-auto font-mono-code text-[12.5px] leading-[22px]">
      <div className="min-w-[640px]">
        {rows.map((row, idx) => {
          if (row.kind === 'collapsed') {
            return (
              <div
                key={`collapsed-${idx}`}
                className="px-4 py-1 text-center font-sans text-[11px] border-y select-none"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-muted)',
                }}
              >
                ··· 省略 {row.hiddenCount} 行相同内容 ···
              </div>
            );
          }

          const leftBg =
            row.kind === 'removed' || row.kind === 'modified'
              ? 'var(--diff-del-bg)'
              : row.kind === 'added'
                ? 'var(--diff-empty-bg)'
                : 'transparent';

          const leftGutterBg =
            row.kind === 'removed' || row.kind === 'modified'
              ? 'var(--diff-del-gutter)'
              : 'var(--color-bg-subtle)';

          const leftMarker =
            row.kind === 'removed' || row.kind === 'modified' ? '-' : '';

          const rightBg =
            row.kind === 'added' || row.kind === 'modified'
              ? 'var(--diff-add-bg)'
              : row.kind === 'removed'
                ? 'var(--diff-empty-bg)'
                : 'transparent';

          const rightGutterBg =
            row.kind === 'added' || row.kind === 'modified'
              ? 'var(--diff-add-gutter)'
              : 'var(--color-bg-subtle)';

          const rightMarker =
            row.kind === 'added' || row.kind === 'modified' ? '+' : '';

          return (
            <div
              key={idx}
              className="grid grid-cols-2 border-b border-transparent hover:brightness-[0.985] dark:hover:brightness-110"
            >
              {/* Left Half */}
              <div
                className="flex min-w-0 border-r"
                style={{
                  backgroundColor: leftBg,
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div
                  className="w-[42px] shrink-0 px-2 text-right select-none text-[11px] tabular-nums-only"
                  style={{
                    backgroundColor: leftGutterBg,
                    color:
                      leftMarker
                        ? 'var(--diff-del-text)'
                        : 'var(--color-text-muted)',
                  }}
                >
                  {row.leftLineNo ?? ''}
                </div>
                <div
                  className="w-[18px] shrink-0 text-center select-none font-semibold"
                  style={{ color: 'var(--diff-del-text)' }}
                >
                  {leftMarker}
                </div>
                <pre
                  className="flex-1 min-w-0 m-0 pr-3 whitespace-pre-wrap break-all"
                  style={{
                    color:
                      leftMarker
                        ? 'var(--diff-del-text)'
                        : 'var(--color-text-primary)',
                  }}
                >
                  {row.leftText}
                </pre>
              </div>

              {/* Right Half */}
              <div
                className="flex min-w-0"
                style={{ backgroundColor: rightBg }}
              >
                <div
                  className="w-[42px] shrink-0 px-2 text-right select-none text-[11px] tabular-nums-only"
                  style={{
                    backgroundColor: rightGutterBg,
                    color:
                      rightMarker
                        ? 'var(--diff-add-text)'
                        : 'var(--color-text-muted)',
                  }}
                >
                  {row.rightLineNo ?? ''}
                </div>
                <div
                  className="w-[18px] shrink-0 text-center select-none font-semibold"
                  style={{ color: 'var(--diff-add-text)' }}
                >
                  {rightMarker}
                </div>
                <pre
                  className="flex-1 min-w-0 m-0 pr-3 whitespace-pre-wrap break-all"
                  style={{
                    color:
                      rightMarker
                        ? 'var(--diff-add-text)'
                        : 'var(--color-text-primary)',
                  }}
                >
                  {row.rightText}
                </pre>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
