// Small Markdown and HTML readers shared by tests/app-list.test.js and tests/doc-links.test.js
// (not a test file itself: `npm test` runs only tests/**/*.test.js).

/** Files may have Windows line endings (CRLF) on checkout; the parsers expect \n. */
export const lf = (s) => s.replace(/\r\n/g, '\n');

/** HTML comments replaced by blank lines (keeps line numbers). */
export const blankComments = (s) => s.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ''));

/** `md` without HTML comments, fenced code blocks and inline code (keeps line numbers). */
export function stripCode(md) {
  let fence = '';
  return blankComments(lf(md)).split('\n').map((line) => {
    const f = /^[ \t>]*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) { if (f && f[0] === fence[0] && f.length >= fence.length) fence = ''; return ''; }
    if (f) { fence = f; return ''; }
    return line.replace(/(`+).+?\1/g, '');
  }).join('\n');
}

/** Addresses of the Markdown links in `md` ([text](address) and [ref]: address), ignoring comments and code. */
export function markdownLinks(md) {
  return [...stripCode(md).matchAll(/\]\(\s*<?([^\s)>]+)|^ {0,3}\[[^\]\n]+\]:\s*<?([^\s>]+)/gm)].map((m) => m[1] ?? m[2]);
}

/**
 * Is this HTML page a redirect stub (an old address that forwards to a new one)? Marked by
 * <meta name="rocketrumble-redirect" content="<new address>"> or a meta refresh.
 */
export function isRedirectStub(html) {
  const text = blankComments(html);
  return /<meta\b[^>]*\bname\s*=\s*["']rocketrumble-redirect["']/i.test(text) ||
    /<meta\b[^>]*\bhttp-equiv\s*=\s*["']refresh["']/i.test(text);
}
