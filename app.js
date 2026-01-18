const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { PDFDocument } = require("pdf-lib");
const sharp = require("sharp");

const app = express();
const port = process.env.PORT || 3000;

// view
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));

// folders
const uploadDir = path.join(__dirname, "uploads");
const mergedDir = path.join(__dirname, "merged");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
if (!fs.existsSync(mergedDir)) fs.mkdirSync(mergedDir);

// multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB each
});

// home
app.get("/", (req, res) => {
  res.render("index");
});

// Merge PDFs
app.post("/merge", upload.array("pdfs", 20), async (req, res) => {
  try {
    const files = req.files;
    if (!files || files.length < 2) {
      return res.status(400).json({ error: "Upload at least 2 PDF files." });
    }

    const mergedPdf = await PDFDocument.create();

    for (const file of files) {
      const pdfBytes = fs.readFileSync(file.path);
      const pdf = await PDFDocument.load(pdfBytes);
      const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
      copiedPages.forEach((page) => mergedPdf.addPage(page));
    }

    const mergedPdfBytes = await mergedPdf.save();
    const mergedFileName = `merged-${Date.now()}.pdf`;
    const mergedFilePath = path.join(mergedDir, mergedFileName);

    fs.writeFileSync(mergedFilePath, mergedPdfBytes);

    // cleanup uploaded
    files.forEach((f) => fs.unlinkSync(f.path));

    res.json({ file: mergedFileName });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Merge failed." });
  }
});

//Images => PDF
app.post("/img-to-pdf", upload.array("images", 30), async (req, res) => {
  try {
    const files = req.files;
    if (!files || files.length < 1) {
      return res.status(400).json({ error: "Upload at least 1 image." });
    }

    const pdfDoc = await PDFDocument.create();

    for (const file of files) {
      const ext = path.extname(file.originalname).toLowerCase();

      // convert to jpg/png buffer if needed
      let imgBuffer = fs.readFileSync(file.path);

      // if not jpg/png, convert to png
      if (![".jpg", ".jpeg", ".png"].includes(ext)) {
        imgBuffer = await sharp(imgBuffer).png().toBuffer();
      }

      // embed based on buffer type
      let embeddedImg;
      try {
        embeddedImg = await pdfDoc.embedJpg(imgBuffer);
      } catch {
        embeddedImg = await pdfDoc.embedPng(imgBuffer);
      }

      const page = pdfDoc.addPage([embeddedImg.width, embeddedImg.height]);
      page.drawImage(embeddedImg, {
        x: 0,
        y: 0,
        width: embeddedImg.width,
        height: embeddedImg.height,
      });

      fs.unlinkSync(file.path);
    }

    const pdfBytes = await pdfDoc.save();
    const outName = `images-${Date.now()}.pdf`;
    const outPath = path.join(mergedDir, outName);
    fs.writeFileSync(outPath, pdfBytes);

    res.json({ file: outName });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Image to PDF failed." });
  }
});

//download + auto delete
app.get("/download/:file", (req, res) => {
  const filePath = path.join(__dirname, "merged", req.params.file);

  res.download(filePath, (err) => {
    if (!err && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath); // delete after download
    }
  });
});

app.listen(port, () =>
  console.log(`Server running on http://localhost:${port}`)
);
