(() => {
  const valueAt = (object, path) => path.split(".").reduce((value, part) => value && value[part], object);
  const imageUrl = (path) => new URL(path, document.baseURI).href;

  const applyContent = (content) => {
    document.querySelectorAll("[data-site-text]").forEach((element) => {
      const value = valueAt(content, element.dataset.siteText);
      if (typeof value === "string") element.textContent = value;
    });

    document.querySelectorAll("[data-site-image]").forEach((element) => {
      const value = valueAt(content, `images.${element.dataset.siteImage}`);
      if (typeof value === "string" && value) element.src = imageUrl(value);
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

    const gallery = document.querySelector("[data-photo-gallery]");
    const photos = valueAt(content, "photos.items");
    if (gallery && Array.isArray(photos)) {
      gallery.replaceChildren();
      photos.forEach((photo) => {
        if (!photo || typeof photo.image !== "string" || !photo.image) return;
        const figure = document.createElement("figure");
        figure.className = "photo-card";
        const image = document.createElement("img");
        image.src = imageUrl(photo.image);
        image.alt = typeof photo.alt === "string" ? photo.alt : "";
        image.loading = "lazy";
        image.decoding = "async";
        const caption = document.createElement("figcaption");
        caption.textContent = typeof photo.caption === "string" ? photo.caption : "";
        figure.append(image, caption);
        gallery.appendChild(figure);
      });
    }

    const title = valueAt(content, "siteTitle");
    if (typeof title === "string" && title) document.title = title;
  };

  const readJson = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Content request failed (${response.status}).`);
    return response.json();
  };

  const loadContent = async () => {
    try {
      applyContent(await readJson("/api/content"));
      return;
    } catch (apiError) {
      try {
        applyContent(await readJson(new URL("static/site-content.json", document.baseURI)));
        return;
      } catch (staticError) {
        console.warn("Saved portfolio content could not be loaded; showing built-in page content.", {
          apiError,
          staticError,
        });
      }
    }
  };

  loadContent();
})();
