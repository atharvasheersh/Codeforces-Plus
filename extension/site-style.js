export const siteStyles = `
:host { display: block; min-width: 0; margin: 0 0 1.5em; }
:host([hidden]) { display: none; }
@media (max-width: 720px) {
  :host { max-width: calc(100vw - 3rem); }
}
*, *::before, *::after { box-sizing: border-box; }
/* Inherit the page font across the shadow boundary. Match Codeforces'
   roundbox caption and profile h4 scales as the root font size changes. */
section { min-width: 0; background: white; border: 1px solid #b9b9b9; border-radius: var(--border-radius, 5px); overflow-wrap: anywhere; }
h2 { border-bottom: 1px solid #b9b9b9; color: #3b5998; font-size: 1.5rem; margin: .2em 0; padding: 0 0 .3em .5em; }
.practice h2::before { content: "→ "; }
.analytics { padding: 1em; }
.analytics h2, h3 { font-size: 1.2em; color: inherit; margin: .8em 0; padding: 0; border: 0; }
.analytics .body { padding: 0; }
p { margin: 5px 0; }
p[role=status]:empty { display: none; }
a:link { color: #0000cc; }
button, input, select { max-width: 100%; border: 1px solid #9caec8; border-radius: 3px; padding: 3px 7px; background: #fff; color: inherit; font: inherit; }
button { background: #f5f5f5; color: #0000cc; cursor: pointer; }
button:hover:not(:disabled) { background: #e1eaf8; }
button:disabled { opacity: .65; cursor: default; }
button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible, summary:focus-visible { outline: 2px solid #2e67b2; outline-offset: 2px; }
input { width: 145px; }
summary { cursor: pointer; font-weight: 700; padding: 4px 0; }
small { font-size: inherit; }
.body { padding: .5em; }
.controls, .row, .metrics { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.row { justify-content: space-between; }
.practice .controls + .controls { margin-top: 5px; }
.practice .problem { margin-top: 7px; border-top: 1px solid #e0e5ed; padding-top: 5px; }
.practice .problem[hidden] { display: none; }
.save-line { margin: 2px 6px; }
.error { color: #9e2927; }
.item { padding: 6px 0; border-bottom: 1px solid #e4e8ef; }
.item:last-child { border-bottom: 0; }
.item small { display: block; }
.metrics { align-items: stretch; }
.metric { background: #f3f6fb; padding: 5px 9px; border-radius: 3px; min-width: 75px; }
.metric strong { display: block; font-size: 1.2em; }
.charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(215px, 100%), 1fr)); gap: 10px; margin: 6px 0; }
.chart { border: 1px solid #e1e6ee; padding: 0 8px 7px; min-width: 0; }
.chart-list { display: grid; gap: 4px; max-height: 185px; overflow: auto; }
.bar { display: grid; grid-template-columns: minmax(44px, 2fr) minmax(30px, 3fr) auto; align-items: center; gap: 5px; }
.track { background: #eef1f7; height: 8px; }
.track meter { display: block; width: 100%; height: 8px; appearance: none; }
.track meter::-webkit-meter-bar { background: #eef1f7; border: 0; border-radius: 0; }
.track meter::-webkit-meter-optimum-value { background: #668bbd; }
details { margin-top: 5px; }
.more { margin-top: 5px; }
.practice h2 { display: flex; align-items: center; gap: .3em; }
.help-toggle, .close { background: white; color: #3b5998; font-weight: bold; cursor: pointer; padding: 0; }
.help-toggle { margin: 0 .5em 0 auto; border: 1px solid currentColor; border-radius: 50%; width: 1.35em; height: 1.35em; font-size: .9em; }
.close { border: none; font-size: 1.3em; width: 1.5em; }
.help, .notice { background: white; color: inherit; border: 1px solid #b9b9b9; border-radius: 5px; padding: 1em; box-shadow: 0 3px 16px #0002; line-height: 1.45; }
.help { width: min(34em, 94vw); max-height: 85vh; overflow: auto; }
.help .row { flex-wrap: nowrap; color: #3b5998; font-size: 1.5rem; border-bottom: 1px solid #b9b9b9; padding-bottom: .4em; }
.help h3 { font-size: 1em; margin: .85em 0 .2em; }
:host(#cfplus-notice) { position: fixed; bottom: 16px; right: 16px; width: min(24em, 100vw - 32px); margin: 0; z-index: 2147483647; }
.notice strong { display: block; color: #3b5998; }
.saved .body { padding: 1em; }
.result { background: #f3f6fb; padding: 5px 7px; }
.countdown { font-weight: 700; color: #3b5998; }
`;

export function surface(host) {
  const root = host.attachShadow({ mode: "open" });
  const stylesheet = new CSSStyleSheet();
  stylesheet.replaceSync(siteStyles);
  root.adoptedStyleSheets = [stylesheet];
  return root;
}
