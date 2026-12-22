(function () {
  var section = document.getElementById("transformation");
  if (!section) return;

  var stages = [
    {
      num: "00",
      title: "An empty hall.",
      desc: "Natural daylight across bare timber floors—every transformation starts with spatial potential.",
      label: "Empty hall"
    },
    {
      num: "01",
      title: "Walls with character.",
      desc: "Honed travertine stone paneling framed by warm walnut timber pilasters.",
      label: "Wall finishes"
    },
    {
      num: "02",
      title: "Let the light in.",
      desc: "Architectural cove false ceiling with warm indirect LED strips and recessed downlights.",
      label: "Ceiling & light"
    },
    {
      num: "03",
      title: "Joinery & softness.",
      desc: "Sheer and linen drapery, a hand-woven wool rug, and a floating walnut media console.",
      label: "Joinery & drapes"
    },
    {
      num: "04",
      title: "A room to come home to.",
      desc: "Curved bouclé seating, travertine coffee table, brushed brass arc lamp, and curated art.",
      label: "Finished room"
    }
  ];

  var imgs = Array.prototype.slice.call(section.querySelectorAll(".at-room-scene > img"));
  var numEl = section.querySelector(".at-room-number");
  var titleEl = section.querySelector(".at-room-caption h2");
  var descEl = section.querySelector(".at-room-caption p");
  var sceneEl = section.querySelector(".at-room-scene");
  var buttons = Array.prototype.slice.call(section.querySelectorAll(".at-room-steps button"));
  var tracks = buttons.map(function (b) {
    return b.querySelector(".at-room-step-track > i");
  });

  var currentIndex = 0;

  function applyStage(index, stepProgress) {
    var clamped = Math.max(0, Math.min(stages.length - 1, index));
    if (clamped !== currentIndex) {
      currentIndex = clamped;
      var s = stages[clamped];
      if (numEl) numEl.textContent = s.num;
      if (titleEl) titleEl.textContent = s.title;
      if (descEl) descEl.textContent = s.desc;
      if (sceneEl) sceneEl.setAttribute("aria-label", s.title + " " + s.desc);

      imgs.forEach(function (img, i) {
        img.style.opacity = i === clamped ? "1" : "0";
      });

      buttons.forEach(function (btn, i) {
        if (i === clamped) {
          btn.setAttribute("aria-current", "step");
        } else {
          btn.removeAttribute("aria-current");
        }
      });
    }

    tracks.forEach(function (bar, i) {
      if (!bar) return;
      if (i < clamped) {
        bar.style.transform = "scaleX(1)";
      } else if (i === clamped) {
        var fill = typeof stepProgress === "number" ? Math.max(0.15, Math.min(1, stepProgress)) : 1;
        bar.style.transform = "scaleX(" + fill.toFixed(3) + ")";
      } else {
        bar.style.transform = "scaleX(0)";
      }
    });
  }

  function updateFromScroll() {
    var rect = section.getBoundingClientRect();
    var stageEl = section.querySelector(".at-room-stage");
    var stageH = stageEl ? stageEl.offsetHeight : window.innerHeight;
    var travel = section.offsetHeight - stageH;
    if (travel <= 0) return;

    var scrolled = Math.max(0, Math.min(travel, -rect.top));
    var ratio = scrolled / travel;
    var scaled = ratio * stages.length;
    var idx = Math.min(stages.length - 1, Math.floor(scaled));
    var localProgress = idx === stages.length - 1 ? 1 : scaled - idx;
    applyStage(idx, localProgress);
  }

  buttons.forEach(function (btn, idx) {
    btn.addEventListener("click", function () {
      var stageEl = section.querySelector(".at-room-stage");
      var stageH = stageEl ? stageEl.offsetHeight : window.innerHeight;
      var travel = section.offsetHeight - stageH;
      var sectionTop = window.scrollY + section.getBoundingClientRect().top;
      if (travel > 0) {
        var targetRatio = (idx + 0.35) / stages.length;
        window.scrollTo({
          top: sectionTop + travel * Math.min(1, targetRatio),
          behavior: "smooth"
        });
      }
      applyStage(idx, 1);
    });
  });

  var ticking = false;
  window.addEventListener(
    "scroll",
    function () {
      if (!ticking) {
        window.requestAnimationFrame(function () {
          updateFromScroll();
          ticking = false;
        });
        ticking = true;
      }
    },
    { passive: true }
  );

  window.addEventListener("resize", updateFromScroll, { passive: true });
  applyStage(0, 0.25);
  updateFromScroll();
})();
