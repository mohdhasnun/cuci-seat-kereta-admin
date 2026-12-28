// Shared by manual New Booking entry and Smart Paste. Never rewrites stored records.
(function(root) {
  'use strict';
  const name=value=>String(value??'').trim().replace(/\s+/gu,' ').toUpperCase();
  function plate(value) {
    const text=String(value??'').trim().replace(/\s+/gu,' ').toUpperCase();
    // Reformat only a recognized letter-prefix / number / optional suffix shape.
    // Keep mixed special-series and diplomatic numeric groups intact, including zeros.
    const compact=text.replace(/[\s.\-\u2010-\u2015]/gu,'');
    const match=compact.match(/^([A-Z]+)(\d{1,4})([A-Z]{0,3})$/);
    return match?match[1]+' '+match[2]+(match[3]?' '+match[3]:''):text;
  }
  const plateKey=value=>plate(value).replace(/[\s.\-\u2010-\u2015]/gu,'');
  root.CSKBookingNormalize=Object.freeze({name,plate,plateKey});
})(globalThis);
