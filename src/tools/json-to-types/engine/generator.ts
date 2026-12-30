import { parseJsonAst, type JsonAstNode, type JsonParseError } from '@/tools/json-formatter/engine/parser';

export type TargetLanguage = 'typescript' | 'go' | 'java';

export interface TypeGenOptions {
  language: TargetLanguage;
  rootName: string;
  // TypeScript options
  tsUseTypeAlias?: boolean;
  tsExport?: boolean;
  tsReadonly?: boolean;
  tsOptionalAll?: boolean;
  // Go options
  goOmitEmpty?: boolean;
  goInlineStructs?: boolean;
  // Java options
  javaStyle?: 'record' | 'class';
  javaLombok?: boolean;
  javaJackson?: boolean;
}

export interface TypeGenResult {
  ok: boolean;
  code: string;
  typeCount: number;
  lineCount: number;
  filename: string;
  error?: JsonParseError;
}

export const SAMPLE_TYPES_JSON = `{
  "user_id": 9007199254740993,
  "username": "alice_dev",
  "is_active": true,
  "score": 98.5,
  "deleted_at": null,
  "profile": {
    "display_name": "Alice",
    "role": "maintainer",
    "links": [
      "https://github.com/openjson",
      "https://json.997185.xyz"
    ]
  },
  "projects": [
    {
      "id": 101,
      "name": "OpenJson",
      "stars": 1280,
      "archived": false
    },
    {
      "id": 102,
      "name": "EdgeKit",
      "stars": 420,
      "archived": true,
      "homepage": "https://edgekit.dev"
    }
  ]
}`;

// Internal Intermediate Type Representation (IR)
type IrType =
  | { kind: 'string' }
  | { kind: 'int' }
  | { kind: 'int64' }
  | { kind: 'float' }
  | { kind: 'boolean' }
  | { kind: 'null' }
  | { kind: 'any' }
  | { kind: 'array'; element: IrType }
  | { kind: 'union'; members: IrType[] }
  | { kind: 'object'; name: string; fields: IrField[] };

interface IrField {
  originalKey: string;
  type: IrType;
  optional: boolean;
}

const INT32_MIN = -2147483648;
const INT32_MAX = 2147483647;

function classifyNumber(raw: string): IrType {
  if (raw.includes('.') || raw.includes('e') || raw.includes('E')) {
    return { kind: 'float' };
  }
  try {
    const big = BigInt(raw);
    if (big >= BigInt(INT32_MIN) && big <= BigInt(INT32_MAX)) {
      return { kind: 'int' };
    }
    return { kind: 'int64' };
  } catch {
    return { kind: 'float' };
  }
}

export function toPascalCase(input: string, fallback = 'Item'): string {
  const cleaned = input
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  const words = cleaned.split(/\s+/);
  const pascal = words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  return /^[0-9]/.test(pascal) ? `T${pascal}` : pascal;
}

export function toCamelCase(input: string, fallback = 'field'): string {
  const pascal = toPascalCase(input, fallback);
  if (!pascal) return fallback;
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

function singularize(name: string): string {
  if (name.endsWith('ies') && name.length > 4) return `${name.slice(0, -3)}y`;
  if (name.endsWith('ses') && name.length > 4) return name.slice(0, -2);
  if (name.endsWith('s') && !name.endsWith('ss') && name.length > 3) return name.slice(0, -1);
  return name;
}

const JAVA_KEYWORDS = new Set([
  'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char',
  'class', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum',
  'extends', 'final', 'finally', 'float', 'for', 'goto', 'if', 'implements',
  'import', 'instanceof', 'int', 'interface', 'long', 'native', 'new', 'package',
  'private', 'protected', 'public', 'return', 'short', 'static', 'strictfp',
  'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'transient',
  'try', 'void', 'volatile', 'while', 'record',
]);

function safeJavaIdentifier(key: string, idx: number): string {
  const base = toCamelCase(key, `field${idx}`);
  if (JAVA_KEYWORDS.has(base)) return `${base}Value`;
  return base;
}

function safeGoFieldName(key: string, idx: number): string {
  return toPascalCase(key, `Field${idx}`);
}

function isValidTsIdentifier(key: string): boolean {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key);
}

