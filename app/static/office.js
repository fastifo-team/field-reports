// The office: the reports of the day, as they arrive.
var store = openStore('field-reports', function () {});
var alone = false; // no server: the reports are read in this same browser
var shown = ''; // what is on the screen
var pictures = {}; // addresses of the photos kept by the browser

function fetchOffice() {
  if (alone) return readBrowser();
  return ask('api/office').then(function (answer) { return answer.json(); }, function (error) {
    if (error.status !== 404) throw error;
    alone = true;
    return readBrowser();
  });
}

function readBrowser() {
  return Promise.all([store.get('days', 'last'), store.all('office')]).then(function (found) {
    var day = found[0] || {day: today(), technician: '', visits: []};
    var known = {};
    day.visits.forEach(function (visit) { known[visit.id] = true; });
    found[1].forEach(function (row) {
      if (row.file) pictures[row.id] = pictures[row.id] || URL.createObjectURL(row.file);
    });
    return {
      day: day.day, technician: day.technician, visits: day.visits,
      reports: found[1].filter(function (row) { return row.report && known[row.report.visit]; }).map(function (row) {
        return Object.assign({id: row.id, receivedAt: row.receivedAt}, row.report);
      })
    };
  });
}

function load() {
  return fetchOffice().then(function (office) {
    complain('');
    office.reports.sort(function (a, b) { return a.receivedAt < b.receivedAt ? 1 : -1; });
    var now = JSON.stringify([office, location.hash]);
    if (now !== shown) render(office);
    shown = now;
  }, function () { complain(t('office.lost')); });
}

function complain(text) {
  var place = document.getElementById('storage');
  place.textContent = text;
  place.hidden = !text;
}

function render(office) {
  var visits = {};
  office.visits.forEach(function (visit) { visits[visit.id] = visit; });
  // The one chosen in the list, or else the last arrived.
  var report = office.reports.filter(function (one) { return '#' + one.id === location.hash; })[0] || office.reports[0];
  show([
    h('div', {'class': 'lead'},
      h('h1', null, dayName(office.day)),
      h('p', {'class': 'soft', role: 'status'}, office.technician && office.technician + ', ', count('office.count', office.reports.length)),
      h('ol', {'class': 'visits'}, office.visits.map(function (visit) { return visitRows(visit, office.reports, report); })),
      !FRAMED && h('a', {'class': 'quiet', href: './'}, t('see.phone'))),
    report ? h('div', {'class': 'copy'},
      h('div', {'class': 'where'}, h('span', null, t('office.received', {time: hour(report.receivedAt)})),
        h('button', {'class': 'plain', type: 'button', click: function () { window.print(); }}, icon('printer'), t('print'))),
      voucher(visits[report.visit], report, report.photos.map(function (id) { return pictures[id] || 'api/photos/' + id; }))) :
      h('div', {'class': 'empty'}, h('h2', null, t('office.none')), h('p', {'class': 'soft'}, t('office.wait')))
  ]);
}

// A visit has one report. If two phones have sent one each, both are shown: nothing is thrown away.
function visitRows(visit, all, chosen) {
  var own = all.filter(function (report) { return report.visit === visit.id; });
  if (!own.length) return visitRow(visit, h('div', null), t('office.expected', {time: visit.time}));
  return own.map(function (report) {
    var link = h('a', {href: '#' + report.id, 'aria-current': report === chosen ? 'true' : undefined});
    return visitRow(visit, link, t('office.received', {time: hour(report.receivedAt)}), 'here');
  });
}

function visitRow(visit, box, state, kind) {
  return h('li', {'class': kind}, fill(box, null, [
    h('span', {'class': 'number'}, 'Nº ' + visit.number),
    h('span', null, h('strong', null, say(visit.customer)), h('small', null, state))
  ]));
}

dress(t('office'));
load();
window.addEventListener('hashchange', load);
setInterval(function () { if (!document.hidden) load(); }, 3000);
