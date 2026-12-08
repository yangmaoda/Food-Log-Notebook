import { X } from 'lucide-react';

interface ConfirmModalProps {
  title: string;
  description: string;
  confirmLabel: string;
  secondaryLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onSecondary?: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  title,
  description,
  confirmLabel,
  secondaryLabel,
  cancelLabel = '取消',
  destructive = false,
  onConfirm,
  onSecondary,
  onCancel,
}: ConfirmModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#26201B]/45 backdrop-blur-xs p-4"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#FFFFFF] border border-[#E6DFD3] p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 mb-3">
          <h3 className="font-journal-serif text-lg font-semibold text-[#26201B]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="关闭弹窗"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#756B62] hover:bg-[#F3EDE2] hover:text-[#26201B] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#595048] leading-relaxed mb-6">
          {description}
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F0E9DC] text-sm font-medium text-[#26201B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {cancelLabel}
          </button>
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="px-4 py-2 rounded-xl border border-[#8C4A27] bg-[#FFFFFF] hover:bg-[#F4EAE3] text-sm font-medium text-[#8C4A27] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {secondaryLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-sm font-medium text-[#FAF7F2] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              destructive
                ? 'bg-[#B93829] hover:bg-[#992C20]'
                : 'bg-[#8C4A27] hover:bg-[#733B1E]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