function flattenUnion(types: IrType[]): IrType[] {
  const out: IrType[] = [];
  for (const t of types) {
    if (t.kind === 'union') out.push(...flattenUnion(t.members));
    else out.push(t);
  }
  return out;
}

function mergeTypes(types: IrType[], hintName: string): IrType {
  const flat = flattenUnion(types);
  if (flat.length === 0) return { kind: 'any' };
  if (flat.length === 1) return flat[0];

  const nonObjects: IrType[] = [];
  const objects: Extract<IrType, { kind: 'object' }>[] = [];

  for (const t of flat) {
    if (t.kind === 'object') objects.push(t);
    else nonObjects.push(t);
  }

  const deduped: IrType[] = [];
  const seenKinds = new Set<string>();

  // Widen numeric combinations: int + int64 -> int64; int/int64 + float -> float
  const numKinds = new Set(
    nonObjects.filter((t) => t.kind === 'int' || t.kind === 'int64' || t.kind === 'float').map((t) => t.kind),
  );
  let mergedNum: IrType | null = null;
  if (numKinds.has('float')) mergedNum = { kind: 'float' };
  else if (numKinds.has('int64')) mergedNum = { kind: 'int64' };
  else if (numKinds.has('int')) mergedNum = { kind: 'int' };

  if (mergedNum) {
    deduped.push(mergedNum);
    seenKinds.add(mergedNum.kind);
  }

  const arrayElems: IrType[] = [];
  for (const t of nonObjects) {
    if (t.kind === 'int' || t.kind === 'int64' || t.kind === 'float') continue;
    if (t.kind === 'array') {
      arrayElems.push(t.element);
      continue;
    }
    if (!seenKinds.has(t.kind)) {
      seenKinds.add(t.kind);
      deduped.push(t);
    }
  }

  if (arrayElems.length > 0) {
    deduped.push({ kind: 'array', element: mergeTypes(arrayElems, `${hintName}Item`) });
  }

  if (objects.length === 1) {
    deduped.push(objects[0]);
  } else if (objects.length > 1) {
    const fieldMap = new Map<string, { types: IrType[]; count: number }>();
    for (const obj of objects) {
      for (const f of obj.fields) {
        const entry = fieldMap.get(f.originalKey);
        if (entry) {
          entry.types.push(f.type);
          entry.count++;
        } else {
          fieldMap.set(f.originalKey, { types: [f.type], count: 1 });
        }
      }
    }
    const mergedFields: IrField[] = [];
    for (const [key, info] of fieldMap.entries()) {
      const hasOptional = info.count < objects.length;
      const mergedFieldType = mergeTypes(info.types, toPascalCase(key, 'Field'));
      mergedFields.push({
        originalKey: key,
        type: mergedFieldType,
        optional: hasOptional,
      });
    }
    deduped.push({ kind: 'object', name: objects[0].name || hintName, fields: mergedFields });
  }

  if (deduped.length === 1) return deduped[0];
  return { kind: 'union', members: deduped };
}

function inferAstToIr(node: JsonAstNode, hintName: string): IrType {
  switch (node.type) {
    case 'string':
      return { kind: 'string' };
    case 'number':
      return classifyNumber(node.raw);
    case 'boolean':
      return { kind: 'boolean' };
    case 'null':
      return { kind: 'null' };
    case 'array': {
      if (node.items.length === 0) return { kind: 'array', element: { kind: 'any' } };
      const itemHint = toPascalCase(singularize(hintName), 'Item');
      const inferred = node.items.map((it) => inferAstToIr(it, itemHint));
      return { kind: 'array', element: mergeTypes(inferred, itemHint) };
    }
    case 'object': {
      const fields: IrField[] = node.entries.map((entry) => {
        const childHint = toPascalCase(entry.key, 'Nested');
        return {
          originalKey: entry.key,
          type: inferAstToIr(entry.value, childHint),
          optional: false,
        };
      });
      return { kind: 'object', name: hintName, fields };
    }
  }
}

