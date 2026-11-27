/** Site settings, and the two small helpers the form script shares. Add the deployed Apps Script /exec URL to
 *  formEndpoint to receive forms directly; while it is empty, a filled form offers Gmail, the email app or a copy. */
(function(){
"use strict";
var S = window.SBRS = window.SBRS || {};
S.select = function(s, c){ return (c || document).querySelector(s); };
S.selectAll = function(s, c){ return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
S.formEndpoint = "";
S.formMailto = "office@sbrsin.org";
})();
