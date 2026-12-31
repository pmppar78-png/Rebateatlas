
/*
 * Netlify injects the retired duplicate drawer script into <head>, before
 * <body> exists. Give that snippet a detached container until the real body
 * is parsed. The site's own navigation drawer remains unchanged.
 */
(function () {
  'use strict';
  var desc = Object.getOwnPropertyDescriptor(Document.prototype, 'body');
  if (!desc || !desc.get || document.body) return;
  var doc = document;
  var placeholder = doc.createElement('body');

  function restore() {
    var own = Object.getOwnPropertyDescriptor(doc, 'body');
    if (own && own.get === getBody) delete doc.body;
  }
  function getBody() {
    var body = desc.get.call(this);
    if (this !== doc) return body;
    if (body) {
      restore();
      return body;
    }
    return placeholder;
  }

  Object.defineProperty(doc, 'body', {
    configurable: true,
    enumerable: desc.enumerable,
    get: getBody,
    set: function (value) {
      restore();
      desc.set.call(this, value);
    }
  });
  doc.addEventListener('DOMContentLoaded', restore, { once: true });
})();
