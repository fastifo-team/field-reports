// Every text of the application, in English and in French.
var TEXTS = {
  'app': ['Visits', 'Visites'],
  'office': ['Office', 'Bureau'],
  'today': ['{n} visit today|{n} visits today', '{n} visite aujourd’hui|{n} visites aujourd’hui'],
  'loading': ['Asking the office for the visits…', 'Demande des visites au bureau…'],
  'day.old': ['Those of today will come with the network.', 'Celles d’aujourd’hui arriveront avec le réseau.'],
  'day.none': ['The visits have never been loaded on this phone. Connect it once to a network.', 'Les visites n’ont jamais été chargées sur ce téléphone. Connectez-le une fois au réseau.'],
  'kept': ['{n} report is kept on this phone. It will leave as soon as the network is back.|{n} reports are kept on this phone. They will leave as soon as the network is back.',
    '{n} rapport est gardé sur ce téléphone. Il partira dès le retour du réseau.|{n} rapports sont gardés sur ce téléphone. Ils partiront dès le retour du réseau.'],
  'offline': ['No network', 'Pas de réseau'],
  'state.draft': ['Started', 'Commencée'],
  'state.waiting': ['Waiting for network', 'En attente du réseau'],
  'state.leaving': ['Leaving…', 'Envoi…'],
  'state.sent': ['Sent at {time}', 'Envoyée à {time}'],
  'state.refused': ['Refused by the office', 'Refusée par le bureau'],
  'refused.visit': ['The office does not know this visit any more: it has been moved or cancelled. Call the office.',
    'Le bureau ne connaît plus cette visite : elle a été déplacée ou annulée. Appelez le bureau.'],
  'refused.content': ['The office could not read this report. Check it, then send it again.', 'Le bureau n’a pas pu lire ce rapport. Vérifiez-le, puis renvoyez-le.'],
  'correct': ['Correct the report', 'Corriger le rapport'],

  'back': ['All visits', 'Toutes les visites'],
  'call': ['Call', 'Appeler'],
  'map': ['Directions', 'Itinéraire'],
  'start': ['Start the visit', 'Commencer la visite'],
  'started': ['Started at {time}', 'Commencée à {time}'],
  'steps': ['Done', 'Fait'],
  'parts': ['Parts used', 'Pièces posées'],
  'planned': ['{n} planned|{n} planned', '{n} prévue|{n} prévues'],
  'less': ['One less: {name}', 'Une de moins : {name}'],
  'more': ['One more: {name}', 'Une de plus : {name}'],
  'photos': ['Photos', 'Photos'],
  'photo.add': ['Take a photo', 'Prendre une photo'],
  'photo.remove': ['Remove this photo', 'Enlever cette photo'],
  'photo.failed': ['This file is not a photo that the phone can read.', 'Ce fichier n’est pas une photo que le téléphone sait lire.'],
  'photo.number': ['Photo {n}', 'Photo {n}'],
  'note': ['Remarks', 'Remarques'],
  'signature': ['Customer’s signature', 'Signature du client'],
  'signer': ['Name of the person who signs', 'Nom de la personne qui signe'],
  'sign.here': ['Sign with a finger', 'Signer avec le doigt'],
  'clear': ['Clear', 'Effacer'],
  'absent': ['Nobody is there to sign', 'Personne n’est là pour signer'],
  'finish': ['Finish the visit', 'Terminer la visite'],
  'missing.steps': ['Tick what is done, or say in the remarks why it is not.', 'Cochez ce qui est fait, ou dites dans les remarques pourquoi ce ne l’est pas.'],
  'missing.sign': ['The signature is missing, or tick “Nobody is there to sign”.', 'Il manque la signature, ou cochez « Personne n’est là pour signer ».'],
  'missing.signer': ['Write the name of the person who signs.', 'Écrivez le nom de la personne qui signe.'],
  'ended': ['{from} to {to}, {lasted}', '{from} à {to}, {lasted}'],
  'lasted.minutes': ['{n} min', '{n} min'],
  'lasted.hours': ['{h} h {m}', '{h} h {m}'],
  'not.done': ['Not done', 'Pas fait'],
  'nothing': ['None', 'Aucune'],
  'signed': ['Signed by {name}', 'Signé par {name}'],
  'unsigned': ['Nobody was there to sign.', 'Personne n’était là pour signer.'],
  'storage': ['This phone refuses to keep the reports (private browsing, or no space left). Do not close this page before they are sent.',
    'Ce téléphone refuse de garder les rapports (navigation privée, ou plus de place). Ne fermez pas cette page avant leur envoi.'],

  'try': ['Try it without network', 'Essayer sans réseau'],
  'try.cut': ['Cut the network', 'Couper le réseau'],
  'try.back': ['Bring the network back', 'Rétablir le réseau'],
  'see.office': ['See what the office receives', 'Voir ce que reçoit le bureau'],
  'see.phone': ['Open the phone application', 'Ouvrir l’application du téléphone'],

  'office.none': ['No report yet', 'Pas encore de rapport'],
  'office.wait': ['Finish a visit on the phone: its report comes here by itself.', 'Terminez une visite sur le téléphone : son rapport arrive ici tout seul.'],
  'office.received': ['Received at {time}', 'Reçu à {time}'],
  'office.expected': ['Expected at {time}', 'Prévue à {time}'],
  'office.count': ['{n} report received|{n} reports received', '{n} rapport reçu|{n} rapports reçus'],
  'office.lost': ['The server does not answer. This page tries again by itself.', 'Le serveur ne répond pas. Cette page réessaie toute seule.'],
  'print': ['Print', 'Imprimer'],

  'demo.title': ['One visit, from the phone to the office', 'Une visite, du téléphone au bureau'],
  'demo.1': ['Open a visit on the phone. Tick, sign, finish: the report reaches the office.', 'Ouvrez une visite sur le téléphone. Cochez, signez, terminez : le rapport arrive au bureau.'],
  'demo.2': ['Cut the network and finish another one: it stays on the phone.', 'Coupez le réseau et terminez-en une autre : elle reste sur le téléphone.'],
  'demo.3': ['Bring the network back: it leaves by itself.', 'Rétablissez le réseau : elle part toute seule.'],
  'demo.phone': ['The phone', 'Le téléphone'],
  'demo.office': ['The office', 'Le bureau'],

  'foot': ['A demonstration by Fastifo. The company, the customers and the visits are invented.', 'Une démonstration de Fastifo. L’entreprise, les clients et les visites sont inventés.'],
  'foot.alone': ['There is no server here: the reports go to the office page of this same browser.', 'Il n’y a pas de serveur ici : les rapports vont à la page du bureau de ce même navigateur.']
};

