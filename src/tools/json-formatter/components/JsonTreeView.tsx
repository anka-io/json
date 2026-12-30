import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Copy, Link2, Trash2 } from 'lucide-react';
import {
  formatJsonPath,
  serializeJsonAst,
  type JsonAstNode,
  type PathSegment,
} from '../engine/parser';

interface JsonTreeViewProps {
  ast: JsonAstNode;
  nodeCount: number;
  preserveEscapes: boolean;
  searchQuery?: string;
  collapseSignal: { mode: 'expand' | 'collapse' | 'default'; version: number };
  onEditValue: (path: PathSegment[], rawInput: string, entryIndex?: number) => void;
  onRenameKey: (parentPath: PathSegment[], entryIndex: number, newKey: string) => void;
  onDeleteNode: (path: PathSegment[], entryIndex?: number) => void;
  onCopyText: (text: string, label: string) => void;
  onHoverPath?: (jsonPath: string) => void;
}

interface InlineEditInputProps {
  initialValue: string;
  onCommit: (next: string) => void;
  onCancel: () => void;
}

function InlineEditInput({ initialValue, onCommit, onCancel }: InlineEditInputProps) {
  const [val, setVal] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <input
      ref={inputRef}
      value={val}
      onChange={(e) => setVal(e.target.value)}
      onBlur={() => onCommit(val)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onCommit(val);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          onCancel();
        }
      }}
      size={Math.max(6, Math.min(48, val.length + 2))}
      className="font-mono-code text-[13px] px-1.5 py-0 rounded-[4px] border outline-none"
      style={{
        backgroundColor: 'var(--color-bg-surface)',
        borderColor: 'var(--color-brand)',
        color: 'var(--color-text-primary)',
        height: '22px',
      }}
    />
  );
}

function highlightText(text: string, query: string): ReactNode {
  if (!query) return text;
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const idx = lowerText.indexOf(lowerQuery);
  if (idx === -1) return text;

  const parts: ReactNode[] = [];
  let cursor = 0;
  let matchIdx = idx;
  let key = 0;
  while (matchIdx !== -1) {
    if (matchIdx > cursor) {
      parts.push(text.slice(cursor, matchIdx));
    }
    parts.push(
      <mark
        key={key++}
        className="rounded-[2px] px-0.5"
        style={{
          backgroundColor: 'var(--json-match-bg)',
          color: 'var(--json-match-text)',
        }}
      >
        {text.slice(matchIdx, matchIdx + query.length)}
      </mark>,
    );
    cursor = matchIdx + query.length;
    matchIdx = lowerText.indexOf(lowerQuery, cursor);
  }
  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }
  return parts;
}

function nodeContainsQuery(node: JsonAstNode, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  switch (node.type) {
    case 'string':
      return node.value.toLowerCase().includes(q) || node.raw.toLowerCase().includes(q);
    case 'number':
      return node.raw.toLowerCase().includes(q);
    case 'boolean':
      return (node.value ? 'true' : 'false').includes(q);
    case 'null':
      return 'null'.includes(q);
    case 'array':
      return node.items.some((item) => nodeContainsQuery(item, q));
    case 'object':
      return node.entries.some(
        (e) => e.key.toLowerCase().includes(q) || nodeContainsQuery(e.value, q),
      );
  }
}

interface TreeNodeProps {
  node: JsonAstNode;
  path: PathSegment[];
  parentPath?: PathSegment[];
  entryIndex?: number;
  keyLabel?: string;
  rawKeyLabel?: string;
  depth: number;
  isLast: boolean;
  defaultCollapseDepth: number;
  preserveEscapes: boolean;
  searchQuery: string;
  collapseSignal: { mode: 'expand' | 'collapse' | 'default'; version: number };
  onEditValue: (path: PathSegment[], rawInput: string, entryIndex?: number) => void;
  onRenameKey: (parentPath: PathSegment[], entryIndex: number, newKey: string) => void;
  onDeleteNode: (path: PathSegment[], entryIndex?: number) => void;
  onCopyText: (text: string, label: string) => void;
  onHoverPath?: (jsonPath: string) => void;
}

