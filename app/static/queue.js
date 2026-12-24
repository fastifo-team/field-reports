// Finished reports leave one by one, their photos first. Each has an identifier made on the phone:
// whatever the network does, sending again is harmless and nothing arrives twice.

var LATE = 60000; // a phone that moves loses connections without being told
var FINAL = [400, 404, 413, 415, 422]; // answers that trying again would not change: a person must look

function checked(answer) {
  if (answer.ok) return answer;
  var error = new Error('HTTP ' + answer.status);
  error.status = answer.status;
  throw error;
}

// Never an answer kept by the browser: it would pass for a sign of life of the office.
function ask(address, options) {
  var stopper = new AbortController();
  var timer = setTimeout(function () { stopper.abort(); }, LATE);
  return fetch(address, Object.assign({cache: 'no-store', signal: stopper.signal}, options)).then(function (answer) {
    clearTimeout(timer);
    return checked(answer);
  }, function (error) {
    clearTimeout(timer);
    throw error;
  });
}

function sendToServer(address, content) {
  return ask(address, {method: 'PUT', body: content});
}

// What the office needs. The rest (state, photos already sent…) only concerns the phone.
function contentOf(report) {
  return {
    visit: report.visit, startedAt: report.startedAt, endedAt: report.endedAt,
    steps: report.steps, parts: report.parts, photos: report.photos, note: report.note,
    signer: report.signer, absent: report.absent, strokes: report.strokes
  };
}

function createQueue(store, send, changed) {
  var running = null;
  var again = false;

  function inOrder(list, action) {
    return list.reduce(function (before, item) {
      return before.then(function () { return action(item); });
    }, Promise.resolve());
  }

  // One photo after the other: a weak network carries one better than five at once.
  function sendPhotos(report) {
    var left = report.photos.filter(function (id) { return report.sentPhotos.indexOf(id) < 0; });
    return inOrder(left, function (id) {
      return store.get('photos', id).then(function (photo) {
        if (photo) return send('api/photos/' + id, photo.file).then(function () { report.sentPhotos.push(id); });
        // A photo that the phone has lost must not hold the report back.
        report.photos = report.photos.filter(function (other) { return other !== id; });
      }).then(function () {
        return store.put('reports', report);
      });
    });
  }

  function sendReport(report) {
    return sendPhotos(report).then(function () {
      return send('api/reports/' + report.id, JSON.stringify(contentOf(report)));
    }).then(function () {
      report.state = 'sent';
      report.sentAt = new Date().toISOString();
    }).catch(function (error) {
      if (error.status === 409) {
        report.sentPhotos = []; // the office has lost some photos: all of them will leave again
      } else if (FINAL.indexOf(error.status) >= 0) {
        report.state = 'refused';
        report.reason = error.status;
      } else {
        throw error; // no network, or a server in trouble: the next reports would not pass either
      }
    }).then(function () {
      return store.put('reports', report);
    }).then(changed);
  }

  // Send everything that waits. Says if everything has left. Called while it runs, it goes round once more.
  function flush() {
    if (running) {
      again = true;
      return running;
    }
    running = store.all('reports').then(function (reports) {
      var waiting = reports.filter(function (report) { return report.state === 'waiting'; });
      waiting.sort(function (a, b) { return a.endedAt < b.endedAt ? -1 : 1; });
      return inOrder(waiting, sendReport).then(function () {
        return waiting.every(function (report) { return report.state !== 'waiting'; });
      });
    }).catch(function () { return false; }).then(function (gone) {
      running = null;
      if (!again) return gone;
      again = false;
      return flush();
    });
    return running;
  }

  // Free the phone of what the office has had for a week.
  function tidy(now) {
    var limit = new Date(now - 7 * 86400000).toISOString();
    return store.all('reports').then(function (reports) {
      var old = reports.filter(function (report) { return report.state === 'sent' && report.sentAt < limit; });
      return inOrder(old, function (report) {
        return inOrder(report.photos, function (id) { return store.remove('photos', id); }).then(function () {
          return store.remove('reports', report.id);
        });
      });
    });
  }

  return {flush: flush, tidy: tidy};
}
