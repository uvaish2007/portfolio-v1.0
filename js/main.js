/* =====================================================================
   main.js — motion choreography
   Load phases, cursor, sliders, dialogs and nav, built on jQuery + Vivus +
   AOS + Rellax + Slick.
   ===================================================================== */
(function ($) {
  "use strict";

  var cursorActive = false;
  var scrollY = null;

  var app = {

    init: function () {
      app.smoothScroll();
      app.sliders.init();
      app.nav.init();
      app.dialogs.init();
      app.cursor.init();
    },

    /* -- jQuery anchor smooth scroll (850ms scrollTop animation) -- */
    smoothScroll: function () {
      $('a[href*="#"]').not('[href="#"]').not('[href="#0"]').on("click", function (e) {
        if (location.pathname.replace(/^\//, "") === this.pathname.replace(/^\//, "") &&
            location.hostname === this.hostname) {
          var target = $(this.hash);
          target = target.length ? target : $("[name=" + this.hash.slice(1) + "]");
          if (target.length) {
            e.preventDefault();
            if (app.nav.isOpen()) app.nav.toggle();
            var top = target.offset().top - 40;
            if (window.__lenis) {
              // route through Lenis so smooth-scroll inertia stays consistent
              window.__lenis.scrollTo(top, { duration: 1.1, onComplete: function () { target.attr("tabindex", "-1").focus(); } });
            } else {
              $("html, body").animate({ scrollTop: top }, 850, function () {
                target.attr("tabindex", "-1").focus();
              });
            }
          }
        }
      });
    },

    /* -------------------- SLICK SLIDERS -------------------- */
    sliders: {
      init: function () {
        app.sliders.impact();
      },

      impact: function () {
        var $s = $(".impact-slider");
        if (!$s.length) return;
        $s.slick({
          dots: false, slidesToShow: 1, autoplay: true, autoplaySpeed: 3600,
          infinite: true, speed: 500, arrows: true, pauseOnHover: true,
          prevArrow: $s.parents(".slider-container").find(".prev-btn"),
          nextArrow: $s.parents(".slider-container").find(".next-btn"),
          responsive: [{ breakpoint: 700, settings: { slidesToShow: 1 } }]
        });
      }
    },

    /* -------------------- NAV (toggle + scroll lock + ESC) -------------------- */
    nav: {
      init: function () {
        $(".trg--nav").on("click", function () { app.nav.toggle(); });
      },
      isOpen: function () { return $(".trg--nav").hasClass("open"); },
      toggle: function () {
        var $btn = $(".trg--nav"), $nav = $("#nav");
        if ($btn.hasClass("open")) {
          $btn.removeClass("open"); $nav.addClass("closed").removeClass("opened"); app.unlock();
        } else {
          $btn.addClass("open"); $nav.removeClass("closed").addClass("opened"); app.lock();
        }
      }
    },

    /* -------------------- DIALOGS (about / video / image) -------------------- */
    dialogs: {
      init: function () {
        $(".open--about-dialog").on("click", function () { app.dialogs.open(".about-us-dialog"); });
        $(".open--video-dialog").on("click", function () {
          var type = $(this).data("video-type"), id = $(this).data("video-id"), markup = "";
          if (type === "youtube") {
            markup = '<iframe src="https://www.youtube.com/embed/' + id +
              '?rel=0&autoplay=1" allow="accelerometer;autoplay;encrypted-media;gyroscope;picture-in-picture" allowfullscreen></iframe>';
          } else if (type === "vimeo") {
            markup = '<iframe src="https://player.vimeo.com/video/' + id +
              '?autoplay=1" allow="autoplay;fullscreen" allowfullscreen></iframe>';
          }
          $(".video-iframe").html(markup);
          app.dialogs.open(".video-dialog");
        });
        $(".open--image-dialog").on("click", function () {
          $(".image-box").html($(this).find(".img").clone());
          app.dialogs.open(".image-dialog");
        });
        // close on overlay / button click
        $(".scroll-dialog .overlay, .dialog-close").on("click", function () {
          var $d = $(this).closest(".scroll-dialog");
          app.dialogs.close($d, $d.hasClass("video-dialog"));
        });
      },
      open: function (sel) {
        $(sel).removeClass("closed"); app.lock();
        // dual synced about sliders, initialised lazily on first open
        var $au = $(sel).find(".au-left-slider");
        if ($au.length && !$au.hasClass("slick-initialized")) app.dialogs.aboutSliders($au.closest(sel));
      },
      close: function ($d, clearVideo) {
        $d.addClass("closed"); if (clearVideo) $(".video-iframe").html(""); app.unlock();
      },
      aboutSliders: function ($scope) {
        var $l = $scope.find(".au-left-slider"), $r = $scope.find(".au-right-slider");
        $l.slick({ dots: false, slidesToShow: 1, speed: 400, infinite: false, arrows: true,
          asNavFor: $r, prevArrow: $scope.find(".au-prev"), nextArrow: $scope.find(".au-next") });
        $r.slick({ dots: false, slidesToShow: 1, speed: 400, infinite: false, arrows: false,
          fade: true, draggable: false, asNavFor: $l });
      }
    },

    /* -------------------- CUSTOM CURSOR (data-cursor labels) -------------------- */
    cursor: {
      init: function () {
        if (!window.matchMedia("(hover:hover) and (pointer:fine)").matches) return;
        var c = document.getElementById("cursor");
        if (!c) return;
        $("body").on("mousemove", function (e) {
          c.style.top = e.clientY - 10 + "px";
          c.style.left = e.clientX - 10 + "px";
          if (!cursorActive) { c.classList.remove("hidden"); cursorActive = true; }
          var under = document.elementFromPoint(e.clientX, e.clientY);
          c.classList.toggle("on-dark", !!(under && (
            under.closest(".dark-bg")          ||
            under.closest(".footer")           ||
            under.closest("#nav")              ||
            under.closest(".preview-slides")   ||
            under.closest(".pc-visual:not(.v-ph)")
          )));
        });
        $("body").on("mouseleave", function () { c.classList.add("hidden"); cursorActive = false; });
        $("[data-cursor],[data-cursor-type]").on("mouseenter", function () {
          var type = $(this).data("cursor-type"), label = $(this).data("cursor");
          if (label) { $("#cursor").addClass("label " + (type || "")); $("#cursor-label").text(label); }
          else if (type) { $("#cursor").addClass(type); }
        }).on("mouseleave", function () {
          $("#cursor").removeClass("label plus play drag link"); $("#cursor-label").text("");
        });
      }
    },

    /* scroll lock helpers (fixed-body on mobile, overflow on desktop) */
    lock: function () {
      if (window.__lenis) window.__lenis.stop();        // pause smooth-scroll while a panel is open
      if (window.innerWidth < 1080) {
        scrollY = window.pageYOffset;
        document.body.style.position = "fixed"; document.body.style.top = "-" + scrollY + "px";
        document.body.style.width = "100%";
      } else { document.documentElement.style.overflow = "hidden"; }
    },
    unlock: function () {
      if (window.innerWidth < 1080) {
        document.body.style.position = ""; document.body.style.top = ""; document.body.style.width = "";
        window.scrollTo(0, scrollY || 0);
      } else { document.documentElement.style.overflow = ""; }
      if (window.__lenis) window.__lenis.start();
    }
  };

  /* -------------------- LOADING CHOREOGRAPHY -------------------- */

  document.addEventListener("DOMContentLoaded", function () {

    app.init();

    setTimeout(function () {
      var ls = document.getElementById("loading-screen");
      if (ls) ls.classList.add("hidden");
      $("body").addClass("show-edge-el");

      setTimeout(function () {
        $("#main-slides").addClass("fadeInRight");
        $("#main-content").addClass("fadeInBottom");

        setTimeout(function () {
          $("body").addClass("show-phase-3");
          setTimeout(function () {
            var sig = document.getElementById("hero-sig");
            if (sig && window.Vivus) {
              sig.classList.remove("hidden");
              new Vivus("hero-sig", { type: "oneByOne", start: "autostart", duration: 70 });
            }
          }, 480);
        }, 220);
      }, 240);
    }, 1950); // hold for the preloader's word-reel + counter, then curtain-wipe

    // in case a timer/library stalls, don't leave the hero hidden
    setTimeout(function () {
      var ls = document.getElementById("loading-screen");
      if (ls && !ls.classList.contains("hidden")) { ls.classList.add("hidden"); }
      $("body").addClass("show-edge-el");
      $("#main-slides").addClass("fadeInRight");
      $("#main-content").addClass("fadeInBottom");
    }, 2600);

    // longer timeout for slow connections / blocked CDN requests
    setTimeout(function () {
      var ls = document.getElementById("loading-screen");
      if (ls && !ls.classList.contains("hidden")) {
        ls.classList.add("hidden");
        document.body.classList.add("show-edge-el");
      }
    }, 8000);

    // AOS + Rellax: desktop gets parallax, both get reveals
    var isLowPerf = window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(max-width: 900px)").matches ||
      (navigator.deviceMemory && navigator.deviceMemory < 4) ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4);

    if (window.innerWidth < 1080) {
      if (window.AOS) AOS.init({ offset: 150, once: true, duration: isLowPerf ? 450 : 500 });
    } else {
      if (window.Rellax && !isLowPerf) { try { new Rellax(".rellax"); } catch (e) {} }
      if (window.AOS) AOS.init({ offset: 220, once: true, duration: isLowPerf ? 450 : 700 });
    }
  });

  // refresh AOS once everything (fonts/images) settles
  document.onreadystatechange = function () {
    if (document.readyState === "complete" && window.AOS) AOS.refresh();
  };

  // ESC closes nav and any open dialog
  document.onkeydown = function (e) {
    e = e || window.event;
    if (e.keyCode === 27) {
      if (app.nav.isOpen()) app.nav.toggle();
      $(".scroll-dialog").each(function () {
        if (!$(this).hasClass("closed")) app.dialogs.close($(this), $(this).hasClass("video-dialog"));
      });
    }
  };

})(jQuery);