// Assign unique names to every nested object in depth-first order
function collectNamedObjects(root: IrType): Extract<IrType, { kind: 'object' }>[] {
  const collected: Extract<IrType, { kind: 'object' }>[] = [];
  const usedNames = new Set<string>();

  const claimName = (base: string): string => {
    const clean = toPascalCase(base, 'Object');
    if (!usedNames.has(clean)) {
      usedNames.add(clean);
      return clean;
    }
    let n = 2;
    while (usedNames.has(`${clean}${n}`)) n++;
    const unique = `${clean}${n}`;
    usedNames.add(unique);
    return unique;
  };

  const visit = (t: IrType) => {
    if (t.kind === 'object') {
      t.name = claimName(t.name);
      collected.push(t);
      for (const f of t.fields) visit(f.type);
    } else if (t.kind === 'array') {
      visit(t.element);
    } else if (t.kind === 'union') {
      for (const m of t.members) visit(m);
    }
  };

  visit(root);
  return collected;
}

/* ============================================================================
 * TypeScript Emitter
 * ============================================================================ */
function tsTypeRef(t: IrType): string {
  switch (t.kind) {
    case 'string':
      return 'string';
    case 'int':
    case 'int64':
    case 'float':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'null':
      return 'null';
    case 'any':
      return 'unknown';
    case 'object':
      return t.name;
    case 'array': {
      const inner = tsTypeRef(t.element);
      return t.element.kind === 'union' ? `(${inner})[]` : `${inner}[]`;
    }
    case 'union': {
      const parts = Array.from(new Set(t.members.map(tsTypeRef)));
      return parts.join(' | ');
    }
  }
}

function emitTypeScript(root: IrType, rootName: string, opts: TypeGenOptions): { code: string; typeCount: number } {
  const objects = collectNamedObjects(root);
  const exp = opts.tsExport !== false ? 'export ' : '';
  const ro = opts.tsReadonly ? 'readonly ' : '';
  const blocks: string[] = [];

  if (root.kind !== 'object') {
    blocks.push(`${exp}type ${rootName} = ${tsTypeRef(root)};`);
  }

  for (const obj of objects) {
    const lines: string[] = [];
    if (opts.tsUseTypeAlias) {
      lines.push(`${exp}type ${obj.name} = {`);
    } else {
      lines.push(`${exp}interface ${obj.name} {`);
    }
    for (const f of obj.fields) {
      const key = isValidTsIdentifier(f.originalKey) ? f.originalKey : JSON.stringify(f.originalKey);
      const q = f.optional || opts.tsOptionalAll ? '?' : '';
      lines.push(`  ${ro}${key}${q}: ${tsTypeRef(f.type)};`);
    }
    lines.push(opts.tsUseTypeAlias ? '};' : '}');
    blocks.push(lines.join('\n'));
  }

  return { code: blocks.join('\n\n'), typeCount: Math.max(1, blocks.length) };
}

/* ============================================================================
 * Go Emitter
 * ============================================================================ */
function goTypeRef(t: IrType, inlineStructs: boolean, indent = 0, omitEmptyAll = false): string {
  switch (t.kind) {
    case 'string':
      return 'string';
    case 'int':
      return 'int';
    case 'int64':
      return 'int64';
    case 'float':
      return 'float64';
    case 'boolean':
      return 'bool';
    case 'null':
    case 'any':
      return 'any';
    case 'array':
      return `[]${goTypeRef(t.element, inlineStructs, indent, omitEmptyAll)}`;
    case 'object': {
      if (!inlineStructs) return t.name;
      return emitGoStructBody(t, true, indent, omitEmptyAll);
    }
    case 'union': {
      const nonNull = t.members.filter((m) => m.kind !== 'null');
      const hasNull = nonNull.length < t.members.length;
      if (nonNull.length === 1) {
        const inner = goTypeRef(nonNull[0], inlineStructs, indent, omitEmptyAll);
        if (hasNull && !inner.startsWith('[]') && inner !== 'any' && !inner.startsWith('*')) {
          return `*${inner}`;
        }
        return inner;
      }
      return 'any';
    }
  }
}

function formatGoStructTag(originalKey: string, omit: string): string {
  const escaped = originalKey.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const inner = `json:"${escaped}${omit}"`;
  if (inner.includes('`')) {
    return JSON.stringify(inner);
  }
  return `\`${inner}\``;
}

