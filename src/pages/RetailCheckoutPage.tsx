import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Boxes,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Loader2,
  PackageCheck,
  RefreshCw,
  ScanBarcode,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { RETAIL_CHECKOUT_PRODUCT_CLASSES } from '../config/api';
import {
  checkRetailCheckoutHealth,
  RETAIL_CHECKOUT_COLD_START_MS,
  RetailCheckoutApiError,
  runRetailCheckoutWorkflow,
} from '../services/retailCheckoutApi';
import {
  RetailCheckoutDetection,
  RetailCheckoutResponse,
} from '../types/models';

const DEFAULT_SAMPLE_IMAGE_URL = '/assets/aistudio/groceries_7ad41598.jpg';
const DEFAULT_SAMPLE_IMAGE_NAME = 'groceries_7ad41598.jpg';

const CLASS_COLOR_PALETTE = [
  { stroke: '#0D9488', fill: 'rgba(13, 148, 136, 0.14)', text: '#FFFFFF', dot: 'bg-teal-600' },
  { stroke: '#0284C7', fill: 'rgba(2, 132, 199, 0.14)', text: '#FFFFFF', dot: 'bg-sky-600' },
  { stroke: '#4F46E5', fill: 'rgba(79, 70, 229, 0.14)', text: '#FFFFFF', dot: 'bg-indigo-600' },
  { stroke: '#D97706', fill: 'rgba(217, 119, 6, 0.14)', text: '#FFFFFF', dot: 'bg-amber-600' },
  { stroke: '#E11D48', fill: 'rgba(225, 29, 72, 0.14)', text: '#FFFFFF', dot: 'bg-rose-600' },
  { stroke: '#7C3AED', fill: 'rgba(124, 58, 237, 0.14)', text: '#FFFFFF', dot: 'bg-violet-600' },
  { stroke: '#059669', fill: 'rgba(5, 150, 105, 0.14)', text: '#FFFFFF', dot: 'bg-emerald-600' },
  { stroke: '#EA580C', fill: 'rgba(234, 88, 12, 0.14)', text: '#FFFFFF', dot: 'bg-orange-600' },
];

