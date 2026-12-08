/** Page behaviour: smooth scroll, the section pill and menu, the scroll-reactive marquee, photographs whose blob
 *  settles into an oval as they arrive, the statement that rises in a wave, reveals, questions, and the footer that
 *  is uncovered from under the page. Reduced motion: native scroll, everything in place, nothing moves. */
(function(){
"use strict";
var doc = document.documentElement;
var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
function $(s, r){ return (r || document).querySelector(s); }
function $$(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
function ease(t){ return 1 - Math.pow(1 - t, 3); }
var vh = window.innerHeight;

/* ---------- smooth scroll ---------- */
var lenis = null;
// Only for a mouse or trackpad: a finger already scrolls natively and smoothly, and the library would only add work
// to every touch-scroll frame.
var TOUCH = window.matchMedia && matchMedia("(hover: none) and (pointer: coarse)").matches;
// On a touch screen with scroll-driven animations, CSS ties the hero, the mark, the marquee, the photographs and the
// venue to the scroll (styles/agency.css, .sda); the browser runs them off the main thread, so they keep up with the finger.
var SDA = TOUCH && !RM && window.CSS && CSS.supports && CSS.supports("animation-timeline: view()");
if(SDA) document.documentElement.classList.add("sda");
if(!RM && !TOUCH && window.Lenis){
  lenis = new window.Lenis({ duration: 1.15, smoothWheel: true });
  (function raf(t){ lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
}
function scrollY(){ return lenis ? lenis.scroll : window.scrollY; }
function goTo(target){
  if(lenis) lenis.scrollTo(target, { duration: 1.4 });
  else target.scrollIntoView({ behavior: RM ? "auto" : "smooth" });
}
$$('a[href^="#"]').forEach(function(a){
  a.addEventListener("click", function(e){
    var id = a.getAttribute("href"), t = id.length > 1 ? $(id) : null;
    if(!t) return;
    e.preventDefault(); closeMenu(); goTo(t);
    history.replaceState(null, "", id);
  });
});

/* ---------- section pill and menu ---------- */
var btn = $(".menu-btn"), panel = $("#menuPanel"), label = $("#menuLabel");
function openMenu(){ panel.hidden = false; btn.setAttribute("aria-expanded", "true"); }
function closeMenu(){ if(panel.hidden) return; panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
btn.addEventListener("click", function(){ panel.hidden ? openMenu() : closeMenu(); });
document.addEventListener("keydown", function(e){ if(e.key === "Escape" && !panel.hidden){ closeMenu(); btn.focus(); } });
document.addEventListener("click", function(e){ if(!panel.hidden && !e.target.closest(".menu")) closeMenu(); });
var current = "Home";
function setLabel(text){
  if(text === current) return;
  current = text;
  $$("a", panel).forEach(function(a){ a.toggleAttribute("aria-current", a.textContent === text || (text === "Home" && a.getAttribute("href") === "#top")); });
  if(RM){ label.textContent = text; return; }
  label.classList.add("swap");
  setTimeout(function(){ label.textContent = text; label.classList.remove("swap"); }, 180);
}
// The pill names the last labelled section whose top has passed the middle of the screen. The footer sits fixed
// under the page, so it would always read as on screen; it names the pill only near the end.
var labelled = $$("main [data-label]");

/* ---------- reveals ----------
 * One motion, used sparingly: a section title rises once through a mask, the same way the hero title enters, and
 * the highlight rows bring in their text beside the photograph. Everything else is simply there, readable at once. */
$$(".sec-title, .members-title").forEach(function(t){
  var s = document.createElement("span"); s.className = "st";
  while(t.firstChild) s.appendChild(t.firstChild);
  t.appendChild(s);
});
// Speakers and committee portraits are revealed as they arrive; within a row they follow each other by 60ms.
$$(".sp-grid").forEach(function(grid){
  var cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length || 1;
  $$(".sp", grid).forEach(function(sp, i){ sp.style.setProperty("--col", i % cols); });
});
// the sponsorship price cards follow each other the same way
$$(".spo").forEach(function(c, i){ c.style.setProperty("--col", i); });
/* ---------- committee: each group runs as an endless row of cards ----------
 * The cards are cloned once (hidden from screen readers) so the row loops seamlessly; alternate rows run the other
 * way. A row pauses under the pointer, while touched and when off screen; "See all members" stops the rows and lays
 * every card out in a grid. With reduced motion the grid is all there is. */
var committee = $("#committee");
if(committee && !RM){
  committee.classList.add("rolling");
  var rowIO = "IntersectionObserver" in window ? new IntersectionObserver(function(es){
    es.forEach(function(e){ e.target.classList.toggle("idle", !e.isIntersecting); });
  }) : null;
  $$(".members", committee).forEach(function(group, g){
    var list = $(".committee-list", group), row = document.createElement("div");
    row.className = "mq-row" + (g % 2 ? " rev" : "");
    list.parentNode.insertBefore(row, list); row.appendChild(list);
    var items = $$("li", list);
    items.forEach(function(li){ var c = li.cloneNode(true); c.classList.add("dup"); c.setAttribute("aria-hidden", "true"); list.appendChild(c); });
    list.style.setProperty("--dur", (items.length * 5) + "s");
    var release;
    row.addEventListener("pointerdown", function(){ clearTimeout(release); row.classList.add("held"); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function(t){
      row.addEventListener(t, function(){ clearTimeout(release); release = setTimeout(function(){ row.classList.remove("held"); }, 1200); });
    });
    if(rowIO) rowIO.observe(row);
  });
  var all = document.createElement("p"); all.className = "members-all";
  all.innerHTML = '<button type="button" class="btn-pill line" aria-pressed="false">See all members</button>';
  committee.appendChild(all);
  var allBtn = all.firstChild;
  allBtn.addEventListener("click", function(){
    var grid = committee.classList.toggle("show-all");
    allBtn.setAttribute("aria-pressed", grid ? "true" : "false");
    allBtn.textContent = grid ? "Show as moving rows" : "See all members";
    if(lenis && lenis.resize) lenis.resize();
  });
}
// committee cards keep their column, so each row of cards arrives left to right
$$(".committee-list").forEach(function(list){
  var cols = getComputedStyle(list).gridTemplateColumns.split(" ").length || 1;
  $$("li", list).forEach(function(li, i){ li.style.setProperty("--col", i % cols); });
});
// a committee's count runs up from zero as its title arrives
function countUp(head){
  var n = $(".members-n", head), m = n && n.textContent.match(/^(\d+)(.*)$/);
  if(!m) return;
  var to = +m[1], rest = m[2], t0 = null;
  (function step(t){
    if(t0 === null) t0 = t;
    var p = Math.min(1, (t - t0) / 900);
    n.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + rest;
    if(p < 1) requestAnimationFrame(step);
  })(performance.now());
}
var REVEAL = ".work, .sec-title, .sp, .spo, .spo-table tr, .members-head, .committee-list li";
if("IntersectionObserver" in window && !RM){
  var rev = new IntersectionObserver(function(es){
    es.forEach(function(e){
      if(!e.isIntersecting) return;
      e.target.classList.add("in"); rev.unobserve(e.target);
      if(e.target.classList.contains("members-head")){
        countUp(e.target);
        // a moving row arrives whole: its cards (clones too) come in one after another from the leading edge
        var row = e.target.nextElementSibling;
        if(row && row.classList.contains("mq-row")) $$("li", row).forEach(function(li, i){ li.style.setProperty("--col", Math.min(i, 8)); li.classList.add("in"); });
      }
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  $$(REVEAL).forEach(function(el){ if(!el.closest(".mq-row")) rev.observe(el); });
  // focus never lands on something still hidden
  document.addEventListener("focusin", function(e){ var el = e.target.closest(REVEAL); if(el) el.classList.add("in"); });
} else {
  $$(REVEAL).forEach(function(el){ el.classList.add("in"); });
}

/* ---------- fee finder (from the main site): reads the published tables, so there is one source of prices ---------- */
var finder = $("#feeFinder"), feeTables = $$("#fees .tbl");
if(finder && feeTables.length === 2){
  finder.hidden = false;
  $("#fees").classList.add("has-finder");
  var feeBlocks = feeTables.map(function(t){ return t.closest(".fee-block"); });
  var fPrice = $("#finderPrice"), fNote = $("#finderNote"), fStatus = $("#finderStatus");
  if(new Date() >= new Date("2027-09-01T00:00:00")){ var late = $('input[name="ff-rate"][value="late"]', finder); if(late) late.checked = true; }
  var shown = null, picked = null, countId = 0;
  var choice = function(name){ return $('input[name="' + name + '"]:checked', finder).value; };
  var money = function(n, rupees){ return rupees ? "₹" + n.toLocaleString("en-IN") : "$" + n.toLocaleString("en-US"); };
  var updateFee = function(){
    var table = feeTables[choice("ff-package") === "member" ? 1 : 0];
    var cat = Number(choice("ff-category")), rupees = choice("ff-origin") === "indian", early = choice("ff-rate") === "early";
    var cell = table.tBodies[0].rows[cat].cells[(rupees ? 1 : 3) + (early ? 0 : 1)];
    var amount = Number(cell.textContent.replace(/[^0-9]/g, ""));
    if(picked) picked.classList.remove("is-picked");
    picked = cell; picked.classList.add("is-picked");
    feeBlocks.forEach(function(b, i){ b.classList.toggle("is-off", feeTables[i] !== table); });
    var scroller = cell.closest(".tbl-scroll");
    if(scroller && scroller.scrollWidth > scroller.clientWidth) scroller.scrollTo({ left: cell.offsetLeft - (scroller.clientWidth - cell.offsetWidth) / 2 - 40, behavior: RM ? "auto" : "smooth" });
    var msg = early ? "Early bird rate, until 31 August 2027." : "Late rate, 1 September to 31 October 2027.";
    if(cat === 1) msg += " ID proof required.";
    fNote.textContent = msg; fStatus.textContent = money(amount, rupees) + ". " + msg;
    // the price counts to its new value in 320ms: quick enough to read as an answer, not a show
    var from = shown === null || shown.rupees !== rupees || RM ? amount : shown.amount;
    shown = { amount: amount, rupees: rupees };
    cancelAnimationFrame(countId);
    var t0 = null;
    (function step(now){
      if(t0 === null) t0 = now || 0;
      var t = from === amount ? 1 : Math.min(1, ((now || t0) - t0) / 320);
      fPrice.textContent = money(Math.round(from + (amount - from) * ease(t)), rupees);
      if(t < 1) countId = requestAnimationFrame(step);
    })();
  };
  finder.addEventListener("change", updateFee);
  updateFee();
}

/* ---------- hero countdown to the opening, 14 December 2027 IST: days, hours, minutes, refreshed each minute ---------- */
var heroCount = $("#heroCount");
if(heroCount){
  var OPENS = Date.parse("2027-12-14T00:00:00+05:30"), CLOSES = Date.parse("2027-12-17T00:00:00+05:30");
  var countLabel = "";
  var drawCount = function(){
    var now = Date.now(), left = OPENS - now;
    if(now >= CLOSES){ heroCount.hidden = true; return; }
    if(left <= 0){ heroCount.innerHTML = '<span class="to">Happening now</span>'; heroCount.hidden = false; return; }
    var d = Math.floor(left / 864e5), h = Math.floor(left % 864e5 / 36e5), m = Math.floor(left % 36e5 / 6e4);
    heroCount.innerHTML = "<span><b>" + d + "</b>days</span><span><b>" + h + "</b>hrs</span><span><b>" + (m < 10 ? "0" : "") + m + "</b>min</span><span class=\"to\">to the opening</span>";
    var label = d + " days to the conference";
    if(label !== countLabel){ countLabel = label; heroCount.setAttribute("aria-label", label); }
    heroCount.setAttribute("role", "timer"); heroCount.hidden = false;
  };
  drawCount();
  setTimeout(function(){ drawCount(); setInterval(drawCount, 6e4); }, 6e4 - Date.now() % 6e4);
}

/* ---------- sponsorship benefits on a phone: one tier at a time ----------
 * Built from the comparison table (the one source): a row of tier buttons and that tier's benefits as a list, what
 * it includes first, then what it does not. CSS shows it instead of the table on narrow screens. */
(function(){
  var table = $(".spo-table table");
  if(!table) return;
  var tiers = $$("thead th", table).slice(1).map(function(th){ return th.textContent.trim(); });
  var rows = $$("tbody tr", table).map(function(tr){
    return { label: tr.cells[0].textContent.trim(), cells: Array.prototype.slice.call(tr.cells, 1) };
  });
  var box = document.createElement("div"); box.className = "spo-tiers";
  var bar = document.createElement("div"); bar.className = "spo-tabs"; bar.setAttribute("role", "tablist"); bar.setAttribute("aria-label", "Sponsorship tier");
  var panel = document.createElement("div"); panel.className = "spo-panel"; panel.setAttribute("role", "tabpanel"); panel.id = "spoPanel";
  var tabs = tiers.map(function(name, t){
    var b = document.createElement("button"); b.type = "button"; b.className = "spo-tab"; b.textContent = name;
    b.setAttribute("role", "tab"); b.setAttribute("aria-controls", "spoPanel"); b.id = "spoTab" + t;
    b.addEventListener("click", function(){
      show(t, true);
      // if the list had been read partway down, bring the new tier's list to its start, just under the buttons
      var top = panel.getBoundingClientRect().top, under = bar.getBoundingClientRect().bottom + 12;
      if(top < under){ var y = scrollY() + top - under; if(lenis) lenis.scrollTo(y, { immediate:true }); else window.scrollTo(0, y); }
    });
    b.addEventListener("keydown", function(e){
      var k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if(k){ e.preventDefault(); var n = (t + k + tiers.length) % tiers.length; show(n, true); tabs[n].focus(); }
    });
    bar.appendChild(b); return b;
  });
  function esc(s){ var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
  function show(t, animate){
    tabs.forEach(function(b, i){ b.setAttribute("aria-selected", i === t ? "true" : "false"); b.tabIndex = i === t ? 0 : -1; });
    panel.setAttribute("aria-labelledby", "spoTab" + t);
    var yes = [], no = [];
    rows.forEach(function(r){
      var c = r.cells[t];
      if(c.classList.contains("no")) no.push("<li>" + esc(r.label) + "</li>");
      else if(c.classList.contains("yes")) yes.push('<li class="tick"><span class="k">' + esc(r.label) + "</span></li>");
      else yes.push('<li' + (c.classList.contains("n") ? ' class="num"' : "") + '><span class="k">' + esc(r.label) + '</span><span class="v">' + esc(c.textContent.trim()) + "</span></li>");
    });
    panel.innerHTML = '<ul class="spo-has">' + yes.join("") + "</ul>" +
      (no.length ? '<p class="spo-no-k">Not included in ' + esc(tiers[t]) + '</p><ul class="spo-no">' + no.join("") + "</ul>" : "");
    if(animate && !RM){ panel.classList.remove("fresh"); void panel.offsetWidth; panel.classList.add("fresh"); }
    $$("li", panel).forEach(function(li, i){ li.style.setProperty("--i", Math.min(i, 12)); });
  }
  box.appendChild(bar); box.appendChild(panel);
  $(".spo-table").after(box);
  show(0, false);
})();

/* ---------- each track row starts an abstract for that track (from the main site) ---------- */
var abstractOpener = $('a[data-open="abstract"]'), trackSelect = $("#a-track"), abstractDialog = $("#dlgAbstract");
if(abstractOpener && trackSelect && abstractDialog && abstractDialog.showModal){
  $$(".track-list li").forEach(function(row){
    var title = row.lastChild.textContent.trim();
    var go = document.createElement("button");
    go.type = "button"; go.className = "tk-go";
    go.setAttribute("aria-label", "Submit abstract: " + title);
    go.innerHTML = '<span aria-hidden="true">Submit abstract <span class="ar">&rarr;</span></span>';
    go.addEventListener("click", function(){
      abstractOpener.click();
      trackSelect.value = title;
      abstractDialog.addEventListener("close", function(){ go.focus({ preventScroll:true }); }, { once:true });
    });
    row.appendChild(go);
  });
}

/* ---------- dates answer "how long from now?" on hover (from the main site) ---------- */
if(window.matchMedia && matchMedia("(hover: hover)").matches){
  $$(".tl-item").forEach(function(item){
    var small = $(".tl-date small", item), time = $("time", item);
    if(!small || !time) return;
    var year = small.textContent, when = new Date(time.getAttribute("datetime") + "T00:00:00");
    item.addEventListener("mouseenter", function(){
      var d = Math.ceil((when - new Date()) / 864e5);
      small.textContent = d > 1 ? "in " + d + " days" : d === 1 ? "tomorrow" : d === 0 ? "today" : "passed";
    });
    item.addEventListener("mouseleave", function(){ small.textContent = year; });
  });
}

/* ---------- forms: smooth scroll pauses while one is open, so the form scrolls itself ---------- */
$$("dialog.dlg").forEach(function(d){
  d.setAttribute("data-lenis-prevent", "");
  d.addEventListener("close", function(){ if(lenis) lenis.start(); });
});
$$("[data-open]").forEach(function(a){ a.addEventListener("click", function(){ closeMenu(); if(lenis) lenis.stop(); }); });

/* ---------- footer uncovered from under the page (only when it fits the screen) ---------- */
var foot = $("footer.foot");
function footer(){
  var h = foot.offsetHeight;
  var fits = h < window.innerHeight - 40;
  doc.classList.toggle("has-reveal", fits && !RM);
  doc.style.setProperty("--foot-h", h + "px");
}
function footLabel(){
  var mid = window.innerHeight / 2;
  if(scrollY() + window.innerHeight >= document.documentElement.scrollHeight - foot.offsetHeight * 0.5){ setLabel("Contact"); return; }
  var name = "Home";
  for(var i = 0; i < labelled.length; i++){ if(labelled[i].getBoundingClientRect().top <= mid) name = labelled[i].getAttribute("data-label"); }
  setLabel(name);
}

/* ---------- About: a pinned story, as on the main site ----------
 * The section holds still while three steps play with the scroll: the introduction inks in word by word, the theme
 * takes the screen with its letters rising, then each objective takes the screen in turn with a counter. It runs
 * only when every step fits the screen (shrinking the type a little if needed); otherwise it is plain text. */
var story = null;
(function(){
  var section = $("#about"), pin = section && $(".story-pin", section), panes = section && $(".story-panes", section);
  var intro = section && $(".story-intro", section), lede = section && $(".about-lede", section), theme = section && $(".story-theme", section);
  var goals = section && $(".objectives", section), items = section ? $$(".obj li", section) : [];
  var stText = $("#statement");
  if(RM || !panes || !intro || !lede || !theme || !goals || !items.length || !stText) return;

  var words = lede.textContent.trim().split(/\s+/);
  // screen readers read the whole text once from a hidden copy; the inked words are decoration
  var ledeText = document.createElement("span"); ledeText.className = "vh"; ledeText.textContent = lede.textContent.trim();
  lede.textContent = ""; lede.appendChild(ledeText);
  var inks = words.map(function(w, i){
    var span = document.createElement("span"); span.className = "ink"; span.textContent = w; span.setAttribute("aria-hidden", "true");
    lede.appendChild(span);
    if(i < words.length - 1) lede.appendChild(document.createTextNode(" "));
    return span;
  });

  // each fact beside the introduction lights when the ink reaches its word
  var facts = $$(".about-facts > div", section).map(function(el){
    var at = words.indexOf(el.getAttribute("data-at"));
    return { el:el, at: at < 0 ? words.length - 1 : at };
  });

  // the theme: characters grouped by word, so lines break between words
  var chars = [], tWords = stText.textContent.trim().split(/\s+/);
  var stCopy = document.createElement("span"); stCopy.className = "vh"; stCopy.textContent = stText.textContent.trim();
  stText.textContent = ""; stText.appendChild(stCopy);
  tWords.forEach(function(w, wi){
    var ws = document.createElement("span"); ws.className = "w"; ws.setAttribute("aria-hidden", "true");
    Array.prototype.forEach.call(w, function(ch){ var c = document.createElement("span"); c.className = "c"; c.textContent = ch; ws.appendChild(c); chars.push(c); });
    stText.appendChild(ws);
    if(wi < tWords.length - 1) stText.appendChild(document.createTextNode(" "));
  });

  // "1 / 5" and five short bars, under the Objectives label
  var count = document.createElement("div"); count.className = "story-count"; count.setAttribute("aria-hidden", "true"); count.hidden = true;
  var number = document.createElement("span"); count.appendChild(number);
  var bars = items.map(function(){ var i = document.createElement("i"); i.appendChild(document.createElement("b")); count.appendChild(i); return i.firstChild; });
  goals.insertBefore(count, goals.children[1]);

  story = { section:section, pin:pin, panes:panes, intro:intro, facts:facts, lede:lede, theme:theme, goals:goals, items:items, inks:inks, chars:chars, count:count, number:number, bars:bars, on:false };
})();
function resetStory(){
  var s = story;
  [s.intro, s.theme, s.goals].concat(s.items).forEach(function(el){ el.style.opacity = ""; el.style.transform = ""; });
  s.inks.forEach(function(w){ w.style.removeProperty("--i"); w._v = null; });
  s.facts.forEach(function(f){ f.el.style.removeProperty("--f"); f.el._v = null; });
  s.chars.forEach(function(c){ c.style.opacity = ""; c.style.transform = ""; c._v = null; });
}
// The story writes a style only when its value changes: most of ~170 words and ~80 letters are settled on any frame,
// and rewriting them all every frame is what made touch scrolling stutter on phones.
function putVar(el, name, v){ if(el._v !== v){ el._v = v; el.style.setProperty(name, v); } }
// On a touch screen the About story is not pinned to the scroll (redrawing ~250 words and letters per frame lags the
// finger). It is plain text that plays on its own clock as each part arrives: the introduction inks in word by word,
// the theme's letters rise, each objective rises in turn. CSS transitions only; nothing runs per scroll frame.
var timedStory = false;
function playStory(){
  var s = story; timedStory = true;
  s.section.classList.add("tplay");
  s.inks.forEach(function(w, i){ w.style.setProperty("--n", i); });
  s.chars.forEach(function(c, i){ c.style.setProperty("--k", i); });
  var parts = [s.intro, s.theme].concat(s.items);
  if(!("IntersectionObserver" in window)){ parts.forEach(function(el){ el.classList.add("on"); }); return; }
  var io = new IntersectionObserver(function(es){
    es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add("on"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -18% 0px" });
  parts.forEach(function(el){ io.observe(el); });
}
function layoutStory(){
  if(!story) return;
  if(TOUCH){ if(!timedStory) playStory(); return; }
  var s = story, fits = false;
  s.section.classList.add("story"); s.count.hidden = false;
  resetStory();
  [1, .92, .84, .76].some(function(scale){
    s.section.style.setProperty("--story-scale", scale);
    var room = s.panes.clientHeight - 8, tallest = 0;
    s.items.forEach(function(item){ tallest = Math.max(tallest, item.offsetHeight); });
    var goalsHead = s.goals.offsetHeight - $(".obj", s.goals).offsetHeight;
    fits = s.intro.offsetHeight <= room && s.theme.offsetHeight <= room && tallest + goalsHead <= room;
    return fits;
  });
  s.on = fits;
  if(!fits){ s.section.classList.remove("story"); s.section.style.removeProperty("--story-scale"); s.count.hidden = true; resetStory(); }
}
function drawStory(){
  var s = story, box = s.section.getBoundingClientRect();
  if(box.bottom < -100 || box.top > vh + 100) return;
  var p = clamp(-box.top / Math.max(1, s.section.offsetHeight - s.pin.offsetHeight), 0, 1);
  // 0 - .30 the introduction inks in; .30 - .36 it hands over to the theme; .36 - .52 the theme's letters rise;
  // .52 - .58 the theme hands over to the objectives; .58 - 1 one objective at a time.
  var front = clamp(p / 0.28, 0, 1) * (s.inks.length + 6);
  s.inks.forEach(function(w, i){ putVar(w, "--i", clamp((front - i) / 6, 0, 1).toFixed(2)); });
  var ledeOut = clamp((p - 0.30) / 0.05, 0, 1);
  s.facts.forEach(function(f){ putVar(f.el, "--f", clamp((front - f.at) / 6, 0, 1).toFixed(2)); });
  s.intro.style.opacity = (1 - ledeOut).toFixed(3);
  s.intro.style.transform = "translateY(" + (ledeOut * -36).toFixed(1) + "px)";
  var themeIn = clamp((p - 0.32) / 0.05, 0, 1), themeOut = clamp((p - 0.52) / 0.05, 0, 1);
  s.theme.style.opacity = Math.min(themeIn, 1 - themeOut).toFixed(3);
  s.theme.style.transform = "translateY(" + ((1 - themeIn) * 24 - themeOut * 36).toFixed(1) + "px)";
  var P = clamp((p - 0.34) / 0.14, 0, 1), N = s.chars.length, spread = 7;
  for(var k = 0; k < N; k++){
    var c = ease(clamp((P * (N + spread) - k) / spread, 0, 1));
    var ch = s.chars[k], cv = c.toFixed(3);
    if(ch._v === cv) continue;
    ch._v = cv;
    ch.style.opacity = cv;
    ch.style.transform = c >= 1 ? "" : "translateY(" + ((1 - c) * 70).toFixed(1) + "%) scale(" + (0.55 + 0.45 * c).toFixed(3) + ")";
  }
  var goalsIn = clamp((p - 0.54) / 0.04, 0, 1);
  s.goals.style.opacity = goalsIn.toFixed(3);
  s.goals.style.transform = "translateY(" + ((1 - goalsIn) * 24).toFixed(1) + "px)";
  var START = 0.58, SPAN = (1 - START) / s.items.length, current = 0;
  s.items.forEach(function(item, i){
    var d = (p - (START + SPAN * (i + 0.5))) / SPAN;
    if(i === 0 && d < 0) d = 0;                       // the first waits for its turn to end
    if(i === s.items.length - 1 && d > 0) d = 0;      // the last stays as the section leaves
    var extra = Math.max(0, Math.abs(d) - 0.3);
    item.style.opacity = clamp(1 - extra / 0.2, 0, 1).toFixed(3);   // gone by the handover, so two never overlap
    item.style.transform = "translateY(" + ((d < 0 ? 1 : -1) * extra * 110).toFixed(1) + "px)";
    if(p >= START + SPAN * i) current = i;
    s.bars[i].style.transform = "scaleX(" + clamp((p - START - SPAN * i) / SPAN, 0, 1).toFixed(3) + ")";
  });
  s.number.textContent = (current + 1) + " / " + s.items.length;
}

/* ---------- scroll-linked frame: blobs, statement, about pill ---------- */
var BLOBS = [
  [62,38,55,45, 40,62,38,60],
  [38,62,40,60, 60,35,65,40],
  [55,45,35,65, 35,65,55,45],
  [30,70,60,40, 55,40,60,45]
];
var OVAL = [50,50,50,50, 50,50,50,50];
var medias = $$(".work-media"), about = $(".about-media");

/* ---------- venue: scroll-expand (a vanilla port of React Bits' ScrollExpand) ----------
 * Over the first 1.2 screens of scroll the frame opens from a card to full bleed and the photograph eases from
 * 1.35x to 1x; the title lifts away from 10% to 42%, before the frame reaches it; the details fade in from 68%. It then holds for .35 screens. */
var sx = $("#venueExpand"), sxParts = null;
if(sx){
  // On a touch screen the venue is not pinned: a pinned stage redrawn from the scroll looks stuck under the finger,
  // so phones get the still version (the photograph whole, the details under it), as with reduced motion.
  if(RM || TOUCH) sx.classList.add("static");
  else { sxParts = { frame: $(".sx-frame", sx), media: $(".sx-media", sx), scrim: $(".sx-scrim", sx), title: $(".sx-title", sx), hint: $(".sx-hint", sx), overlay: $(".sx-overlay", sx) }; }
}
/* ---------- hero text answers the scroll, like the mark beside it ----------
 * As the hero scrolls away the three title lines part sideways, alternating direction and further for each line,
 * the way the mark's pieces part; the lines above and the buttons below lift a little faster and fade first.
 * Uses the `translate` property, so the load entrance (on `transform`) is untouched. Off under reduced motion. */
var heroParts = RM ? null : {
  lines: $$(".hero-title .line"),
  above: $$(".hero-chips, .hero-kicker"),
  below: $$(".hero-cta")
};
var LINE_SHIFT = [-0.05, 0.08, -0.11];     // fraction of the screen width each line travels by the end
function fade(el, v){
  if(TOUCH) el.style.opacity = v == null ? "" : v;
  else el.style.filter = v == null ? "" : "opacity(" + v + ")";
}
function drawHeroText(y){
  var k = smoothstep(0, vh * 0.9, y), w = window.innerWidth;
  heroParts.lines.forEach(function(l, i){
    l.style.translate = (LINE_SHIFT[i % 3] * w * k).toFixed(1) + "px " + (-y * 0.12).toFixed(1) + "px";
    l.style.opacity = (1 - 0.55 * k).toFixed(3);
  });
  heroParts.above.forEach(function(el){ el.style.translate = "0 " + (-y * 0.28).toFixed(1) + "px"; fade(el, y > 0 ? (1 - smoothstep(0, vh * 0.45, y)).toFixed(3) : null); });
  heroParts.below.forEach(function(el){ el.style.translate = "0 " + (-y * 0.06).toFixed(1) + "px"; fade(el, y > 0 ? (1 - smoothstep(vh * 0.1, vh * 0.6, y)).toFixed(3) : null); });
}
function smoothstep(a, b, x){ var t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); }
function drawExpand(){
  var r = sx.getBoundingClientRect();
  if(r.bottom < -50 || r.top > vh + 50) return;
  var p = clamp(-r.top / (vh * 1.2), 0, 1), e = smoothstep(0, 1, p), narrow = window.innerWidth < 760;
  var sw = narrow ? 84 : 42, shh = narrow ? 46 : 58;           // the resting card, as % of the stage
  var w = sw + (100 - sw) * e, h = shh + (100 - shh) * e, rad = 24 * (1 - e);
  var X = sxParts;
  var z = 1.35 - 0.35 * e;
  X.frame.style.clipPath = "inset(" + ((100 - h) / 2).toFixed(2) + "% " + ((100 - w) / 2).toFixed(2) + "% " + ((100 - h) / 2).toFixed(2) + "% " + ((100 - w) / 2).toFixed(2) + "% round " + rad.toFixed(1) + "px)";
  X.media.style.transform = "scale(" + z.toFixed(4) + ")";
  X.scrim.style.opacity = e.toFixed(3);
  var out = smoothstep(0.1, 0.42, p);      // the title clears before the opening frame reaches it
  X.title.style.opacity = (1 - out).toFixed(3);
  X.title.style.transform = "translate3d(0," + (-28 * out).toFixed(1) + "px,0) scale(" + (1 + 0.06 * out).toFixed(4) + ")";
  var gone = smoothstep(0, 0.12, p);
  X.hint.style.opacity = (1 - gone).toFixed(3);
  var inn = smoothstep(0.68, 1, p);
  X.overlay.style.opacity = inn.toFixed(3);
  X.overlay.style.transform = "translate3d(0," + (18 * (1 - inn)).toFixed(1) + "px,0)";
  X.overlay.style.visibility = inn > 0.02 ? "visible" : "hidden";   // links are not focusable until they show
}
// The four pieces of the SBRS mark part a little as the hero scrolls away: [x, y, degrees] per 100px of scroll.
// On top of that drift each piece has its own spring (see "the mark" below): pushed, dragged or burst, it springs home.
var pieces = $$(".mark .pc"), DRIFT = [[-6,4,-2],[5,-3,1.5],[-3,7,1],[7,-8,-2.5]];
var drift = pieces.map(function(){ return [0,0,0]; });
var phys = pieces.map(function(){ return { x:0, y:0, r:0, vx:0, vy:0, vr:0 }; });
function place(i){
  var d = drift[i], s = phys[i];
  pieces[i].style.transform = "translate(" + (d[0] + s.x).toFixed(1) + "px," + (d[1] + s.y).toFixed(1) + "px) rotate(" + (d[2] + s.r).toFixed(2) + "deg)";
}
function radius(a){ return a[0]+"% "+a[1]+"% "+a[2]+"% "+a[3]+"% / "+a[4]+"% "+a[5]+"% "+a[6]+"% "+a[7]+"%"; }

/* ---------- highlight photographs: printed layer by layer, like a bioprinter ----------
 * As a photograph scrolls in, it builds from the bottom up in visible layers while a green nozzle line and its
 * print head sweep across the layer being laid down; meanwhile the blob settles into an oval. m._s is the scroll
 * progress (0 to 1); m._p is the print, which runs while the photograph is on screen. */
var LAYERS = 18;
function shapeMedia(m){
  var s = m._s == null ? 1 : m._s;
  var from = BLOBS[+m.getAttribute("data-blob") % BLOBS.length], cur = [];
  for(var i = 0; i < 8; i++) cur.push((from[i] + (OVAL[i] - from[i]) * s).toFixed(2));
  m.style.borderRadius = radius(cur);
  m.style.transform = "scale(" + (0.8 + 0.2 * s).toFixed(4) + ")";
  var img = m._img || (m._img = m.querySelector("img")), noz = m._noz;
  img.style.transform = "scale(" + (1.18 - 0.1 * s).toFixed(4) + ")";
  var built = (m._p == null ? 1 : m._p) * LAYERS, done = Math.floor(built), part = built - done;
  if(done >= LAYERS){ img.style.clipPath = ""; noz.style.opacity = "0"; return; }
  // finished layers are whole; the layer being printed shows as far as the head has travelled
  var top = (1 - done / LAYERS) * 100, layerTop = (1 - (done + 1) / LAYERS) * 100;
  var ltr = done % 2 === 0, headX = (ltr ? part : 1 - part) * 100;
  img.style.clipPath = "polygon(0 100%,0 " + top.toFixed(2) + "%," +
    (ltr ? "0 " + top.toFixed(2) + "%,0 " + layerTop.toFixed(2) + "%," + headX.toFixed(2) + "% " + layerTop.toFixed(2) + "%," + headX.toFixed(2) + "% " + top.toFixed(2) + "%,"
         : headX.toFixed(2) + "% " + top.toFixed(2) + "%," + headX.toFixed(2) + "% " + layerTop.toFixed(2) + "%,100% " + layerTop.toFixed(2) + "%,100% " + top.toFixed(2) + "%,") +
    "100% " + top.toFixed(2) + "%,100% 100%)";
  noz.style.opacity = "1";
  noz.style.transform = "translateY(" + (layerTop / 100 * (m._h || m.offsetHeight)).toFixed(1) + "px)";
  noz.firstChild.style.left = headX.toFixed(2) + "%";
}
// On a touch screen the page scrolls on its own thread; an effect redrawn from the scroll position lags the finger and
// repaints the photograph every frame. So there the print plays once as the photograph arrives, as a CSS transition.
if(TOUCH && !RM && "IntersectionObserver" in window){
  doc.classList.add("touch-print");
  var printIO = new IntersectionObserver(function(es){
    es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add("printed"); printIO.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -15% 0px" });
  medias.forEach(function(m){ printIO.observe(m); });
}
medias.forEach(function(m){
  var noz = document.createElement("span"), head = document.createElement("i");
  noz.className = "nozzle"; noz.setAttribute("aria-hidden", "true");
  noz.appendChild(head); m.appendChild(noz); m._noz = noz;
});
function frame(){
  vh = window.innerHeight;
  var y = scrollY();
  if(y < vh * 1.3 && !TOUCH) pieces.forEach(function(p, i){
    var d = DRIFT[i], k = y / 100;
    drift[i] = [d[0] * k, d[1] * k, d[2] * k];
    place(i);
  });
  // On a touch screen the hero text does not follow the finger: past a quarter screen the lines part on their own clock
  // (a CSS transition) and come back together at the top.
  if(SDA){}
  else if(heroParts && TOUCH){ if(y > 0) heroEl.classList.add("tpart"); heroEl.classList.toggle("parted", y > vh * 0.22); }
  else if(heroParts && y < vh * 1.3) drawHeroText(y);
  // every box is read before any style is written, so the frame costs one layout, not one per photograph
  var boxes = TOUCH ? [] : medias.map(function(m){ var r = m.getBoundingClientRect(); m._h = m.offsetHeight; return r; });
  if(!TOUCH) medias.forEach(function(m, mi){
    var r = boxes[mi];
    if(r.bottom < -100 || r.top > vh + 100) return;
    var enter = clamp((vh - r.top) / (vh * 0.8), 0, 1), leave = clamp(r.bottom / (vh * 0.55), 0, 1);
    m._s = ease(Math.min(enter, leave));
    // the print runs on the plain scroll position, from when the frame's top is 85% down the screen to 25% down
    m._p = clamp((vh * 0.85 - r.top) / (vh * 0.6), 0, 1);
    shapeMedia(m);
  });
  if(story && story.on) drawStory();
  if(sxParts) drawExpand();
  // The marquee moves only with the scroll, and is framed on its words: when the band sits at the middle of the
  // screen, "Conference highlights" is whole and centred; it slides a little either side as the band passes.
  if(track){
    var tr = track.parentNode.getBoundingClientRect();
    if(tr.bottom > 0 && tr.top < vh){
      var fromMid = (tr.top + tr.height / 2) - vh / 2;
      if(marqueeC == null){ var word = track.children[2]; marqueeC = window.innerWidth / 2 - (word.offsetLeft + word.offsetWidth / 2); }
      var centred = marqueeC;
      if(SDA){ if(track._mc !== centred){ track._mc = centred; track.style.setProperty("--mc", centred.toFixed(1) + "px"); } return; }
      track.style.transform = "translate3d(" + (centred + fromMid * 0.5).toFixed(1) + "px,0,0)";
    }
  }
}
var track = $(".marquee .marquee-track"), marqueeC = null;

/* ---------- the mark: pieces shy away from the cursor, can be dragged, burst on a click, and spring home ---------- */
var markEl = $(".mark"), hint = $(".mark-hint"), heroEl = $(".hero");
var pointer = null, held = -1, grab = null, physFrame = 0, hinted = false;
var FINE = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
function unit(){ return markEl.getBoundingClientRect().width / 236; }       // screen px per SVG unit
// The physics steps at a fixed 60 per second whatever the screen's refresh rate, so it feels the same on every display.
var lastPhys = 0;
function physStep(now){
  physFrame = 0;
  var steps = lastPhys ? Math.max(1, Math.min(4, Math.round((now - lastPhys) / 16.67))) : 1;
  lastPhys = now;
  var u = unit(), busy = held >= 0;
  pieces.forEach(function(p, i){
    var s = phys[i];
    if(i === held) return;
    var push = null;
    if(pointer){
      var r = p.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = cx - pointer.x, dy = cy - pointer.y, d = Math.sqrt(dx * dx + dy * dy) || 1, R = 170;
      if(d < R){ var f = Math.pow(1 - d / R, 2) * 1.6 / u; push = [dx / d * f, dy / d * f, (dx > 0 ? 1 : -1) * f * 0.25]; busy = true; }
    }
    for(var n = 0; n < steps; n++){
      // a soft spring home: a burst flies out and settles over about a second
      s.vx += -0.012 * s.x - 0.075 * s.vx;
      s.vy += -0.012 * s.y - 0.075 * s.vy;
      s.vr += -0.012 * s.r - 0.075 * s.vr;
      if(push){ s.vx += push[0]; s.vy += push[1]; s.vr += push[2]; }   // a soft push away from the cursor
      s.x += s.vx; s.y += s.vy; s.r += s.vr;
    }
    if(Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.r) * 0.2 > 0.05) busy = true;
    else { s.x = s.y = s.r = s.vx = s.vy = s.vr = 0; }
    place(i);
  });
  if(busy) physFrame = requestAnimationFrame(physStep); else lastPhys = 0;
}
function physKick(){ if(!physFrame) physFrame = requestAnimationFrame(physStep); }
function burst(){
  var u = unit(), m = markEl.getBoundingClientRect(), mx = m.left + m.width / 2, my = m.top + m.height / 2;
  pieces.forEach(function(p, i){
    var r = p.getBoundingClientRect(), dx = r.left + r.width / 2 - mx, dy = r.top + r.height / 2 - my, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var k = (18 + Math.random() * 8) / u;
    phys[i].vx += dx / d * k; phys[i].vy += dy / d * k; phys[i].vr += (Math.random() - 0.5) * 9;
  });
  physKick();
}
if(markEl && !RM){
  markEl.classList.add("live");
  heroEl.addEventListener("pointermove", function(e){
    if(e.pointerType !== "mouse") return;
    pointer = { x: e.clientX, y: e.clientY };
    var m = markEl.getBoundingClientRect();
    var near = e.clientX > m.left - 80 && e.clientX < m.right + 80 && e.clientY > m.top - 80 && e.clientY < m.bottom + 80;
    if(near){ physKick(); if(hint && !hinted && FINE){ hint.classList.add("on"); } }
  }, { passive: true });
  heroEl.addEventListener("pointerleave", function(){ pointer = null; physKick(); });
  pieces.forEach(function(p, i){
    p.addEventListener("pointerdown", function(e){
      e.preventDefault();
      held = i; grab = { x: e.clientX, y: e.clientY, sx: phys[i].x, sy: phys[i].y, moved: 0, lx: e.clientX, ly: e.clientY };
      p.setPointerCapture(e.pointerId); p.classList.add("held");
      if(hint){ hinted = true; hint.classList.remove("on"); }
      physKick();
    });
    p.addEventListener("pointermove", function(e){
      if(held !== i) return;
      var u = unit();
      phys[i].x = grab.sx + (e.clientX - grab.x) / u;
      phys[i].y = grab.sy + (e.clientY - grab.y) / u;
      phys[i].vx = (e.clientX - grab.lx) / u; phys[i].vy = (e.clientY - grab.ly) / u;
      grab.moved = Math.max(grab.moved, Math.abs(e.clientX - grab.x) + Math.abs(e.clientY - grab.y));
      grab.lx = e.clientX; grab.ly = e.clientY;
      place(i);
    });
    function release(){
      if(held !== i) return;
      held = -1; p.classList.remove("held");
      if(grab.moved < 5) burst();        // a click, not a drag: the mark bursts and reassembles
      physKick();
    }
    p.addEventListener("pointerup", release);
    p.addEventListener("pointercancel", release);
  });
}

/* ---------- magnetic buttons and the lit logo cards (pointer devices only) ---------- */
if(!RM && FINE){
  $$(".hero-cta .btn-pill, .foot-cta .btn-pill").forEach(function(b){
    b.classList.add("mag");
    b.addEventListener("pointermove", function(e){
      var r = b.getBoundingClientRect();
      var tx = clamp((e.clientX - (r.left + r.width / 2)) * 0.25, -10, 10), ty = clamp((e.clientY - (r.top + r.height / 2)) * 0.35, -8, 8);
      b.classList.add("pull"); b.style.setProperty("--tx", tx.toFixed(1) + "px"); b.style.setProperty("--ty", ty.toFixed(1) + "px");
    });
    b.addEventListener("pointerleave", function(){ b.classList.remove("pull"); b.style.setProperty("--tx", "0px"); b.style.setProperty("--ty", "0px"); });
  });
  // the organizer cards are links, so they answer the cursor; plain information cards do not
  $$(".org").forEach(function(o){
    o.addEventListener("pointermove", function(e){
      var r = o.getBoundingClientRect();
      o.style.setProperty("--mx", (e.clientX - r.left).toFixed(0) + "px"); o.style.setProperty("--my", (e.clientY - r.top).toFixed(0) + "px");
    });
  });
}

/* ---------- wiring ---------- */
var pending = false;
function onScroll(){ if(pending) return; pending = true; requestAnimationFrame(function(){ pending = false; footLabel(); if(!RM) frame(); }); }
if(lenis) lenis.on("scroll", onScroll);
window.addEventListener("scroll", onScroll, { passive: true });
// The story is laid out again only when the width changes, or the height by more than a phone's address bar.
var lastW = window.innerWidth, lastH = window.innerHeight;
window.addEventListener("resize", function(){
  marqueeC = null;
  footer();
  if(window.innerWidth !== lastW || Math.abs(window.innerHeight - lastH) > 120){ lastW = window.innerWidth; lastH = window.innerHeight; layoutStory(); }
  if(!RM) frame();
}, { passive: true });
layoutStory();
footer(); footLabel(); if(!RM) frame();
if(document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ marqueeC = null; footer(); layoutStory(); if(!RM) frame(); });
window.addEventListener("load", footer);

// the hero enters once the fonts are in, so its lines rise in their own shapes
function ready(){ requestAnimationFrame(function(){ doc.classList.add("ready"); }); }
if(document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise(function(r){ setTimeout(r, 900); })]).then(ready); else ready();
})();
