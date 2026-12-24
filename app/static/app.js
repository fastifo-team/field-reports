// The application of the technician. It never waits for the network: it reads and writes on the phone,
// and the queue sends the finished reports when it can.
var store = openStore('field-reports', function () {
  var place = document.getElementById('storage');
  place.textContent = t('storage');
  place.hidden = false;
});
var queue = createQueue(store, send, refresh);
var day = null; // {day, technician, visits, alone}
var asked = false; // the office has been asked for the visits at least once
var visits = []; // those of the day, after those of earlier days that have not left this phone
var reports = {}; // by visit
var cut = false; // the demonstration can pretend that there is no network
var reachable = navigator.onLine !== false; // the last exchange with the office succeeded

// ---------------------------------------------------------------- exchanges with the office

// Every exchange goes through here: only trying says if the network really works.
function reach(exchange) {
  // Without a server, the browser alone can say if there would have been a network.
  var none = cut || (day && day.alone && navigator.onLine === false);
  return (none ? Promise.reject(new Error('No network')) : exchange()).then(function (answer) {
    setReachable(true);
    return answer;
  }, function (error) {
    setReachable(Boolean(error.status));
    throw error;
  });
}

function setReachable(now) {
  if (now === reachable) return;
  reachable = now;
  refresh();
}

function send(address, content) {
  return reach(function () { return day && day.alone ? sendToBrowser(address, content) : sendToServer(address, content); });
}

// Published as plain files, the demonstration has no server: the reports go to the office page of the same browser.
function sendToBrowser(address, content) {
  var parts = address.split('/');
  return store.put('office', parts[1] === 'photos' ? {id: parts[2], file: content} :
    {id: parts[2], receivedAt: new Date().toISOString(), report: JSON.parse(content)});
}

function fetchDay() {
  return reach(function () {
    return ask('api/day').then(function (answer) { return answer.json(); }, function (error) {
      if (error.status !== 404) throw error;
      return fetch('demo.json').then(function (file) { return file.json(); }).then(planToday);
    });
  });
}

// Without a server, the invented company has the same four visits every day.
function planToday(content) {
  content.alone = true;
  content.day = today();
  content.visits.forEach(function (visit) {
    visit.day = content.day;
    visit.id = content.day + '-' + visit.id;
  });
  return content;
}

// Ask the office for the visits of the day, then send what waits. Without an answer, the last known visits stay.
function wake() {
  return fetchDay().then(function (content) {
    day = content;
    day.id = 'last';
    return store.put('days', day);
  }).catch(function () {}).then(function () {
    asked = true;
    return refresh();
  }).then(leave);
}

function leave() {
  if (!day) return;
  if (!day.alone && 'serviceWorker' in navigator) {
    // Android can also send them later, once the application is closed.
    navigator.serviceWorker.ready.then(function (worker) {
      if (worker.sync) worker.sync.register('reports').catch(function () {});
    });
  }
  return queue.flush();
}

function loadReports() {
  return store.all('reports').then(function (rows) {
    var planned = day ? day.visits : [];
    reports = {};
    rows.forEach(function (report) { reports[report.visit] = report; });
    visits = rows.filter(function (report) {
      return report.state !== 'sent' && !planned.some(function (visit) { return visit.id === report.visit; });
    }).map(function (report) { return report.asked; }).concat(planned);
  });
}

// Something has changed: show it, but never touch a form that is being filled in.
function refresh() {
  return loadReports().then(function () {
    var report = reports[current()];
    document.getElementById('network').hidden = reachable;
    if (!report || report.state !== 'draft') return render();
  });
}

function save(report) {
  return store.put('reports', report);
}

// ---------------------------------------------------------------- screens

function current() {
  return decodeURIComponent(location.hash.slice(1));
}

function render() {
  var visit = visits.filter(function (one) { return one.id === current(); })[0];
  var report = visit && reports[visit.id];
  document.getElementById('network').hidden = reachable;
  if (!visit) return listScreen();
  if (!report) return beforeScreen(visit);
  return report.state === 'draft' ? visitScreen(visit, report) : doneScreen(visit, report);
}

function listScreen() {
  if (!day) return show(h('p', {'class': 'message'}, t(asked ? 'day.none' : 'loading')));
  var waiting = visits.filter(function (visit) { return reports[visit.id] && reports[visit.id].state === 'waiting'; }).length;
  show([
    h('h1', null, dayName(day.day)),
    day.day === today() ? h('p', {'class': 'soft'}, day.technician + ', ' + count('today', day.visits.length)) :
      h('p', {'class': 'message'}, t('day.old')),
    waiting > 0 && !reachable && h('p', {'class': 'message', role: 'status'}, count('kept', waiting)),
    h('ol', {'class': 'visits'}, visits.map(function (visit) {
      var report = reports[visit.id];
      return h('li', null, h('a', {href: '#' + visit.id},
        h('time', null, visit.time),
        h('span', null, h('strong', null, say(visit.customer)), h('span', null, say(visit.job)),
          h('small', null, visit.day === day.day ? visit.address : dayName(visit.day)), report && stateOf(report))));
    })),
    h('div', {'class': 'try'},
      h('p', null, t('try')),
      h('button', {'class': 'plain', type: 'button', click: switchNetwork}, t(cut ? 'try.back' : 'try.cut')),
      !FRAMED && h('a', {'class': 'quiet', href: 'office.html'}, t('see.office')),
      day.alone && h('small', null, t('foot.alone')))
  ]);
}

