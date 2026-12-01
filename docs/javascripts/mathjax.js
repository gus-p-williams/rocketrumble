// MathJax 3 settings for pymdownx.arithmatex (generic mode), as in the Material for MkDocs
// docs: typeset only what arithmatex marked, and again after each page load.
window.MathJax = {
  tex: {
    inlineMath: [['\(', '\)']],
    displayMath: [['\[', '\]']],
    processEscapes: true,
    processEnvironments: true,
  },
  options: {
    ignoreHtmlClass: '.*|',
    processHtmlClass: 'arithmatex',
  },
};

document$.subscribe(() => {
  MathJax.startup.output.clearCache();
  MathJax.typesetClear();
  MathJax.texReset();
  MathJax.typesetPromise();
});
