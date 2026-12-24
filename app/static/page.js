// Small tools to build a page. Texts are always added as texts, never as HTML.
function h(name, attributes) {
  return fill(document.createElement(name), attributes, Array.prototype.slice.call(arguments, 2));
}

function svg(name, attributes) {
  return fill(document.createElementNS('http://www.w3.org/2000/svg', name), attributes, Array.prototype.slice.call(arguments, 2));
}

function fill(node, attributes, children) {
  Object.keys(attributes || {}).forEach(function (key) {
    var value = attributes[key];
    if (typeof value === 'function') node.addEventListener(key, value);
    else if (value === true) node.setAttribute(key, '');
    else if (value !== false && value !== undefined) node.setAttribute(key, value);
  });
  children.forEach(function add(child) {
    if (Array.isArray(child)) child.forEach(add);
    else if (child !== null && child !== undefined && child !== false && child !== '') node.append(child);
  });
  return node;
}

var ICONS = {
  back: 'M15 5l-7 7 7 7',
  phone: 'M6 4h4l1.500 4.500L9 10a11 11 0 005 5l1.500-2.500L20 14v4a2 2 0 01-2 2A14 14 0 014 6a2 2 0 012-2z',
  pin: 'M12 21s-7-6.200-7-11a7 7 0 0114 0c0 4.800-7 11-7 11zM12 12.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z',
  camera: 'M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 16.500a3.500 3.500 0 100-7 3.500 3.500 0 000 7z',
  minus: 'M5 12h14',
  plus: 'M12 5v14M5 12h14',
  cross: 'M7 7l10 10M17 7L7 17',
  check: 'M4.500 13.500c2 1 3.300 2.700 4.500 5C11.500 12.500 15 8 20.500 4',
  pen: 'M5 19l1-4L16.500 4.500l3 3L9 18zM14 7l3 3',
  printer: 'M7 8V4h10v4M7 17H4V8h16v9h-3M7 14h10v6H7z',
  cloud: 'M4 4l16 16M9 18h8.500M19.500 16.500A4 4 0 0016 11h-.5a5.500 5.500 0 00-6-4.300M6.500 9.500A4.500 4.500 0 007 18'
};

function icon(name) {
  return svg('svg', {'class': 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true'}, svg('path', {d: ICONS[name]}));
}

function show(nodes) {
  var place = document.getElementById('screen');
  place.textContent = '';
  fill(place, null, [nodes]);
}

var FRAMED = window.parent !== window; // both sides at once, in demo.html

// What the pages have in common: their name, the languages, the last line.
function dress(name) {
  document.documentElement.lang = LANGUAGE;
  document.title = name + ' · Orvane';
  document.getElementById('app').textContent = name;
  document.getElementById('foot').textContent = t('foot');
  if (FRAMED) return document.body.classList.add('framed');
  document.querySelector('.langs').append.apply(document.querySelector('.langs'), ['en', 'fr'].map(function (code) {
    return h('a', {href: '?lang=' + code, lang: code, 'aria-current': code === LANGUAGE ? 'true' : undefined}, code.toUpperCase());
  }));
}

// ---------------------------------------------------------------- signature

// It is kept as the path of the finger: a few hundred numbers, light to send, sharp at any size.
var PAD_WIDTH = 600;
var PAD_HEIGHT = 220;

function pathOf(points) { // [x, y, x, y…]
  var path = 'M' + points[0] + ' ' + points[1];
  for (var i = 2; i < points.length - 2; i += 2) {
    path += 'Q' + points[i] + ' ' + points[i + 1] + ' ' + (points[i] + points[i + 2]) / 2 + ' ' + (points[i + 1] + points[i + 3]) / 2;
  }
  return points.length > 2 ? path + 'L' + points[points.length - 2] + ' ' + points[points.length - 1] : path + 'h1';
}

function drawing(strokes) {
  return svg('svg', {'class': 'drawing', viewBox: '0 0 ' + PAD_WIDTH + ' ' + PAD_HEIGHT, role: 'img', 'aria-label': t('signature')},
    strokes.map(function (points) { return svg('path', {d: pathOf(points)}); }));
}

function signaturePad(strokes, changed) {
  var pad = drawing(strokes);
  var points = null;
  var line = null;

  function at(event) {
    var box = pad.getBoundingClientRect();
    return [
      Math.round((event.clientX - box.left) * PAD_WIDTH / box.width),
      Math.round((event.clientY - box.top) * PAD_HEIGHT / box.height)
    ];
  }

  function stop() {
    if (points) changed();
    points = null;
  }

  return fill(pad, {
    pointerdown: function (event) {
      event.preventDefault();
      pad.setPointerCapture(event.pointerId);
      points = at(event);
      strokes.push(points);
      line = svg('path', {d: pathOf(points)});
      pad.append(line);
    },
    pointermove: function (event) {
      if (!points) return;
      var next = at(event);
      if (Math.abs(next[0] - points[points.length - 2]) + Math.abs(next[1] - points[points.length - 1]) < 3) return;
      points.push(next[0], next[1]);
      line.setAttribute('d', pathOf(points));
    },
    pointerup: stop,
    pointercancel: stop
  }, []);
}

// ---------------------------------------------------------------- the finished voucher

// The same on the phone and at the office. `photos` are the addresses of the pictures.
function voucher(visit, report, photos) {
  var used = visit.parts.filter(function (part) { return report.parts[part.id] > 0; });
  return h('article', {'class': 'voucher'},
    h('header', null, h('p', {'class': 'number'}, 'Nº ' + visit.number), h('p', null, dayName(visit.day))),
    h('h2', {'class': 'name'}, say(visit.customer)),
    h('p', {'class': 'soft'}, visit.address),
    h('p', {'class': 'job'}, say(visit.job)),
    h('p', {'class': 'written hours'}, t('ended', {
      from: hour(report.startedAt), to: hour(report.endedAt), lasted: lasted(report.startedAt, report.endedAt)
    })),
    h('section', null, h('h3', null, t('steps')), h('ul', {'class': 'steps'}, visit.steps.map(function (step) {
      var done = report.steps.indexOf(step.id) >= 0;
      return h('li', {'class': done ? 'done' : 'undone'}, h('span', {'class': 'box'}, done && icon('check')),
        h('span', null, say(step.text), !done && h('em', null, t('not.done'))));
    }))),
    h('section', null, h('h3', null, t('parts')), used.length ? h('ul', {'class': 'used'}, used.map(function (part) {
      return h('li', null, h('span', null, say(part.text)), h('b', {'class': 'written'}, report.parts[part.id]));
    })) : h('p', {'class': 'soft'}, t('nothing'))),
    report.note && h('section', null, h('h3', null, t('note')), h('p', {'class': 'written note'}, report.note)),
    photos.length > 0 && h('section', null, h('h3', null, t('photos')), h('div', {'class': 'photos'}, photos.map(function (address, i) {
      return h('a', {href: address, target: '_blank'}, h('img', {src: address, alt: t('photo.number', {n: i + 1})}));
    }))),
    h('section', null, h('h3', null, t('signature')), report.absent ? h('p', {'class': 'written'}, t('unsigned')) :
      [drawing(report.strokes), h('p', null, t('signed', {name: report.signer}))])
  );
}