function stateOf(report) {
  var state = report.state === 'waiting' && reachable ? 'leaving' : report.state;
  var icons = {draft: 'pen', waiting: 'cloud', leaving: 'cloud', sent: 'check', refused: 'cross'};
  return h('span', {'class': 'state ' + state}, icon(icons[state]), t('state.' + state, {time: report.sentAt && hour(report.sentAt)}));
}

function switchNetwork() {
  cut = !cut;
  reachable = !cut;
  render();
  return wake();
}

function heading(visit) {
  return [
    h('header', null, h('p', {'class': 'number'}, 'Nº ' + visit.number), h('p', null, visit.time)),
    h('h1', {'class': 'name'}, say(visit.customer)),
    h('p', {'class': 'soft'}, visit.address),
    h('div', {'class': 'actions'},
      h('a', {'class': 'plain', href: 'tel:' + visit.phone.replace(/\s/g, '')}, icon('phone'), t('call')),
      h('a', {'class': 'plain', href: 'https://www.openstreetmap.org/search?query=' + encodeURIComponent(visit.address),
        target: '_blank', rel: 'noopener'}, icon('pin'), t('map'))),
    h('p', {'class': 'job'}, say(visit.job)),
    visit.hint && h('p', {'class': 'soft'}, say(visit.hint))
  ];
}

function back() {
  return h('a', {'class': 'back', href: '#'}, icon('back'), t('back'));
}

function beforeScreen(visit) {
  show([back(), h('div', {'class': 'voucher'}, heading(visit),
    h('button', {'class': 'button big', type: 'button', click: function () { startVisit(visit); }}, t('start')))]);
}

function startVisit(visit) {
  var report = {
    id: newId(), visit: visit.id, asked: visit, state: 'draft', startedAt: new Date().toISOString(), endedAt: '',
    steps: [], parts: {}, photos: [], sentPhotos: [], note: '', signer: '', absent: false, strokes: []
  };
  visit.parts.forEach(function (part) { report.parts[part.id] = part.planned; });
  reports[visit.id] = report;
  save(report);
  // Browsers may empty the storage of pages they find unimportant: ask this one to keep it.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  render();
}

function visitScreen(visit, report) {
  var warning = h('p', {'class': 'problem', role: 'alert'});
  show([back(), h('div', {'class': 'voucher'},
    heading(visit),
    h('p', {'class': 'written hours'}, t('started', {time: hour(report.startedAt)})),
    h('section', null, h('h2', null, t('steps')), h('ul', {'class': 'steps'}, visit.steps.map(function (step) {
      return h('li', null, h('label', null,
        h('input', {type: 'checkbox', checked: report.steps.indexOf(step.id) >= 0, change: function (event) {
          report.steps = report.steps.filter(function (id) { return id !== step.id; });
          if (event.target.checked) report.steps.push(step.id);
          save(report);
        }}),
        h('span', {'class': 'box'}, icon('check')), h('span', null, say(step.text))));
    }))),
    h('section', null, h('h2', null, t('parts')), h('ul', {'class': 'parts'}, visit.parts.map(function (part) {
      return partRow(part, report);
    }))),
    photoSection(report),
    h('section', null, h('label', {'for': 'note'}, t('note')),
      h('textarea', {id: 'note', 'class': 'written', rows: 4, maxlength: 4000, input: function (event) {
        report.note = event.target.value;
        save(report);
      }}, report.note)),
    signatureSection(report),
    warning,
    h('button', {'class': 'button big', type: 'button', click: function () { finish(visit, report, warning); }}, t('finish'))
  )]);
}

function partRow(part, report) {
  var number = h('b', {'class': 'written', 'aria-live': 'polite'}, report.parts[part.id]);

  function change(by) {
    return function () {
      report.parts[part.id] = Math.max(0, Math.min(999, report.parts[part.id] + by));
      number.textContent = report.parts[part.id];
      save(report);
    };
  }

  return h('li', null, h('span', null, say(part.text), h('small', null, count('planned', part.planned))), h('span', {'class': 'quantity'},
    h('button', {type: 'button', 'aria-label': t('less', {name: say(part.text)}), click: change(-1)}, icon('minus')), number,
    h('button', {type: 'button', 'aria-label': t('more', {name: say(part.text)}), click: change(1)}, icon('plus'))));
}

var addresses = {}; // of the photos already shown

function addressOf(photo) {
  addresses[photo.id] = addresses[photo.id] || URL.createObjectURL(photo.file);
  return addresses[photo.id];
}

