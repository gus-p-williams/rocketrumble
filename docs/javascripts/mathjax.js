// MathJax 3 settings for pymdownx.arithmatex (generic mode), as in the Material for MkDocs
// docs: typeset only what arithmatex marked, and again after each page load.
// The delimiters are \( \) and \[ \]: in a JS string each backslash is written twice.
// MathJax itself comes from a CDN (mkdocs.yml). If it fails to load, the page keeps working:
// the equations stay as LaTeX source, and a short notice says why (R4 P-05).
window.MathJax = {
  tex: {
    inlineMath: [['\\(', '\\)']],
    displayMath: [['\\[', '\\]']],
    processEscapes: true,
    processEnvironments: true,
  },
  // TeX input only: with MathML input too, MathJax typesets its own assistive MathML again.
  startup: { input: ['tex'] },
  options: {
    ignoreHtmlClass: '.*|',
    processHtmlClass: 'arithmatex',
  },
};

function mathjaxLoaded() {
  const mj = window.MathJax;
  return Boolean(mj && mj.startup && mj.startup.output && typeof mj.typesetPromise === 'function');
}

// Mark the page and put one notice just above its first equation.
function showMathNotice() {
  const first = document.querySelector('article .arithmatex');
  if (!first || document.querySelector('.math-notice')) return;
  document.body.classList.add('math-unrendered');
  const note = document.createElement('p');
  note.className = 'math-notice';
  note.setAttribute('role', 'note');
  note.textContent = 'Equations could not be drawn: the MathJax library (cdn.jsdelivr.net) did not '
    + 'load. They are shown below as LaTeX source; reload with a network connection to see them.';
  let block = first;
  while (block.parentElement && block.parentElement.tagName !== 'ARTICLE') block = block.parentElement;
  block.parentNode.insertBefore(note, block);
}

document$.subscribe(() => {
  if (!mathjaxLoaded()) {
    showMathNotice();
    return;
  }
  try {
    MathJax.startup.output.clearCache();
    MathJax.typesetClear();
    MathJax.texReset();
    MathJax.typesetPromise().catch(showMathNotice);
  } catch (err) {
    showMathNotice();
  }
});
