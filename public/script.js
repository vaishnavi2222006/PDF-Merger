let mode = "merge"; // merge | img

let filesArray = []; // File objects
let draggedIndex = null;

const tabMerge = document.getElementById("tabMerge");
const tabImg = document.getElementById("tabImg");
const modeTitle = document.getElementById("modeTitle");
const actionBtn = document.getElementById("actionBtn");

const dropArea = document.getElementById("dropArea");
const fileInput = document.getElementById("fileInput");
const fileList = document.getElementById("fileList");
const fileCountBadge = document.getElementById("fileCountBadge");
const clearAll = document.getElementById("clearAll");

const previewWrap = document.getElementById("previewWrap");
const pageCount = document.getElementById("pageCount");

const progressBox = document.getElementById("progressBox");
const progressBar = document.getElementById("progressBar");
const progressLabel = document.getElementById("progressLabel");
const progressPercent = document.getElementById("progressPercent");

const downloadArea = document.getElementById("downloadArea");

function setMode(newMode) {
  mode = newMode;
  filesArray = [];
  renderFileList();
  resetPreview();
  downloadArea.innerHTML = "";

  if (mode === "merge") {
    modeTitle.textContent = "Merge PDFs";
    actionBtn.innerHTML = `<i data-lucide="merge"></i> Merge Now`;
    fileInput.accept = "application/pdf";
    tabMerge.className = tabMerge.className.replace("bg-white/5", "bg-white/10");
    tabImg.className = tabImg.className.replace("bg-white/10", "bg-white/5");
  } else {
    modeTitle.textContent = "Images → PDF";
    actionBtn.innerHTML = `<i data-lucide="image"></i> Convert Now`;
    fileInput.accept = "image/*";
    tabImg.className = tabImg.className.replace("bg-white/5", "bg-white/10");
    tabMerge.className = tabMerge.className.replace("bg-white/10", "bg-white/5");
  }

  lucide.createIcons();
}

tabMerge.addEventListener("click", () => setMode("merge"));
tabImg.addEventListener("click", () => setMode("img"));

dropArea.addEventListener("click", () => fileInput.click());

dropArea.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropArea.classList.add("bg-white/10");
});
dropArea.addEventListener("dragleave", () => {
  dropArea.classList.remove("bg-white/10");
});
dropArea.addEventListener("drop", (e) => {
  e.preventDefault();
  dropArea.classList.remove("bg-white/10");
  handleFiles(e.dataTransfer.files);
});

fileInput.addEventListener("change", () => {
  handleFiles(fileInput.files);
});

function handleFiles(files) {
  for (const f of files) {
    if (mode === "merge") {
      if (f.type === "application/pdf") filesArray.push(f);
    } else {
      if (f.type.startsWith("image/")) filesArray.push(f);
    }
  }
  renderFileList();
  if (filesArray[0]) previewAny(filesArray[0]);
}

function renderFileList() {
  fileList.innerHTML = "";
  fileCountBadge.textContent = `${filesArray.length} files`;

  filesArray.forEach((file, index) => {
    const li = document.createElement("li");
    li.className =
      "flex items-center justify-between gap-2 rounded-xl bg-white/5 border border-white/10 px-3 py-2 hover:bg-white/10 transition";
    li.draggable = true;
    li.dataset.index = index;

    li.addEventListener("click", () => previewAny(file));

    li.addEventListener("dragstart", (e) => {
      draggedIndex = Number(e.currentTarget.dataset.index);
    });
    li.addEventListener("dragover", (e) => e.preventDefault());
    li.addEventListener("drop", (e) => {
      e.preventDefault();
      const targetIndex = Number(e.currentTarget.dataset.index);
      const temp = filesArray[draggedIndex];
      filesArray.splice(draggedIndex, 1);
      filesArray.splice(targetIndex, 0, temp);
      renderFileList();
    });

    const left = document.createElement("div");
    left.className = "flex items-center gap-2 min-w-0";

    const handle = document.createElement("span");
    handle.className = "text-slate-400";
    handle.innerHTML = "⋮⋮";

    const name = document.createElement("span");
    name.className = "text-sm text-slate-100 truncate";
    name.textContent = file.name;

    left.appendChild(handle);
    left.appendChild(name);

    const removeBtn = document.createElement("button");
    removeBtn.className =
      "text-xs px-3 py-1 rounded-lg bg-red-500/15 text-red-200 hover:bg-red-500/25 transition";
    removeBtn.textContent = "Remove";

    removeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      filesArray.splice(index, 1);
      renderFileList();
      resetPreview();
    });

    li.appendChild(left);
    li.appendChild(removeBtn);
    fileList.appendChild(li);
  });
}