function photoSection(report) {
  var row = h('div', {'class': 'photos'});
  var warning = h('p', {'class': 'problem', role: 'alert'});

  function add(photo) {
    var card = h('div', null, h('img', {src: addressOf(photo), alt: t('photo.number', {n: row.children.length + 1})}),
      h('button', {type: 'button', 'aria-label': t('photo.remove'), click: function () {
        report.photos = report.photos.filter(function (id) { return id !== photo.id; });
        save(report);
        store.remove('photos', photo.id);
        card.remove();
      }}, icon('cross')));
    row.append(card);
  }

  function take(event) {
    warning.textContent = '';
    Array.from(event.target.files).forEach(function (file) {
      lighten(file).then(function (light) {
        var photo = {id: newId(), file: light};
        return store.put('photos', photo).then(function () {
          report.photos.push(photo.id);
          add(photo);
          return save(report);
        });
      }, function () { warning.textContent = t('photo.failed'); });
    });
    event.target.value = '';
  }

  Promise.all(report.photos.map(function (id) { return store.get('photos', id); })).then(function (photos) {
    photos.filter(Boolean).forEach(add);
  });
  return h('section', null, h('h2', null, t('photos')), row, warning, h('label', {'class': 'plain'}, icon('camera'), t('photo.add'),
    h('input', {type: 'file', accept: 'image/*', capture: 'environment', multiple: true, change: take})));
}

// 1600 pixels are enough to see a damaged hinge, and much lighter to send. The place where it was taken is lost too.
function lighten(file) {
  return new Promise(function (resolve, reject) {
    var image = new Image();
    image.onload = function () {
      var ratio = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
      var canvas = document.createElement('canvas');
      canvas.width = Math.round(image.naturalWidth * ratio);
      canvas.height = Math.round(image.naturalHeight * ratio);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(image.src);
      canvas.toBlob(function (light) { if (light) resolve(light); else reject(new Error('Photo too large')); }, 'image/jpeg', 0.82);
    };
    image.onerror = reject;
    image.src = URL.createObjectURL(file);
  });
}

function signatureSection(report) {
  var place = h('div', {'class': 'signature'});

  function draw() {
    place.textContent = '';
    place.append(signaturePad(report.strokes, function () { save(report); }));
  }

  draw();
  return h('section', null, h('h2', null, t('signature')),
    h('label', {'for': 'signer'}, t('signer')),
    h('input', {id: 'signer', 'class': 'written', value: report.signer, maxlength: 120, autocomplete: 'off', input: function (event) {
      report.signer = event.target.value;
      save(report);
    }}),
    h('div', {'class': 'under'}, h('span', null, t('sign.here')), h('button', {'class': 'quiet', type: 'button', click: function () {
      report.strokes = [];
      save(report);
      draw();
    }}, t('clear'))),
    place,
    h('label', {'class': 'tick'}, h('input', {type: 'checkbox', checked: report.absent, change: function (event) {
      report.absent = event.target.checked;
      save(report);
    }}), t('absent')));
}

function missing(visit, report) {
  if (report.steps.length < visit.steps.length && !report.note.trim()) return 'missing.steps';
  if (report.absent) return '';
  if (!report.strokes.length) return 'missing.sign';
  return report.signer.trim() ? '' : 'missing.signer';
}

function finish(visit, report, warning) {
  var lack = missing(visit, report);
  warning.textContent = lack ? t(lack) : '';
  if (lack) return;
  report.state = 'waiting';
  report.endedAt = new Date().toISOString();
  return save(report).then(function () {
    location.hash = '';
    return leave();
  });
}

function doneScreen(visit, report) {
  return Promise.all(report.photos.map(function (id) { return store.get('photos', id); })).then(function (photos) {
    if (current() !== visit.id) return;
    show([
      back(),
      h('p', {'class': 'where'}, stateOf(report)),
      report.state === 'refused' && h('p', {'class': 'message'}, t(report.reason === 404 ? 'refused.visit' : 'refused.content')),
      report.state === 'refused' && h('button', {'class': 'plain', type: 'button', click: function () {
        report.state = 'draft';
        save(report);
        render();
      }}, t('correct')),
      h('div', {'class': report.state === 'sent' ? 'gone' : ''}, voucher(visit, report, photos.filter(Boolean).map(addressOf)))
    ]);
  });
}

// ---------------------------------------------------------------- start

dress(t('app'));
document.getElementById('network').append(icon('cloud'), t('offline'));
// Where the browser refuses, the application works all the same, but it only opens with a network.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});

// What the phone knows is shown at once. The office is asked afterwards.
store.get('days', 'last').then(function (kept) {
  day = kept || null;
  return loadReports();
}).then(render).then(function () {
  window.addEventListener('hashchange', function () {
    render();
    window.scrollTo(0, 0);
    document.getElementById('screen').focus();
  });
  window.addEventListener('online', wake);
  window.addEventListener('offline', wake);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) wake(); });
  setInterval(function () { return reachable ? leave() : wake(); }, 30000);
  return wake();
}).then(function () { return queue.tidy(Date.now()); });
