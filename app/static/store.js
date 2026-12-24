// What is typed is kept at once in the phone's own database: closing the application loses nothing.
// If the browser refuses to write (private browsing, no space left), the page keeps the data until it is closed
// and `refused` is called, so that it can say so.
var BOXES = ['days', 'reports', 'photos', 'office'];

function openStore(name, refused) {
  var opening = null;
  var memory = {};
  BOXES.forEach(function (box) { memory[box] = {}; });

  function open() {
    return new Promise(function (resolve, reject) {
      var request = indexedDB.open(name, 1);
      request.onupgradeneeded = function () {
        BOXES.forEach(function (box) { request.result.createObjectStore(box, {keyPath: 'id'}); });
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error); };
    });
  }

  function once(box, mode, action) {
    opening = opening || open();
    return opening.then(function (base) {
      return new Promise(function (resolve, reject) {
        var work = base.transaction(box, mode);
        var request = action(work.objectStore(box));
        // Written for good once the whole transaction is over, not before.
        work.oncomplete = function () { resolve(request.result); };
        work.onerror = work.onabort = function () { reject(work.error); };
      });
    });
  }

  // Phones cut the link with the database of an application left aside: open it again before giving up.
  function act(box, mode, action) {
    return once(box, mode, action).catch(function () {
      opening = null;
      return once(box, mode, action);
    });
  }

  return {
    get: function (box, id) {
      if (id in memory[box]) return Promise.resolve(memory[box][id]);
      return act(box, 'readonly', function (rows) { return rows.get(id); }).catch(function () {});
    },
    all: function (box) {
      return act(box, 'readonly', function (rows) { return rows.getAll(); }).catch(function () { return []; }).then(function (rows) {
        return rows.filter(function (row) { return !(row.id in memory[box]); })
          .concat(Object.keys(memory[box]).map(function (id) { return memory[box][id]; }));
      });
    },
    put: function (box, value) {
      return act(box, 'readwrite', function (rows) { return rows.put(value); }).then(function () {
        delete memory[box][value.id];
      }, function () {
        memory[box][value.id] = value;
        refused();
      });
    },
    remove: function (box, id) {
      delete memory[box][id];
      return act(box, 'readwrite', function (rows) { return rows.delete(id); }).catch(function () {});
    }
  };
}

function newId() {
  var bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = bytes[6] & 15 | 64;
  bytes[8] = bytes[8] & 63 | 128;
  var text = '';
  for (var i = 0; i < 16; i++) text += (bytes[i] + 256).toString(16).slice(1);
  return text.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}
