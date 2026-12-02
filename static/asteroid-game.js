(() => {
  document.querySelectorAll("[data-asteroid-game]").forEach((game) => {
    const canvas = game.querySelector("canvas");
    if (!canvas) return;

  const context = canvas.getContext("2d");
  const scoreElement = game.querySelector("[data-asteroid-score]");
  const timeElement = game.querySelector("[data-asteroid-time]");
  const accuracyElement = game.querySelector("[data-asteroid-accuracy]");
  const startButton = game.querySelector("[data-asteroid-start]");
  const startLabel = game.querySelector("[data-asteroid-start-label]");
  const status = game.querySelector("[data-asteroid-status]");
  if (!context || !scoreElement || !timeElement || !accuracyElement || !startButton || !startLabel) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const roundLength = 30000;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let animationFrame = 0;
  let lastFrame = 0;
  let running = false;
  let remaining = roundLength;
  let score = 0;
  let shots = 0;
  let hits = 0;
  let spawnTimer = 0;
  let lasers = [];
  let explosions = [];

  const asteroids = [];
  const stars = Array.from({ length: 55 }, (_, index) => ({
    x: ((index * 83) % 997) / 997,
    y: ((index * 151) % 991) / 991,
    size: 0.5 + (index % 4) * 0.35,
  }));

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  function updateHud() {
    scoreElement.textContent = String(score).padStart(2, "0");
    timeElement.textContent = String(Math.max(0, Math.ceil(remaining / 1000))).padStart(2, "0");
    accuracyElement.textContent = `${shots ? Math.round((hits / shots) * 100) : 0}%`;
  }

  function spawnAsteroid() {
    const radius = 16 + Math.random() * 17;
    asteroids.push({
      x: radius + Math.random() * (width - radius * 2),
      y: -radius - 8,
      radius,
      speed: 42 + Math.random() * 52 + Math.min(score * 3, 60),
      drift: -18 + Math.random() * 36,
      rotation: Math.random() * Math.PI * 2,
      spin: -0.9 + Math.random() * 1.8,
      shape: Array.from({ length: 9 }, () => 0.78 + Math.random() * 0.34),
    });
  }

  function drawBackground() {
    context.clearRect(0, 0, width, height);
    const glow = context.createRadialGradient(width * 0.72, height * 0.25, 10, width * 0.72, height * 0.25, width * 0.48);
    glow.addColorStop(0, "rgba(101,87,145,.22)");
    glow.addColorStop(0.5, "rgba(41,51,92,.08)");
    glow.addColorStop(1, "rgba(13,16,27,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    for (const star of stars) {
      context.beginPath();
      context.fillStyle = "rgba(245,238,226,.72)";
      context.arc(star.x * width, star.y * height, star.size, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawAsteroid(asteroid) {
    context.save();
    context.translate(asteroid.x, asteroid.y);
    context.rotate(asteroid.rotation);
    context.beginPath();
    asteroid.shape.forEach((pointRadius, index) => {
      const angle = (index / asteroid.shape.length) * Math.PI * 2;
      const x = Math.cos(angle) * asteroid.radius * pointRadius;
      const y = Math.sin(angle) * asteroid.radius * pointRadius;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.fillStyle = "#5b5969";
    context.strokeStyle = "rgba(231,180,106,.75)";
    context.lineWidth = 2;
    context.fill();
    context.stroke();

    context.fillStyle = "rgba(16,16,27,.38)";
    context.beginPath();
    context.arc(-asteroid.radius * 0.25, -asteroid.radius * 0.18, asteroid.radius * 0.16, 0, Math.PI * 2);
    context.arc(asteroid.radius * 0.27, asteroid.radius * 0.22, asteroid.radius * 0.11, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawShip() {
    const x = width / 2;
    const y = height - 27;
    context.save();
    context.translate(x, y);
    context.beginPath();
    context.moveTo(0, -17);
    context.lineTo(14, 11);
    context.lineTo(5, 8);
    context.lineTo(0, 14);
    context.lineTo(-5, 8);
    context.lineTo(-14, 11);
    context.closePath();
    context.fillStyle = "rgba(245,238,226,.92)";
    context.strokeStyle = "#e7b46a";
    context.lineWidth = 2;
    context.fill();
    context.stroke();
    context.restore();
  }

  function drawEffects(delta) {
    lasers = lasers.filter((laser) => laser.life > 0);
    explosions = explosions.filter((explosion) => explosion.life > 0);

    for (const laser of lasers) {
      laser.life -= delta;
      context.save();
      context.beginPath();
      context.moveTo(width / 2, height - 27);
      context.lineTo(laser.x, laser.y);
      context.strokeStyle = `rgba(231,180,106,${Math.max(0, laser.life / 180)})`;
      context.lineWidth = 3;
      context.shadowBlur = 12;
      context.shadowColor = "#df634f";
      context.stroke();
      context.restore();
    }

    for (const explosion of explosions) {
      explosion.life -= delta;
      const progress = 1 - Math.max(0, explosion.life) / 420;
      context.beginPath();
      context.arc(explosion.x, explosion.y, 5 + progress * 24, 0, Math.PI * 2);
      context.strokeStyle = `rgba(223,99,79,${Math.max(0, 1 - progress)})`;
      context.lineWidth = 3;
      context.stroke();
    }
  }

  function endRound() {
    running = false;
    remaining = 0;
    updateHud();
    startLabel.textContent = "Play again";
    startButton.hidden = false;
    if (status) status.textContent = `Mission complete. Score ${score}. Accuracy ${shots ? Math.round((hits / shots) * 100) : 0} percent.`;
  }

  function update(delta) {
    remaining -= delta;
    if (remaining <= 0) {
      endRound();
      return;
    }

    spawnTimer -= delta;
    if (spawnTimer <= 0) {
      spawnAsteroid();
      spawnTimer = Math.max(280, 850 - score * 20);
    }

    for (const asteroid of asteroids) {
      asteroid.y += asteroid.speed * (delta / 1000);
      asteroid.x += asteroid.drift * (delta / 1000);
      asteroid.rotation += asteroid.spin * (delta / 1000);
      if (asteroid.x < asteroid.radius) asteroid.drift = Math.abs(asteroid.drift);
      if (asteroid.x > width - asteroid.radius) asteroid.drift = -Math.abs(asteroid.drift);
    }

    for (let index = asteroids.length - 1; index >= 0; index -= 1) {
      if (asteroids[index].y - asteroids[index].radius > height) asteroids.splice(index, 1);
    }
    updateHud();
  }

  function draw(delta) {
    drawBackground();
    for (const asteroid of asteroids) drawAsteroid(asteroid);
    drawEffects(delta);
    drawShip();
  }

  function animate(timestamp) {
    animationFrame = 0;
    if (!running) {
      draw(lastFrame ? 16 : 0);
      return;
    }
    const delta = lastFrame ? Math.min(timestamp - lastFrame, 40) : 16;
    lastFrame = timestamp;
    update(reducedMotion ? 16 : delta);
    draw(reducedMotion ? 16 : delta);
    if (running) animationFrame = window.requestAnimationFrame(animate);
  }

  function startRound() {
    asteroids.length = 0;
    lasers = [];
    explosions = [];
    score = 0;
    shots = 0;
    hits = 0;
    remaining = roundLength;
    spawnTimer = 150;
    lastFrame = 0;
    running = true;
    startButton.hidden = true;
    updateHud();
    if (status) status.textContent = "Mission started. Shoot the asteroids.";
    if (!animationFrame) animationFrame = window.requestAnimationFrame(animate);
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!running) return;
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    shots += 1;

    let hitIndex = -1;
    let hit = null;
    for (let index = asteroids.length - 1; index >= 0; index -= 1) {
      const asteroid = asteroids[index];
      if (Math.hypot(x - asteroid.x, y - asteroid.y) <= asteroid.radius + 5) {
        hitIndex = index;
        hit = asteroid;
        break;
      }
    }

    lasers.push({ x, y, life: 180 });
    if (hitIndex >= 0 && hit) {
      hits += 1;
      score += 1;
      asteroids.splice(hitIndex, 1);
      explosions.push({ x: hit.x, y: hit.y, life: 420 });
      if (status) status.textContent = `Asteroid destroyed. Score ${score}.`;
    } else if (status) {
      status.textContent = "Shot missed.";
    }
    updateHud();
  });

  startButton.addEventListener("click", startRound);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    } else if (running && !animationFrame) {
      lastFrame = 0;
      animationFrame = window.requestAnimationFrame(animate);
    }
  });

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(canvas);
  } else {
    window.addEventListener("resize", resize);
  }

  resize();
  updateHud();
  draw(0);
  });
})();
