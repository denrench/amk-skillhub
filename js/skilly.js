/* AMK SkillHub — талисман «Скилли» (js/skilly.js) (книжка-персонаж в полный рост).
   Развитие логотипа-книжки из js/theme.js: те же страницы, глаза и цвета,
   плюс руки, ноги, эмоции и предметы специальностей. Без зависимостей.

   Использование:
     <span id="m"></span>
     <script src="js/skilly.js"></script>
     <script>
       var skilly = AMKSkilly.mount(document.getElementById('m'), { mood: 'hello', size: 160, track: true });
       skilly.setMood('happy');           // hello | idle | think | happy | oops | loading | ai
       skilly.setProp('hvac');            // auto | electric | hvac | it | design | null
       skilly.say('Отличная работа!', 2500);
     </script>
*/
(function (global) {
  'use strict';

  var INK = '#1B2B4D', BLUE = '#2F6FDB', PAGE_L = '#FFFFFF', PAGE_R = '#EAF1FF', MOUTH = '#FF8A65';
  var MOODS = ['idle', 'hello', 'think', 'happy', 'oops', 'loading', 'ai'];

  // ---------- части тела (viewBox 0 0 120 140; книжка — в координатах логотипа ×3) ----------
  var ARMS = {
    idle:    ['M22.5 62Q14 72 16 84', 'M97.5 62Q106 72 104 84', [16, 86], [104, 86]],
    hello:   ['M22.5 62Q14 72 16 84', 'M97.5 62Q110 54 108 38', [16, 86], [108, 35]],
    think:   ['M22.5 62Q14 72 16 84', 'M97.5 62Q100 84 74 88', [16, 86], [71, 88]],
    happy:   ['M22.5 62Q10 52 12 36', 'M97.5 62Q110 52 108 36', [12, 33], [108, 33]],
    oops:    ['M22.5 62Q10 66 8 76', 'M97.5 62Q110 66 112 76', [8, 78], [112, 78]],
    loading: ['M22.5 62Q16 72 24 78', 'M97.5 62Q104 72 96 78', [25, 79], [95, 79]],
    ai:      ['M22.5 62Q14 72 16 84', 'M97.5 62Q108 56 106 44', [16, 86], [106, 41]]
  };

  function face(mood) {
    var eyes =
      '<g class="skl-eyes">'
      + '<circle cx="14" cy="20.5" r="3" fill="#fff" stroke="' + INK + '" stroke-width=".8"/>'
      + '<circle cx="26" cy="20.5" r="3" fill="#fff" stroke="' + INK + '" stroke-width=".8"/>'
      + '<circle class="skl-pupil" data-cx="14" cx="14" cy="20.5" r="1.6" fill="' + INK + '"/>'
      + '<circle class="skl-pupil" data-cx="26" cx="26" cy="20.5" r="1.6" fill="' + INK + '"/>'
      + '<circle cx="14.6" cy="19.8" r=".45" fill="#fff"/><circle cx="26.6" cy="19.8" r=".45" fill="#fff"/>'
      + '<rect class="skl-lid" x="10.8" y="17.4" width="6.4" height="6.2" rx="3" fill="' + PAGE_L + '"/>'
      + '<rect class="skl-lid" x="22.8" y="17.4" width="6.4" height="6.2" rx="3" fill="' + PAGE_R + '"/>'
      + '</g>';
    var cheeks = '<circle cx="10.2" cy="24.4" r="1.5" fill="#FF8A9B" opacity=".45"/><circle cx="29.8" cy="24.4" r="1.5" fill="#FF8A9B" opacity=".45"/>';
    var mouth = '<path d="M17.5 25.2q2.5 1.8 5 0" fill="none" stroke="' + MOUTH + '" stroke-width="1.4" stroke-linecap="round"/>';
    var extra = '';
    if (mood === 'happy') {
      eyes = '<path d="M11.8 21.5q2.2-3 4.4 0M23.8 21.5q2.2-3 4.4 0" fill="none" stroke="' + INK + '" stroke-width="1.6" stroke-linecap="round"/>';
      mouth = '<path d="M16.6 24.4q3.4 4 6.8 0z" fill="' + MOUTH + '" stroke="' + MOUTH + '" stroke-width=".8" stroke-linejoin="round"/>';
    } else if (mood === 'think') {
      eyes = eyes.replace(/class="skl-pupil" data-cx="(\d+)" cx="\d+" cy="20.5"/g, function (m, cx) { return 'class="skl-pupil" data-cx="' + cx + '" cx="' + (+cx + 1) + '" cy="19.3"'; });
      mouth = '<path d="M18 25.8q2 .2 4-.4" fill="none" stroke="' + MOUTH + '" stroke-width="1.4" stroke-linecap="round"/>';
      extra = '<path d="M11.2 16.4q2.6-1.4 5.2-.2M23.6 16.2q2.6-1.2 5.2.2" fill="none" stroke="' + INK + '" stroke-width=".8" stroke-linecap="round"/>';
    } else if (mood === 'oops') {
      mouth = '<path d="M17.3 26.8q2.7-2.2 5.4 0" fill="none" stroke="' + MOUTH + '" stroke-width="1.4" stroke-linecap="round"/>';
      extra = '<path d="M11 16.2l4.6 1.4M29 16.2l-4.6 1.4" fill="none" stroke="' + INK + '" stroke-width=".9" stroke-linecap="round"/>';
    } else if (mood === 'loading') {
      eyes = eyes.replace(/class="skl-pupil" data-cx="(\d+)" cx="\d+" cy="20.5"/g, 'class="skl-pupil" data-cx="$1" cx="$1" cy="21.7"');
      mouth = '<ellipse cx="20" cy="25.9" rx=".9" ry="1.1" fill="' + MOUTH + '"/>';
    } else if (mood === 'ai') {
      extra = '<g fill="none" stroke="' + INK + '" stroke-width=".7"><circle cx="14" cy="20.5" r="4.2"/><circle cx="26" cy="20.5" r="4.2"/><path d="M18.2 20.3q1.8-1 3.6 0M9.8 19.8L7.6 19M30.2 19.8l2.2-.8"/></g>';
      mouth = '<path d="M16.9 24.9q3.1 2.6 6.2 0" fill="none" stroke="' + MOUTH + '" stroke-width="1.4" stroke-linecap="round"/>';
    }
    return eyes + cheeks + mouth + extra;
  }

  function sparkle(x, y, r, fill, cls) {
    var k = r * 0.28;
    return '<path class="' + (cls || 'skl-spark') + '" d="M' + x + ' ' + (y - r) + 'Q' + (x + k) + ' ' + (y - k) + ' ' + (x + r) + ' ' + y + 'Q' + (x + k) + ' ' + (y + k) + ' ' + x + ' ' + (y + r) + 'Q' + (x - k) + ' ' + (y + k) + ' ' + (x - r) + ' ' + y + 'Q' + (x - k) + ' ' + (y - k) + ' ' + x + ' ' + (y - r) + 'z" fill="' + fill + '"/>';
  }

  var PROPS = {
    auto: { c: '#F97316', icon: '<path d="M-4.5 4.5L2 -2M2.2 -5.6a3.6 3.6 0 1 0 3.4 3.4l-2.2.6-1.8-1.8z" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' },
    electric: { c: '#EAB308', icon: '<path d="M1.5 -6.5L-4 1h4l-1.5 5.5L4.5 -1h-4z" fill="#fff"/>' },
    hvac: { c: '#06B6D4', icon: '<g stroke="#fff" stroke-width="1.6" stroke-linecap="round"><path d="M0 -6v12M-5.2 -3l10.4 6M-5.2 3l10.4 -6"/><path d="M-1.6 -4.6L0 -3l1.6-1.6M-1.6 4.6L0 3l1.6 1.6" fill="none"/></g>' },
    it: { c: '#3B82F6', icon: '<path d="M-2.5 -4L-6 0l3.5 4M2.5 -4L6 0l-3.5 4M1 -5l-2 10" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' },
    design: { c: '#D946EF', icon: '<path d="M4.5 -6L-1 1.5" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M-1.8 0.8c-2.6 0-3.6 2.2-3.4 5.2 2.4.2 5-1 5-3.4z" fill="#fff"/>' }
  };

  function svg(mood, opts) {
    opts = opts || {};
    if (mood === 'sad') mood = 'oops';
    if (MOODS.indexOf(mood) < 0) mood = 'idle';
    var a = ARMS[mood];
    var arm = function (d, hand, cls) {
      return '<g class="' + cls + '"><path d="' + d + '" fill="none" stroke="#fff" stroke-width="6.2" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/>'
        + '<circle cx="' + hand[0] + '" cy="' + hand[1] + '" r="4.3" fill="#fff" stroke="' + INK + '" stroke-width="1.6"/></g>';
    };
    var prop = '';
    if (opts.prop && PROPS[opts.prop] && (mood === 'idle' || mood === 'hello' || mood === 'think' || mood === 'ai')) {
      var p = PROPS[opts.prop];
      prop = '<g class="skl-prop" transform="translate(14 101)"><circle r="9.5" fill="' + p.c + '" stroke="#fff" stroke-width="1.6"/>' + p.icon + '</g>';
    }
    var deco = '';
    if (mood === 'happy') deco = sparkle(18, 20, 6, '#FBBF24') + sparkle(102, 18, 5, '#F472B6') + sparkle(110, 52, 3.5, '#60A5FA') + sparkle(8, 50, 3.5, '#A78BFA');
    if (mood === 'think') deco = '<g class="skl-bubble"><circle cx="86" cy="30" r="2.2" fill="#fff" opacity=".9"/><circle cx="92" cy="22" r="3.2" fill="#fff" opacity=".9"/>'
      + '<rect x="94" y="2" width="22" height="18" rx="9" fill="#fff"/><text x="105" y="16" text-anchor="middle" font-family="Montserrat,Inter,Arial,sans-serif" font-size="14" font-weight="800" fill="' + BLUE + '">?</text></g>';
    if (mood === 'oops') deco = '<path class="skl-drop" d="M93 30q-4 6 0 8.4q4-2.4 0-8.4z" fill="#7DD3FC" stroke="#38BDF8" stroke-width=".8"/>';
    if (mood === 'ai') deco = '<g class="skl-cap"><path d="M60 16L86 25 60 34 34 25z" fill="' + INK + '"/><path d="M47 29.5v6.5q13 5 26 0v-6.5L60 34z" fill="#24396A"/>'
      + '<path d="M83 26v12" stroke="#FBBF24" stroke-width="1.4"/><circle cx="83" cy="39.5" r="2.2" fill="#FBBF24"/></g>'
      + sparkle(104, 16, 5, '#A78BFA') + sparkle(14, 22, 4, '#60A5FA');
    if (mood === 'loading') deco = '<g class="skl-dots"><circle cx="48" cy="132" r="2.4" fill="' + BLUE + '"/><circle cx="60" cy="132" r="2.4" fill="' + BLUE + '"/><circle cx="72" cy="132" r="2.4" fill="' + BLUE + '"/></g>';

    var legs = mood === 'happy'
      ? '<path d="M52 90q-4 10-9 14M68 90q4 10 9 14" fill="none" stroke="#fff" stroke-width="6.2" stroke-linecap="round"/><path d="M52 90q-4 10-9 14M68 90q4 10 9 14" fill="none" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/><ellipse cx="41" cy="106" rx="7" ry="3.6" fill="' + BLUE + '" transform="rotate(-25 41 106)"/><ellipse cx="79" cy="106" rx="7" ry="3.6" fill="' + BLUE + '" transform="rotate(25 79 106)"/>'
      : '<path d="M52 90L50 110M68 90L70 110" fill="none" stroke="#fff" stroke-width="6.2" stroke-linecap="round"/><path d="M52 90L50 110M68 90L70 110" fill="none" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/><ellipse cx="47" cy="112" rx="7.4" ry="3.8" fill="' + BLUE + '"/><ellipse cx="73" cy="112" rx="7.4" ry="3.8" fill="' + BLUE + '"/>';

    var label = opts.label || 'Скилли — талисман AMK SkillHub';
    return '<svg class="skl skl--' + mood + (opts.bust ? ' skl--bust' : '') + '" viewBox="' + (opts.bust ? '6 12 108 100' : '0 0 120 140') + '" role="img" aria-label="' + label + '">'
      + '<ellipse class="skl-shadow" cx="60" cy="121" rx="26" ry="4" fill="#000" opacity=".18"/>'
      + '<g class="skl-body">'
      + '<g class="skl-legs">' + legs + '</g>'
      + arm(a[0], a[2], 'skl-arm skl-arm--l')
      + '<g class="skl-book" transform="translate(0 2) scale(3)">'
      + '<rect x="6" y="13" width="28" height="18.6" rx="3" fill="' + BLUE + '"/>'
      + '<path d="M7.5 12.5c4.6-1.6 9-1.1 12.5 1.9v15.2c-3.5-2.8-7.9-3.3-12.5-1.8z" fill="' + PAGE_L + '"/>'
      + '<path class="skl-page" d="M32.5 12.5c-4.6-1.6-9-1.1-12.5 1.9v15.2c3.5-2.8 7.9-3.3 12.5-1.8z" fill="' + PAGE_R + '"/>'
      + '<path d="M20 14.4v15.2" stroke="#C9D8F5" stroke-width=".45"/>'
      + face(mood)
      + '</g>'
      + arm(a[1], a[3], 'skl-arm skl-arm--r')
      + prop
      + '</g>'
      + deco
      + '</svg>';
  }

  var CSS = ''
    + '.skl-wrap{position:relative;display:inline-block;line-height:0}'
    + '.skl{display:block;width:100%;height:auto;overflow:visible}.skl--bust{overflow:hidden}.skl--bust .skl-shadow,.skl--bust .skl-legs,.skl--bust .skl-dots{display:none}'
    + '.skl *{transform-box:view-box}'
    + '.skl-body{animation:sklBob 3.2s ease-in-out infinite}'
    + '.skl-lid{transform-box:fill-box;transform-origin:center;transform:scaleY(0);animation:sklBlink 4.6s infinite}'
    + '.skl--hello .skl-arm--r{transform-origin:97.5px 62px;animation:sklWave 1.1s ease-in-out infinite}'
    + '.skl--happy .skl-body{animation:sklJump .9s cubic-bezier(.3,1.4,.5,1) infinite}'
    + '.skl--happy .skl-shadow{transform-origin:60px 121px;animation:sklShadow .9s cubic-bezier(.3,1.4,.5,1) infinite}'
    + '.skl--happy .skl-spark{transform-box:fill-box;transform-origin:center;animation:sklTwinkle 1.2s ease-in-out infinite}'
    + '.skl--happy .skl-spark:nth-of-type(2n){animation-delay:.4s}'
    + '.skl--think .skl-bubble{animation:sklFloat 2.4s ease-in-out infinite}'
    + '.skl--oops .skl-body{transform-origin:60px 120px;animation:sklShake .45s ease-in-out 2}'
    + '.skl--oops .skl-drop{animation:sklDrop 1.6s ease-in infinite}'
    + '.skl--loading .skl-book .skl-page{transform-box:fill-box;transform-origin:0% 50%;animation:sklFlip 1s ease-in-out infinite}'
    + '.skl--loading .skl-dots circle{animation:sklDot 1s ease-in-out infinite}'
    + '.skl--loading .skl-dots circle:nth-child(2){animation-delay:.15s}.skl--loading .skl-dots circle:nth-child(3){animation-delay:.3s}'
    + '.skl--ai .skl-spark{transform-box:fill-box;transform-origin:center;animation:sklTwinkle 1.6s ease-in-out infinite}'
    + '.skl--ai .skl-arm--r{transform-origin:97.5px 62px;animation:sklPoint 1.8s ease-in-out infinite}'
    + '.skl-say{position:absolute;left:50%;bottom:100%;transform:translate(-50%,-6px) scale(.9);opacity:0;pointer-events:none;'
    + 'background:#fff;color:#1B2B4D;font:600 0.875rem/1.35 Inter,system-ui,sans-serif;padding:8px 12px;border-radius:14px;white-space:nowrap;'
    + 'box-shadow:0 8px 24px rgba(0,0,0,.25);transition:opacity .2s,transform .25s cubic-bezier(.3,1.5,.5,1)}'
    + '.skl-say:after{content:"";position:absolute;left:50%;top:100%;margin-left:-7px;border:7px solid transparent;border-top-color:#fff}'
    + '.skl-say.is-on{opacity:1;transform:translate(-50%,-10px) scale(1)}'
    + '@keyframes sklBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}'
    + '@keyframes sklBlink{0%,93%,100%{transform:scaleY(0)}96%{transform:scaleY(1)}}'
    + '@keyframes sklWave{0%,100%{transform:rotate(0)}50%{transform:rotate(-16deg)}}'
    + '@keyframes sklPoint{0%,100%{transform:rotate(0)}50%{transform:rotate(-6deg)}}'
    + '@keyframes sklJump{0%,100%{transform:translateY(0)}45%{transform:translateY(-10px)}}'
    + '@keyframes sklShadow{0%,100%{transform:scale(1);opacity:.18}45%{transform:scale(.75);opacity:.1}}'
    + '@keyframes sklTwinkle{0%,100%{transform:scale(1) rotate(0);opacity:1}50%{transform:scale(.55) rotate(45deg);opacity:.6}}'
    + '@keyframes sklFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}'
    + '@keyframes sklShake{0%,100%{transform:rotate(0)}25%{transform:rotate(-4deg)}75%{transform:rotate(4deg)}}'
    + '@keyframes sklDrop{0%{transform:translateY(0);opacity:1}80%{transform:translateY(8px);opacity:0}100%{opacity:0}}'
    + '@keyframes sklFlip{0%,100%{transform:scaleX(1)}50%{transform:scaleX(-.15)}}'
    + '@keyframes sklDot{0%,100%{transform:translateY(0);opacity:.4}50%{transform:translateY(-4px);opacity:1}}'
    + '@media (prefers-reduced-motion:reduce){.skl *,.skl-body{animation:none!important}}';

  function injectCSS() {
    if (document.getElementById('skl-css')) return;
    var s = document.createElement('style');
    s.id = 'skl-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ---------- глаза следят за курсором (как у логотипа) ----------
  var tracked = [], target = null, raf = 0;
  function updatePupils() {
    raf = 0;
    tracked = tracked.filter(function (c) { return c.el.isConnected; });
    tracked.forEach(function (c) {
      if (c.mood === 'happy' || c.mood === 'think' || c.mood === 'loading') return;
      var svgEl = c.el.querySelector('svg.skl');
      if (!svgEl) return;
      var box = svgEl.getBoundingClientRect();
      if (!box.width) return;
      var k = box.width / (svgEl.classList.contains('skl--bust') ? 108 : 120), ox = svgEl.classList.contains('skl--bust') ? 6 : 0, oy = svgEl.classList.contains('skl--bust') ? 12 : 0;
      Array.prototype.forEach.call(svgEl.querySelectorAll('.skl-pupil'), function (p) {
        var cx = +p.getAttribute('data-cx'), dx = 0, dy = 0;
        if (target) {
          var ex = box.left + (cx * 3 - ox) * k, ey = box.top + (20.5 * 3 + 2 - oy) * k;
          var vx = target.x - ex, vy = target.y - ey, d = Math.sqrt(vx * vx + vy * vy) || 1, m = Math.min(1.3, d / 60);
          dx = vx / d * m; dy = vy / d * m;
        }
        p.setAttribute('cx', (cx + dx).toFixed(2));
        p.setAttribute('cy', (20.5 + dy).toFixed(2));
      });
    });
  }
  function onMove(e) { target = { x: e.clientX, y: e.clientY }; if (!raf) raf = requestAnimationFrame(updatePupils); }
  var listening = false;

  function mount(el, opts) {
    opts = opts || {};
    injectCSS();
    var state = { mood: opts.mood || 'idle', prop: opts.prop || null };
    el.classList.add('skl-wrap');
    if (opts.size) el.style.width = opts.size + 'px';
    var bubble = document.createElement('span');
    bubble.className = 'skl-say';
    bubble.setAttribute('role', 'status');
    var sayTimer = 0;

    function render() {
      el.innerHTML = svg(state.mood, { prop: state.prop, label: opts.label, bust: opts.bust });
      el.appendChild(bubble);
      var delay = (Math.random() * 4).toFixed(2) + 's';
      Array.prototype.forEach.call(el.querySelectorAll('.skl-lid'), function (l) { l.style.animationDelay = delay; });
      if (!raf) raf = requestAnimationFrame(updatePupils);
    }
    var ctl = {
      el: el,
      get mood() { return state.mood; },
      setMood: function (m) { m = m === 'sad' ? 'oops' : (m || 'idle'); state.mood = m; ctrl.mood = m; render(); return ctl; },
      setProp: function (p) { state.prop = p; render(); return ctl; },
      say: function (text, ms) {
        bubble.textContent = text;
        bubble.classList.add('is-on');
        clearTimeout(sayTimer);
        if (ms !== 0) sayTimer = setTimeout(function () { bubble.classList.remove('is-on'); }, ms || 2600);
        return ctl;
      },
      hush: function () { bubble.classList.remove('is-on'); return ctl; }
    };
    var ctrl = { el: el, mood: state.mood };
    render();
    if (opts.track !== false) {
      tracked.push(ctrl);
      if (!listening) { listening = true; window.addEventListener('pointermove', onMove, { passive: true }); }
    }
    return ctl;
  }

  global.AMKSkilly = { svg: svg, mount: mount, moods: MOODS.slice(), props: Object.keys(PROPS) };
})(window);
