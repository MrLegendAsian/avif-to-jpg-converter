import sharp from "sharp";
import JSZip from "jszip";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILES = 20;
const MAX_FILE_SIZE = 15 * 1024 * 1024;
const MAX_TOTAL_SIZE = 100 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const uploaded = formData.getAll("files");
    const qualityRaw = Number(formData.get("quality") ?? 90);
    const quality = Number.isFinite(qualityRaw)
      ? Math.min(100, Math.max(40, Math.round(qualityRaw)))
      : 90;

    if (uploaded.length < 1 || uploaded.length > MAX_FILES) {
      return Response.json(
        { error: `Upload between 1 and ${MAX_FILES} AVIF images.` },
        { status: 400 }
      );
    }

    const files: File[] = [];
    let totalSize = 0;

    for (const entry of uploaded) {
      if (!(entry instanceof File)) {
        return Response.json({ error: "Invalid upload." }, { status: 400 });
      }

      if (!entry.name.toLowerCase().endsWith(".avif") &&
          entry.type !== "image/avif") {
        return Response.json(
          { error: `${entry.name} does not appear to be an AVIF file.` },
          { status: 400 }
        );
      }

      if (entry.size <= 0 || entry.size > MAX_FILE_SIZE) {
        return Response.json(
          { error: `Each file must be between 1 byte and ${MAX_FILE_SIZE / 1024 / 1024} MB.` },
          { status: 400 }
        );
      }

      totalSize += entry.size;
      files.push(entry);
    }

    if (totalSize > MAX_TOTAL_SIZE) {
      return Response.json(
        { error: `Total upload size cannot exceed ${MAX_TOTAL_SIZE / 1024 / 1024} MB.` },
        { status: 400 }
      );
    }

    const zip = new JSZip();
    const usedNames = new Set<string>();

    // Sequential processing keeps memory usage more predictable.
    for (const file of files) {
      const input = Buffer.from(await file.arrayBuffer());

      const image = sharp(input, {
        limitInputPixels: MAX_PIXELS,
        failOn: "error",
      });

      const metadata = await image.metadata();

      // Sharp reports AVIF/HEIF containers as heif in some builds.
      if (metadata.format !== "heif" && metadata.format !== "avif") {
        return Response.json(
          { error: `${file.name} is not a supported AVIF image.` },
          { status: 400 }
        );
      }

      const output = await sharp(input, {
        limitInputPixels: MAX_PIXELS,
        failOn: "error",
      })
        .rotate()
        // JPEG does not support transparency; composite transparent pixels onto white.
        .flatten({ background: "#ffffff" })
        .jpeg({ quality, mozjpeg: true })
        .toBuffer();

      const baseName = file.name
        .replace(/\.avif$/i, "")
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(0, 100) || "image";

      let outputName = `${baseName}.jpg`;
      let suffix = 2;
      while (usedNames.has(outputName.toLowerCase())) {
        outputName = `${baseName}_${suffix}.jpg`;
        suffix += 1;
      }
      usedNames.add(outputName.toLowerCase());
      zip.file(outputName, output);
    }

    const zipBuffer = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 3 },
    });

    return new Response(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="converted-images.zip"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("AVIF conversion failed:", error);
    return Response.json(
      { error: "Conversion failed. Check that the files are valid AVIF images and try again." },
      { status: 500 }
    );
  }
}