clearAll.addEventListener("click", () => {
  filesArray = [];
  renderFileList();
  resetPreview();
  downloadArea.innerHTML = "";
});

function resetPreview() {
  previewWrap.innerHTML = `<p class="text-slate-400 text-sm">Select a file to preview.</p>`;
  pageCount.textContent = "Pages: —";
}

async function previewAny(file) {
  if (mode === "merge") {
    // PDF Preview
    previewWrap.innerHTML = "";
    const reader = new FileReader();
    reader.onload = async function () {
      const typedarray = new Uint8Array(this.result);
      const pdf = await pdfjsLib.getDocument(typedarray).promise;

      pageCount.textContent = `Pages: ${pdf.numPages}`;

      // render first page only (fast)
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1.2 });

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await page.render({ canvasContext: ctx, viewport }).promise;

      canvas.className = "w-full rounded-xl border border-white/10";
      previewWrap.appendChild(canvas);
    };
    reader.readAsArrayBuffer(file);
  } else {
    // Image Preview
    pageCount.textContent = `Pages: ${filesArray.length}`;
    previewWrap.innerHTML = "";

    const img = document.createElement("img");
    img.src = URL.createObjectURL(file);
    img.className = "w-full rounded-xl border border-white/10";
    previewWrap.appendChild(img);
  }
}

// progress ui
function setProgress(p, label = "Processing...") {
  progressBox.classList.remove("hidden");
  progressLabel.textContent = label;
  progressPercent.textContent = `${p}%`;
  progressBar.style.width = `${p}%`;
}

function hideProgress() {
  progressBox.classList.add("hidden");
  progressBar.style.width = "0%";
  progressPercent.textContent = "0%";
}

actionBtn.addEventListener("click", async () => {
  if (mode === "merge" && filesArray.length < 2) {
    alert("Upload at least 2 PDFs.");
    return;
  }
  if (mode === "img" && filesArray.length < 1) {
    alert("Upload at least 1 image.");
    return;
  }

  downloadArea.innerHTML = "";
  setProgress(10, "Uploading files...");

  const formData = new FormData();

  if (mode === "merge") {
    filesArray.forEach((f) => formData.append("pdfs", f));
  } else {
    filesArray.forEach((f) => formData.append("images", f));
  }

  setProgress(45, "Processing...");

  const url = mode === "merge" ? "/merge" : "/img-to-pdf";

  const res = await fetch(url, {
    method: "POST",
    body: formData,
  });

  const data = await res.json();

  if (!res.ok) {
    hideProgress();
    alert(data.error || "Something went wrong!");
    return;
  }

  setProgress(100, "Done!");
  setTimeout(hideProgress, 300);

  downloadArea.innerHTML = `
    <div class="mt-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-4">
      <p class="text-emerald-200 font-semibold">✅ Done!</p>
      <a class="inline-flex mt-2 items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-black font-semibold hover:opacity-90 transition"
         href="/download/${data.file}">
         Download File
      </a>
      <p class="text-xs text-slate-400 mt-2">File will be deleted automatically after download.</p>
    </div>
  `;

  lucide.createIcons();
});

// init
setMode("merge");
