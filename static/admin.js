(() => {
  const contentFields = document.getElementById("content-fields");
  const imageFields = document.getElementById("image-fields");
  const galleryFields = document.getElementById("gallery-fields");
  const status = document.getElementById("admin-status");
  const githubStatus = document.getElementById("github-publishing-status");
  const form = document.getElementById("content-form");
  const saveButton = document.getElementById("save-button");
  const photoFile = document.getElementById("gallery-photo-file");
  const photoCaption = document.getElementById("gallery-photo-caption");
  const photoAlt = document.getElementById("gallery-photo-alt");
  const photoUploadButton = document.getElementById("gallery-photo-upload");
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
          setStatus(result.message);
        } catch (error) {
          setStatus(error.message, true);
          upload.disabled = false;
        }
      });
      card.append(title, preview, currentPath, label, upload);
      imageFields.appendChild(card);
    });
  };

  const renderPhotoFields = () => {
    galleryFields.replaceChildren();
    content.photos.items.forEach((photo, index) => {
      const card = document.createElement("article");
      card.className = "gallery-edit-card";
      const preview = document.createElement("img");
      preview.src = photo.image;
      preview.alt = "";
      preview.loading = "lazy";
      const fields = document.createElement("div");
      fields.className = "gallery-edit-fields";
      const captionLabel = document.createElement("label");
      captionLabel.textContent = `Photo ${index + 1} caption`;
      const captionInput = document.createElement("input");
      captionInput.type = "text";
      captionInput.maxLength = 500;
      captionInput.value = photo.caption;
      captionLabel.appendChild(captionInput);
      captionInput.addEventListener("input", () => {
        photo.caption = captionInput.value;
      });
      const altLabel = document.createElement("label");
      altLabel.textContent = "Image description (alt text)";
      const altInput = document.createElement("input");
      altInput.type = "text";
      altInput.maxLength = 500;
      altInput.value = photo.alt;
      altLabel.appendChild(altInput);
      altInput.addEventListener("input", () => {
        photo.alt = altInput.value;
      });
      const path = document.createElement("code");
      path.textContent = photo.image;
      const removeButton = document.createElement("button");
      removeButton.className = "admin-button admin-button-secondary";
      removeButton.type = "button";
      removeButton.textContent = "Remove from gallery";
      removeButton.addEventListener("click", () => {
        content.photos.items.splice(index, 1);
        renderPhotoFields();
        setStatus("Photo removed from the draft. Save all content to publish the change.");
      });
      fields.append(captionLabel, altLabel, path, removeButton);
      card.append(preview, fields);
      galleryFields.appendChild(card);
    });

    photoUploadButton.disabled = content.photos.items.length >= 24;
    if (photoUploadButton.disabled) {
      photoUploadButton.title = "The gallery can contain up to 24 photos.";
    } else {
      photoUploadButton.removeAttribute("title");
    }
  };

  photoUploadButton.addEventListener("click", async () => {
    if (!content) return;
    if (!photoFile.files || !photoFile.files[0]) {
      setStatus("Choose a photo file first.", true);
      return;
    }
    if (content.photos.items.length >= 24) {
      setStatus("The gallery can contain up to 24 photos.", true);
      return;
    }
    photoUploadButton.disabled = true;
    setStatus("Uploading photo to GitHub...");
    try {
      const body = new FormData();
      body.append("slot", "gallery");
      body.append("image", photoFile.files[0]);
      const result = await requestJson("/api/admin/images", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        body,
      });
      content.photos.items.push({
        image: result.path,
        alt: photoAlt.value.trim(),
        caption: photoCaption.value.trim(),
      });
      photoFile.value = "";
      photoAlt.value = "";
      photoCaption.value = "";
      renderPhotoFields();
      setStatus(result.message);
    } catch (error) {
      setStatus(error.message, true);
      photoUploadButton.disabled = false;
    }
  });

  const loadContent = async () => {
    setStatus("Loading portfolio content...");
    try {
      const result = await requestJson("/api/admin/content");
      content = result.content;
      githubStatus.textContent = result.githubPublishingConfigured
        ? `Connected to ${result.githubRepository} (${result.githubBranch}). Saving content publishes changes to GitHub Pages.`
        : "GitHub publishing is not configured. Set GITHUB_TOKEN on the Flask server before uploading or saving changes.";
      githubStatus.classList.toggle("is-error", !result.githubPublishingConfigured);
      contentFields.replaceChildren();
      Object.entries(content).forEach(([key, value]) => {
        if (key === "images") return;
        if (key === "photos") {
          value = {
            kicker: value.kicker,
            titleLead: value.titleLead,
            titleAccent: value.titleAccent,
            description: value.description,
          };
        }
        appendTextFields(contentFields, value, key, 0);
      });
      renderImageFields(content.images);
      renderPhotoFields();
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
      const result = await requestJson("/api/admin/content", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ content }),
      });
      setStatus(result.message || "Portfolio content saved and published to GitHub Pages.");
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      saveButton.disabled = false;
    }
  });

  loadContent();
})();
