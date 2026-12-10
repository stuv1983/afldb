const css = (url) => {
  const fam = decodeURIComponent((/family=([^:&]+)/.exec(url) || [])[1] || 'X').replace(/\+/g, ' ');
  return `/* latin */\n@font-face {\n  font-family: '${fam}';\n  font-style: normal;\n  font-weight: 400;\n  font-display: swap;\n  src: url(https://fonts.gstatic.com/l/font?kit=AFLDBi391rehearsal&skey=0&v=1) format('woff2');\n  unicode-range: U+0000-00FF;\n}\n`;
};
module.exports = new Proxy({}, { get: (_t, k) => (typeof k === 'string' ? css(k) : undefined) });