var LANGUAGE = (function () {
  var asked = /[?&]lang=(en|fr)\b/.exec(location.search);
  try {
    if (asked) localStorage.setItem('lang', asked[1]);
    var kept = localStorage.getItem('lang');
    if (kept) return kept;
  } catch (error) {
    // Private browsing: the choice is simply not remembered.
  }
  return asked ? asked[1] : /^fr/i.test(navigator.language) ? 'fr' : 'en';
})();

// In French, a colon or a quotation mark never stands alone at the end or at the start of a line.
function words(key) {
  if (LANGUAGE !== 'fr') return TEXTS[key][0];
  return TEXTS[key][1].replace(/« /g, '«\u00a0').replace(/ (?=[»:;!?])/g, '\u00a0');
}

function t(key, values) {
  return words(key).replace(/\{(\w+)\}/g, function (all, name) { return values[name]; });
}

// Texts written "one|many": French uses the plural from 2, English for all but 1.
function count(key, n, values) {
  var forms = words(key).split('|');
  var text = (LANGUAGE === 'fr' ? n >= 2 : n !== 1) ? forms[1] : forms[0];
  return text.replace(/\{(\w+)\}/g, function (all, name) { return name === 'n' ? n : values[name]; });
}

// The content of the visits is written in both languages.
function say(text) {
  return typeof text === 'string' ? text : text[LANGUAGE];
}

function hour(moment) {
  var date = new Date(moment);
  return ('0' + date.getHours()).slice(-2) + ':' + ('0' + date.getMinutes()).slice(-2);
}

// The day where the phone is, as 2026-12-23.
function today() {
  var now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function dayName(day) {
  var name = new Date(day + 'T12:00:00').toLocaleDateString(LANGUAGE === 'fr' ? 'fr' : 'en-GB', {weekday: 'long', day: 'numeric', month: 'long'});
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function lasted(from, to) {
  var minutes = Math.max(1, Math.round((new Date(to) - new Date(from)) / 60000));
  if (minutes < 60) return t('lasted.minutes', {n: minutes});
  return t('lasted.hours', {h: Math.floor(minutes / 60), m: ('0' + minutes % 60).slice(-2)});
}
