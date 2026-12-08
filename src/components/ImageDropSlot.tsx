import { useRef, useState } from 'react';
import { ImagePlus, Plus, Upload, X } from 'lucide-react';
import { useStoredImageUrl } from '../hooks/useStoredImageUrl';

interface ImageDropSlotProps {
  title: string;
  subtitle?: string;
  imageIds: string[];
  onAddFiles: (files: File[]) => Promise<void>;
  onRemoveImage: (imageId: string) => Promise<void>;
  onOpenLightbox: (index: number) => void;
  topSlot?: React.ReactNode;
}

interface ThumbnailTileProps {
  imageId: string;
  alt: string;
  singleMode: boolean;
  onClick: () => void;
  onRemove: () => void;
  onAddMore?: () => void;
}

function ThumbnailTile({
  imageId,
  alt,
  singleMode,
  onClick,
  onRemove,
  onAddMore,
}: ThumbnailTileProps) {
  const { url, loading } = useStoredImageUrl(imageId);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onClick();
        }
      }}
      aria-label={`查看大图：${alt}`}
      className={`group relative overflow-hidden border border-[#E6DFD3] bg-[#F3EDE2] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C4A27] ${
        singleMode
          ? 'w-full h-full min-h-[220px] rounded-2xl'
          : 'aspect-[4/3] w-full rounded-xl'
      }`}
    >
      {loading ? (
        <div className="w-full h-full animate-pulse bg-[#EDE5D7]" />
      ) : url ? (
        <img
          src={url}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.045]"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#756B62] bg-[#F3EDE2] p-3 text-center">
          <ImagePlus className="w-5 h-5 opacity-60" />
          <span className="text-xs">图片未找到</span>
        </div>
      )}

      {/* Subtle hover overlay */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#26201B]/20 via-transparent to-transparent opacity-0 transition-opacity duration-150 group-hover:opacity-100" />

      {/* Action buttons (stop propagation so clicking them doesn't open lightbox) */}
      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
        {singleMode && onAddMore && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddMore();
            }}
            title="继续添加图片"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#26201B]/75 hover:bg-[#26201B] text-[#FAF7F2] text-xs font-medium backdrop-blur-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>追加</span>
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          title="移除此图片"
          aria-label="移除此图片"
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#26201B]/75 hover:bg-[#B93829] text-[#FAF7F2] backdrop-blur-xs transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ImageDropSlot({
  title,
  subtitle,
  imageIds,
  onAddFiles,
  onRemoveImage,
  onOpenLightbox,
  topSlot,
}: ImageDropSlotProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const triggerPicker = () => {
    fileInputRef.current?.click();
  };

  const handleFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    setIsUploading(true);
    try {
      await onAddFiles(files);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingOver) {
      setIsDraggingOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) {
      return;
    }
    setIsDraggingOver(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    await handleFiles(e.dataTransfer.files);
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) pastedFiles.push(file);
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault();
      await handleFiles(pastedFiles);
    }
  };

  const count = imageIds.length;
  const gridColsClass =
    count >= 5 ? 'grid-cols-3' : 'grid-cols-2';

  return (
    <section
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onPaste={handlePaste}
      tabIndex={0}
      aria-label={`${title} 图片区域`}
      className={`flex flex-col h-full rounded-2xl border bg-[#FFFFFF] p-5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8C4A27]/40 ${
        isDraggingOver
          ? 'border-[#8C4A27] bg-[#FBF6F1]'
          : 'border-[#E6DFD3]'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          await handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Slot Header */}
      <div className="flex items-baseline justify-between gap-4 mb-3">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h2 className="font-journal-serif text-lg font-semibold text-[#26201B] tracking-tight whitespace-nowrap">
            {title}
          </h2>
          {subtitle && (
            <span className="text-xs text-[#756B62] truncate">
              {subtitle}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {count > 0 && (
            <span className="font-tabular-mono text-xs text-[#756B62] whitespace-nowrap">
              {count} 张
            </span>
          )}
          {count > 0 && (
            <button
              type="button"
              onClick={triggerPicker}
              className="text-xs font-medium text-[#8C4A27] hover:text-[#6E371A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              + 添加图片
            </button>
          )}
        </div>
      </div>

      {/* Optional top slot (e.g. restaurant search title input) */}
      {topSlot && <div className="mb-3">{topSlot}</div>}

      {/* Image Content Body */}
      <div className="flex-1 flex flex-col min-h-[220px]">
        {count === 0 ? (
          <button
            type="button"
            onClick={triggerPicker}
            disabled={isUploading}
            className={`group flex-1 w-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2.5 px-6 py-8 text-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C4A27] ${
              isDraggingOver
                ? 'border-[#8C4A27] bg-[#F4EAE3]/70 text-[#8C4A27]'
                : 'border-[#D9CFC0] bg-[#FAF7F2] hover:border-[#B7A994] hover:bg-[#F5EFE6] text-[#756B62]'
            }`}
          >
            <div className="w-11 h-11 rounded-xl bg-[#FFFFFF] border border-[#E6DFD3] flex items-center justify-center text-[#8C4A27] transition-transform duration-150 group-hover:scale-105">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-[#26201B]">
              {isUploading ? '正在存入本地...' : '拖入或从文件夹选取'}
            </p>
            <p className="text-xs text-[#756B62]">
              支持单张或多张图片 · 选中此格后可 Ctrl+V 粘贴截图
            </p>
          </button>
        ) : count === 1 ? (
          <div className="flex-1 flex">
            <ThumbnailTile
              imageId={imageIds[0]}
              alt={`${title} 实拍`}
              singleMode={true}
              onClick={() => onOpenLightbox(0)}
              onRemove={() => onRemoveImage(imageIds[0])}
              onAddMore={triggerPicker}
            />
          </div>
        ) : (
          <div
            className={`grid ${gridColsClass} gap-2.5 content-start flex-1`}
          >
            {imageIds.map((imgId, idx) => (
              <ThumbnailTile
                key={imgId}
                imageId={imgId}
                alt={`${title} 第 ${idx + 1} 张`}
                singleMode={false}
                onClick={() => onOpenLightbox(idx)}
                onRemove={() => onRemoveImage(imgId)}
              />
            ))}
            <button
              type="button"
              onClick={triggerPicker}
              disabled={isUploading}
              className="aspect-[4/3] w-full rounded-xl border-2 border-dashed border-[#D9CFC0] bg-[#FAF7F2] hover:border-[#8C4A27] hover:bg-[#F4EAE3]/50 flex flex-col items-center justify-center gap-1.5 text-[#756B62] hover:text-[#8C4A27] transition-colors cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              <span className="text-xs font-medium">
                {isUploading ? '存入中...' : '继续添加'}
              </span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
