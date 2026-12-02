(() => {
  const contentFields = document.getElementById("content-fields");
  const imageFields = document.getElementById("image-fields");
  const status = document.getElementById("admin-status");
  const form = document.getElementById("content-form");
  const saveButton = document.getElementById("save-button");
  const csrfToken = window.portfolioAdminCsrfToken;
  const imageNames = {
    profilePortrait: "Profile portrait",
    profileOutdoors: "Outdoor portrait",
    games: "Games project",
    lethalMod: "Lethal Mod project",
    pixelArt: "Pixel art project",
  };
  let content;

  const humanize = (value) => value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([a-zA-Z])(\d+)/g, "$1 $2")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

  const fieldLabel = (path) => {
    const parts = path.split(".");
    const last = parts[parts.length - 1];
    if (/^\d+$/.test(last)) {
      return `${humanize(parts[parts.length - 2])} · Item ${Number(last) + 1}`;
    }
    return humanize(last);
  };

  const setStatus = (message, isError) => {
    status.textContent = message;
    status.classList.toggle("is-error", Boolean(isError));
  };

  const requestJson = async (url, options) => {
    const response = await fetch(url, options);
    const contentType = response.headers.get("Content-Type") || "";
    const data = contentType.includes("application/json") ? await response.json() : {};
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
    return data;
  };

  const appendTextFields = (parent, value, path, depth) => {
    if (typeof value === "string") {
      const wrapper = document.createElement("label");
      wrapper.className = "content-field";
      wrapper.htmlFor = `field-${path.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
      const label = document.createElement("span");
      label.textContent = fieldLabel(path);
      const textarea = document.createElement("textarea");
      textarea.id = wrapper.htmlFor;
      textarea.dataset.contentPath = path;
      textarea.value = value;
      textarea.rows = value.length > 110 ? 4 : 2;
      textarea.maxLength = 5000;
      wrapper.append(label, textarea);
      parent.appendChild(wrapper);
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        const itemPath = `${path}.${index}`;
        if (item && typeof item === "object" && !Array.isArray(item)) {
          const section = document.createElement("fieldset");
          section.className = "content-subsection";
          const legend = document.createElement("legend");
          legend.textContent = `Item ${index + 1}`;
          section.appendChild(legend);
          appendTextFields(section, item, itemPath, depth + 1);
          parent.appendChild(section);
        } else {
          appendTextFields(parent, item, itemPath, depth + 1);
        }
      });
      return;
    }

    if (value && typeof value === "object") {
      const section = document.createElement("fieldset");
      section.className = depth === 0 ? "content-section" : "content-subsection";
      const legend = document.createElement("legend");
      legend.textContent = fieldLabel(path);
      section.appendChild(legend);
      Object.entries(value).forEach(([key, child]) => {
        const childPath = path ? `${path}.${key}` : key;
        appendTextFields(section, child, childPath, depth + 1);
      });
      parent.appendChild(section);
    }
  };

  const renderImageFields = (images) => {
    imageFields.replaceChildren();
    Object.entries(images).forEach(([slot, path]) => {
      const card = document.createElement("div");
      card.className = "image-field";
      const title = document.createElement("h3");
      title.textContent = imageNames[slot] || humanize(slot);
      const preview = document.createElement("img");
      preview.src = path;
      preview.alt = "";
      preview.loading = "lazy";
      const currentPath = document.createElement("code");
      currentPath.textContent = path;
      const label = document.createElement("label");
      label.textContent = "Choose replacement image";
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif";
      label.appendChild(input);
      const upload = document.createElement("button");
      upload.className = "admin-button admin-button-secondary";
      upload.type = "button";
      upload.textContent = "Upload image";
      upload.disabled = true;
      input.addEventListener("change", () => {
        upload.disabled = !input.files || input.files.length === 0;
      });
      upload.addEventListener("click", async () => {
        if (!input.files || !input.files[0]) return;
        upload.disabled = true;
        setStatus(`Uploading ${title.textContent.toLowerCase()}...`);
        try {
          const body = new FormData();
          body.append("slot", slot);
          body.append("image", input.files[0]);
          const result = await requestJson("/api/admin/images", {
            method: "POST",
            headers: { "X-CSRF-Token": csrfToken },
            body,
          });
          content.images[slot] = result.path;
          preview.src = result.path;
          currentPath.textContent = result.path;
          input.value = "";
          setStatus(`${title.textContent} updated.`);
        } catch (error) {
          setStatus(error.message, true);
          upload.disabled = false;
        }
      });
      card.append(title, preview, currentPath, label, upload);
      imageFields.appendChild(card);
    });
  };

  const loadContent = async () => {
    setStatus("Loading portfolio content...");
    try {
      const result = await requestJson("/api/admin/content");
      content = result.content;
      contentFields.replaceChildren();
      Object.entries(content).forEach(([key, value]) => {
        if (key === "images") return;
        appendTextFields(contentFields, value, key, 0);
      });
      renderImageFields(content.images);
      setStatus("Content loaded. Remember to save your text edits.");
    } catch (error) {
      setStatus(error.message, true);
      saveButton.disabled = true;
    }
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!content) return;
    saveButton.disabled = true;
    setStatus("Saving portfolio content...");
    try {
      contentFields.querySelectorAll("[data-content-path]").forEach((field) => {
        const parts = field.dataset.contentPath.split(".");
        const key = parts.pop();
        const target = parts.reduce((value, part) => value[part], content);
        target[key] = field.value;
      });
      await requestJson("/api/admin/content", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ content }),
      });
      setStatus("Portfolio content saved.");
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      saveButton.disabled = false;
    }
  });

  loadContent();
})();