function emitGoStructBody(
  obj: Extract<IrType, { kind: 'object' }>,
  inlineStructs: boolean,
  indent: number,
  omitEmptyAll: boolean,
): string {
  if (obj.fields.length === 0) return 'struct{}';
  const pad = '\t'.repeat(indent + 1);
  const closePad = '\t'.repeat(indent);
  const usedGoNames = new Set<string>();

  const rows = obj.fields.map((f, idx) => {
    let fieldName = safeGoFieldName(f.originalKey, idx);
    if (usedGoNames.has(fieldName)) {
      let n = 2;
      while (usedGoNames.has(`${fieldName}${n}`)) n++;
      fieldName = `${fieldName}${n}`;
    }
    usedGoNames.add(fieldName);

    let typeStr = goTypeRef(f.type, inlineStructs, indent + 1, omitEmptyAll);
    const isNullable = f.optional || (f.type.kind === 'union' && f.type.members.some((m) => m.kind === 'null'));
    if (f.optional && !typeStr.startsWith('*') && !typeStr.startsWith('[]') && typeStr !== 'any') {
      typeStr = `*${typeStr}`;
    }
    const omit = omitEmptyAll || isNullable ? ',omitempty' : '';
    const tag = formatGoStructTag(f.originalKey, omit);
    return `${pad}${fieldName} ${typeStr} ${tag}`;
  });

  return `struct {\n${rows.join('\n')}\n${closePad}}`;
}

function emitGo(root: IrType, rootName: string, opts: TypeGenOptions): { code: string; typeCount: number } {
  const inline = Boolean(opts.goInlineStructs);
  const omitAll = Boolean(opts.goOmitEmpty);

  if (inline) {
    if (root.kind === 'object') {
      const code = `type ${rootName} ${emitGoStructBody(root, true, 0, omitAll)}`;
      return { code, typeCount: 1 };
    }
    const code = `type ${rootName} ${goTypeRef(root, true, 0, omitAll)}`;
    return { code, typeCount: 1 };
  }

  const objects = collectNamedObjects(root);
  const blocks: string[] = [];

  if (root.kind !== 'object') {
    blocks.push(`type ${rootName} ${goTypeRef(root, false, 0, omitAll)}`);
  }

  for (const obj of objects) {
    blocks.push(`type ${obj.name} ${emitGoStructBody(obj, false, 0, omitAll)}`);
  }

  return { code: blocks.join('\n\n'), typeCount: Math.max(1, blocks.length) };
}

/* ============================================================================
 * Java Emitter (Java 17+ record OR Lombok/POJO class)
 * ============================================================================ */
function javaTypeRef(t: IrType): string {
  switch (t.kind) {
    case 'string':
      return 'String';
    case 'int':
      return 'Integer';
    case 'int64':
      return 'Long';
    case 'float':
      return 'Double';
    case 'boolean':
      return 'Boolean';
    case 'null':
    case 'any':
      return 'Object';
    case 'object':
      return t.name;
    case 'array':
      return `List<${javaTypeRef(t.element)}>`;
    case 'union': {
      const nonNull = t.members.filter((m) => m.kind !== 'null');
      if (nonNull.length === 1) return javaTypeRef(nonNull[0]);
      return 'Object';
    }
  }
}

