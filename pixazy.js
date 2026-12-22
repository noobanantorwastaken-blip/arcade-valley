"use strict";
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const STORAGE_KEY = "pixazy_artworks_v1";
  const palette = [
    "#29324a","#52627c","#8799ae","#d4d7cb","#fffdf6","#f5d77b",
    "#f3a27f","#e87568","#bc6c8f","#8e73d7","#b8a1ec","#91d5d5",
    "#5e9db0","#4b6e88","#83ad68","#b8d978","#718a50","#6b536f",
    "#a3a4aa","#e9c4a2","#d7e8e0","#f0b9c5","#7a5a46","#171e30"
  ];
  const canvas = $("#pixelCanvas");
  const ctx = canvas.getContext("2d", { alpha: true });
  const surface = $("#canvasSurface");
  let size = 32;
  let pixels = new Array(size * size).fill(null);
  let currentColor = palette[0];
  let selectedTool = "pen";
  let brushSize = 1;
  let drawing = false;
  let shapeStart = null;
  let shapeBase = null;
  let lastPoint = null;
  let undoStack = [];
  let redoStack = [];
  let currentArtworkId = null;
  let dirty = false;
  let zoom = 1;
  let savedArts = loadGallery();
  let toastTimer = null;

  function loadGallery() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.filter(item => item && Array.isArray(item.pixels)) : [];
    } catch (error) {
      return [];
    }
  }
  function persistGallery() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedArts));
      return true;
    } catch (error) {
      toast("Browser storage is full. Export your art as a PNG.");
      return false;
    }
  }
  function toast(message) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2300);
  }
  function markDirty() {
    dirty = true;
    $("#saveIndicator").classList.remove("saved");
    $("#saveIndicator").innerHTML = "<i></i> Unsaved canvas";
  }
  function markSaved() {
    dirty = false;
    $("#saveIndicator").classList.add("saved");
    $("#saveIndicator").innerHTML = "<i></i> Saved to gallery";
  }
  function colorBytes(hex) {
    const value = String(hex || "#000000").replace("#", "");
    return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
  }
  function renderPixels(targetCanvas, sourcePixels, sourceSize) {
    const targetContext = targetCanvas.getContext("2d", { alpha: true });
    const image = targetContext.createImageData(sourceSize, sourceSize);
    for (let i = 0; i < sourcePixels.length; i++) {
      const color = sourcePixels[i];
      if (!color) continue;
      const rgb = colorBytes(color);
      const offset = i * 4;
      image.data[offset] = rgb[0];
      image.data[offset + 1] = rgb[1];
      image.data[offset + 2] = rgb[2];
      image.data[offset + 3] = 255;
    }
    targetContext.putImageData(image, 0, 0);
  }
  function render() {
    renderPixels(canvas, pixels, size);
    updateStats();
    updateGridCell();
  }
  function updateGridCell() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0) surface.style.setProperty("--cell-size", (rect.width / size) + "px");
  }
  function updateStats() {
    const count = pixels.reduce((total, color) => total + (color ? 1 : 0), 0);
    $("#pixelCount").textContent = count + " COLOURED PIXELS";
    $("#canvasDimensions").textContent = size + " × " + size + " PX";
    $("#canvasSizeLabel").textContent = size + " × " + size;
    $("#undoButton").disabled = undoStack.length === 0;
    $("#redoButton").disabled = redoStack.length === 0;
  }
  function updatePalette() {
    $("#paletteGrid").innerHTML = "";
    palette.forEach(color => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "swatch" + (color.toLowerCase() === currentColor.toLowerCase() ? " active" : "");
      button.style.setProperty("--swatch", color);
      button.title = color;
      button.setAttribute("aria-label", "Select " + color);
      button.addEventListener("click", () => setColor(color));
      $("#paletteGrid").appendChild(button);
    });
    $("#customColor").value = currentColor;
    $("#activeColorChip").style.background = currentColor;
    $("#activeColorHex").textContent = currentColor.toUpperCase();
  }
  function setColor(color) {
    currentColor = color.toUpperCase();
    updatePalette();
    if (selectedTool === "eraser" || selectedTool === "picker") setTool("pen");
  }
  function setTool(tool) {
    selectedTool = tool;
    $$("[data-tool]").forEach(button => button.classList.toggle("selected", button.dataset.tool === tool));
    const names = { pen: "PENCIL TOOL", eraser: "ERASER TOOL", fill: "FILL BUCKET", picker: "COLOUR PICKER", line: "LINE TOOL", rect: "RECTANGLE TOOL", ellipse: "CIRCLE TOOL" };
    $("#activeToolLabel").textContent = names[tool] || tool.toUpperCase();
    surface.style.cursor = tool === "picker" ? "copy" : tool === "fill" ? "cell" : "crosshair";
  }
  function pushUndo() {
    undoStack.push(pixels.slice());
    if (undoStack.length > 80) undoStack.shift();
    redoStack.length = 0;
    updateStats();
  }
  function undo() {
    if (!undoStack.length) return;
    redoStack.push(pixels.slice());
    pixels = undoStack.pop();
    markDirty();
    render();
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(pixels.slice());
    pixels = redoStack.pop();
    markDirty();
    render();
  }
  function inside(x, y) { return x >= 0 && y >= 0 && x < size && y < size; }
  function stamp(x, y, color) {
    const start = Math.floor((brushSize - 1) / 2);
    for (let oy = 0; oy < brushSize; oy++) {
      for (let ox = 0; ox < brushSize; ox++) {
        const px = x + ox - start;
        const py = y + oy - start;
        if (inside(px, py)) pixels[py * size + px] = color;
      }
    }
  }
  function drawLine(a, b, color, width) {
    let x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    while (true) {
      const old = brushSize;
      brushSize = width || old;
      stamp(x0, y0, color);
      brushSize = old;
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function drawRectangle(a, b, color, filled) {
    const left = Math.min(a.x, b.x), right = Math.max(a.x, b.x);
    const top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y);
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        if (filled || x === left || x === right || y === top || y === bottom) stamp(x, y, color);
      }
    }
  }
  function drawEllipse(a, b, color, filled) {
    const left = Math.min(a.x, b.x), right = Math.max(a.x, b.x);
    const top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y);
    const rx = Math.max(.5, (right - left) / 2), ry = Math.max(.5, (bottom - top) / 2);
    const cx = (left + right) / 2, cy = (top + bottom) / 2;
    const thickness = Math.max(.22, 1 / Math.max(rx, ry));
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const distance = Math.pow((x - cx) / rx, 2) + Math.pow((y - cy) / ry, 2);
        if ((filled && distance <= 1.15) || (!filled && distance <= 1.35 && distance >= 1 - thickness * 2.2)) stamp(x, y, color);
      }
    }
  }
  function floodFill(startX, startY, replacement) {
    const startIndex = startY * size + startX;
    const target = pixels[startIndex];
    if (target === replacement) return false;
    const queue = [startIndex];
    const visited = new Uint8Array(size * size);
    visited[startIndex] = 1;
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head];
      if (pixels[index] !== target) continue;
      pixels[index] = replacement;
      const x = index % size, y = Math.floor(index / size);
      const neighbors = [x > 0 ? index - 1 : -1, x < size - 1 ? index + 1 : -1, y > 0 ? index - size : -1, y < size - 1 ? index + size : -1];
      neighbors.forEach(next => {
        if (next >= 0 && !visited[next] && pixels[next] === target) {
          visited[next] = 1;
          queue.push(next);
        }
      });
    }
    return true;
  }
  function pointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / rect.width * size);
    const y = Math.floor((event.clientY - rect.top) / rect.height * size);
    return { x: Math.max(0, Math.min(size - 1, x)), y: Math.max(0, Math.min(size - 1, y)) };
  }
  function pointerDown(event) {
    if (event.button !== 0 && event.pointerType !== "touch") return;
    event.preventDefault();
    const point = pointFromEvent(event);
    $("#cursorPosition").textContent = "X: " + point.x + " Y: " + point.y;
    if (selectedTool === "picker") {
      const color = pixels[point.y * size + point.x];
      if (color) setColor(color);
      else toast("That pixel is transparent.");
      return;
    }
    if (selectedTool === "fill") {
      pushUndo();
      if (floodFill(point.x, point.y, currentColor)) { markDirty(); render(); }
      else undoStack.pop();
      return;
    }
    drawing = true;
    canvas.setPointerCapture(event.pointerId);
    pushUndo();
    lastPoint = point;
    if (selectedTool === "pen") stamp(point.x, point.y, currentColor);
    else if (selectedTool === "eraser") stamp(point.x, point.y, null);
    else {
      shapeStart = point;
      shapeBase = pixels.slice();
      drawShape(point);
    }
    render();
  }
  function drawShape(endPoint) {
    pixels = shapeBase.slice();
    const filled = $("#shapeFill").checked;
    if (selectedTool === "line") drawLine(shapeStart, endPoint, currentColor, brushSize);
    if (selectedTool === "rect") drawRectangle(shapeStart, endPoint, currentColor, filled);
    if (selectedTool === "ellipse") drawEllipse(shapeStart, endPoint, currentColor, filled);
  }
  function pointerMove(event) {
    const point = pointFromEvent(event);
    $("#cursorPosition").textContent = "X: " + point.x + " Y: " + point.y;
    if (!drawing) return;
    if (selectedTool === "pen" || selectedTool === "eraser") {
      drawLine(lastPoint, point, selectedTool === "eraser" ? null : currentColor, brushSize);
      lastPoint = point;
    } else {
      drawShape(point);
    }
    render();
  }
  function pointerUp(event) {
    if (!drawing) return;
    drawing = false;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    shapeStart = null;
    shapeBase = null;
    markDirty();
    render();
  }
  function resizeCanvas(nextSize) {
    size = Number(nextSize);
    canvas.width = size;
    canvas.height = size;
    pixels = new Array(size * size).fill(null);
    undoStack = [];
    redoStack = [];
    currentArtworkId = null;
    $("#artTitle").value = "Untitled artwork";
    render();
    markDirty();
    toast("New " + size + " × " + size + " canvas ready.");
  }
  function createStarter(name) {
    const baseSize = 16;
    const base = new Array(baseSize * baseSize).fill(null);
    const put = (x, y, color) => { if (x >= 0 && y >= 0 && x < baseSize && y < baseSize) base[y * baseSize + x] = color; };
    const box = (x, y, w, h, color) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) put(xx, yy, color); };
    if (name === "sunset") {
      box(0, 0, 16, 8, "#91d5d5"); box(0, 8, 16, 4, "#f3a27f"); box(0, 12, 16, 4, "#52627c");
      box(5, 3, 6, 6, "#f5d77b"); box(6, 4, 4, 4, "#ffe9a6");
      box(1, 7, 4, 1, "#fffdf6"); box(11, 6, 4, 1, "#fffdf6");
      box(2, 11, 4, 1, "#e9b17d"); box(10, 13, 5, 1, "#91d5d5"); box(4, 14, 3, 1, "#91d5d5");
      box(0, 12, 3, 1, "#29324a"); box(12, 11, 4, 1, "#29324a");
    } else if (name === "slime") {
      box(2, 13, 12, 2, "#52627c"); box(4, 5, 8, 1, "#83ad68"); box(3, 6, 10, 5, "#83ad68");
      box(2, 8, 12, 3, "#83ad68"); box(4, 11, 8, 2, "#83ad68"); box(5, 6, 3, 2, "#b8d978");
      box(5, 9, 1, 2, "#29324a"); box(10, 9, 1, 2, "#29324a"); box(7, 11, 2, 1, "#fffdf6");
      box(3, 8, 1, 2, "#b8d978"); box(12, 8, 1, 2, "#b8d978");
    } else {
      box(2, 13, 12, 2, "#83ad68"); box(6, 7, 4, 5, "#f5d77b"); box(7, 6, 2, 1, "#fffdf6");
      box(3, 5, 10, 2, "#e87568"); box(4, 3, 8, 3, "#e87568"); box(6, 2, 4, 2, "#e87568");
      box(5, 4, 2, 2, "#fffdf6"); box(9, 3, 2, 2, "#fffdf6"); box(7, 8, 1, 1, "#29324a");
      box(9, 8, 1, 1, "#29324a"); box(5, 12, 1, 1, "#b8d978"); box(11, 12, 1, 1, "#b8d978");
    }
    pixels = new Array(size * size).fill(null);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) pixels[y * size + x] = base[Math.floor(y / size * baseSize) * baseSize + Math.floor(x / size * baseSize)];
    undoStack = [];
    redoStack = [];
    currentArtworkId = null;
    $("#artTitle").value = name === "sunset" ? "Pixel sunset" : name === "slime" ? "Slime buddy" : "Mushroom friend";
    markDirty();
    render();
    toast("Starter artwork loaded. Make it yours!");
  }
  function saveArtwork() {
    const title = $("#artTitle").value.trim() || "Untitled artwork";
    const now = new Date().toISOString();
    let item = savedArts.find(art => art.id === currentArtworkId);
    if (item) {
      item.title = title;
      item.size = size;
      item.pixels = pixels.slice();
      item.updatedAt = now;
    } else {
      item = { id: "px-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), title, size, pixels: pixels.slice(), updatedAt: now };
      savedArts.unshift(item);
      currentArtworkId = item.id;
    }
    if (!persistGallery()) return;
    markSaved();
    renderGallery();
    toast("Saved to your Pixazy gallery!");
  }
  function renderGallery() {
    $("#galleryCount").textContent = savedArts.length;
    $("#galleryTitle").textContent = savedArts.length + (savedArts.length === 1 ? " artwork" : " artworks");
    const grid = $("#galleryGrid");
    grid.innerHTML = "";
    $("#galleryEmpty").hidden = savedArts.length > 0;
    savedArts.forEach(art => {
      const card = document.createElement("article");
      card.className = "artwork-card";
      const preview = document.createElement("div");
      preview.className = "artwork-preview";
      const thumb = document.createElement("canvas");
      thumb.width = art.size;
      thumb.height = art.size;
      thumb.setAttribute("aria-label", art.title + " preview");
      renderPixels(thumb, art.pixels, art.size);
      preview.appendChild(thumb);
      const info = document.createElement("div");
      info.className = "artwork-info";
      const title = document.createElement("h3");
      title.textContent = art.title;
      const meta = document.createElement("p");
      meta.textContent = art.size + " × " + art.size + " PX  ·  " + new Date(art.updatedAt).toLocaleDateString();
      const actions = document.createElement("div");
      actions.className = "artwork-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "Open";
      edit.addEventListener("click", () => openArtwork(art.id));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Delete";
      remove.addEventListener("click", () => deleteArtwork(art.id));
      actions.append(edit, remove);
      info.append(title, meta, actions);
      card.append(preview, info);
      grid.appendChild(card);
    });
  }
  function openArtwork(id) {
    const art = savedArts.find(item => item.id === id);
    if (!art) return;
    currentArtworkId = art.id;
    size = art.size;
    canvas.width = size;
    canvas.height = size;
    pixels = art.pixels.slice();
    undoStack = [];
    redoStack = [];
    $("#canvasSize").value = String(size);
    $("#artTitle").value = art.title;
    markSaved();
    render();
    setView("editor");
    toast("Artwork opened in the editor.");
  }
  function deleteArtwork(id) {
    const art = savedArts.find(item => item.id === id);
    if (!art || !window.confirm("Delete “" + art.title + "” from your gallery?")) return;
    savedArts = savedArts.filter(item => item.id !== id);
    if (currentArtworkId === id) currentArtworkId = null;
    persistGallery();
    renderGallery();
    toast("Artwork deleted.");
  }
  function exportPng() {
    const output = document.createElement("canvas");
    output.width = size;
    output.height = size;
    renderPixels(output, pixels, size);
    output.toBlob(blob => {
      if (!blob) { toast("PNG export failed. Try again."); return; }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const cleanName = ($("#artTitle").value.trim() || "pixazy-art").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
      link.href = url;
      link.download = cleanName + ".png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast("Your pixel art PNG is ready!");
    }, "image/png");
  }
  function importImage(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const temp = document.createElement("canvas");
      temp.width = size;
      temp.height = size;
      const tempContext = temp.getContext("2d", { willReadFrequently: true });
      tempContext.clearRect(0, 0, size, size);
      const scale = Math.min(size / image.width, size / image.height);
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      tempContext.imageSmoothingEnabled = false;
      tempContext.drawImage(image, Math.floor((size - width) / 2), Math.floor((size - height) / 2), width, height);
      const data = tempContext.getImageData(0, 0, size, size).data;
      pushUndo();
      pixels = new Array(size * size).fill(null);
      for (let i = 0; i < pixels.length; i++) {
        const offset = i * 4;
        if (data[offset + 3] < 30) continue;
        pixels[i] = "#" + [data[offset], data[offset + 1], data[offset + 2]].map(v => v.toString(16).padStart(2, "0")).join("");
      }
      $("#artTitle").value = file.name.replace(/.[^.]+$/, "").slice(0, 40) || "Imported artwork";
      currentArtworkId = null;
      markDirty();
      render();
      URL.revokeObjectURL(url);
      toast("Image pixelated to " + size + " × " + size + ".");
    };
    image.onerror = () => { URL.revokeObjectURL(url); toast("Couldn't open that image."); };
    image.src = url;
  }
  function setView(view) {
    $("#editorView").classList.toggle("active", view === "editor");
    $("#galleryView").classList.toggle("active", view === "gallery");
    $$(".nav-tab").forEach(button => button.classList.toggle("active", button.dataset.view === view));
    if (view === "gallery") renderGallery();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function newArtwork() {
    if (dirty && !window.confirm("Start a new canvas? Save your current artwork first if you want to keep it.")) return;
    size = 32;
    canvas.width = size;
    canvas.height = size;
    pixels = new Array(size * size).fill(null);
    undoStack = [];
    redoStack = [];
    currentArtworkId = null;
    $("#canvasSize").value = "32";
    $("#artTitle").value = "Untitled artwork";
    markDirty();
    render();
    setView("editor");
    toast("Fresh canvas. Go make something!");
  }
  function setZoom(next) {
    zoom = Math.max(.7, Math.min(1.5, next));
    const width = Math.round(500 * zoom);
    canvas.style.width = "100%";
    surface.parentElement.style.width = "min(100%, " + width + "px)";
    $("#zoomLabel").textContent = Math.round(zoom * 100) + "%";
    updateGridCell();
  }
  function initEvents() {
    $$("[data-view]").forEach(button => button.addEventListener("click", () => setView(button.dataset.view)));
    $$("[data-tool]").forEach(button => button.addEventListener("click", () => setTool(button.dataset.tool)));
    canvas.addEventListener("pointerdown", pointerDown);
    canvas.addEventListener("pointermove", pointerMove);
    canvas.addEventListener("pointerup", pointerUp);
    canvas.addEventListener("pointercancel", pointerUp);
    canvas.addEventListener("pointerleave", () => { if (!drawing) $("#cursorPosition").textContent = "X: — Y: —"; });
    $("#brushSize").addEventListener("input", event => {
      brushSize = Number(event.target.value);
      $("#brushLabel").textContent = brushSize + " px";
    });
    $("#customColor").addEventListener("input", event => setColor(event.target.value));
    $("#resetPalette").addEventListener("click", () => { palette.splice(0, palette.length, "#29324a","#52627c","#8799ae","#d4d7cb","#fffdf6","#f5d77b","#f3a27f","#e87568","#bc6c8f","#8e73d7","#b8a1ec","#91d5d5","#5e9db0","#4b6e88","#83ad68","#b8d978","#718a50","#6b536f","#a3a4aa","#e9c4a2","#d7e8e0","#f0b9c5","#7a5a46","#171e30"); updatePalette(); });
    $("#shapeFill").addEventListener("change", () => toast($("#shapeFill").checked ? "Shape fill enabled." : "Shape outlines enabled."));
    $("#gridToggle").addEventListener("click", () => {
      surface.classList.toggle("grid-on");
      $("#gridToggle").classList.toggle("selected", surface.classList.contains("grid-on"));
    });
    $("#undoButton").addEventListener("click", undo);
    $("#redoButton").addEventListener("click", redo);
    $("#zoomOut").addEventListener("click", () => setZoom(zoom - .1));
    $("#zoomIn").addEventListener("click", () => setZoom(zoom + .1));
    $("#canvasSize").addEventListener("change", event => {
      if (dirty && !window.confirm("Changing canvas size clears the current canvas. Continue?")) { event.target.value = String(size); return; }
      resizeCanvas(event.target.value);
    });
    $("#saveArtwork").addEventListener("click", saveArtwork);
    $("#exportPng").addEventListener("click", exportPng);
    $("#clearCanvas").addEventListener("click", () => {
      if (!window.confirm("Clear every pixel on this canvas?")) return;
      pushUndo();
      pixels = new Array(size * size).fill(null);
      markDirty();
      render();
      toast("Canvas cleared.");
    });
    $("#importImage").addEventListener("click", () => $("#imageFile").click());
    $("#imageFile").addEventListener("change", event => {
      importImage(event.target.files[0]);
      event.target.value = "";
    });
    $$("[data-starter]").forEach(button => button.addEventListener("click", () => {
      if (dirty && !window.confirm("Replace this canvas with the starter art?")) return;
      createStarter(button.dataset.starter);
    }));
    $("#newArtworkTop").addEventListener("click", newArtwork);
    $("#galleryNewArt").addEventListener("click", newArtwork);
    $("#emptyGalleryCreate").addEventListener("click", newArtwork);
    $("#artTitle").addEventListener("input", markDirty);
    document.addEventListener("keydown", event => {
      const tag = event.target && event.target.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault(); saveArtwork(); return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault(); if (event.shiftKey) redo(); else undo(); return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault(); redo(); return;
      }
      if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
      const shortcuts = { b: "pen", e: "eraser", g: "fill", i: "picker", l: "line", r: "rect", o: "ellipse" };
      if (shortcuts[event.key.toLowerCase()]) setTool(shortcuts[event.key.toLowerCase()]);
      if (event.key === "[") { brushSize = Math.max(1, brushSize - 1); $("#brushSize").value = brushSize; $("#brushLabel").textContent = brushSize + " px"; }
      if (event.key === "]") { brushSize = Math.min(5, brushSize + 1); $("#brushSize").value = brushSize; $("#brushLabel").textContent = brushSize + " px"; }
    });
    window.addEventListener("resize", updateGridCell);
  }
  function init() {
    canvas.width = size;
    canvas.height = size;
    updatePalette();
    initEvents();
    render();
    renderGallery();
    setZoom(1);
    markSaved();
    if (!savedArts.length) toast("Welcome to Pixazy. Your first masterpiece starts here.");
  }
  init();
})();