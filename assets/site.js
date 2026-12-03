/* Jade Colpani – portfolio behaviour: consent banner, dataLayer events, contact form.
   Rule: no personal data (name, e-mail, message) is ever pushed to the dataLayer. */
(function () {
  'use strict';
  var dl = window.dataLayer = window.dataLayer || [];
  function gtag() { dl.push(arguments); }

  var FORMSPREE_ENDPOINT = 'https://formspree.io/f/xljnrbow';
  var CONSENT_KEY = 'jc_consent_v1';

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2);
  }

  /* ---------- Consent banner (Consent Mode v2 defaults are set inline in <head>) ---------- */
  var STATES = {
    accept_all: { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' },
    analytics_only: { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' },
    reject_all: { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' }
  };
  var banner = document.getElementById('consent');

  function saveChoice(choice) {
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ choice: choice, ts: new Date().toISOString() })); } catch (e) {}
  }
  function storedChoice() {
    try { var v = JSON.parse(localStorage.getItem(CONSENT_KEY)); return v && STATES[v.choice] ? v.choice : null; } catch (e) { return null; }
  }
  function applyChoice(choice) {
    gtag('consent', 'update', STATES[choice]);
    saveChoice(choice);
    dl.push({ event: 'consent_update', consent_choice: choice });
    if (banner) banner.hidden = true;
  }
  if (banner) {
    if (!storedChoice()) banner.hidden = false;
    banner.querySelectorAll('[data-consent]').forEach(function (btn) {
      btn.addEventListener('click', function () { applyChoice(btn.getAttribute('data-consent')); });
    });
  }
  document.querySelectorAll('[data-open-consent]').forEach(function (el) {
    el.addEventListener('click', function (e) { e.preventDefault(); if (banner) { banner.hidden = false; banner.querySelector('button').focus(); } });
  });

  /* ---------- CTA clicks ---------- */
  document.querySelectorAll('[data-cta]').forEach(function (el) {
    el.addEventListener('click', function () {
      dl.push({ event: 'cta_click', cta_text: el.getAttribute('data-cta'), cta_location: el.getAttribute('data-cta-location') || 'unknown' });
    });
  });

  /* ---------- Service interest ---------- */
  var serviceSelect = document.getElementById('service');
  document.querySelectorAll('[data-service-id]').forEach(function (el) {
    el.addEventListener('click', function () {
      var id = el.getAttribute('data-service-id');
      dl.push({ event: 'select_content', content_type: 'service', content_id: id });
      if (serviceSelect) serviceSelect.value = id;
      var contact = document.getElementById('contact');
      if (contact) contact.scrollIntoView({ behavior: 'smooth' });
      var first = document.getElementById('name');
      if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 400);
    });
  });

  /* ---------- Contact form (Formspree via fetch) ---------- */
  var form = document.getElementById('contact-form');
  if (!form) return;
  var msg = document.getElementById('form-msg');
  var submitBtn = form.querySelector('button[type="submit"]');

  function show(text, ok) { msg.textContent = text; msg.className = 'form-msg full ' + (ok ? 'ok' : 'err'); }
  function markInvalid(field, bad) { field.setAttribute('aria-invalid', bad ? 'true' : 'false'); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.elements.name, email = form.elements.email, message = form.elements.message;
    var emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value.trim());
    markInvalid(name, !name.value.trim()); markInvalid(email, !emailOk); markInvalid(message, !message.value.trim());
    if (!name.value.trim() || !emailOk || !message.value.trim()) {
      dl.push({ event: 'form_error', form_id: 'contact', error_type: 'validation' });
      show('Please fill in your name, a valid e-mail and a message.', false);
      return;
    }
    submitBtn.disabled = true; submitBtn.textContent = 'Sending…';
    var service = form.elements.service.value;

    fetch(FORMSPREE_ENDPOINT, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
      .then(function (res) {
        if (!res.ok) throw new Error('status_' + res.status);
        // Lead counted ONLY after Formspree confirms receipt.
        dl.push({ event: 'generate_lead', event_id: uuid(), form_id: 'contact', service_interest: service });
        form.reset();
        show('Thank you! Your message was sent. I will reply within two business days.', true);
      })
      .catch(function (err) {
        dl.push({ event: 'form_error', form_id: 'contact', error_type: 'submit_failed' });
        show('Sorry, the message could not be sent. Please try again or reach me on LinkedIn.', false);
      })
      .then(function () { submitBtn.disabled = false; submitBtn.textContent = 'Send message'; });
  });
})();
