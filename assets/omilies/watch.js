/* ==========================================================================
   lakip.eu — Watch Page Script (Suggested Talks + Share / Copy Link)
   Reads ../data/omilies.json so it works identically locally & on GitHub Pages.
   ========================================================================== */
(function () {
  "use strict";

  var DATA_URL = "../data/omilies.json";
  var LOGO_FALLBACK = "../assets/images/new-rounded-logo-187x128.jpg";
  var MAX_SUGGESTIONS = 8;

  var GREEK_MONTHS_SHORT = [
    "", "Ιαν", "Φεβ", "Μαρ", "Απρ", "Μαΐ", "Ιουν",
    "Ιουλ", "Αυγ", "Σεπ", "Οκτ", "Νοε", "Δεκ"
  ];

  function formatDate(talk) {
    if (talk.date_display) return talk.date_display;
    var d = talk.date || "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      var p = d.split("-");
      return p[2] + "/" + p[1] + "/" + p[0];
    }
    if (/^\d{4}-\d{2}$/.test(d)) {
      var p2 = d.split("-");
      return p2[1] + "/" + p2[0];
    }
    return talk.year ? String(talk.year) : "";
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function toRelativeHref(pageUrl) {
    if (!pageUrl) return "../page28.html";
    if (pageUrl.indexOf("omilies/") === 0) {
      return pageUrl.slice("omilies/".length);
    }
    return "../" + pageUrl;
  }

  function setupCopyLink() {
    var btn = document.getElementById("watch-copy-link");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var url = window.location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          var orig = btn.textContent;
          btn.textContent = "Αντιγράφηκε!";
          setTimeout(function () { btn.textContent = orig; }, 2000);
        });
      }
    });
  }

  function renderSuggestions(talks, currentId, currentYear) {
    var list = document.getElementById("watch-suggested-list");
    if (!list) return;

    var pool = talks.filter(function (t) {
      return !t.hidden && t.id !== currentId && t.status === "available" && !!t.video_url;
    });

    // Mix: up to 2 featured classics + up to 3 same-year + random others
    var picked = [];
    var seen = {};

    function take(candidates, limit) {
      var shuffled = shuffle(candidates);
      for (var i = 0; i < shuffled.length && picked.length < MAX_SUGGESTIONS && limit > 0; i++) {
        var t = shuffled[i];
        if (!seen[t.id]) {
          seen[t.id] = true;
          picked.push(t);
          limit--;
        }
      }
    }

    take(pool.filter(function (t) { return !!t.featured; }), 2);
    if (currentYear) {
      take(pool.filter(function (t) { return String(t.year) === String(currentYear); }), 3);
    }
    take(pool, MAX_SUGGESTIONS - picked.length);

    list.innerHTML = "";
    picked.forEach(function (t) {
      var a = document.createElement("a");
      a.className = "watch-sug-item";
      a.href = toRelativeHref(t.page_url);

      var thumb = document.createElement("div");
      thumb.className = "watch-sug-thumb";

      function showFallback() {
        thumb.innerHTML =
          '<div class="omilia-thumb-fallback">' +
          '<img src="' + LOGO_FALLBACK + '" alt="ΛΑ.ΚΙ.Π.">' +
          "</div>";
        if (t.duration_text) {
          var d = document.createElement("span");
          d.className = "watch-sug-dur";
          d.textContent = t.duration_text;
          thumb.appendChild(d);
        }
      }

      if (t.thumb_url) {
        var img = document.createElement("img");
        img.loading = "lazy";
        img.alt = t.title;
        img.src = t.thumb_url;
        img.onerror = showFallback;
        thumb.appendChild(img);
        if (t.duration_text) {
          var d = document.createElement("span");
          d.className = "watch-sug-dur";
          d.textContent = t.duration_text;
          thumb.appendChild(d);
        }
      } else {
        showFallback();
      }

      var info = document.createElement("div");
      info.className = "watch-sug-info";

      var title = document.createElement("div");
      title.className = "watch-sug-title";
      title.textContent = t.title;

      var meta = document.createElement("div");
      meta.className = "watch-sug-meta";
      var dt = formatDate(t);
      meta.textContent = (t.presenter || "Ανδρέας Πετρόπουλος") + (dt ? " • " + dt : "");

      info.appendChild(title);
      info.appendChild(meta);
      a.appendChild(thumb);
      a.appendChild(info);
      list.appendChild(a);
    });
  }

  function init() {
    setupCopyLink();
    var rootEl = document.getElementById("watch-root");
    if (!rootEl) return;
    var currentId = rootEl.getAttribute("data-omilia-id") || "";
    var currentYear = rootEl.getAttribute("data-omilia-year") || "";

    function onLoaded(data) {
      var talks = Array.isArray(data) ? data : (data.talks || []);
      renderSuggestions(talks, currentId, currentYear);
    }

    if (window.location.protocol === "file:" && window.OMILIES_DATA) {
      onLoaded(window.OMILIES_DATA);
      return;
    }

    fetch(DATA_URL, { cache: "no-cache" })
      .then(function (r) { return r.json(); })
      .then(onLoaded)
      .catch(function () {
        if (window.OMILIES_DATA) onLoaded(window.OMILIES_DATA);
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
