// Include collapsed experience when printing the website, then restore the reader's state.
var printExpandedDetails = [];
window.addEventListener('beforeprint', function () {
  document.querySelectorAll('details:not([open])').forEach(function (details) {
    printExpandedDetails.push(details);
    details.open = true;
  });
});
window.addEventListener('afterprint', function () {
  printExpandedDetails.forEach(function (details) { details.open = false; });
  printExpandedDetails = [];
});

// Follow real timeline links and reveal entries inside native disclosures.
(function () {
  function reveal(id, moveFocus) {
    var entry = document.getElementById(id);
    if (!entry) return;
    var outer = entry.closest('details.earlier-work');
    if (outer) {
      outer.open = true;
      outer.dispatchEvent(new Event('reveal-entry'));
    }
    if (moveFocus) {
      entry.setAttribute('tabindex', '-1');
      entry.focus({ preventScroll: true });
    }
    requestAnimationFrame(function () {
      entry.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
  }
  document.addEventListener('click', function (event) {
    var link = event.target.closest('[data-timeline-link]');
    if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
    event.preventDefault();
    var id = link.dataset.timelineLink;
    if (location.hash !== '#' + id) history.pushState(null, '', '#' + id);
    reveal(id, true);
  });
  function followHash() {
    if (/^#exp-[\w-]+$/.test(location.hash)) reveal(location.hash.slice(1), false);
  }
  window.addEventListener('hashchange', followHash);
  window.addEventListener('DOMContentLoaded', followHash);
})();

// Load archived media only when its detail view opens.
function prepareProjectMedia(container) {
  container.querySelectorAll('video').forEach(function (video) {
    var source = video.querySelector('source[data-src]');
    if (source && !source.hasAttribute('src')) {
      source.src = source.dataset.src;
      video.load();
    }
  });
}
document.querySelectorAll('.entry-details').forEach(function (details) {
  details.addEventListener('toggle', function () {
    if (details.open && !window.matchMedia('print').matches) prepareProjectMedia(details);
    if (!details.open) details.querySelectorAll('video').forEach(function (video) { video.pause(); });
  });
});

// Enhance native disclosures with one reusable modal; without JS they expand inline.
(function () {
  var dialog = document.getElementById('experience-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  var trigger = null;
  var title = document.getElementById('detail-title');
  var role = document.getElementById('detail-role');
  var date = document.getElementById('detail-date');
  var content = document.getElementById('detail-content');
  function openDetails(details) {
    if (dialog.open) return;
    trigger = details.querySelector('summary');
    title.textContent = details.dataset.title;
    role.textContent = details.dataset.role;
    date.textContent = details.dataset.date;
    date.hidden = !details.dataset.date;
    var clone = details.querySelector('.entry-detail-content').cloneNode(true);
    // Inline, detail headings sit under the h3 company name; in the dialog they sit under the h2 title.
    clone.querySelectorAll('h4').forEach(function (h4) {
      var h3 = document.createElement('h3');
      h3.innerHTML = h4.innerHTML;
      h4.replaceWith(h3);
    });
    content.replaceChildren(clone);
    prepareProjectMedia(content);
    dialog.showModal();
    dialog.scrollTop = 0;
    document.body.classList.add('dialog-is-open');
    trigger.setAttribute('aria-expanded', 'true');
  }
  document.querySelectorAll('.entry-details').forEach(function (details) {
    var summary = details.querySelector('summary');
    summary.setAttribute('aria-haspopup', 'dialog');
    summary.setAttribute('aria-controls', 'experience-dialog');
    summary.addEventListener('click', function (event) {
      event.preventDefault();
      openDetails(details);
    });
    var article = details.closest('article');
    article.classList.add('has-details');
    article.addEventListener('click', function (event) {
      // An outer section disclosure must not block clicks on the cards it contains.
      if (event.target.closest('a, button, summary, .entry-details') || window.getSelection().toString()) return;
      openDetails(details);
    });
  });
  dialog.querySelector('.dialog-close').addEventListener('click', function () { dialog.close(); });
  var backdropPress = false;
  function outside(event) {
    var bounds = dialog.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
  }
  dialog.addEventListener('pointerdown', function (event) { backdropPress = event.target === dialog && outside(event); });
  dialog.addEventListener('click', function (event) {
    if (backdropPress && event.target === dialog && outside(event)) dialog.close();
    backdropPress = false;
  });
  dialog.addEventListener('close', function () {
    content.querySelectorAll('video').forEach(function (video) { video.pause(); });
    document.body.classList.remove('dialog-is-open');
    if (trigger) {
      trigger.setAttribute('aria-expanded', 'false');
      trigger.focus({ preventScroll: true });
    }
  });
})();