function emitJava(
  root: IrType,
  rootName: string,
  opts: TypeGenOptions,
): { code: string; typeCount: number; primaryTypeName: string } {
  const objects = collectNamedObjects(root);
  const style = opts.javaStyle ?? 'record';
  const useLombok = style === 'class' && opts.javaLombok !== false;
  const useJackson = opts.javaJackson !== false;

  const imports = new Set<string>();
  const needsList = (t: IrType): boolean => {
    if (t.kind === 'array') return true;
    if (t.kind === 'object') return t.fields.some((f) => needsList(f.type));
    if (t.kind === 'union') return t.members.some(needsList);
    return false;
  };
  if (needsList(root)) imports.add('import java.util.List;');
  if (useLombok) imports.add('import lombok.Data;');

  let usedJacksonImport = false;
  const blocks: string[] = [];

  if (objects.length === 0) {
    // Non-object root (e.g. top-level array or primitive)
    blocks.push(`public record ${rootName}(${javaTypeRef(root)} value) {}`);
  } else {
    for (let objIdx = 0; objIdx < objects.length; objIdx++) {
      const obj = objects[objIdx];
      const modifier = objIdx === 0 ? 'public ' : '';
      const usedFields = new Set<string>();

      const prepared = obj.fields.map((f, idx) => {
        let name = safeJavaIdentifier(f.originalKey, idx);
        if (usedFields.has(name)) {
          let n = 2;
          while (usedFields.has(`${name}${n}`)) n++;
          name = `${name}${n}`;
        }
        usedFields.add(name);
        const needsAnnotation = useJackson && name !== f.originalKey;
        if (needsAnnotation) usedJacksonImport = true;
        return {
          originalKey: f.originalKey,
          name,
          type: javaTypeRef(f.type),
          needsAnnotation,
        };
      });

      if (style === 'record') {
        if (prepared.length === 0) {
          blocks.push(`${modifier}record ${obj.name}() {}`);
        } else {
          const params = prepared
            .map((p) => {
              const ann = p.needsAnnotation
                ? `@JsonProperty(${JSON.stringify(p.originalKey)}) `
                : '';
              return `    ${ann}${p.type} ${p.name}`;
            })
            .join(',\n');
          blocks.push(`${modifier}record ${obj.name}(\n${params}\n) {}`);
        }
      } else {
        const lines: string[] = [];
        if (useLombok) lines.push('@Data');
        lines.push(`${modifier}class ${obj.name} {`);
        for (const p of prepared) {
          if (p.needsAnnotation) {
            lines.push(`    @JsonProperty(${JSON.stringify(p.originalKey)})`);
          }
          lines.push(`    private ${p.type} ${p.name};`);
        }
        if (!useLombok && prepared.length > 0) {
          lines.push('');
          for (const p of prepared) {
            const cap = p.name.charAt(0).toUpperCase() + p.name.slice(1);
            lines.push(`    public ${p.type} get${cap}() { return ${p.name}; }`);
            lines.push(`    public void set${cap}(${p.type} ${p.name}) { this.${p.name} = ${p.name}; }`);
          }
        }
        lines.push('}');
        blocks.push(lines.join('\n'));
      }
    }
  }

  if (usedJacksonImport) {
    imports.add('import com.fasterxml.jackson.annotation.JsonProperty;');
  }

  const header = imports.size > 0 ? `${Array.from(imports).sort().join('\n')}\n\n` : '';
  const primaryTypeName = objects.length > 0 ? objects[0].name : rootName;
  return {
    code: `${header}${blocks.join('\n\n')}`,
    typeCount: Math.max(1, blocks.length),
    primaryTypeName,
  };
}

/* ============================================================================
 * Public Entrypoint
 * ============================================================================ */
export function generateTypesFromJson(input: string, options: TypeGenOptions): TypeGenResult {
  const rootName = toPascalCase(options.rootName || 'Root', 'Root');
  const ext = options.language === 'typescript' ? 'ts' : options.language === 'go' ? 'go' : 'java';
  let filename = options.language === 'go' ? `${rootName.toLowerCase()}.${ext}` : `${rootName}.${ext}`;

  if (!input.trim()) {
    return { ok: false, code: '', typeCount: 0, lineCount: 0, filename };
  }

  const parsed = parseJsonAst(input);
  if (!parsed.ok) {
    return { ok: false, code: '', typeCount: 0, lineCount: 0, filename, error: parsed.error };
  }

  const ir = inferAstToIr(parsed.ast, rootName);
  if (options.language === 'java') {
    const emitted = emitJava(ir, rootName, options);
    filename = `${emitted.primaryTypeName}.java`;
    return {
      ok: true,
      code: emitted.code,
      typeCount: emitted.typeCount,
      lineCount: emitted.code.split('\n').length,
      filename,
    };
  }

  const emitted =
    options.language === 'typescript'
      ? emitTypeScript(ir, rootName, options)
      : emitGo(ir, rootName, options);

  return {
    ok: true,
    code: emitted.code,
    typeCount: emitted.typeCount,
    lineCount: emitted.code.split('\n').length,
    filename,
  };
}
