"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";

type SelectedImage = {
  id: string;
  file: File;
  preview: string;
};

const MAX_FILES = 20;
const MAX_FILE_SIZE = 15 * 1024 * 1024;
const MAX_TOTAL_SIZE = 100 * 1024 * 1024;

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AvifConverter() {
  const [items, setItems] = useState<SelectedImage[]>([]);
  const [quality, setQuality] = useState(90);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function addFiles(fileList: FileList | File[]) {
    setError("");
    setMessage("");
    const incoming = Array.from(fileList);
    const valid: File[] = [];

    for (const file of incoming) {
      const isAvif = file.name.toLowerCase().endsWith(".avif") ||
        file.type === "image/avif";
      if (!isAvif) {
        setError(`${file.name} is not an AVIF file.`);
        continue;
      }
      if (file.size === 0 || file.size > MAX_FILE_SIZE) {
        setError(`${file.name} is empty or larger than 15 MB.`);
        continue;
      }
      valid.push(file);
    }

    setItems((current) => {
      const combined = [...current.map((x) => x.file), ...valid];
      const unique = combined.filter((file, index, all) =>
        all.findIndex((other) =>
          other.name === file.name &&
          other.size === file.size &&
          other.lastModified === file.lastModified
        ) === index
      );

      if (unique.length > MAX_FILES) {
        setError(`You can upload up to ${MAX_FILES} images per batch.`);
        return current;
      }

      const total = unique.reduce((sum, file) => sum + file.size, 0);
      if (total > MAX_TOTAL_SIZE) {
        setError("The total upload size cannot exceed 100 MB.");
        return current;
      }

      const existing = new Set(current.map((x) => x.file));
      const newItems = unique
        .filter((file) => !existing.has(file))
        .map((file) => ({
          id: `${file.name}-${file.lastModified}-${Math.random()}`,
          file,
          preview: URL.createObjectURL(file),
        }));

      return [...current, ...newItems];
    });
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files);
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  }

  function removeFile(id: string) {
    setItems((current) => {
      const removed = current.find((item) => item.id === id);
      if (removed) URL.revokeObjectURL(removed.preview);
      return current.filter((item) => item.id !== id);
    });
  }

  async function convert() {
    if (!items.length || loading) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const form = new FormData();
      items.forEach((item) => form.append("files", item.file));
      form.append("quality", String(quality));

      const response = await fetch("/api/convert", {
        method: "POST",
        body: form,
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Conversion failed. Please try again.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "converted-images.zip";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);

      setMessage(`Successfully converted ${items.length} image(s). Your ZIP download has started.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  const totalSize = items.reduce((sum, item) => sum + item.file.size, 0);

  return (
    <main className="page">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">↗</div>
          <span>PixelShift</span>
        </div>
        <div className="local-pill">FREE · OPEN-SOURCE ENGINE</div>
      </header>

      <section className="hero">
        <div className="eyebrow">Simple. Fast. Private.</div>
        <h1>AVIF to JPG <span className="gradient">Converter</span></h1>
        <p className="subtitle">
          Convert a batch of AVIF images into high-quality JPG files.
          Upload, choose your quality, and download everything in one ZIP.
        </p>
      </section>

      <section className="panel">
        <div
          className={`dropzone ${dragging ? "dragging" : ""}`}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <div className="upload-icon">⇧</div>
          <h2>Drop your AVIF images here</h2>
          <p>or select files from your device · Up to 20 images, 15 MB each</p>
          <button className="primary" type="button" onClick={() => inputRef.current?.click()}>
            Choose AVIF files
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".avif,image/avif"
            multiple
            hidden
            onChange={handleInput}
          />
        </div>

        <div className="settings">
          <div>
            <div className="setting-label">
              <span>JPG quality</span>
              <span className="setting-help">Higher quality = usually larger files</span>
            </div>
            <input
              type="range"
              min="40"
              max="100"
              step="5"
              value={quality}
              onChange={(event) => setQuality(Number(event.target.value))}
              aria-label="JPG quality"
            />
          </div>
          <div className="quality-value">{quality}%</div>
        </div>

        <div className="file-head">
          <strong>Your images ({items.length})</strong>
          <span>{formatBytes(totalSize)} selected</span>
        </div>

        {items.length > 0 ? (
          <div className="file-list">
            {items.map((item) => (
              <div className="file-row" key={item.id}>
                <div className="file-thumb">
                  <img src={item.preview} alt="" />
                </div>
                <div className="file-info">
                  <div className="file-name">{item.file.name}</div>
                  <div className="file-size">{formatBytes(item.file.size)}</div>
                </div>
                <button className="remove" type="button" onClick={() => removeFile(item.id)} aria-label={`Remove ${item.file.name}`}>
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="setting-help">Your selected images will appear here.</p>
        )}

        {error && <div className="error" role="alert">{error}</div>}
        {message && <div className="success" role="status">{message}</div>}
        {loading && <div className="progress"><div /></div>}

        <div className="actions">
          <button className="primary" type="button" onClick={convert} disabled={!items.length || loading}>
            {loading ? "Converting images..." : `Convert ${items.length || ""} image${items.length === 1 ? "" : "s"}`}
          </button>
          <button className="secondary" type="button" onClick={() => { items.forEach((item) => URL.revokeObjectURL(item.preview)); setItems([]); setError(""); setMessage(""); }} disabled={!items.length || loading}>
            Clear all
          </button>
        </div>
      </section>

      <section className="features">
        <div className="feature">
          <div className="feature-icon">▦</div>
          <b>Batch conversion</b>
          <p>Convert multiple AVIF images together and download one ZIP.</p>
        </div>
        <div className="feature">
          <div className="feature-icon">◇</div>
          <b>Quality control</b>
          <p>Choose the JPEG quality that suits your needs.</p>
        </div>
        <div className="feature">
          <div className="feature-icon">⌁</div>
          <b>Self-hostable</b>
          <p>Powered by Sharp and libvips, without a paid conversion API.</p>
        </div>
      </section>

      <footer className="footer">
        Images are processed by this website's server and are not intentionally stored.
        <br />PixelShift · AVIF to JPG Converter
      </footer>
    </main>
  );
}
