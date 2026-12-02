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
    games: "Games project image",
    rocket: "Rocket project image",
    asteroid: "Asteroid project image",
    galaxy: "Galaxy project image",
    lethalMod: "Lethal Mod project",
    pixelArt: "Pixel art project",
  };
  let content;
  let busy = false;
  let publishOnSave = false;
  const lists = {
    "about.paragraphs": ["paragraph", ""],
    "about.facts": ["fact", { label: "", value: "" }],
    "skills.technical": ["technical skill", { name: "", detail: "" }],
    "skills.soft": ["soft skill", { name: "", detail: "" }],
    "projects.custom": ["project", {
      title: "", description: "", contribution: "", tools: "", link: "", image: "", alt: "",
    }],
  };
  const editorPanels = document.querySelectorAll(".admin-panel");
  const addActions = new Map(Array.from(document.querySelectorAll("[data-add-content]"),
    (button) => [button.dataset.addContent, button]));

  const setBusy = (value) => {
    busy = value;
    editorPanels.forEach((panel) => { panel.inert = value; });
    saveButton.disabled = value;
  };

  const updateField = (path, value) => {
    const parts = path.split(".");
    const key = parts.pop();
    const target = parts.reduce((parent, part) => parent[part], content);
    target[key] = value;
  };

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
    if (!response.ok || !contentType.includes("application/json")) {
      throw new Error(data.error || `Request failed (${response.status}).`);
    }
    return data;
  };

  const actionButton = (label, onClick) => {
    const button = document.createElement("button");
    button.className = "admin-button admin-button-secondary";
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
  };

  const uploadImage = async (slot, file) => {
    const body = new FormData();
    body.append("slot", slot);
    body.append("image", file);
    setBusy(true);
    setStatus("Uploading image...");
    try {
      const result = await requestJson("/api/admin/images", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        body,
      });
      setStatus(result.message);
      return result.path;
    } finally {
      setBusy(false);
    }
  };

  const appendProjectImage = (parent, path, value) => {
    const label = document.createElement("label");
    label.className = "content-field";
    label.textContent = "Project image (optional)";
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".jpg,.jpeg,.png,.webp,.gif";
    label.append(input);
    const preview = document.createElement("img");
    preview.className = "project-image-preview";
    preview.alt = "";
    const applyImage = (image) => {
      preview.hidden = !image;
      if (image) preview.src = image;
      else preview.removeAttribute("src");
      remove.disabled = !image;
      updateField(path, image);
    };
    const remove = actionButton("Remove image", () => applyImage(""));
    const upload = actionButton("Upload image", async () => {
      if (!input.files[0] || busy) return;
      try {
        applyImage(await uploadImage("project", input.files[0]));
        input.value = "";
        upload.disabled = true;
      } catch (error) {
        setStatus(error.message, true);
      }
    });
    upload.disabled = true;
    input.addEventListener("change", () => { upload.disabled = !input.files[0]; });
    applyImage(value);
    parent.append(preview, label, upload, remove);
  };

  const appendTextFields = (parent, value, path, depth) => {
    if (typeof value === "string") {
      if (path.startsWith("projects.custom.") && path.endsWith(".image")) {
        appendProjectImage(parent, path, value);
        return;
      }
      const wrapper = document.createElement("label");
      wrapper.className = "content-field";
      wrapper.htmlFor = `field-${path.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
      const label = document.createElement("span");
      label.textContent = path.startsWith("projects.custom.") && path.endsWith(".tools")
        ? "Tools (comma-separated)"
        : fieldLabel(path);
      const textarea = document.createElement("textarea");
      textarea.id = wrapper.htmlFor;
      textarea.value = value;
      textarea.rows = value.length > 110 ? 4 : 2;
      textarea.maxLength = 5000;
      textarea.addEventListener("input", () => updateField(path, textarea.value));
      if (path.startsWith("projects.custom.") && path.endsWith(".title")) textarea.required = true;
      wrapper.append(label, textarea);
      parent.appendChild(wrapper);
      return;
    }

    if (Array.isArray(value)) {
      const editable = lists[path];
      if (editable) {
        const [name, template] = editable;
        const list = document.createElement("fieldset");
        list.className = "content-subsection";
        const legend = document.createElement("legend");
        legend.textContent = path === "projects.custom" ? "Additional projects" : fieldLabel(path);
        list.append(legend);
        const renderItems = () => {
          list.replaceChildren(legend);
          value.forEach((item, index) => {
            const row = document.createElement("fieldset");
            row.className = "content-subsection";
            const title = document.createElement("legend");
            title.textContent = `${humanize(name)} ${index + 1}`;
            row.append(title);
            appendTextFields(row, item, `${path}.${index}`, depth + 1);
            row.append(actionButton(`Remove ${name}`, () => {
              value.splice(index, 1);
              renderItems();
              list.lastElementChild.focus();
            }));
            list.append(row);
          });
          const addItem = () => {
            value.push(structuredClone(template));
            renderItems();
            list.children[list.children.length - 2].querySelector("textarea").focus();
          };
          const add = actionButton(`Add ${name}`, addItem);
          add.disabled = value.length >= 30;
          const shortcut = addActions.get(path);
          shortcut.disabled = add.disabled;
          shortcut.onclick = addItem;
          list.append(add);
        };
        renderItems();
        parent.append(list);
        return;
      }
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
      preview.hidden = !path;
      if (path) preview.src = path;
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
        if (!input.files || !input.files[0] || busy) return;
        upload.disabled = true;
        try {
          const path = await uploadImage(slot, input.files[0]);
          content.images[slot] = path;
          preview.src = path;
          preview.hidden = false;
          currentPath.textContent = path;
          input.value = "";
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
        setStatus("Photo removed from the draft. Save all content to apply the change.");
      });
      fields.append(captionLabel, altLabel, path, removeButton);
      card.append(preview, fields);
      galleryFields.appendChild(card);
    });

    photoUploadButton.disabled = content.photos.items.length >= 24;
    const shortcut = addActions.get("photos.items");
    shortcut.disabled = photoUploadButton.disabled;
    shortcut.onclick = () => photoFile.focus();
    if (photoUploadButton.disabled) {
      photoUploadButton.title = "The gallery can contain up to 24 photos.";
    } else {
      photoUploadButton.removeAttribute("title");
    }
  };

  photoUploadButton.addEventListener("click", async () => {
    if (!content || busy) return;
    if (!photoFile.files || !photoFile.files[0]) {
      setStatus("Choose a photo file first.", true);
      return;
    }
    if (content.photos.items.length >= 24) {
      setStatus("The gallery can contain up to 24 photos.", true);
      return;
    }
    photoUploadButton.disabled = true;
    try {
      const path = await uploadImage("gallery", photoFile.files[0]);
      content.photos.items.push({
        image: path,
        alt: photoAlt.value.trim(),
        caption: photoCaption.value.trim(),
      });
      photoFile.value = "";
      photoAlt.value = "";
      photoCaption.value = "";
      renderPhotoFields();
    } catch (error) {
      setStatus(error.message, true);
      photoUploadButton.disabled = false;
    }
  });

  const loadContent = async () => {
    saveButton.disabled = true;
    setStatus("Loading portfolio content...");
    try {
      const result = await requestJson("/api/admin/content");
      content = result.content;
      publishOnSave = result.githubPublishingConfigured;
      githubStatus.textContent = publishOnSave
        ? `Saves push to ${result.githubRepository} (${result.githubBranch}). The live site updates after GitHub Pages deploys.`
        : "Local-only mode. Restart with run-admin.ps1 and enter a GitHub token to update the live site.";
      saveButton.textContent = publishOnSave ? "Save and publish" : "Save locally";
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
      saveButton.disabled = false;
      setStatus("Content loaded.");
    } catch (error) {
      content = undefined;
      setStatus(error.message, true);
      saveButton.disabled = true;
    }
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!content || busy) return;
    setBusy(true);
    setStatus(publishOnSave ? "Saving and pushing to GitHub..." : "Saving portfolio content locally...");
    try {
      const result = await requestJson("/api/admin/content", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ content, publish: publishOnSave }),
      });
      setStatus(result.message || "Portfolio content saved.");
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      setBusy(false);
    }
  });

  loadContent();
})();
