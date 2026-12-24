// The queue of the phone against a bad network. Run with: node --test tests/queue.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// The scripts of the phone are plain scripts, without modules.
const source = fs.readFileSync(path.join(__dirname, '../app/static/queue.js'), 'utf8');
const createQueue = new Function(source + '\nreturn createQueue;')();
const copy = (value) => value && JSON.parse(JSON.stringify(value));

// A phone with these finished reports, and an office that answers what `office` says.
function phoneWith(reports, office) {
  const boxes = {reports: {}, photos: {}};
  const store = {
    get: (box, id) => Promise.resolve(copy(boxes[box][id])),
    all: (box) => Promise.resolve(Object.keys(boxes[box]).map((id) => copy(boxes[box][id]))),
    put: (box, value) => { boxes[box][value.id] = copy(value); return Promise.resolve(); },
    remove: (box, id) => { delete boxes[box][id]; return Promise.resolve(); }
  };
  reports.forEach((report) => {
    store.put('reports', report);
    report.photos.forEach((id) => store.put('photos', {id: id, file: 'picture ' + id}));
  });
  const phone = {boxes: boxes, store: store, sent: [], office: office || (() => 200)};
  const send = (address, content) => {
    phone.sent.push(address.replace('api/', ''));
    phone.last = content;
    const status = phone.office(address, phone.sent.length);
    if (status === 200) return Promise.resolve();
    const error = new Error(status ? 'HTTP ' + status : 'No network');
    if (status) error.status = status;
    return Promise.reject(error);
  };
  phone.queue = createQueue(store, send, () => {});
  phone.states = () => Object.keys(boxes.reports).map((id) => boxes.reports[id].state);
  return phone;
}

function report(id, endedAt, photos) {
  return {
    id: id, visit: 'visit-' + id, asked: {customer: 'Petit'}, state: 'waiting', startedAt: '08:30', endedAt: endedAt, steps: [], parts: {},
    photos: photos || [], sentPhotos: [], note: '', signer: 'Anne Petit', absent: false, strokes: []
  };
}

test('photos leave one by one, then their report', () => {
  const phone = phoneWith([report('a', '09:10', ['p1', 'p2'])]);
  return phone.queue.flush().then((gone) => {
    assert.equal(gone, true);
    assert.deepEqual(phone.sent, ['photos/p1', 'photos/p2', 'reports/a']);
    assert.deepEqual(phone.states(), ['sent']);
  });
});

test('what only concerns the phone is not sent', () => {
  const phone = phoneWith([report('a', '09:10')]);
  return phone.queue.flush().then(() => {
    const names = ['visit', 'startedAt', 'endedAt', 'steps', 'parts', 'photos', 'note', 'signer', 'absent', 'strokes'];
    assert.deepEqual(Object.keys(JSON.parse(phone.last)).sort(), names.sort());
  });
});

test('without network nothing is lost, and the first finished leaves first', () => {
  const phone = phoneWith([report('b', '11:40'), report('a', '09:10')], () => 0);
  return phone.queue.flush().then((gone) => {
    assert.equal(gone, false);
    assert.deepEqual(phone.sent, ['reports/a']); // no use trying the second one
    assert.deepEqual(phone.states(), ['waiting', 'waiting']);
    phone.office = () => 200;
    return phone.queue.flush();
  }).then((gone) => {
    assert.equal(gone, true);
    assert.deepEqual(phone.sent, ['reports/a', 'reports/a', 'reports/b']);
    assert.deepEqual(phone.states(), ['sent', 'sent']);
  });
});

test('a photo that has arrived does not leave again', () => {
  const phone = phoneWith([report('a', '09:10', ['p1', 'p2'])], (address, n) => n === 2 ? 0 : 200);
  return phone.queue.flush().then(() => phone.queue.flush()).then(() => {
    assert.deepEqual(phone.sent, ['photos/p1', 'photos/p2', 'photos/p2', 'reports/a']);
  });
});

test('a server in trouble is tried again later', () => {
  const phone = phoneWith([report('a', '09:10'), report('b', '11:40')], () => 503);
  return phone.queue.flush().then((gone) => {
    assert.equal(gone, false);
    assert.deepEqual(phone.states(), ['waiting', 'waiting']);
  });
});

test('a refused report waits for a person and lets the next ones pass', () => {
  const phone = phoneWith([report('a', '09:10'), report('b', '11:40')], (address) => address === 'api/reports/a' ? 422 : 200);
  return phone.queue.flush().then((gone) => {
    assert.equal(gone, true);
    assert.deepEqual(phone.states(), ['refused', 'sent']);
    assert.equal(phone.boxes.reports.a.reason, 422);
  });
});

test('photos lost by the office leave again', () => {
  const phone = phoneWith([report('a', '09:10', ['p1'])], (address, n) => n === 2 ? 409 : 200);
  return phone.queue.flush().then((gone) => {
    assert.equal(gone, false);
    return phone.queue.flush();
  }).then(() => {
    assert.deepEqual(phone.sent, ['photos/p1', 'reports/a', 'photos/p1', 'reports/a']);
    assert.deepEqual(phone.states(), ['sent']);
  });
});

test('a photo lost by the phone does not hold the report back', () => {
  const phone = phoneWith([report('a', '09:10', ['p1', 'p2'])]);
  delete phone.boxes.photos.p1;
  return phone.queue.flush().then(() => {
    assert.deepEqual(phone.sent, ['photos/p2', 'reports/a']);
    assert.deepEqual(JSON.parse(phone.last).photos, ['p2']);
  });
});

test('two departures at the same time make one, and nothing finished meanwhile is forgotten', () => {
  const phone = phoneWith([report('a', '09:10')]);
  const first = phone.queue.flush();
  phone.store.put('reports', report('b', '11:40'));
  return Promise.all([first, phone.queue.flush()]).then(() => {
    assert.deepEqual(phone.sent, ['reports/a', 'reports/b']);
    assert.deepEqual(phone.states(), ['sent', 'sent']);
  });
});

test('a week later the phone is freed, except of what has not left', () => {
  const now = Date.parse('2026-12-23T10:00:00Z');
  const old = Object.assign(report('a', '09:10', ['p1']), {state: 'sent', sentAt: '2026-12-15T09:11:00.000Z'});
  const recent = Object.assign(report('b', '11:40', ['p2']), {state: 'sent', sentAt: '2026-12-22T11:41:00.000Z'});
  const kept = Object.assign(report('c', '15:00', ['p3']), {endedAt: '2026-12-10T15:00:00.000Z'});
  const phone = phoneWith([old, recent, kept]);
  return phone.queue.tidy(now).then(() => {
    assert.deepEqual(Object.keys(phone.boxes.reports), ['b', 'c']);
    assert.deepEqual(Object.keys(phone.boxes.photos), ['p2', 'p3']);
  });
});

test('an old answer kept by the browser never passes for the office', () => {
  const asked = [];
  const network = (address, options) => { asked.push([address, options.method, options.cache]); return Promise.resolve({ok: true}); };
  const phone = new Function('fetch', source + '\nreturn {ask: ask, sendToServer: sendToServer};')(network);
  return phone.ask('api/day').then(() => phone.sendToServer('api/reports/a', '{}')).then(() => {
    assert.deepEqual(asked, [['api/day', undefined, 'no-store'], ['api/reports/a', 'PUT', 'no-store']]);
  });
});
