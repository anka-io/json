import { flagsToString, type RegexFlags } from './regexEngine';

export type CodeLanguage = 'javascript' | 'typescript' | 'python' | 'java' | 'go' | 'php';
export type CodeMode = 'match' | 'replace';

export interface CodeLanguageMeta {
  id: CodeLanguage;
  label: string;
  ext: string;
}

export const CODE_LANGUAGES: CodeLanguageMeta[] = [
  { id: 'javascript', label: 'JavaScript', ext: 'js' },
  { id: 'typescript', label: 'TypeScript', ext: 'ts' },
  { id: 'python', label: 'Python', ext: 'py' },
  { id: 'java', label: 'Java', ext: 'java' },
  { id: 'go', label: 'Go', ext: 'go' },
  { id: 'php', label: 'PHP', ext: 'php' },
];

export interface GenerateCodeOptions {
  pattern: string;
  flags: RegexFlags;
  replacement: string;
  language: CodeLanguage;
  mode: CodeMode;
}

function escapeSlashForLiteral(pattern: string): string {
  // Escape unescaped forward slashes inside `/.../` regex literals
  let out = '';
  let escaped = false;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '/') {
      out += '\\/';
    } else {
      out += ch;
    }
  }
  return out;
}

function escapeDoubleQuoted(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

function escapeSingleQuoted(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

function toPythonRawString(str: string): string {
  // Python raw string cannot end with an odd number of backslashes or contain unescaped delimiter
  if (!str.includes("'") && !str.endsWith('\\')) {
    return `r'${str}'`;
  }
  if (!str.includes('"') && !str.endsWith('\\')) {
    return `r"${str}"`;
  }
  return `"${escapeDoubleQuoted(str)}"`;
}

function toGoStringLiteral(str: string): string {
  if (!str.includes('`')) {
    return `\`${str}\``;
  }
  return `"${escapeDoubleQuoted(str)}"`;
}

function convertJsPatternToPython(pattern: string): string {
  // Convert JS named groups (?<name>...) -> Python (?P<name>...)
  return pattern.replace(/\(\?<([a-zA-Z_][\w]*)>/g, '(?P<$1>');
}

function convertJsReplaceToPython(replacement: string): string {
  // $& -> \g<0>, $<name> -> \g<name>, $1 -> \g<1>, $$ -> $
  return replacement
    .replace(/\$\$/g, '__OPENJSON_DOLLAR__')
    .replace(/\$&/g, '\\g<0>')
    .replace(/\$<([a-zA-Z_][\w]*)>/g, '\\g<$1>')
    .replace(/\$(\d+)/g, '\\g<$1>')
    .replace(/__OPENJSON_DOLLAR__/g, '$');
}

function convertJsPatternToGo(pattern: string): string {
  // Go RE2 uses (?P<name>...) for named capture groups
  return pattern.replace(/\(\?<([a-zA-Z_][\w]*)>/g, '(?P<$1>');
}

function convertJsReplaceToGo(replacement: string): string {
  // Go Expand syntax uses ${0} for full match, ${name} for named groups, ${1} for numbered groups
  return replacement
    .replace(/\$&/g, '${0}')
    .replace(/\$<([a-zA-Z_][\w]*)>/g, '${$1}');
}

export function generateRegexCode({
  pattern,
  flags,
  replacement,
  language,
  mode,
}: GenerateCodeOptions): string {
  const safePattern = pattern || 'your_pattern_here';
  const flagsStr = flagsToString(flags);
  const literalBody = escapeSlashForLiteral(safePattern);

  switch (language) {
    case 'javascript': {
      const regexLiteral = `/${literalBody}/${flagsStr}`;
      if (mode === 'replace') {
        const rep = escapeSingleQuoted(replacement);
        return [
          `const regex = ${regexLiteral};`,
          `const input = \`待处理文本...\`;`,
          `const result = input.replace(regex, '${rep}');`,
          `console.log(result);`,
        ].join('\n');
      }
      if (flags.g) {
        return [
          `const regex = ${regexLiteral};`,
          `const input = \`待测试文本...\`;`,
          ``,
          `for (const match of input.matchAll(regex)) {`,
          `  console.log({`,
          `    value: match[0],`,
          `    index: match.index,`,
          `    groups: match.groups ?? match.slice(1),`,
          `  });`,
          `}`,
        ].join('\n');
      }
      return [
        `const regex = ${regexLiteral};`,
        `const input = \`待测试文本...\`;`,
        `const match = regex.exec(input);`,
        ``,
        `if (match) {`,
        `  console.log({ value: match[0], index: match.index, groups: match.groups });`,
        `}`,
      ].join('\n');
    }

    case 'typescript': {
      const regexLiteral = `/${literalBody}/${flagsStr}`;
      if (mode === 'replace') {
        const rep = escapeSingleQuoted(replacement);
        return [
          `const regex: RegExp = ${regexLiteral};`,
          `const input: string = \`待处理文本...\`;`,
          `const result: string = input.replace(regex, '${rep}');`,
          `console.log(result);`,
        ].join('\n');
      }
      if (flags.g) {
        return [
          `const regex: RegExp = ${regexLiteral};`,
          `const input: string = \`待测试文本...\`;`,
          ``,
          `const matches = Array.from(input.matchAll(regex), (m) => ({`,
          `  value: m[0],`,
          `  index: m.index ?? -1,`,
          `  groups: m.groups ?? {},`,
          `}));`,
          `console.log(matches);`,
        ].join('\n');
      }
      return [
        `const regex: RegExp = ${regexLiteral};`,
        `const input: string = \`待测试文本...\`;`,
        `const match: RegExpExecArray | null = regex.exec(input);`,
        ``,
        `if (match) {`,
        `  console.log(match[0], match.groups);`,
        `}`,
      ].join('\n');
    }

    case 'python': {
      const pyPattern = toPythonRawString(convertJsPatternToPython(safePattern));
      const pyFlags: string[] = [];
      if (flags.i) pyFlags.push('re.IGNORECASE');
      if (flags.m) pyFlags.push('re.MULTILINE');
      if (flags.s) pyFlags.push('re.DOTALL');
      const flagArg = pyFlags.length > 0 ? `, ${pyFlags.join(' | ')}` : '';

      if (mode === 'replace') {
        const pyRep = toPythonRawString(convertJsReplaceToPython(replacement));
        const countArg = flags.g ? '' : ', count=1';
        return [
          `import re`,
          ``,
          `pattern = re.compile(${pyPattern}${flagArg})`,
          `text = """待处理文本..."""`,
          `result = pattern.sub(${pyRep}, text${countArg})`,
          `print(result)`,
        ].join('\n');
      }

      if (flags.g) {
        return [
          `import re`,
          ``,
          `pattern = re.compile(${pyPattern}${flagArg})`,
          `text = """待测试文本..."""`,
          ``,
          `for m in pattern.finditer(text):`,
          `    print(m.group(0), m.span(), m.groupdict() or m.groups())`,
        ].join('\n');
      }
      return [
        `import re`,
        ``,
        `pattern = re.compile(${pyPattern}${flagArg})`,
        `text = """待测试文本..."""`,
        ``,
        `m = pattern.search(text)`,
        `if m:`,
        `    print(m.group(0), m.span(), m.groupdict() or m.groups())`,
      ].join('\n');
    }

    case 'java': {
      const javaPat = escapeDoubleQuoted(safePattern);
      const javaFlags: string[] = [];
      if (flags.i) javaFlags.push('Pattern.CASE_INSENSITIVE');
      if (flags.m) javaFlags.push('Pattern.MULTILINE');
      if (flags.s) javaFlags.push('Pattern.DOTALL');
      if (flags.u) javaFlags.push('Pattern.UNICODE_CHARACTER_CLASS');
      const flagArg = javaFlags.length > 0 ? `, ${javaFlags.join(' | ')}` : '';

      if (mode === 'replace') {
        const javaRep = escapeDoubleQuoted(
          replacement
            .replace(/\$&/g, '$0')
            .replace(/\$<([a-zA-Z_][\w]*)>/g, '${$1}'),
        );
        const method = flags.g ? 'replaceAll' : 'replaceFirst';
        return [
          `import java.util.regex.Matcher;`,
          `import java.util.regex.Pattern;`,
          ``,
          `Pattern pattern = Pattern.compile("${javaPat}"${flagArg});`,
          `String input = "待处理文本...";`,
          `String result = pattern.matcher(input).${method}("${javaRep}");`,
          `System.out.println(result);`,
        ].join('\n');
      }

      return [
        `import java.util.regex.Matcher;`,
        `import java.util.regex.Pattern;`,
        ``,
        `Pattern pattern = Pattern.compile("${javaPat}"${flagArg});`,
        `String input = "待测试文本...";`,
        `Matcher matcher = pattern.matcher(input);`,
        ``,
        `${flags.g ? 'while' : 'if'} (matcher.find()) {`,
        `    System.out.printf("Match [%d, %d): %s%n", matcher.start(), matcher.end(), matcher.group(0));`,
        `}`,
      ].join('\n');
    }

    case 'go': {
      let inlineFlags = '';
      if (flags.i) inlineFlags += 'i';
      if (flags.m) inlineFlags += 'm';
      if (flags.s) inlineFlags += 's';
      const goPattern =
        (inlineFlags ? `(?${inlineFlags})` : '') + convertJsPatternToGo(safePattern);
      const goPatLiteral = toGoStringLiteral(goPattern);

      if (mode === 'replace') {
        const goRep = toGoStringLiteral(convertJsReplaceToGo(replacement));
        return [
          `package main`,
          ``,
          `import (`,
          `	"fmt"`,
          `	"regexp"`,
          `)`,
          ``,
          `func main() {`,
          `	re := regexp.MustCompile(${goPatLiteral})`,
          `	input := "待处理文本..."`,
          `	result := re.ReplaceAllString(input, ${goRep})`,
          `	fmt.Println(result)`,
          `}`,
        ].join('\n');
      }

      const findCall = flags.g
        ? 'matches := re.FindAllStringSubmatch(input, -1)'
        : 'match := re.FindStringSubmatch(input)';
      const printLine = flags.g
        ? '	for i, m := range matches {\n		fmt.Printf("#%d: %q\\n", i+1, m[0])\n	}'
        : '	if match != nil {\n		fmt.Printf("Match: %q\\n", match[0])\n	}';

      return [
        `package main`,
        ``,
        `import (`,
        `	"fmt"`,
        `	"regexp"`,
        `)`,
        ``,
        `func main() {`,
        `	re := regexp.MustCompile(${goPatLiteral})`,
        `	input := "待测试文本..."`,
        `	${findCall}`,
        printLine,
        `}`,
      ].join('\n');
    }

    case 'php': {
      let phpFlags = '';
      if (flags.i) phpFlags += 'i';
      if (flags.m) phpFlags += 'm';
      if (flags.s) phpFlags += 's';
      if (flags.u) phpFlags += 'u';
      const phpPattern = escapeSingleQuoted(`/${literalBody}/${phpFlags}`);

      if (mode === 'replace') {
        const phpRep = escapeSingleQuoted(
          replacement.replace(/\$&/g, '$0').replace(/\$<([a-zA-Z_][\w]*)>/g, '${$1}'),
        );
        const limitArg = flags.g ? '' : ', 1';
        return [
          `<?php`,
          `$pattern = '${phpPattern}';`,
          `$input = '待处理文本...';`,
          `$result = preg_replace($pattern, '${phpRep}', $input${limitArg});`,
          `echo $result;`,
        ].join('\n');
      }

      const fn = flags.g ? 'preg_match_all' : 'preg_match';
      return [
        `<?php`,
        `$pattern = '${phpPattern}';`,
        `$input = '待测试文本...';`,
        `${fn}($pattern, $input, $matches);`,
        `print_r($matches);`,
      ].join('\n');
    }
  }
}