function TreeNode({
  node,
  path,
  parentPath,
  entryIndex,
  keyLabel,
  rawKeyLabel,
  depth,
  isLast,
  defaultCollapseDepth,
  preserveEscapes,
  searchQuery,
  collapseSignal,
  onEditValue,
  onRenameKey,
  onDeleteNode,
  onCopyText,
  onHoverPath,
}: TreeNodeProps) {
  const [collapsed, setCollapsed] = useState(depth >= defaultCollapseDepth);
  const [editingKey, setEditingKey] = useState(false);
  const [editingValue, setEditingValue] = useState(false);

  const hasSubtreeMatch = useMemo(() => {
    if (!searchQuery) return false;
    return nodeContainsQuery(node, searchQuery);
  }, [node, searchQuery]);

  useEffect(() => {
    if (searchQuery && hasSubtreeMatch) {
      setCollapsed(false);
    }
  }, [searchQuery, hasSubtreeMatch]);

  useEffect(() => {
    if (collapseSignal.version === 0) return;
    if (collapseSignal.mode === 'expand') {
      setCollapsed(false);
    } else if (collapseSignal.mode === 'collapse') {
      setCollapsed(depth >= 1);
    }
  }, [collapseSignal, depth]);

  const isContainer = node.type === 'object' || node.type === 'array';
  const childCount =
    node.type === 'object' ? node.entries.length : node.type === 'array' ? node.items.length : 0;

  const jsonPath = useMemo(() => formatJsonPath(path), [path]);

  const comma = !isLast ? (
    <span style={{ color: 'var(--json-punctuation)' }}>,</span>
  ) : null;

  const renderKey = () => {
    if (keyLabel === undefined) return null;
    if (editingKey && parentPath !== undefined && entryIndex !== undefined) {
      return (
        <span className="inline-flex items-center mr-1.5">
          <InlineEditInput
            initialValue={keyLabel}
            onCancel={() => setEditingKey(false)}
            onCommit={(next) => {
              setEditingKey(false);
              if (next !== keyLabel && next.length > 0) {
                onRenameKey(parentPath, entryIndex, next);
              }
            }}
          />
          <span className="ml-0.5" style={{ color: 'var(--json-punctuation)' }}>
            :
          </span>
        </span>
      );
    }
    const displayKey = preserveEscapes && rawKeyLabel ? rawKeyLabel : JSON.stringify(keyLabel);
    return (
      <span className="mr-1.5">
        <span
          role="button"
          tabIndex={0}
          title="点击编辑键名"
          onClick={() => setEditingKey(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') setEditingKey(true);
          }}
          className="cursor-text font-medium rounded-[3px] hover:underline decoration-dotted underline-offset-2"
          style={{ color: 'var(--json-key)' }}
        >
          {highlightText(displayKey, searchQuery)}
        </span>
        <span style={{ color: 'var(--json-punctuation)' }}>:</span>
      </span>
    );
  };

  const renderQuickActions = () => (
    <span className="hidden group-hover/row:inline-flex group-focus-within/row:inline-flex [@media(hover:none)]:inline-flex items-center gap-0.5 ml-2 align-middle shrink-0">
      <button
        type="button"
        title="复制当前节点 JSON"
        aria-label="复制当前节点 JSON"
        onClick={(e) => {
          e.stopPropagation();
          onCopyText(serializeJsonAst(node, { indent: 2, preserveEscapes }), '已复制节点值');
        }}
        className="w-5 h-5 inline-flex items-center justify-center rounded-[4px] hover:bg-[var(--color-bg-hover)]"
        style={{ color: 'var(--color-text-muted)' }}
      >
        <Copy size={12} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        title={`复制路径: ${jsonPath}`}
        aria-label="复制 JSONPath"
        onClick={(e) => {
          e.stopPropagation();
          onCopyText(jsonPath, '已复制 JSONPath');
        }}
        className="w-5 h-5 inline-flex items-center justify-center rounded-[4px] hover:bg-[var(--color-bg-hover)]"
        style={{ color: 'var(--color-text-muted)' }}
      >
        <Link2 size={12} strokeWidth={1.75} />
      </button>
      {path.length > 0 && (
        <button
          type="button"
          title="删除此节点"
          aria-label="删除此节点"
          onClick={(e) => {
            e.stopPropagation();
            onDeleteNode(path, entryIndex);
          }}
          className="w-5 h-5 inline-flex items-center justify-center rounded-[4px] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
          style={{ color: 'var(--color-text-muted)' }}
        >
          <Trash2 size={12} strokeWidth={1.75} />
        </button>
      )}
    </span>
  );

  if (!isContainer) {
    let displayValue = '';
    let initialEdit = '';
    let valueColor = 'var(--color-text-primary)';
    let extraClass = '';

    if (node.type === 'string') {
      displayValue = preserveEscapes ? node.raw : JSON.stringify(node.value);
      initialEdit = node.value;
      valueColor = 'var(--json-string)';
    } else if (node.type === 'number') {
      displayValue = node.raw;
      initialEdit = node.raw;
      valueColor = 'var(--json-number)';
    } else if (node.type === 'boolean') {
      displayValue = node.value ? 'true' : 'false';
      initialEdit = displayValue;
      valueColor = 'var(--json-boolean)';
      extraClass = 'font-medium';
    } else {
      displayValue = 'null';
      initialEdit = 'null';
      valueColor = 'var(--json-null)';
      extraClass = 'italic';
    }

    return (
      <div
        onMouseEnter={() => onHoverPath?.(jsonPath)}
        className="group/row flex items-start min-h-[25px] leading-[25px] rounded-[5px] px-1.5 hover:bg-[var(--json-line-hover)]"
        style={{ paddingLeft: `${depth * 20 + 24}px` }}
      >
        <div className="min-w-0 flex-1 break-words">
          {renderKey()}
          {editingValue ? (
            <InlineEditInput
              initialValue={initialEdit}
              onCancel={() => setEditingValue(false)}
              onCommit={(next) => {
                setEditingValue(false);
                if (next !== initialEdit) {
                  onEditValue(path, next, entryIndex);
                }
              }}
            />
          ) : (
            <span
              role="button"
              tabIndex={0}
              title="点击编辑值"
              onClick={() => setEditingValue(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setEditingValue(true);
              }}
              className={`cursor-text rounded-[3px] hover:underline decoration-dotted underline-offset-2 ${extraClass}`}
              style={{ color: valueColor }}
            >
              {highlightText(displayValue, searchQuery)}
            </span>
          )}
          {comma}
          {renderQuickActions()}
        </div>
      </div>
    );
  }

  const openBrace = node.type === 'object' ? '{' : '[';
  const closeBrace = node.type === 'object' ? '}' : ']';

  if (childCount === 0) {
    return (
      <div
        onMouseEnter={() => onHoverPath?.(jsonPath)}
        className="group/row flex items-center min-h-[25px] leading-[25px] rounded-[5px] px-1.5 hover:bg-[var(--json-line-hover)]"
        style={{ paddingLeft: `${depth * 20 + 24}px` }}
      >
        {renderKey()}
        <span style={{ color: 'var(--json-punctuation)' }}>
          {openBrace}
          {closeBrace}
        </span>
        {comma}
        {renderQuickActions()}
      </div>
    );
  }

  const countText = node.type === 'object' ? `${childCount} keys` : `${childCount} items`;

  return (
    <div>
      <div
        onMouseEnter={() => onHoverPath?.(jsonPath)}
        className="group/row flex items-center min-h-[25px] leading-[25px] rounded-[5px] px-1.5 hover:bg-[var(--json-line-hover)]"
        style={{ paddingLeft: `${depth * 20 + 4}px` }}
      >
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? '展开节点' : '折叠节点'}
          className="w-[18px] h-[18px] mr-0.5 inline-flex items-center justify-center rounded-[4px] hover:bg-[var(--color-bg-hover)] shrink-0"
          style={{ color: 'var(--color-text-muted)' }}
        >
          {collapsed ? (
            <ChevronRight size={13} strokeWidth={2} />
          ) : (
            <ChevronDown size={13} strokeWidth={2} />
          )}
        </button>

        {renderKey()}

        <span style={{ color: 'var(--json-punctuation)' }}>{openBrace}</span>

        {collapsed ? (
          <>
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="mx-1.5 px-1.5 text-[11px] leading-[18px] rounded-[4px] font-sans tabular-nums-only transition-colors hover:bg-[var(--color-bg-active)]"
              style={{
                backgroundColor: 'var(--color-bg-control)',
                color: 'var(--color-text-muted)',
              }}
            >
              {countText}
            </button>
            <span style={{ color: 'var(--json-punctuation)' }}>{closeBrace}</span>
            {comma}
          </>
        ) : (
          <span
            className="ml-2 text-[11px] font-sans tabular-nums-only select-none opacity-60 group-hover/row:opacity-100 transition-opacity"
            style={{ color: 'var(--color-text-muted)' }}
          >
            {countText}
          </span>
        )}

        {renderQuickActions()}
      </div>

      {!collapsed && (
        <div className="relative">
          {/* Crisp vertical indent guide */}
          <div
            className="absolute top-0 bottom-0 pointer-events-none"
            style={{
              left: `${depth * 20 + 13}px`,
              width: '1px',
              backgroundColor: 'var(--color-border-subtle)',
            }}
          />
          {node.type === 'object'
            ? node.entries.map((entry, idx) => (
                <TreeNode
                  key={`${entry.key}-${idx}`}
                  node={entry.value}
                  path={[...path, entry.key]}
                  parentPath={path}
                  entryIndex={idx}
                  keyLabel={entry.key}
                  rawKeyLabel={entry.rawKey}
                  depth={depth + 1}
                  isLast={idx === node.entries.length - 1}
                  defaultCollapseDepth={defaultCollapseDepth}
                  preserveEscapes={preserveEscapes}
                  searchQuery={searchQuery}
                  collapseSignal={collapseSignal}
                  onEditValue={onEditValue}
                  onRenameKey={onRenameKey}
                  onDeleteNode={onDeleteNode}
                  onCopyText={onCopyText}
                  onHoverPath={onHoverPath}
                />
              ))
            : node.items.map((item, idx) => (
                <TreeNode
                  key={idx}
                  node={item}
                  path={[...path, idx]}
                  depth={depth + 1}
                  isLast={idx === node.items.length - 1}
                  defaultCollapseDepth={defaultCollapseDepth}
                  preserveEscapes={preserveEscapes}
                  searchQuery={searchQuery}
                  collapseSignal={collapseSignal}
                  onEditValue={onEditValue}
                  onRenameKey={onRenameKey}
                  onDeleteNode={onDeleteNode}
                  onCopyText={onCopyText}
                  onHoverPath={onHoverPath}
                />
              ))}

          <div
            className="min-h-[25px] leading-[25px] px-1.5"
            style={{ paddingLeft: `${depth * 20 + 24}px` }}
          >
            <span style={{ color: 'var(--json-punctuation)' }}>{closeBrace}</span>
            {comma}
          </div>
        </div>
      )}
    </div>
  );
}

