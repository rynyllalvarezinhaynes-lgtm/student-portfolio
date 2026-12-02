(() => {
  const valueAt = (object, path) => path.split(".").reduce((value, part) => value && value[part], object);
  const imageUrl = (path) => new URL(path, document.baseURI).href;
  const httpsLink = (value) => typeof value === "string" && /^https:\/\/[^\s]+$/i.test(value) ? value : "";
  const elementWithText = (tag, text, className) => {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  };

  const renderLists = (content) => {
    document.querySelectorAll("[data-site-list]").forEach((container) => {
      const path = container.dataset.siteList;
      const items = valueAt(content, path);
      if (!Array.isArray(items)) return;
      const template = container.firstElementChild;
      container.replaceChildren(...items.map((item) => {
        const row = template.cloneNode(true);
        const fields = row.matches("[data-site-text]") ? [row] : row.querySelectorAll("[data-site-text]");
        fields.forEach((field) => {
          const key = field.dataset.siteText.split(".")[3];
          field.textContent = (key ? item?.[key] : item) ?? "";
          field.removeAttribute("data-site-text");
        });
        return row;
      }));
    });
  };

  const renderProjects = (content) => {
    const grid = document.querySelector("[data-project-grid]");
    const projects = valueAt(content, "projects.custom");
    if (!grid || !Array.isArray(projects)) return;
    projects.forEach((project) => {
      if (!project?.title) return;
      const card = document.createElement("article");
      card.className = "project-card";
      if (project.image) {
        const preview = document.createElement("div");
        preview.className = "project-image project-evidence";
        const image = document.createElement("img");
        image.className = "project-evidence-image";
        image.src = imageUrl(project.image);
        image.alt = project.alt || "";
        image.loading = "lazy";
        image.decoding = "async";
        preview.append(image);
        card.append(preview);
      }
      card.append(elementWithText("h3", project.title));
      if (project.description) card.append(elementWithText("p", project.description, "project-description"));
      if (project.contribution) {
        const contribution = elementWithText("p", "", "project-contribution");
        contribution.append(elementWithText("b", content.projects.contributionLabel || "My contribution"),
          " - ", project.contribution);
        card.append(contribution);
      }
      const tools = (project.tools || "").split(",").map((tool) => tool.trim()).filter(Boolean);
      if (tools.length) {
        const toolList = document.createElement("div");
        toolList.className = "project-tools";
        toolList.append(...tools.map((tool) => elementWithText("span", tool)));
        card.append(toolList);
      }
      const href = httpsLink(project.link);
      if (href) {
        const link = elementWithText("a", "View project", "button button-outline");
        link.href = href;
        card.append(link);
      }
      grid.append(card);
    });
  };

  const applyContent = (content) => {
    renderLists(content);
    renderProjects(content);
    document.querySelectorAll("[data-site-text]").forEach((element) => {
      const value = valueAt(content, element.dataset.siteText);
      if (typeof value === "string") element.textContent = value;
    });

    document.querySelectorAll("[data-site-image]").forEach((element) => {
      const value = valueAt(content, `images.${element.dataset.siteImage}`);
      if (typeof value === "string" && value) {
        element.src = imageUrl(value);
        element.hidden = false;
      } else if (element.hasAttribute("data-site-image-optional")) {
        element.removeAttribute("src");
        element.hidden = true;
      }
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
        : httpsLink(value);
      if (href) element.href = href;
    });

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
    const response = await fetch(url, { cache: "no-cache" });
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
