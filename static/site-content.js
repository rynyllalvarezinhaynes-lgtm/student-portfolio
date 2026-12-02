(() => {
  const valueAt = (object, path) => path.split(".").reduce((value, part) => value && value[part], object);

  const applyContent = (content) => {
    document.querySelectorAll("[data-site-text]").forEach((element) => {
      const value = valueAt(content, element.dataset.siteText);
      if (typeof value === "string") element.textContent = value;
    });

    document.querySelectorAll("[data-site-image]").forEach((element) => {
      const value = valueAt(content, `images.${element.dataset.siteImage}`);
      if (typeof value === "string" && value) element.src = value;
    });

    document.querySelectorAll("[data-site-alt]").forEach((element) => {
      const value = valueAt(content, element.dataset.siteAlt);
      if (typeof value === "string") element.alt = value;
    });

    document.querySelectorAll("[data-site-href]").forEach((element) => {
      const value = valueAt(content, element.dataset.siteHref);
      if (typeof value !== "string" || !value) return;
      const href = element.dataset.siteHref === "contact.email"
        ? `mailto:${value}`
        : (/^https:\/\/[^\s]+$/i.test(value) ? value : "");
      if (href) element.href = href;
    });

    const githubLink = Array.from(document.querySelectorAll(".contact-links a"))
      .find((element) => element.textContent.trim().startsWith("GitHub"));
    const githubUrl = valueAt(content, "contact.github");
    if (githubLink && typeof githubUrl === "string" && /^https:\/\/[^\s]+$/i.test(githubUrl)) {
      githubLink.href = githubUrl;
    }
    const githubLabel = valueAt(content, "contact.githubLabel");
    const githubText = githubLink && Array.from(githubLink.childNodes)
      .find((node) => node.nodeType === Node.TEXT_NODE);
    if (githubText && typeof githubLabel === "string") githubText.textContent = `${githubLabel} `;

    const title = valueAt(content, "siteTitle");
    if (typeof title === "string" && title) document.title = title;
  };

  fetch("/api/content")
    .then((response) => {
      if (!response.ok) throw new Error(`Content request failed (${response.status}).`);
      return response.json();
    })
    .then(applyContent)
    .catch((error) => {
      console.warn("Portfolio content could not be loaded; showing the built-in page content.", error);
    });
})();