function getClassColor(className: string, classIndexMap: Map<string, number>) {
  if (!classIndexMap.has(className)) {
    classIndexMap.set(className, classIndexMap.size);
  }
  const idx = classIndexMap.get(className) ?? 0;
  return CLASS_COLOR_PALETTE[idx % CLASS_COLOR_PALETTE.length];
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const RetailCheckoutPage: React.FC = () => {
  // Health check state
  const [healthStatus, setHealthStatus] = useState<
    'checking' | 'ready' | 'unavailable'
  >('checking');
  const [healthElapsedMs, setHealthElapsedMs] = useState<number>(0);

  // Image input state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Controls
  const [minConfidence, setMinConfidence] = useState<number>(0.35);
  const [useCache, setUseCache] = useState<boolean>(true);

  // Inference state
  const [loading, setLoading] = useState<boolean>(false);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RetailCheckoutResponse | null>(null);
  const [highlightedClass, setHighlightedClass] = useState<string | null>(null);
  const [highlightedDetectionId, setHighlightedDetectionId] = useState<
    string | null
  >(null);
  const [showProductCatalog, setShowProductCatalog] = useState<boolean>(false);
  const [catalogSearch, setCatalogSearch] = useState<string>('');

  // Canvas & responsive sizing
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(680);

  const inferenceTimerRef = useRef<number | null>(null);
  const healthTimerRef = useRef<number | null>(null);

  const performHealthCheck = useCallback(async () => {
    setHealthStatus('checking');
    setHealthElapsedMs(0);
    const start = performance.now();
    if (healthTimerRef.current) window.clearInterval(healthTimerRef.current);
    healthTimerRef.current = window.setInterval(() => {
      setHealthElapsedMs(Math.round(performance.now() - start));
    }, 250);

    try {
      await checkRetailCheckoutHealth();
      setHealthStatus('ready');
    } catch {
      setHealthStatus('unavailable');
    } finally {
      if (healthTimerRef.current) {
        window.clearInterval(healthTimerRef.current);
        healthTimerRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    performHealthCheck();
    return () => {
      if (healthTimerRef.current) window.clearInterval(healthTimerRef.current);
      if (inferenceTimerRef.current)
        window.clearInterval(inferenceTimerRef.current);
    };
  }, [performHealthCheck]);

  // Clean up object URL on unmount or file change
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Observe canvas container width so bounding boxes stay proportional on any viewport
  useEffect(() => {
    const el = canvasWrapperRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.floor(el.clientWidth);
      if (next > 0) setContainerWidth(next);
    };

    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [loadedImage]);

  const handleSelectFile = useCallback((file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(
        'Please select a valid image file (PNG, JPG, JPEG, or WebP).'
      );
      return;
    }

    const nextUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(nextUrl);
    setResult(null);
    setError(null);
    setHighlightedClass(null);
    setHighlightedDetectionId(null);

    const img = new window.Image();
    img.onload = () => {
      setLoadedImage(img);
    };
    img.onerror = () => {
      setLoadedImage(null);
      setError('Unable to decode the selected image file.');
    };
    img.src = nextUrl;
  }, []);

  const loadDefaultSampleImage = useCallback(async () => {
    try {
      const res = await fetch(DEFAULT_SAMPLE_IMAGE_URL);
      if (!res.ok) return;
      const blob = await res.blob();
      const sampleFile = new File([blob], DEFAULT_SAMPLE_IMAGE_NAME, {
        type: blob.type || 'image/jpeg',
      });
      handleSelectFile(sampleFile);
    } catch {
      // Non-blocking if sample asset is unavailable
    }
  }, [handleSelectFile]);

  useEffect(() => {
    let active = true;
    fetch(DEFAULT_SAMPLE_IMAGE_URL)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        const sampleFile = new File([blob], DEFAULT_SAMPLE_IMAGE_NAME, {
          type: blob.type || 'image/jpeg',
        });
        handleSelectFile(sampleFile);
      })
      .catch(() => {
        // Ignore if sample preload fails
      });
    return () => {
      active = false;
    };
  }, [handleSelectFile]);

  const handleClearImage = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setLoadedImage(null);
    setResult(null);
    setError(null);
    setHighlightedClass(null);
    setHighlightedDetectionId(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRunDetection = async () => {
    if (!selectedFile || loading) return;

    setLoading(true);
    setElapsedMs(0);
    setError(null);

    const startTs = performance.now();
    inferenceTimerRef.current = window.setInterval(() => {
      setElapsedMs(Math.round(performance.now() - startTs));
    }, 200);

    try {
      const data = await runRetailCheckoutWorkflow(selectedFile, {
        minConfidence,
        useCache,
      });
      setResult(data);
      setHealthStatus('ready');
    } catch (err: unknown) {
      const msg =
        err instanceof RetailCheckoutApiError || err instanceof Error
          ? err.message
          : 'Failed to analyze retail checkout image. Please try again.';
      setError(msg);
    } finally {
      if (inferenceTimerRef.current) {
        window.clearInterval(inferenceTimerRef.current);
        inferenceTimerRef.current = null;
      }
      setLoading(false);
    }
  };

  // Deterministic color map per class for consistent canvas + breakdown colors
  const classColorMap = useMemo(() => {
    const indexMap = new Map<string, number>();
    const colorByClass = new Map<
      string,
      (typeof CLASS_COLOR_PALETTE)[number]
    >();
    if (result) {
      for (const det of result.detections) {
        if (!colorByClass.has(det.class)) {
          colorByClass.set(det.class, getClassColor(det.class, indexMap));
        }
      }
      for (const cls of Object.keys(result.class_counts)) {
        if (!colorByClass.has(cls)) {
          colorByClass.set(cls, getClassColor(cls, indexMap));
        }
      }
    }
    return colorByClass;
  }, [result]);

  // Draw uploaded image + proportionally scaled bounding boxes & labels onto <canvas>
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImage) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sourceW = result?.image_size?.width || loadedImage.naturalWidth || 1;
    const sourceH =
      result?.image_size?.height || loadedImage.naturalHeight || 1;
    const aspectRatio = sourceH / sourceW;

    let renderW = Math.max(260, containerWidth);
    let renderH = Math.round(renderW * aspectRatio);

    // Keep portrait images comfortably sized while preserving exact aspect ratio
    const MAX_CANVAS_HEIGHT = 680;
    if (renderH > MAX_CANVAS_HEIGHT) {
      renderH = MAX_CANVAS_HEIGHT;
      renderW = Math.round(renderH / aspectRatio);
    }

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(renderW * dpr);
    canvas.height = Math.round(renderH * dpr);
    canvas.style.width = `${renderW}px`;
    canvas.style.height = `${renderH}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, renderW, renderH);
    ctx.drawImage(loadedImage, 0, 0, renderW, renderH);

    if (!result || result.detections.length === 0) return;

    const scaleX = renderW / sourceW;
    const scaleY = renderH / sourceH;

    // Draw non-highlighted boxes first so highlighted boxes sit on top
    const isDetHighlighted = (det: RetailCheckoutDetection) =>
      highlightedDetectionId === det.detection_id ||
      (highlightedClass !== null && det.class === highlightedClass);

    const orderedDetections = [...result.detections].sort((a, b) => {
      const aHi = isDetHighlighted(a);
      const bHi = isDetHighlighted(b);
      if (aHi && !bHi) return 1;
      if (!aHi && bHi) return -1;
      return 0;
    });

    orderedDetections.forEach((det: RetailCheckoutDetection) => {
      const palette =
        classColorMap.get(det.class) || CLASS_COLOR_PALETTE[0];
      const isHighlighted = isDetHighlighted(det);

      // Convert center (x, y) to top-left (left, top) and scale to canvas pixels
      const left = det.x - det.width / 2;
      const top = det.y - det.height / 2;

      const boxX = left * scaleX;
      const boxY = top * scaleY;
      const boxW = det.width * scaleX;
      const boxH = det.height * scaleY;

      // Box fill + border
      ctx.save();
      ctx.fillStyle = palette.fill;
      ctx.fillRect(boxX, boxY, boxW, boxH);

      ctx.strokeStyle = palette.stroke;
      ctx.lineWidth = isHighlighted ? 3.5 : 2.25;
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      // Label badge: "<det.class> (<percentage>%)"
      const pctText = (det.confidence * 100).toFixed(1);
      const labelText = `${det.class} (${pctText}%)`;

      ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
      const padX = 7;
      const badgeH = 20;
      const measuredW = ctx.measureText(labelText).width;
      const maxBadgeW = Math.max(80, renderW - 8);
      const badgeW = Math.min(measuredW + padX * 2, maxBadgeW);

      const badgeX = Math.max(4, Math.min(boxX, renderW - badgeW - 4));
      const badgeY =
        boxY >= badgeH + 4 ? boxY - badgeH - 2 : Math.max(4, boxY + 2);

      ctx.fillStyle = palette.stroke;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 4);
      } else {
        ctx.rect(badgeX, badgeY, badgeW, badgeH);
      }
      ctx.fill();

      ctx.fillStyle = palette.text;
      ctx.textBaseline = 'middle';

      // Clip text neatly inside badge if product name is very wide on small viewports
      ctx.beginPath();
      ctx.rect(badgeX + padX - 1, badgeY, badgeW - padX * 2 + 2, badgeH);
      ctx.clip();
      ctx.fillText(labelText, badgeX + padX, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
    });
  }, [
    loadedImage,
    result,
    containerWidth,
    classColorMap,
    highlightedClass,
    highlightedDetectionId,
  ]);

  // Merge itemized basket counts with per-product confidence scores
  const mergedBasketItems = useMemo(() => {
    if (!result) return [];

    const byClass = new Map<
      string,
      {
        className: string;
        count: number;
        detections: RetailCheckoutDetection[];
      }
    >();

    for (const det of result.detections) {
      const existing = byClass.get(det.class);
      if (existing) {
        existing.detections.push(det);
      } else {
        byClass.set(det.class, {
          className: det.class,
          count: 0,
          detections: [det],
        });
      }
    }

    for (const [cls, count] of Object.entries(result.class_counts)) {
      const existing = byClass.get(cls);
      if (existing) {
        existing.count = count;
      } else {
        byClass.set(cls, {
          className: cls,
          count,
          detections: [],
        });
      }
    }

    return Array.from(byClass.values())
      .map((entry) => {
        const count =
          entry.count > 0 ? entry.count : entry.detections.length;
        const sortedDets = [...entry.detections].sort(
          (a, b) => b.confidence - a.confidence
        );
        const avgConfidence =
          sortedDets.length > 0
            ? sortedDets.reduce((acc, d) => acc + d.confidence, 0) /
              sortedDets.length
            : null;
        return {
          className: entry.className,
          count,
          detections: sortedDets,
          avgConfidence,
        };
      })
      .sort(
        (a, b) =>
          b.count - a.count ||
          (b.avgConfidence ?? 0) - (a.avgConfidence ?? 0)
      );
  }, [result]);

  const filteredProductClasses = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return RETAIL_CHECKOUT_PRODUCT_CLASSES.map((name, idx) => ({
      index: idx + 1,
      name,
    })).filter((item) => !q || item.name.toLowerCase().includes(q));
  }, [catalogSearch]);

  const isColdStart = loading && elapsedMs >= RETAIL_CHECKOUT_COLD_START_MS;

  return (
    <div className="max-w-[1400px] mx-auto px-6 py-8 space-y-6">
      {/* Page Header Banner */}
      <div className="bg-aura-banner text-white rounded-2xl px-6 py-6 border border-slate-800 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300 font-medium">
            <span>Checkout Product Scanner</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-slate-300 font-mono-tabular">
              {RETAIL_CHECKOUT_PRODUCT_CLASSES.length} Packaged Retail Products
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Retail checkout
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
            Upload a checkout image to detect packaged retail products,
            highlight items on your photo, and view your itemized basket list
            with confidence scores.
          </p>
        </div>

        {/* Service Health Status & Refresh */}
        <div className="flex flex-wrap items-center gap-3 shrink-0 self-start lg:self-center">
          <div className="px-3.5 py-2 rounded-xl bg-slate-900/80 border border-slate-700/80 text-xs flex items-center gap-2">
            {healthStatus === 'checking' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
                <span className="text-amber-200 font-medium">
                  {healthElapsedMs >= 2500
                    ? `Starting scanner (${(healthElapsedMs / 1000).toFixed(0)}s)...`
                    : 'Checking status...'}
                </span>
              </>
            ) : healthStatus === 'ready' ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="text-emerald-200 font-medium">
                  Ready
                </span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                <span className="text-amber-200 font-medium">
                  Standby
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={performHealthCheck}
            disabled={healthStatus === 'checking'}
            className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-900/80 border border-slate-700 rounded-xl hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-cyan-400 ${
                healthStatus === 'checking' ? 'animate-spin' : ''
              }`}
            />
            <span>Refresh Status</span>
          </button>
        </div>
      </div>

      {/* Cold-Start Latency Notice */}
      {isColdStart && (
        <div
          role="status"
          aria-live="polite"
          className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2.5 text-xs font-semibold text-amber-900">
            <Loader2 className="w-4 h-4 text-amber-600 animate-spin shrink-0" />
            <span>
              Starting up the checkout scanner and identifying products, please
              wait...
            </span>
          </div>
          <div className="text-xs font-mono-tabular text-amber-800">
            Elapsed: {(elapsedMs / 1000).toFixed(1)}s
          </div>
        </div>
      )}

      {/* Error Alert Banner */}
      {error && !loading && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-red-950">
                Checkout Detection Error
              </div>
              <p className="text-xs text-red-800 leading-relaxed">{error}</p>
            </div>
          </div>
          {selectedFile && (
            <button
              type="button"
              onClick={handleRunDetection}
              className="px-4 py-2 text-xs font-semibold text-white bg-red-900 hover:bg-red-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap self-start sm:self-center shrink-0"
            >
              Try Again
            </button>
          )}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Image Upload + Detection Controls */}
        <div className="lg:col-span-4 card-aura rounded-2xl p-6 space-y-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-teal-400 via-cyan-500 to-indigo-500" />

          <div className="space-y-1 pt-1">
            <h2 className="text-base font-bold text-slate-900">
              Checkout Photo &amp; Options
            </h2>
            <p className="text-xs text-slate-500">
              Drop a basket photo below or choose an image file to identify
              products.
            </p>
          </div>

          {/* Drag-and-Drop Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!loading) setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (loading) return;
              const droppedFile = e.dataTransfer.files?.[0] || null;
              handleSelectFile(droppedFile);
            }}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors space-y-3 ${
              isDragging
                ? 'border-cyan-500 bg-cyan-50/70'
                : 'border-slate-300 bg-slate-50/70 hover:border-cyan-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              disabled={loading}
              onChange={(e) =>
                handleSelectFile(e.target.files?.[0] || null)
              }
              className="hidden"
              id="retail-checkout-file-input"
            />

            {previewUrl && selectedFile ? (
              <div className="space-y-3">
                <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-white max-h-48 flex items-center justify-center">
                  <img
                    src={previewUrl}
                    alt={selectedFile.name}
                    className="max-h-48 w-auto object-contain"
                  />
                </div>
                <div className="text-xs text-slate-700 space-y-0.5">
                  <div className="font-semibold text-slate-900 truncate">
                    {selectedFile.name}
                  </div>
                  <div className="text-slate-500 font-mono-tabular">
                    {formatFileSize(selectedFile.size)}
                    {loadedImage
                      ? ` · ${loadedImage.naturalWidth} × ${loadedImage.naturalHeight}px`
                      : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <label
                    htmlFor="retail-checkout-file-input"
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Replace Image
                  </label>
                  {selectedFile.name !== DEFAULT_SAMPLE_IMAGE_NAME && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={loadDefaultSampleImage}
                      className="px-3 py-1.5 text-xs font-medium text-cyan-800 bg-white border border-cyan-200 rounded-lg hover:bg-cyan-50 cursor-pointer disabled:opacity-50"
                    >
                      Use Default Sample
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleClearImage}
                    className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-3 space-y-3">
                <div className="w-11 h-11 mx-auto rounded-xl bg-white border border-slate-200 flex items-center justify-center text-cyan-700 shadow-xs">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-800">
                    Drag &amp; drop checkout image here
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Supports PNG, JPG, JPEG, or WebP
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <label
                    htmlFor="retail-checkout-file-input"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-cyan-700" />
                    <span>Choose Image File</span>
                  </label>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={loadDefaultSampleImage}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-cyan-800 bg-cyan-50 border border-cyan-200 rounded-lg hover:bg-cyan-100 cursor-pointer transition-colors"
                  >
                    <span>Load Default Sample</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Confidence Threshold Control */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="retail-confidence-slider"
                className="text-xs font-semibold text-slate-800"
              >
                Minimum Confidence
              </label>
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                disabled={loading}
                aria-label="Minimum confidence numeric value"
                value={minConfidence}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  if (Number.isFinite(val)) {
                    setMinConfidence(Math.max(0, Math.min(1, val)));
                  }
                }}
                className="w-20 px-2 py-1 text-xs text-right font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
              />
            </div>
            <input
              id="retail-confidence-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              disabled={loading}
              value={minConfidence}
              onChange={(e) =>
                setMinConfidence(Number.parseFloat(e.target.value))
              }
              className="w-full accent-cyan-600 cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono-tabular">
              <span>0.00 (More items)</span>
              <span>{(minConfidence * 100).toFixed(0)}%</span>
              <span>1.00 (Strict)</span>
            </div>
          </div>

          {/* use_cache Toggle */}
          <div className="flex items-center justify-between gap-3 py-3 border-y border-slate-100">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-slate-800">
                Quick Repeat Results
              </div>
              <div className="text-[11px] text-slate-500">
                Speed up detection for identical photos
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={useCache}
              disabled={loading}
              onClick={() => setUseCache((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 disabled:opacity-50 ${
                useCache ? 'bg-cyan-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  useCache ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Submit Detection Button */}
          <button
            type="button"
            disabled={!selectedFile || loading}
            aria-busy={loading}
            onClick={handleRunDetection}
            className="w-full py-3 px-4 text-sm font-semibold text-white btn-aura-primary rounded-xl disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 shadow-md"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {isColdStart
                    ? `Starting & detecting (${(elapsedMs / 1000).toFixed(
                        1
                      )}s)...`
                    : `Detecting Products (${(elapsedMs / 1000).toFixed(
                        1
                      )}s)...`}
                </span>
              </>
            ) : (
              <>
                <ScanBarcode className="w-4 h-4 text-cyan-300" />
                <span>Run Checkout Detection</span>
              </>
            )}
          </button>
        </div>

        {/* Right Column: Canvas Overlay + Summary & Merged Item Breakdown */}
        <div className="lg:col-span-8 space-y-6">
          {/* Annotated Image Canvas Card */}
          <div className="card-aura rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Checkout Basket Preview
                </h2>
                <p className="text-xs text-slate-500">
                  {result
                    ? `Found ${result.total_detections} ${
                        result.total_detections === 1 ? 'item' : 'items'
                      } across ${mergedBasketItems.length} ${
                        mergedBasketItems.length === 1 ? 'product' : 'products'
                      }`
                    : loadedImage
                    ? 'Click on Run Checkout Detection to get list of items'
                    : 'Upload a checkout image to preview and detect products'}
                </p>
              </div>
            </div>

            <div
              ref={canvasWrapperRef}
              className="w-full flex items-center justify-center bg-slate-950/5 border border-slate-200/80 rounded-xl p-3 min-h-[280px] relative overflow-hidden"
            >
              {loadedImage ? (
                <div className="relative flex items-center justify-center">
                  <canvas
                    ref={canvasRef}
                    className="rounded-lg shadow-xs max-w-full block"
                  />
                  {loading && (
                    <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px] rounded-lg flex flex-col items-center justify-center gap-2 text-white p-4 text-center">
                      <Loader2 className="w-7 h-7 text-cyan-300 animate-spin" />
                      <div className="text-xs font-semibold">
                        {isColdStart
                          ? 'Starting up scanner, please wait...'
                          : 'Identifying checkout items...'}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-cyan-200">
                        {(elapsedMs / 1000).toFixed(1)}s
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center space-y-2 max-w-sm">
                  <ScanBarcode className="w-8 h-8 mx-auto text-slate-400" />
                  <div className="text-sm font-semibold text-slate-800">
                    No Checkout Image Selected
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Select or drop a checkout image on the left to preview and
                    identify packaged retail products.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Empty Detections Warning */}
          {result && result.detections.length === 0 && !loading && (
            <div
              role="status"
              className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex items-start gap-3"
            >
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-amber-950">
                  No Products Detected Above {(minConfidence * 100).toFixed(0)}%
                  Confidence
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Try lowering the minimum confidence slider (e.g., to 0.20) and
                  re-running detection, or upload a clearer photo.
                </p>
              </div>
            </div>
          )}

          {/* Summary Metrics + Merged Basket Counts & Confidence Table */}
          {result && (
            <div className="space-y-6">
              {/* Summary Metrics Strip (2 cards — Source Resolution removed) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="card-aura rounded-2xl p-5 space-y-1 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-400 to-cyan-500" />
                  <div className="flex items-center justify-between text-xs font-semibold text-teal-800">
                    <span>Total Items Detected</span>
                    <PackageCheck className="w-4 h-4 text-teal-600" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
                    {result.total_detections}
                  </div>
                  <div className="text-xs text-slate-500">
                    Packaged items found in photo
                  </div>
                </div>

                <div className="card-aura rounded-2xl p-5 space-y-1 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-400 to-violet-500" />
                  <div className="flex items-center justify-between text-xs font-semibold text-indigo-800">
                    <span>Distinct Products</span>
                    <Boxes className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
                    {mergedBasketItems.length}
                  </div>
                  <div className="text-xs text-slate-500">
                    Unique retail items identified
                  </div>
                </div>
              </div>

              {/* Merged Itemized Checkout Basket Counts & Confidence */}
              {mergedBasketItems.length > 0 && (
                <div className="card-aura rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Checkout Basket &amp; Confidence ({result.total_detections})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Hover any product row to highlight it on the image
                      </p>
                    </div>
                    <span className="text-xs text-slate-500 font-mono-tabular">
                      {mergedBasketItems.length}{' '}
                      {mergedBasketItems.length === 1 ? 'product' : 'products'} ·{' '}
                      {result.total_detections}{' '}
                      {result.total_detections === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-600 bg-slate-50/80">
                          <th className="py-3 px-4 font-semibold">#</th>
                          <th className="py-3 px-4 font-semibold">Product</th>
                          <th className="py-3 px-4 font-semibold text-right">
                            Count
                          </th>
                          <th className="py-3 px-4 font-semibold text-right">
                            Confidence
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {mergedBasketItems.map((item, idx) => {
                          const palette =
                            classColorMap.get(item.className) ||
                            CLASS_COLOR_PALETTE[0];
                          const isHighlighted =
                            highlightedClass === item.className ||
                            item.detections.some(
                              (d) => d.detection_id === highlightedDetectionId
                            );
                          return (
                            <tr
                              key={item.className}
                              onMouseEnter={() => {
                                setHighlightedClass(item.className);
                                setHighlightedDetectionId(null);
                              }}
                              onMouseLeave={() => {
                                setHighlightedClass(null);
                                setHighlightedDetectionId(null);
                              }}
                              onClick={() => {
                                setHighlightedDetectionId(null);
                                setHighlightedClass((prev) =>
                                  prev === item.className
                                    ? null
                                    : item.className
                                );
                              }}
                              className={`transition-colors cursor-pointer ${
                                isHighlighted
                                  ? 'bg-cyan-50/70'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-3 px-4 font-mono-tabular text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-900">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`w-2.5 h-2.5 rounded-xs shrink-0 ${palette.dot}`}
                                  />
                                  <span>{item.className}</span>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                                × {item.count}
                              </td>
                              <td className="py-3 px-4 text-right font-mono-tabular font-bold text-emerald-700 whitespace-nowrap">
                                {item.detections.length === 1
                                  ? `${(
                                      item.detections[0].confidence * 100
                                    ).toFixed(1)}%`
                                  : item.detections.length > 1
                                  ? item.detections
                                      .map(
                                        (d) =>
                                          `${(d.confidence * 100).toFixed(1)}%`
                                      )
                                      .join(', ')
                                  : item.avgConfidence !== null
                                  ? `${(item.avgConfidence * 100).toFixed(1)}%`
                                  : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Supported Packaged Retail Products Catalog (45) */}
      <section className="card-aura rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900">
              Supported Packaged Retail Products ({RETAIL_CHECKOUT_PRODUCT_CLASSES.length})
            </h2>
            <p className="text-xs text-slate-600">
              Checkout workflow configured to detect and count{' '}
              {RETAIL_CHECKOUT_PRODUCT_CLASSES.length} types of packaged retail
              products mentioned below.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowProductCatalog((prev) => !prev)}
            className="px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-center shrink-0 transition-colors"
          >
            <span>
              {showProductCatalog
                ? 'Hide Product List'
                : `View All ${RETAIL_CHECKOUT_PRODUCT_CLASSES.length} Products`}
            </span>
            {showProductCatalog ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {showProductCatalog && (
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Filter products..."
                  aria-label="Filter supported packaged retail products"
                  className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
                />
              </div>
              <div className="text-xs text-slate-500 font-mono-tabular">
                Showing {filteredProductClasses.length} of{' '}
                {RETAIL_CHECKOUT_PRODUCT_CLASSES.length} products
              </div>
            </div>

            {filteredProductClasses.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No products match &ldquo;{catalogSearch}&rdquo;.
              </div>
            ) : (
              <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 text-xs">
                {filteredProductClasses.map((item) => (
                  <li
                    key={item.name}
                    className="py-1.5 border-b border-slate-100 flex items-baseline gap-2.5 text-slate-800"
                  >
                    <span className="font-mono-tabular text-[11px] font-semibold text-teal-700 w-5 shrink-0 text-right">
                      {item.index}.
                    </span>
                    <span className="font-medium leading-snug">{item.name}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
