/* ==========================================================================
   lakip.eu — page28.html (ΟΜΙΛΙΕΣ) Dynamic Renderer
   Loads data/omilies.json and renders:
     - Accent-insensitive Greek search (monotonic + polytonic + final sigma)
     - Data-driven Year filter pills + Available-only toggle
     - Promoted shelves: Νεότερες, Διαχρονικές (featured), Σαν Σήμερα
     - Responsive thumbnail card grid with "Load More" pagination
   ========================================================================== */
(function () {
  "use strict";

  var DATA_URL = "data/omilies.json";
  var LOGO_FALLBACK = "assets/images/new-rounded-logo-187x128.jpg";
  var BATCH_SIZE = 24;

  var GREEK_MONTHS_SHORT = [
    "", "Ιαν", "Φεβ", "Μαρ", "Απρ", "Μαΐ", "Ιουν",
    "Ιουλ", "Αυγ", "Σεπ", "Οκτ", "Νοε", "Δεκ"
  ];

  var allTalks = [];
  var state = {
    query: "",
    year: "all",
    shown: BATCH_SIZE
  };

  function normalizeGreek(str) {
    if (!str) return "";
    return str
      .toString()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/['’ʼ`«»"]/g, "")
      .toLowerCase()
      .replace(/ς/g, "σ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function formatGreekDate(talk) {
    if (talk.date_display) return talk.date_display;
    var d = talk.date || "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      var parts = d.split("-");
      return parts[2] + "/" + parts[1] + "/" + parts[0];
    }
    if (/^\d{4}-\d{2}$/.test(d)) {
      var p2 = d.split("-");
      return p2[1] + "/" + p2[0];
    }
    if (/^\d{4}$/.test(d)) return d;
    return talk.year ? String(talk.year) : "";
  }

  function escapeHtml(str) {
    return (str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildCard(talk, opts) {
    opts = opts || {};
    var isAvailable = talk.status === "available" && !!talk.video_url;
    var a = document.createElement("a");
    a.className = "omilia-card" + (opts.featured ? " is-featured" : "") + (!isAvailable ? " is-missing" : "");
    a.href = talk.page_url;

    var thumbWrap = document.createElement("div");
    thumbWrap.className = "omilia-thumb-wrap";

    function showFallback() {
      thumbWrap.innerHTML =
        '<div class="omilia-thumb-fallback">' +
        '<img src="' + LOGO_FALLBACK + '" alt="ΛΑ.ΚΙ.Π.">' +
        '<span>' + (isAvailable ? "Ομιλία ΛΑ.ΚΙ.Π." : "Υπό αποκατάσταση") + "</span>" +
        "</div>";
      if (isAvailable && talk.duration_text) {
        var durEl = document.createElement("span");
        durEl.className = "omilia-duration";
        durEl.textContent = talk.duration_text;
        thumbWrap.appendChild(durEl);
      }
      if (opts.badge) {
        var bEl = document.createElement("span");
        bEl.className = "omilia-badge-top";
        bEl.textContent = opts.badge;
        thumbWrap.appendChild(bEl);
      }
    }

    if (isAvailable && talk.thumb_url) {
      var img = document.createElement("img");
      img.className = "omilia-thumb-img";
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = talk.title;
      img.src = talk.thumb_url;
      img.onerror = showFallback;
      thumbWrap.appendChild(img);

      var play = document.createElement("span");
      play.className = "omilia-play-badge";
      thumbWrap.appendChild(play);

      if (talk.duration_text) {
        var dur = document.createElement("span");
        dur.className = "omilia-duration";
        dur.textContent = talk.duration_text;
        thumbWrap.appendChild(dur);
      }
    } else {
      showFallback();
    }

    if (opts.badge) {
      var badge = document.createElement("span");
      badge.className = "omilia-badge-top";
      badge.textContent = opts.badge;
      thumbWrap.appendChild(badge);
    }

    var body = document.createElement("div");
    body.className = "omilia-card-body";

    var titleEl = document.createElement("div");
    titleEl.className = "omilia-card-title";
    titleEl.textContent = talk.title;

    var meta = document.createElement("div");
    meta.className = "omilia-card-meta";

    var pres = document.createElement("span");
    pres.textContent = talk.presenter || "Ανδρέας Πετρόπουλος";
    meta.appendChild(pres);

    var dateText = formatGreekDate(talk);
    if (dateText) {
      var dateEl = document.createElement("span");
      dateEl.className = "omilia-card-date";
      dateEl.textContent = dateText;
      meta.appendChild(dateEl);
    }

    body.appendChild(titleEl);
    body.appendChild(meta);
    a.appendChild(thumbWrap);
    a.appendChild(body);
    return a;
  }

  function getOnThisDayTalks(talks) {
    var now = new Date();
    var nowYear = now.getFullYear();
    var todayDoy = Math.floor((now - new Date(nowYear, 0, 0)) / 86400000);
    var matches = [];

    talks.forEach(function (t) {
      if (t.status !== "available" || !t.video_url) return;
      if (!t.date || !/^\d{4}-\d{2}-\d{2}$/.test(t.date)) return;
      var parts = t.date.split("-");
      var y = parseInt(parts[0], 10);
      var m = parseInt(parts[1], 10);
      var d = parseInt(parts[2], 10);
      if (y === nowYear) return;
      var ref = new Date(nowYear, m - 1, d);
      var doy = Math.floor((ref - new Date(nowYear, 0, 0)) / 86400000);
      var diff = Math.abs(doy - todayDoy);
      if (diff > 180) diff = 365 - diff;
      if (diff <= 7) {
        matches.push({ talk: t, diff: diff });
      }
    });

    matches.sort(function (a, b) {
      return a.diff - b.diff || (b.talk.year || 0) - (a.talk.year || 0);
    });
    return matches.slice(0, 12).map(function (x) { return x.talk; });
  }

  function renderShelves() {
    var container = document.getElementById("omilies-shelves");
    if (!container) return;

    var isFiltered = state.query !== "" || state.year !== "all";
    if (isFiltered) {
      container.style.display = "none";
      return;
    }
    container.style.display = "block";
    container.innerHTML = "";

    var available = allTalks.filter(function (t) {
      return t.status === "available" && !!t.video_url;
    });

    // 1. All-Time Classics (featured: true) — sleek 1-row horizontal carousel
    var classics = available.filter(function (t) { return !!t.featured; });
    if (classics.length) {
      container.appendChild(makeCarouselShelf(
        "Διαχρονικές Ομιλίες",
        "Επιλεγμένες κλασικές ομιλίες (" + classics.length + ")",
        classics,
        { featured: true, badge: "Διαχρονική" },
        {
          allLabel: "Προβολή όλων (" + classics.length + ")",
          onAllClick: function () {
            state.year = "featured";
            state.shown = BATCH_SIZE;
            updateAll();
            var gridHead = document.getElementById("omilies-all-heading");
            if (gridHead && gridHead.scrollIntoView) {
              gridHead.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }
        }
      ));
    }

    // 2. On This Day (same calendar date +/- 7 days in previous years) — 1-row carousel
    var otd = getOnThisDayTalks(available);
    if (otd.length) {
      container.appendChild(makeCarouselShelf(
        "Σαν Σήμερα",
        "Ομιλίες από την ίδια περίοδο προηγούμενων ετών",
        otd,
        { badge: "Σαν Σήμερα" },
        {}
      ));
    }
  }

  function makeCarouselShelf(title, subtitle, items, cardOpts, shelfOpts) {
    shelfOpts = shelfOpts || {};
    var sec = document.createElement("div");
    sec.className = "omilies-shelf";

    var header = document.createElement("div");
    header.className = "omilies-shelf-header";

    var hGroup = document.createElement("div");
    hGroup.className = "omilies-shelf-heading-group";
    hGroup.innerHTML =
      '<h2 class="omilies-shelf-title">' + escapeHtml(title) + "</h2>" +
      '<span class="omilies-shelf-sub">' + escapeHtml(subtitle) + "</span>";
    header.appendChild(hGroup);

    var actions = document.createElement("div");
    actions.className = "omilies-shelf-actions";

    if (shelfOpts.allLabel && shelfOpts.onAllClick) {
      var allBtn = document.createElement("button");
      allBtn.type = "button";
      allBtn.className = "omilies-shelf-all-btn";
      allBtn.textContent = shelfOpts.allLabel;
      allBtn.addEventListener("click", shelfOpts.onAllClick);
      actions.appendChild(allBtn);
    }

    var track = document.createElement("div");
    track.className = "omilies-carousel";
    items.forEach(function (t) {
      track.appendChild(buildCard(t, cardOpts));
    });

    if (items.length > 4) {
      var nav = document.createElement("div");
      nav.className = "omilies-carousel-nav";

      var prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "omilies-carousel-btn";
      prevBtn.setAttribute("aria-label", "Προηγούμενες");
      prevBtn.innerHTML = "&lsaquo;";

      var nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "omilies-carousel-btn";
      nextBtn.setAttribute("aria-label", "Επόμενες");
      nextBtn.innerHTML = "&rsaquo;";

      function syncButtons() {
        prevBtn.disabled = track.scrollLeft <= 4;
        nextBtn.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      }

      prevBtn.addEventListener("click", function () {
        track.scrollBy({ left: -Math.max(track.clientWidth * 0.85, 300), behavior: "smooth" });
      });
      nextBtn.addEventListener("click", function () {
        track.scrollBy({ left: Math.max(track.clientWidth * 0.85, 300), behavior: "smooth" });
      });
      track.addEventListener("scroll", syncButtons, { passive: true });
      setTimeout(syncButtons, 60);

      nav.appendChild(prevBtn);
      nav.appendChild(nextBtn);
      actions.appendChild(nav);
    }

    if (actions.childNodes.length) {
      header.appendChild(actions);
    }

    sec.appendChild(header);
    sec.appendChild(track);
    return sec;
  }

  function renderFilterPills() {
    var sel = document.getElementById("omilies-year-select");
    if (!sel) return;

    // Collect only years that actually exist in visible talks + featured count
    var yearCounts = {};
    var featuredCount = 0;
    allTalks.forEach(function (t) {
      if (t.featured && t.status === "available" && t.video_url) {
        featuredCount++;
      }
      if (t.year) {
        yearCounts[t.year] = (yearCounts[t.year] || 0) + 1;
      }
    });

    var years = Object.keys(yearCounts)
      .map(function (y) { return parseInt(y, 10); })
      .sort(function (a, b) { return b - a; });

    sel.innerHTML = "";
    var allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "Όλα τα έτη (" + allTalks.length + ")";
    sel.appendChild(allOpt);

    if (featuredCount > 0) {
      var featOpt = document.createElement("option");
      featOpt.value = "featured";
      featOpt.textContent = "★ Διαχρονικές (" + featuredCount + ")";
      sel.appendChild(featOpt);
    }

    years.forEach(function (y) {
      var opt = document.createElement("option");
      opt.value = String(y);
      opt.textContent = y + " (" + yearCounts[y] + ")";
      sel.appendChild(opt);
    });

    sel.value = state.year;
    sel.classList.toggle("is-active", state.year !== "all");
  }

  function getFilteredTalks() {
    var q = normalizeGreek(state.query);
    return allTalks.filter(function (t) {
      if (state.year === "featured") {
        if (!(t.featured && t.status === "available" && t.video_url)) return false;
      } else if (state.year !== "all" && String(t.year || "") !== state.year) {
        return false;
      }
      if (q && t._search.indexOf(q) === -1) {
        return false;
      }
      return true;
    });
  }

  function renderMainGrid() {
    var grid = document.getElementById("omilies-grid");
    var statusEl = document.getElementById("omilies-status");
    var loadMoreWrap = document.getElementById("omilies-load-more-wrap");
    var headingEl = document.getElementById("omilies-all-heading");
    if (!grid) return;

    var filtered = getFilteredTalks();
    var visible = filtered.slice(0, state.shown);

    if (headingEl) {
      if (state.year === "featured" && !state.query) {
        headingEl.textContent = "Διαχρονικές Ομιλίες (" + filtered.length + ")";
      } else if (state.query || state.year !== "all") {
        headingEl.textContent = "Αποτελέσματα (" + filtered.length + ")";
      } else {
        headingEl.textContent = "Όλες οι Ομιλίες (" + filtered.length + ")";
      }
    }

    if (statusEl) {
      statusEl.textContent =
        "Εμφάνιση " + visible.length + " από " + filtered.length + " ομιλίες";
    }

    grid.innerHTML = "";
    if (!visible.length) {
      grid.innerHTML =
        '<div class="omilies-empty" style="grid-column: 1 / -1;">' +
        "Δεν βρέθηκαν ομιλίες με τα επιλεγμένα κριτήρια." +
        "</div>";
    } else {
      visible.forEach(function (t) {
        grid.appendChild(buildCard(t, {}));
      });
    }

    if (loadMoreWrap) {
      loadMoreWrap.innerHTML = "";
      if (filtered.length > state.shown) {
        var remaining = filtered.length - state.shown;
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "omilies-load-more";
        btn.textContent = "Φόρτωση περισσότερων (" + remaining + " ακόμα)";
        btn.addEventListener("click", function () {
          state.shown += BATCH_SIZE;
          renderMainGrid();
        });
        loadMoreWrap.appendChild(btn);
      }
    }
  }

  function updateAll() {
    renderFilterPills();
    renderShelves();
    renderMainGrid();
  }

  function init() {
    var searchInput = document.getElementById("omilies-search");
    var clearBtn = document.getElementById("omilies-search-clear");
    var yearSelect = document.getElementById("omilies-year-select");

    if (yearSelect) {
      yearSelect.addEventListener("change", function () {
        state.year = yearSelect.value || "all";
        state.shown = BATCH_SIZE;
        yearSelect.classList.toggle("is-active", state.year !== "all");
        renderShelves();
        renderMainGrid();
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value;
        state.shown = BATCH_SIZE;
        if (clearBtn) {
          clearBtn.classList.toggle("visible", state.query.length > 0);
        }
        renderShelves();
        renderMainGrid();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        state.query = "";
        state.shown = BATCH_SIZE;
        if (searchInput) {
          searchInput.value = "";
          searchInput.focus();
        }
        clearBtn.classList.remove("visible");
        renderShelves();
        renderMainGrid();
      });
    }

    function onLoaded(data) {
      var talks = Array.isArray(data) ? data : (data.talks || []);
      allTalks = talks
        .filter(function (t) { return !t.hidden; })
        .map(function (t) {
          t._search = normalizeGreek(
            (t.title || "") + " " +
            (t.presenter || "") + " " +
            (t.description_text || "") + " " +
            (t.date_display || "") + " " +
            (t.year || "")
          );
          return t;
        });
      updateAll();
    }

    if (window.location.protocol === "file:" && window.OMILIES_DATA) {
      onLoaded(window.OMILIES_DATA);
      return;
    }

    fetch(DATA_URL, { cache: "no-cache" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(onLoaded)
      .catch(function (err) {
        if (window.OMILIES_DATA) {
          onLoaded(window.OMILIES_DATA);
          return;
        }
        var grid = document.getElementById("omilies-grid");
        if (grid) {
          grid.innerHTML =
            '<div class="omilies-empty" style="grid-column: 1 / -1;">' +
            "Αδυναμία φόρτωσης του καταλόγου ομιλιών. (" + escapeHtml(String(err)) + ")" +
            "</div>";
        }
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
