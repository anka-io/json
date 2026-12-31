export interface CheatsheetItem {
  token: string;
  desc: string;
  insertText: string;
}

export interface CheatsheetGroup {
  id: string;
  title: string;
  items: CheatsheetItem[];
}

export const REGEX_CHEATSHEET: CheatsheetGroup[] = [
  {
    id: 'chars',
    title: '字符类',
    items: [
      { token: '.', desc: '除换行外的任意字符（s 模式含换行）', insertText: '.' },
      { token: '\\d / \\D', desc: '数字 [0-9] / 非数字', insertText: '\\d' },
      { token: '\\w / \\W', desc: '字母数字下划线 / 非单词字符', insertText: '\\w' },
      { token: '\\s / \\S', desc: '空白字符 / 非空白字符', insertText: '\\s' },
      { token: '[abc]', desc: '字符集合（匹配 a、b 或 c）', insertText: '[a-z]' },
      { token: '[^abc]', desc: '排除字符集（非 a、b、c）', insertText: '[^\\s]' },
      { token: '[\\u4e00-\\u9fa5]', desc: '常用中文汉字范围', insertText: '[\\u4e00-\\u9fa5]' },
    ],
  },
  {
    id: 'quantifiers',
    title: '量词与贪婪控制',
    items: [
      { token: '*', desc: '0 次或多次', insertText: '*' },
      { token: '+', desc: '1 次或多次', insertText: '+' },
      { token: '?', desc: '0 次或 1 次（可选）', insertText: '?' },
      { token: '{n}', desc: '恰好重复 n 次', insertText: '{3}' },
      { token: '{n,m}', desc: '重复 n 到 m 次', insertText: '{2,6}' },
      { token: '+? / *?', desc: '非贪婪（懒惰）最小匹配', insertText: '+?' },
    ],
  },
  {
    id: 'anchors',
    title: '边界与锚点',
    items: [
      { token: '^', desc: '文本开头（m 模式为行首）', insertText: '^' },
      { token: '$', desc: '文本结尾（m 模式为行尾）', insertText: '$' },
      { token: '\\b', desc: '单词边界（零宽）', insertText: '\\b' },
      { token: '\\B', desc: '非单词边界（零宽）', insertText: '\\B' },
    ],
  },
  {
    id: 'groups',
    title: '分组、引用与断言',
    items: [
      { token: '(abc)', desc: '编号捕获组（$1, \\1）', insertText: '()' },
      { token: '(?:abc)', desc: '非捕获组（仅分组不记录）', insertText: '(?:)' },
      { token: '(?<name>abc)', desc: '命名捕获组（$<name>）', insertText: '(?<name>)' },
      { token: '\\1 / \\k<name>', desc: '反向引用编号组或命名组', insertText: '\\1' },
      { token: '(?=abc)', desc: '正向先行断言（后面紧跟 abc）', insertText: '(?=)' },
      { token: '(?!abc)', desc: '负向先行断言（后面不跟 abc）', insertText: '(?!)' },
      { token: '(?<=abc)', desc: '正向后行断言（前面紧跟 abc）', insertText: '(?<=)' },
      { token: '(?<!abc)', desc: '负向后行断言（前面不跟 abc）', insertText: '(?<!)' },
      { token: 'a|b', desc: '逻辑或分支', insertText: '|' },
    ],
  },
  {
    id: 'replace',
    title: '替换模板变量',
    items: [
      { token: '$&', desc: '当前匹配的完整文本', insertText: '$&' },
      { token: '$1', desc: '第 1 个捕获组内容', insertText: '$1' },
      { token: '$<name>', desc: '指定命名捕获组内容', insertText: '$<name>' },
      { token: '$$', desc: '插入字面量 $ 符号', insertText: '$$' },
      { token: "$` / $'", desc: '匹配位置之前 / 之后的文本', insertText: "$`" },
      { token: '\\n / \\t', desc: '换行符 / 制表符（开启转义解析）', insertText: '\\n' },
    ],
  },
];
