import { useEffect, useRef, useState } from 'react';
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
  collapseSignal: { mode: 'expand' | 'collapse' | 'default'; version: number };
  onEditValue: (path: PathSegment[], rawInput: string) => void;
  onRenameKey: (parentPath: PathSegment[], entryIndex: number, newKey: string) => void;
  onDeleteNode: (path: PathSegment[]) => void;
  onCopyText: (text: string, label: string) => void;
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
  collapseSignal: { mode: 'expand' | 'collapse' | 'default'; version: number };
  onEditValue: (path: PathSegment[], rawInput: string) => void;
  onRenameKey: (parentPath: PathSegment[], entryIndex: number, newKey: string) => void;
  onDeleteNode: (path: PathSegment[]) => void;
  onCopyText: (text: string, label: string) => void;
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
  collapseSignal,
  onEditValue,
  onRenameKey,
  onDeleteNode,
  onCopyText,
}: TreeNodeProps) {
  const [collapsed, setCollapsed] = useState(depth >= defaultCollapseDepth);
  const [editingKey, setEditingKey] = useState(false);
  const [editingValue, setEditingValue] = useState(false);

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

  const comma = !isLast ? (
    <span style={{ color: 'var(--json-punctuation)' }}>,</span>
  ) : null;

  const renderKey = () => {
    if (keyLabel === undefined) return null;
    if (editingKey && parentPath !== undefined && entryIndex !== undefined) {
      return (
        <span className="inline-flex items-center mr-1">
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
      <span className="inline-flex items-center mr-1.5 shrink-0">
        <span
          role="button"
          tabIndex={0}
          title="点击编辑键名"
          onClick={() => setEditingKey(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') setEditingKey(true);
          }}
          className="cursor-text rounded-[3px] px-0.5 hover:bg-[var(--color-brand-subtle)] transition-colors"
          style={{ color: 'var(--json-key)' }}
        >
          {displayKey}
        </span>
        <span style={{ color: 'var(--json-punctuation)' }}>:</span>
      </span>
    );
  };

  const renderQuickActions = () => (
    <span className="opacity-0 group-hover/row:opacity-100 transition-opacity inline-flex items-center gap-0.5 ml-2 shrink-0">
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
        title={`复制路径: ${formatJsonPath(path)}`}
        aria-label="复制 JSONPath"
        onClick={(e) => {
          e.stopPropagation();
          onCopyText(formatJsonPath(path), '已复制 JSONPath');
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
            onDeleteNode(path);
          }}
          className="w-5 h-5 inline-flex items-center justify-center rounded-[4px] hover:bg-[var(--color-error-bg)]"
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
    } else {
      displayValue = 'null';
      initialEdit = 'null';
      valueColor = 'var(--json-null)';
    }

    return (
      <div
        className="group/row flex items-start min-h-[24px] leading-[24px] rounded-[4px] px-1 hover:bg-[var(--json-line-hover)]"
        style={{ paddingLeft: `${depth * 20 + 20}px` }}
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
                  onEditValue(path, next);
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
              className="cursor-text rounded-[3px] px-0.5 hover:bg-[var(--color-brand-subtle)] transition-colors"
              style={{ color: valueColor }}
            >
              {displayValue}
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
        className="group/row flex items-center min-h-[24px] leading-[24px] rounded-[4px] px-1 hover:bg-[var(--json-line-hover)]"
        style={{ paddingLeft: `${depth * 20 + 20}px` }}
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

  return (
    <div>
      <div
        className="group/row flex items-center min-h-[24px] leading-[24px] rounded-[4px] px-1 hover:bg-[var(--json-line-hover)]"
        style={{ paddingLeft: `${depth * 20 + 4}px` }}
      >
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? '展开节点' : '折叠节点'}
          className="w-4 h-4 mr-0.5 inline-flex items-center justify-center rounded-[3px] hover:bg-[var(--color-bg-hover)] shrink-0"
          style={{ color: 'var(--color-text-muted)' }}
        >
          {collapsed ? (
            <ChevronRight size={13} strokeWidth={1.75} />
          ) : (
            <ChevronDown size={13} strokeWidth={1.75} />
          )}
        </button>

        {renderKey()}

        <span style={{ color: 'var(--json-punctuation)' }}>{openBrace}</span>

        {collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="mx-1 px-1.5 text-[11px] leading-[18px] rounded-[4px] tabular-nums-only hover:bg-[var(--color-bg-active)]"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              color: 'var(--color-text-muted)',
            }}
          >
            {node.type === 'object' ? `${childCount} keys` : `${childCount} items`}
          </button>
        )}

        {collapsed && (
          <>
            <span style={{ color: 'var(--json-punctuation)' }}>{closeBrace}</span>
            {comma}
          </>
        )}

        {!collapsed && (
          <span
            className="ml-1.5 text-[11px] tabular-nums-only select-none"
            style={{ color: 'var(--color-text-muted)' }}
          >
            {node.type === 'object' ? `{${childCount}}` : `[${childCount}]`}
          </span>
        )}

        {renderQuickActions()}
      </div>

      {!collapsed && (
        <div className="relative">
          {/* Vertical indent guide */}
          <div
            className="absolute top-0 bottom-0 pointer-events-none"
            style={{
              left: `${depth * 20 + 11}px`,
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
                  collapseSignal={collapseSignal}
                  onEditValue={onEditValue}
                  onRenameKey={onRenameKey}
                  onDeleteNode={onDeleteNode}
                  onCopyText={onCopyText}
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
                  collapseSignal={collapseSignal}
                  onEditValue={onEditValue}
                  onRenameKey={onRenameKey}
                  onDeleteNode={onDeleteNode}
                  onCopyText={onCopyText}
                />
              ))}

          <div
            className="min-h-[24px] leading-[24px] px-1"
            style={{ paddingLeft: `${depth * 20 + 20}px` }}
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
  collapseSignal,
  onEditValue,
  onRenameKey,
  onDeleteNode,
  onCopyText,
}: JsonTreeViewProps) {
  const defaultCollapseDepth = nodeCount > 2500 ? 2 : 99;

  return (
    <div className="relative h-full w-full overflow-auto p-3 font-mono-code text-[13px] select-text">
      {/* Subtle Json.cn-inspired hint */}
      <div
        className="sticky top-0 float-right text-[12px] font-sans px-2 py-0.5 rounded-[4px] select-none pointer-events-none"
        style={{
          color: 'var(--color-text-muted)',
          backgroundColor: 'var(--color-bg-surface)',
        }}
      >
        可点击键值进行编辑
      </div>

      {nodeCount > 2500 && (
        <div
          className="mb-3 px-3 py-1.5 rounded-[6px] text-[12px] font-sans border"
          style={{
            backgroundColor: 'var(--color-warning-bg)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-warning)',
          }}
        >
          检测到较大 JSON（{nodeCount.toLocaleString()} 个节点），已自动折叠深层节点以保持流畅，可随时切换至「代码视图」。
        </div>
      )}

      <TreeNode
        node={ast}
        path={[]}
        depth={0}
        isLast={true}
        defaultCollapseDepth={defaultCollapseDepth}
        preserveEscapes={preserveEscapes}
        collapseSignal={collapseSignal}
        onEditValue={onEditValue}
        onRenameKey={onRenameKey}
        onDeleteNode={onDeleteNode}
        onCopyText={onCopyText}
      />
    </div>
  );
}
