/*
 * AMK SkillHub — 3D-сцены уроков веб-разработки: страница, разложенная на слои, дерево DOM, путь запроса.
 * Сцена описана данными в самом уроке (workshop3d.scene.web):
 *   nodes: [{ id, name, desc, at:[x,y,z], size:[w,h,d], c:'#hex', t:'подпись', s:'вторая строка', shape:'box'|'frame'|'sphere'|'cyl', exp:[x,y,z], spin }]
 *   links: [[idA, idB, '#цвет', flow]] — линии между узлами, flow — бегущие точки
 */
(function () {
  'use strict';
  if (!window.AMKMechReal || !window.AMKBenchKit) return;
  const { hidePost, std, mesh, tube, makeParts, makeFlow, baseCtl, procedural, decal } = window.AMKBenchKit;

  function label(n, k) {
    return (c, w, h) => {
      c.fillStyle = n.c || '#334155';
      c.fillRect(0, 0, w, h);
      const lum = parseInt((n.c || '#334155').slice(1, 3), 16) * 0.3 + parseInt((n.c || '#334155').slice(3, 5), 16) * 0.59 + parseInt((n.c || '#334155').slice(5, 7), 16) * 0.11;
      c.fillStyle = lum > 140 ? '#0b1220' : '#f8fafc';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const lines = [n.t].concat(n.s ? [n.s] : []);
      lines.forEach((s, i) => {
        let px = Math.min(h * (n.shape === 'frame' ? 0.84 : lines.length > 1 ? 0.4 : 0.56), 150) * (i ? 0.72 : 1);
        c.font = `700 ${px}px ui-monospace,Consolas,monospace`;
        const over = c.measureText(s).width / (w * 0.92);
        if (over > 1) { px /= over; c.font = `700 ${px}px ui-monospace,Consolas,monospace`; }
        const y = n.shape === 'frame' ? h / 2 : h * (lines.length > 1 ? (i ? 0.7 : 0.34) : 0.5);
        c.fillText(s, w / 2, y);
      });
      void k;
    };
  }

  // Цвета заданы как в CSS, поэтому их переводят в линейное пространство: иначе подписи блёкнут
  function sign(T, ...a) {
    const m = decal(T, ...a);
    m.material.map.encoding = T.sRGBEncoding;
    return m;
  }

  function mountWeb(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const web = api.web;
      const P = makeParts(api);
      const at = {};
      web.nodes.forEach((n) => {
        const g = P.g(n.id);
        const [w, h, d] = n.size;
        const col = parseInt((n.c || '#334155').slice(1), 16);
        const mat = std(T, col, 0.05, 0.7);
        mat.color.convertSRGBToLinear();
        g.position.set(n.at[0], n.at[1], n.at[2]);
        at[n.id] = n;
        if (n.shape === 'frame') {
          const b = n.th || 0.06;
          [[0, h / 2 - b / 2, w, b], [0, -h / 2 + b / 2, w, b], [-w / 2 + b / 2, 0, b, h - 2 * b], [w / 2 - b / 2, 0, b, h - 2 * b]]
            .forEach(([x, y, ww, hh]) => g.add(mesh(T, new T.BoxGeometry(ww, hh, d), mat, x, y, 0)));
          if (n.t) g.add(sign(T, Math.min(w * 0.5, b * 7), b * 0.86, 512, label(n), 0, h / 2 - b / 2, d / 2 + 0.003));
        } else {
          const geo = n.shape === 'sphere' ? new T.SphereGeometry(w / 2, 32, 24) : n.shape === 'cyl' ? new T.CylinderGeometry(w / 2, w / 2, h, 40) : new T.BoxGeometry(w, h, d);
          g.add(mesh(T, geo, mat, 0, 0, 0));
          if (n.t) {
            const lw = n.shape === 'sphere' ? w * 1.5 : w * 0.96;
            const lh = n.shape === 'sphere' ? 0.13 : h * (n.shape === 'cyl' ? 0.5 : 0.94);
            g.add(sign(T, lw, lh, 640, label(n), 0, n.shape === 'sphere' ? -w / 2 - 0.1 : 0, (n.shape === 'box' || !n.shape ? d / 2 : w / 2) + 0.004));
          }
        }
        P.def({ id: n.id, name: n.name, desc: n.desc, cat: web.cat || 'Веб', exp: n.exp || [0, 0, n.at[2] * 0.9] });
      });
      const nets = {};
      (web.links || []).forEach(([a, b, color, flow], i) => {
        const p = (id) => new T.Vector3(...at[id].at);
        const A = p(a);
        const B = p(b);
        const mid = A.clone().lerp(B, 0.5);
        mid.z -= 0.03;
        const c = parseInt((color || '#94a3b8').slice(1), 16);
        const r = tube(T, [A, mid, B], 0.012, std(T, c, 0.1, 0.5));
        root.add(r.mesh);
        if (flow) nets['n' + i] = { curve: r.curve, color: c, density: 5 };
      });
      P.register();
      const fl = Object.keys(nets).length ? makeFlow(T, root, nets) : null;
      const ctl = baseCtl('Процедурная схема урока', web.view || [[1.0, 1.4, 3.8], [0, 0.95, 0]]);
      const spin = web.nodes.filter((n) => n.spin).map((n) => root.getObjectByName(n.id).children[0]);
      ctl.update = (dt, k) => {
        spin.forEach((m) => { m.rotation.y += dt * 0.8; m.rotation.x += dt * 0.3; });
        if (fl) Object.keys(nets).forEach((key) => { if (fl.set) fl.set(key, k > 0 ? 1 : 0); });
        if (fl && fl.update) fl.update(dt);
      };
      return ctl;
    });
  }

  window.AMKMechReal.register('web', { custom: mountWeb, credit: 'Процедурная схема урока' });
})();
