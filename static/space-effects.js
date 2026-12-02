(() => {
  const canvas = document.querySelector("[data-space-background]");
  const context = canvas?.getContext("2d");
  if (!canvas || !context) return;

  // Build the full-screen scene from canvas-drawn stars, nebulae, asteroids, and spacecraft.
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const random = (min, max) => min + Math.random() * (max - min);
  const stars = Array.from({ length: 220 }, () => ({
    x: random(-1, 1),
    y: random(-1, 1),
    depth: random(0.08, 1),
    speed: random(0.65, 1.5),
    size: random(0.55, 1.4),
    color: ["213,224,255", "255,220,171", "231,180,106"][Math.floor(random(0, 3))],
  }));
  const asteroids = Array.from({ length: 26 }, () => ({
    x: random(0, 1),
    y: random(0, 1),
    size: random(5, 18),
    rotation: random(0, Math.PI * 2),
    spin: random(-0.2, 0.2),
    driftX: random(-5, 5),
    driftY: random(-2, 2),
    shape: Array.from({ length: 8 }, () => random(0.68, 1.18)),
    craters: Array.from({ length: 3 }, () => ({
      x: random(-0.35, 0.35),
      y: random(-0.35, 0.35),
      size: random(0.08, 0.18),
    })),
  }));
  const nebulae = [
    { x: 0.2, y: 0.3, radius: 0.42, color: "107,75,137" },
    { x: 0.79, y: 0.68, radius: 0.36, color: "49,92,139" },
    { x: 0.62, y: 0.15, radius: 0.26, color: "161,77,91" },
  ];
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let lastFrame = 0;
  let frameId = 0;
  let stationPhase = random(0, 1);
  let satellitePhase = random(0, 1);

  function drawStarfield(delta) {
    const centerX = width / 2;
    const centerY = height * 0.46;

    for (const star of stars) {
      if (!reducedMotion) {
        const step = delta * 0.00011 * star.speed;
        star.depth -= step;
        if (star.depth <= 0) {
          star.x = random(-1, 1);
          star.y = random(-1, 1);
          star.depth = 1;
          continue;
        }
      }

      const progress = 1 - star.depth;
      const previousProgress = 1 - Math.min(1, star.depth + delta * 0.00012 * star.speed);
      const scale = 0.18 + progress * progress * 1.8;
      const x = centerX + star.x * progress * width * 0.58;
      const y = centerY + star.y * progress * height * 0.72;
      const previousX = centerX + star.x * previousProgress * width * 0.58;
      const previousY = centerY + star.y * previousProgress * height * 0.72;
      const opacity = 0.2 + progress * 0.78;

      context.beginPath();
      context.moveTo(previousX, previousY);
      context.lineTo(x, y);
      context.strokeStyle = `rgba(${star.color},${opacity})`;
      context.lineWidth = star.size * scale;
      context.stroke();
    }
  }

  function drawNebulae() {
    for (const nebula of nebulae) {
      const x = width * nebula.x;
      const y = height * nebula.y;
      const radius = Math.max(width, height) * nebula.radius;
      const glow = context.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, `rgba(${nebula.color},.12)`);
      glow.addColorStop(0.48, `rgba(${nebula.color},.045)`);
      glow.addColorStop(1, `rgba(${nebula.color},0)`);
      context.fillStyle = glow;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  }

  function drawAsteroids(delta) {
    const scale = Math.min(1.2, Math.max(0.6, width / 1000));
    for (const asteroid of asteroids) {
      if (!reducedMotion) {
        asteroid.x += (asteroid.driftX * delta) / (1000 * width);
        asteroid.y += (asteroid.driftY * delta) / (1000 * height);
        asteroid.rotation += (asteroid.spin * delta) / 1000;
        if (asteroid.x < -0.08) asteroid.x = 1.08;
        if (asteroid.x > 1.08) asteroid.x = -0.08;
        if (asteroid.y < -0.08) asteroid.y = 1.08;
        if (asteroid.y > 1.08) asteroid.y = -0.08;
      }

      const radius = asteroid.size * scale;
      context.save();
      context.translate(asteroid.x * width, asteroid.y * height);
      context.rotate(asteroid.rotation);
      context.globalAlpha = 0.34;
      context.beginPath();
      asteroid.shape.forEach((pointRadius, index) => {
        const angle = (index / asteroid.shape.length) * Math.PI * 2;
        const x = Math.cos(angle) * radius * pointRadius;
        const y = Math.sin(angle) * radius * pointRadius;
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.closePath();
      context.fillStyle = "rgba(57,61,83,.92)";
      context.strokeStyle = "rgba(193,173,148,.65)";
      context.lineWidth = 1;
      context.fill();
      context.stroke();
      context.fillStyle = "rgba(220,198,168,.38)";
      asteroid.craters.forEach((crater) => {
        context.beginPath();
        context.arc(crater.x * radius, crater.y * radius, crater.size * radius, 0, Math.PI * 2);
        context.fill();
      });
      context.restore();
    }
  }

  function drawSolarPanels(scale) {
    context.fillStyle = "rgba(60,79,119,.75)";
    context.strokeStyle = "rgba(193,211,255,.55)";
    context.lineWidth = 1;
    for (const x of [-83, 43]) {
      context.fillRect(x * scale, -10 * scale, 38 * scale, 20 * scale);
      context.strokeRect(x * scale, -10 * scale, 38 * scale, 20 * scale);
      context.beginPath();
      context.moveTo((x + 12) * scale, -10 * scale);
      context.lineTo((x + 12) * scale, 10 * scale);
      context.moveTo((x + 25) * scale, -10 * scale);
      context.lineTo((x + 25) * scale, 10 * scale);
      context.moveTo(x * scale, 0);
      context.lineTo((x + 38) * scale, 0);
      context.stroke();
    }
  }

  function drawStation(timestamp) {
    const phase = reducedMotion ? 0.7 : (stationPhase + timestamp / 58000) % 1;
    const scale = Math.min(1, Math.max(0.5, width / 1100));
    const x = -100 + phase * (width + 200);
    const y = height * 0.2 + Math.sin(phase * Math.PI * 2) * height * 0.025;

    context.save();
    context.translate(x, y);
    context.rotate(-0.06);
    context.globalAlpha = 0.62;
    drawSolarPanels(scale);
    context.fillStyle = "rgba(26,35,57,.92)";
    context.strokeStyle = "rgba(231,180,106,.7)";
    context.lineWidth = 1.4;
    context.fillRect(-27 * scale, -8 * scale, 54 * scale, 16 * scale);
    context.strokeRect(-27 * scale, -8 * scale, 54 * scale, 16 * scale);
    context.beginPath();
    context.moveTo(-2 * scale, -8 * scale);
    context.lineTo(-2 * scale, -21 * scale);
    context.lineTo(13 * scale, -21 * scale);
    context.moveTo(-25 * scale, 0);
    context.lineTo(-40 * scale, 0);
    context.stroke();
    context.restore();
  }

  function drawSatellite(timestamp) {
    const phase = reducedMotion ? 0.28 : (satellitePhase + timestamp / 21000) % 1;
    const x = -50 + phase * (width + 100);
    const y = height * 0.43 + Math.sin(phase * Math.PI * 2) * height * 0.055;
    const scale = Math.min(1, Math.max(0.58, width / 1000));

    context.save();
    context.translate(x, y);
    context.rotate(0.18);
    context.globalAlpha = 0.76;
    context.fillStyle = "rgba(82,103,153,.8)";
    context.strokeStyle = "rgba(197,213,255,.7)";
    context.lineWidth = 1;
    context.fillRect(-31 * scale, -5 * scale, 18 * scale, 10 * scale);
    context.strokeRect(-31 * scale, -5 * scale, 18 * scale, 10 * scale);
    context.fillRect(13 * scale, -5 * scale, 18 * scale, 10 * scale);
    context.strokeRect(13 * scale, -5 * scale, 18 * scale, 10 * scale);
    context.fillStyle = "rgba(231,180,106,.95)";
    context.fillRect(-8 * scale, -8 * scale, 16 * scale, 16 * scale);
    context.beginPath();
    context.moveTo(0, -8 * scale);
    context.lineTo(8 * scale, -18 * scale);
    context.stroke();
    context.restore();
  }

  function drawPlanet(timestamp) {
    const scale = Math.min(1, Math.max(0.52, width / 1000));
    const x = width * 0.83 + Math.sin(timestamp * 0.00008) * width * 0.025;
    const y = height * 0.72;
    const radius = 48 * scale;
    context.save();
    context.translate(x, y);
    context.globalAlpha = 0.22;
    context.beginPath();
    context.ellipse(0, 0, radius * 1.48, radius * 0.34, -0.24, 0, Math.PI * 2);
    context.strokeStyle = "rgba(231,180,106,.76)";
    context.lineWidth = 2;
    context.stroke();
    const surface = context.createRadialGradient(-radius * 0.3, -radius * 0.35, radius * 0.06, 0, 0, radius);
    surface.addColorStop(0, "rgba(206,151,131,.95)");
    surface.addColorStop(0.64, "rgba(91,74,114,.95)");
    surface.addColorStop(1, "rgba(35,42,70,.95)");
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.fillStyle = surface;
    context.fill();
    context.beginPath();
    context.ellipse(0, 0, radius * 1.48, radius * 0.34, -0.24, Math.PI * 0.08, Math.PI * 0.9);
    context.strokeStyle = "rgba(231,180,106,.88)";
    context.lineWidth = 2;
    context.stroke();
    context.restore();
  }

  function render(timestamp, delta) {
    // Layer the canvas effects; when motion is enabled, stars, asteroids, and spacecraft drift across the scene.
    context.clearRect(0, 0, width, height);
    drawNebulae();
    drawStarfield(delta);
    drawAsteroids(delta);
    drawStation(timestamp);
    drawSatellite(timestamp);
    drawPlanet(timestamp);
  }

  function animate(timestamp) {
    frameId = 0;
    if (document.hidden) return;
    const delta = lastFrame ? Math.min(timestamp - lastFrame, 48) : 16;
    lastFrame = timestamp;
    render(timestamp, delta);
    if (!reducedMotion) frameId = window.requestAnimationFrame(animate);
  }

  function resize() {
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    if (reducedMotion) render(performance.now(), 0);
    else if (!frameId && !document.hidden) frameId = window.requestAnimationFrame(animate);
  }

  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = 0;
    } else if (!reducedMotion && !frameId) {
      lastFrame = 0;
      frameId = window.requestAnimationFrame(animate);
    }
  });
  resize();

  const slider = document.querySelector("[data-work-slider]");
  if (slider) {
    const controls = document.querySelectorAll("[data-work-slider-step]");
    const updateControls = () => {
      const maxScroll = slider.scrollWidth - slider.clientWidth;
      controls.forEach((button) => {
        const direction = Number(button.dataset.workSliderStep);
        button.disabled = direction < 0
          ? slider.scrollLeft <= 2
          : slider.scrollLeft >= maxScroll - 1;
      });
    };

    controls.forEach((button) => {
      button.addEventListener("click", () => {
        const firstSlide = slider.querySelector(".work-slide");
        const gap = Number.parseFloat(window.getComputedStyle(slider).columnGap) || 0;
        const distance = firstSlide ? firstSlide.getBoundingClientRect().width + gap : slider.clientWidth * 0.8;
        slider.scrollBy({
          left: Math.sign(Number(button.dataset.workSliderStep)) * distance,
          behavior: reducedMotion ? "auto" : "smooth",
        });
      });
    });

    slider.addEventListener("scroll", updateControls, { passive: true });
    window.addEventListener("resize", updateControls);
    updateControls();
  }

  const artGallery = document.querySelector("[data-art-gallery]");
  if (artGallery) {
    const slides = [...artGallery.querySelectorAll("[data-art-slide]")];
    const count = document.querySelector("[data-art-gallery-count]");
    let activeSlide = Math.max(0, slides.findIndex((slide) => slide.classList.contains("is-active")));

    document.querySelectorAll("[data-art-gallery-step]").forEach((button) => {
      button.addEventListener("click", () => {
        activeSlide = (activeSlide + Number(button.dataset.artGalleryStep) + slides.length) % slides.length;
        slides.forEach((slide, index) => {
          slide.classList.toggle("is-active", index === activeSlide);
          slide.setAttribute("aria-hidden", String(index !== activeSlide));
          slide.setAttribute("aria-label", `Photo ${index + 1} of ${slides.length}`);
        });
        if (count) count.textContent = `${String(activeSlide + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
      });
    });
  }

  document.querySelectorAll("[data-rocket-launch]").forEach((button) => {
    const scene = button.closest("[data-rocket-demo]");
    const status = scene?.querySelector("[data-rocket-status]");
    const smokeLayer = scene?.querySelector("[data-rocket-smoke]");
    if (!scene || !status || !smokeLayer) return;
    let resetTimer = 0;
    let smokeInterval = 0;
    let animationEndHandler = null;

    const emitSmoke = () => {
      const rocket = button.getBoundingClientRect();
      const stage = smokeLayer.getBoundingClientRect();
      const particle = document.createElement("span");
      const size = random(8, 15);
      particle.className = "rocket-smoke-particle";
      particle.style.width = `${size}px`;
      particle.style.height = `${size}px`;
      particle.style.left = `${rocket.left + rocket.width / 2 - stage.left + random(-8, 8)}px`;
      particle.style.top = `${rocket.top + rocket.height * 0.76 - stage.top}px`;
      smokeLayer.append(particle);
      window.setTimeout(() => particle.remove(), 1000);
    };

    const resetLaunch = () => {
      window.clearTimeout(resetTimer);
      window.clearInterval(smokeInterval);
      if (animationEndHandler) button.removeEventListener("animationend", animationEndHandler);
      animationEndHandler = null;
      scene.classList.remove("is-launching");
      button.disabled = false;
    };

    // CSS moves the SVG rocket; JavaScript emits short-lived smoke particles from its current position.
    button.addEventListener("click", () => {
      if (button.disabled) return;
      button.disabled = true;
      scene.classList.add("is-launching");
      smokeLayer.replaceChildren();
      emitSmoke();
      smokeInterval = window.setInterval(emitSmoke, 85);
      status.textContent = reducedMotion
        ? "Rocket launch triggered. Reduced motion is enabled, so the flight is brief."
        : "Rocket launched straight up, leaving a trail of smoke.";
      animationEndHandler = (event) => {
        if (event.target === button) resetLaunch();
      };
      button.addEventListener("animationend", animationEndHandler);
      resetTimer = window.setTimeout(resetLaunch, reducedMotion ? 100 : 2200);
    });
  });
})();
