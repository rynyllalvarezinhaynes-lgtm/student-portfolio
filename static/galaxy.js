(() => {
  const canvas = document.querySelector("#milky-way-canvas");
  if (!canvas) return;

  const context = canvas.getContext("2d");
  const status = document.querySelector("#galaxy-status");
  if (!context) {
    if (status) status.textContent = "Your browser could not start the galaxy canvas.";
    return;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const random = (() => {
    let seed = 5812026;
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  })();
  const bellCurve = () =>
    random() + random() + random() + random() + random() + random() - 3;
  const stars = [];
  const armColors = ["255,218,162", "174,203,255", "214,176,255", "255,178,176"];

  // Seeded coordinates form four 3D spiral arms so every redraw keeps the same galaxy.
  for (let index = 0; index < 1700; index += 1) {
    const radius = Math.pow(random(), 0.78);
    const arm = index % 4;
    const angle = arm * (Math.PI / 2) + radius * 7.4 + bellCurve() * 0.13;
    const scatter = index % 5 === 0;
    const spread = scatter ? 0.34 : 0.08;
    const finalAngle = angle + bellCurve() * spread * radius;
    const finalRadius = Math.min(1.05, radius + bellCurve() * spread * 0.12);

    stars.push({
      x: Math.cos(finalAngle) * finalRadius,
      y: bellCurve() * 0.075 * (1 - radius * 0.45),
      z: Math.sin(finalAngle) * finalRadius,
      size: 0.35 + random() * 1.2,
      light: 0.32 + random() * 0.68,
      phase: random() * Math.PI * 2,
      color: radius < 0.19 ? "255,226,183" : armColors[arm],
    });
  }

  const initialView = { yaw: -0.3, pitch: 0.83, zoom: 1 };
  let yaw = initialView.yaw;
  let pitch = initialView.pitch;
  let zoom = initialView.zoom;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let animationFrame = 0;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function scheduleDraw() {
    if (!animationFrame) animationFrame = window.requestAnimationFrame(draw);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    scheduleDraw();
  }

  // Convert each 3D-style point to canvas pixels using perspective and the current camera angles.
  function project(x, y, z) {
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);
    const rotatedX = x * cosYaw - z * sinYaw;
    const rotatedZ = x * sinYaw + z * cosYaw;
    const vertical = y * cosPitch - rotatedZ * sinPitch;
    const depth = y * sinPitch + rotatedZ * cosPitch;
    const cameraDistance = 3.2;
    const perspective = (Math.min(width, height) * 1.42 * zoom) / (cameraDistance - depth);

    return {
      x: width / 2 + rotatedX * perspective,
      y: height / 2 + vertical * perspective,
      depth,
      scale: perspective,
    };
  }

  function drawSpiralArms() {
    for (let arm = 0; arm < 4; arm += 1) {
      context.beginPath();
      for (let step = 0; step <= 90; step += 1) {
        const radius = 0.06 + (step / 90) * 0.92;
        const angle = arm * (Math.PI / 2) + radius * 7.4;
        const point = project(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
        if (step === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      }
      context.strokeStyle = "rgba(178,157,225,0.12)";
      context.lineWidth = 1;
      context.stroke();
    }
  }

  function draw(timestamp) {
    animationFrame = 0;
    if (!dragging && !reducedMotion) yaw += 0.00022;

    context.clearRect(0, 0, width, height);
    const centerX = width / 2;
    const centerY = height / 2;
    const glowRadius = Math.min(width, height) * 0.48 * zoom;
    const glow = context.createRadialGradient(centerX, centerY, 1, centerX, centerY, glowRadius);
    glow.addColorStop(0, "rgba(255,215,164,0.28)");
    glow.addColorStop(0.16, "rgba(190,134,206,0.16)");
    glow.addColorStop(0.55, "rgba(95,102,168,0.07)");
    glow.addColorStop(1, "rgba(16,16,27,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    drawSpiralArms();

    for (const star of stars) {
      const point = project(star.x, star.y, star.z);
      if (point.x < -5 || point.x > width + 5 || point.y < -5 || point.y > height + 5) continue;

      const twinkle = reducedMotion ? 0.88 : 0.72 + Math.sin(timestamp * 0.0012 + star.phase) * 0.2;
      const alpha = clamp(star.light * twinkle, 0.16, 1);
      const radius = clamp(star.size * (point.scale / height) * 1.7, 0.35, 2.8);
      context.beginPath();
      context.fillStyle = `rgba(${star.color},${alpha})`;
      context.arc(point.x, point.y, radius, 0, Math.PI * 2);
      context.fill();
    }

    const core = project(0, 0, 0);
    const coreGlow = context.createRadialGradient(core.x, core.y, 0, core.x, core.y, 25 * zoom);
    coreGlow.addColorStop(0, "rgba(255,242,212,0.95)");
    coreGlow.addColorStop(0.22, "rgba(255,209,154,0.62)");
    coreGlow.addColorStop(1, "rgba(223,99,79,0)");
    context.fillStyle = coreGlow;
    context.fillRect(core.x - 26 * zoom, core.y - 26 * zoom, 52 * zoom, 52 * zoom);

    if (!reducedMotion) animationFrame = window.requestAnimationFrame(draw);
  }

  function setZoom(value, announce = false) {
    zoom = clamp(value, 0.65, 1.8);
    if (announce && status) status.textContent = `Galaxy zoom ${Math.round(zoom * 100)} percent.`;
    scheduleDraw();
  }

  function resetView() {
    yaw = initialView.yaw;
    pitch = initialView.pitch;
    setZoom(initialView.zoom, true);
  }

  // Dragging, scrolling, keyboard input, and buttons adjust the view, then request a canvas redraw.
  canvas.addEventListener("pointerdown", (event) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.classList.add("is-dragging");
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    yaw += (event.clientX - lastX) * 0.008;
    pitch = clamp(pitch + (event.clientY - lastY) * 0.006, 0.2, 1.4);
    lastX = event.clientX;
    lastY = event.clientY;
    scheduleDraw();
  });

  function stopDragging() {
    dragging = false;
    canvas.classList.remove("is-dragging");
  }

  canvas.addEventListener("pointerup", stopDragging);
  canvas.addEventListener("pointercancel", stopDragging);
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    setZoom(zoom * Math.exp(-event.deltaY * 0.001));
  }, { passive: false });

  canvas.addEventListener("keydown", (event) => {
    const step = 0.08;
    if (event.key === "ArrowLeft") yaw -= step;
    else if (event.key === "ArrowRight") yaw += step;
    else if (event.key === "ArrowUp") pitch = clamp(pitch - step, 0.2, 1.4);
    else if (event.key === "ArrowDown") pitch = clamp(pitch + step, 0.2, 1.4);
    else if (event.key === "+" || event.key === "=") setZoom(zoom + 0.15, true);
    else if (event.key === "-") setZoom(zoom - 0.15, true);
    else if (event.key === "Home") resetView();
    else return;
    event.preventDefault();
    if (status) status.textContent = "Galaxy view changed.";
    scheduleDraw();
  });

  document.querySelectorAll("[data-galaxy-zoom]").forEach((button) => {
    button.addEventListener("click", () => {
      setZoom(zoom + Number(button.dataset.galaxyZoom) * 0.16, true);
    });
  });
  document.querySelector("[data-galaxy-reset]")?.addEventListener("click", resetView);

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(canvas);
  } else {
    window.addEventListener("resize", resize);
  }

  resize();
  scheduleDraw();
  window.addEventListener("pagehide", () => window.cancelAnimationFrame(animationFrame), { once: true });
})();
