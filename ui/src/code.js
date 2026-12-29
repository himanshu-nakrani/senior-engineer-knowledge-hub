// Colours the code samples of the lesson that is open.
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import docker from 'highlight.js/lib/languages/dockerfile';
import lua from 'highlight.js/lib/languages/lua';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/pgsql';
import ts from 'highlight.js/lib/languages/typescript';
import yaml from 'highlight.js/lib/languages/yaml';

const LANGUAGES = { bash, c, docker, lua, python, sql, ts, yaml };
for (const [name, define] of Object.entries(LANGUAGES)) hljs.registerLanguage(name, define);

export function colour(root) {
  for (const pre of root.querySelectorAll('pre[data-lang]:not([data-coloured])')) {
    pre.dataset.coloured = '';
    if (!LANGUAGES[pre.dataset.lang]) continue;
    const code = pre.querySelector('code');
    const text = code.textContent;
    code.innerHTML = hljs.highlight(text, { language: pre.dataset.lang, ignoreIllegals: true }).value;
  }
}
