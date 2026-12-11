export const siteStyles = `
:host { display: block; min-width: 0; margin: 0 0 14px; }
:host([hidden]) { display: none; }
@media (max-width: 720px) {
  :host { max-width: calc(100vw - 3rem); }
}
*, *::before, *::after { box-sizing: border-box; }
section { min-width: 0; background: #fff; color: #222; border: 1px solid #bcc5d2; border-radius: 4px; font: 13px/1.45 Arial, sans-serif; overflow-wrap: anywhere; }
h2 { background: #f4f6f9; border-bottom: 1px solid #cbd2dd; border-radius: 3px 3px 0 0; color: #35558c; font: 700 15px/1.3 Arial, sans-serif; margin: 0; padding: 6px 10px; }
h3 { font: 700 14px/1.35 Arial, sans-serif; color: #35558c; margin: 8px 0; }
p { margin: 5px 0; }
p[role=status]:empty { display: none; }
a { color: #174f9c; text-decoration: underline; }
button, input, select { max-width: 100%; border: 1px solid #9caec8; border-radius: 3px; padding: 3px 7px; background: #fff; color: #202937; font: inherit; }
button { background: #f1f5fb; color: #244f86; cursor: pointer; }
button:hover:not(:disabled) { background: #e1eaf8; }
button:disabled { opacity: .65; cursor: default; }
button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible, summary:focus-visible { outline: 2px solid #2e67b2; outline-offset: 2px; }
input { width: 145px; }
summary { color: #35558c; cursor: pointer; font-weight: 700; padding: 4px 0; }
small { font-size: 12px; }
.body { padding: 8px 10px; }
.controls, .row, .metrics { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.row { justify-content: space-between; }
.practice .controls + .controls { margin-top: 5px; }
.practice .problem { margin-top: 7px; border-top: 1px solid #e0e5ed; padding-top: 5px; }
.practice .problem[hidden] { display: none; }
.practice .problem a { font-weight: 700; }
.save-line { margin: 2px 6px; font-size: 12px; }
.muted { color: #535e6e; }
.error { color: #9e2927; }
.item { padding: 6px 0; border-bottom: 1px solid #e4e8ef; }
.item:last-child { border-bottom: 0; }
.item small { display: block; color: #535e6e; }
.metrics { align-items: stretch; }
.metric { background: #f3f6fb; padding: 5px 9px; border-radius: 3px; min-width: 75px; }
.metric strong { display: block; color: #244f86; font-size: 17px; }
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
.library { margin-top: 12px; }
.result { background: #f3f6fb; padding: 5px 7px; }
.countdown { font-weight: 700; color: #35558c; }
`;

export function surface(host) {
  const root = host.attachShadow({ mode: "open" });
  const stylesheet = new CSSStyleSheet();
  stylesheet.replaceSync(siteStyles);
  root.adoptedStyleSheets = [stylesheet];
  return root;
}
