// The phone and the office side by side, to try the demonstration on a computer.
dress(t('app'));
show([
  h('h1', null, t('demo.title')),
  h('ol', {'class': 'tries'}, ['demo.1', 'demo.2', 'demo.3'].map(function (key, i) {
    return h('li', null, h('b', null, i + 1), h('span', null, t(key)));
  })),
  h('div', {'class': 'sides'}, [['phone', 'index.html'], ['office', 'office.html']].map(function (side) {
    var name = t('demo.' + side[0]);
    return h('section', {'class': side[0]},
      h('h2', null, h('a', {href: side[1]}, name)),
      h('iframe', {src: side[1] + '?lang=' + LANGUAGE, title: name}));
  }))
]);