export function JsonTreeView({
  ast,
  nodeCount,
  preserveEscapes,
  searchQuery = '',
  collapseSignal,
  onEditValue,
  onRenameKey,
  onDeleteNode,
  onCopyText,
  onHoverPath,
}: JsonTreeViewProps) {
  const defaultCollapseDepth = nodeCount > 2500 ? 2 : 99;
  const trimmedQuery = searchQuery.trim();
  const hasAnyMatch = useMemo(
    () => (trimmedQuery ? nodeContainsQuery(ast, trimmedQuery) : true),
    [ast, trimmedQuery],
  );

  return (
    <div
      className="relative h-full w-full overflow-auto px-3.5 py-3 font-mono-code select-text"
      style={{ fontSize: 'var(--text-code)' }}
    >
      {nodeCount > 2500 && (
        <div
          className="mb-3 px-3 py-1.5 rounded-[7px] text-[12px] font-sans border"
          style={{
            backgroundColor: 'var(--color-warning-bg)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-warning)',
          }}
        >
          检测到较大 JSON（{nodeCount.toLocaleString()} 个节点），已自动折叠深层节点以保持流畅，可随时切换至「代码视图」。
        </div>
      )}

      {trimmedQuery && !hasAnyMatch ? (
        <div
          className="py-12 text-center font-sans text-[13px]"
          style={{ color: 'var(--color-text-muted)' }}
        >
          未找到包含 “<span style={{ color: 'var(--color-text-primary)' }}>{trimmedQuery}</span>” 的键或值
        </div>
      ) : (
        <TreeNode
          node={ast}
          path={[]}
          depth={0}
          isLast={true}
          defaultCollapseDepth={defaultCollapseDepth}
          preserveEscapes={preserveEscapes}
          searchQuery={trimmedQuery}
          collapseSignal={collapseSignal}
          onEditValue={onEditValue}
          onRenameKey={onRenameKey}
          onDeleteNode={onDeleteNode}
          onCopyText={onCopyText}
          onHoverPath={onHoverPath}
        />
      )}
    </div>
  );
}
