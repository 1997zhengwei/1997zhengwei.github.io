// dev helper: save what's on screen (3D canvas + HUD) to tools/shots/<name>.jpg
// in ?dev: await import('/tools/shot.js'); await SHOT('name')
const PROPS = ['display', 'position', 'left', 'top', 'right', 'bottom', 'width', 'height', 'transform', 'transform-origin', 'opacity', 'color', 'background', 'background-color', 'background-image', 'border', 'border-radius', 'box-shadow', 'font', 'font-size', 'font-weight', 'font-family', 'line-height', 'padding', 'margin', 'gap', 'flex-direction', 'flex-wrap', 'align-items', 'justify-content', 'justify-items', 'align-content', 'grid-template-columns', 'grid-auto-flow', 'place-items', 'white-space', '-webkit-text-stroke', 'paint-order', 'text-align', 'clip-path', 'overflow', 'filter', 'letter-spacing', 'text-shadow', 'z-index', 'inset', 'visibility', 'stroke', 'fill', 'aspect-ratio', 'max-width', 'object-fit', 'margin-top', 'margin-left'];
function inline(src, dst) {
  if (src.nodeType !== 1) return;
  const cs = getComputedStyle(src);
  let st = '';
  for (const p of PROPS) st += `${p}:${cs.getPropertyValue(p)};`;
  st += 'animation:none;transition:none;';
  dst.setAttribute('style', st);
  if (src.tagName === 'CANVAS') return;
  for (let i = 0; i < src.childNodes.length; i++) inline(src.childNodes[i], dst.childNodes[i]);
}
window.SHOT = async (name, q = 0.86, keepFlash = false) => {
  if (!keepFlash) document.getElementById('flash').classList.remove('on');
  for (const a of document.getAnimations()) {
    try {
      a.finish();
    } catch {
      a.pause();
    }
  }
  const game = document.getElementById('game');
  const W = game.clientWidth,
    H = game.clientHeight;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  __pp.view.render();
  g.drawImage(document.getElementById('world'), 0, 0, W, H);
  // HUD layers: clone, inline styles, replace canvases with images
  const clone = game.cloneNode(true);
  inline(game, clone);
  clone.querySelector('#world').remove();
  const mm = document.getElementById('minimap');
  const mmClone = clone.querySelector('#minimap');
  if (mmClone) {
    const img = document.createElement('img');
    img.src = mm.toDataURL();
    img.setAttribute('style', mmClone.getAttribute('style'));
    mmClone.replaceWith(img);
  }
  clone.style.background = 'transparent';
  const xml = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
  const img = new Image();
  await new Promise((r, j) => {
    img.onload = r;
    img.onerror = j;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  g.drawImage(img, 0, 0);
  const url = c.toDataURL('image/jpeg', q);
  const res = await fetch('/__shot?name=' + encodeURIComponent(name), { method: 'POST', body: url });
  return res.status + ' ' + Math.round(url.length / 1024) + 'KB';
};
'ok';
