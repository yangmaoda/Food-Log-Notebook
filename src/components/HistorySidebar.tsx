import { useRef } from 'react';
import {
  Download,
  Plus,
  Search,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import { useStoredImageUrl } from '../hooks/useStoredImageUrl';
import type { MealRecord } from '../types/journal';

interface HistorySidebarProps {
  meals: MealRecord[];
  totalMealsCount: number;
  selectedId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectMeal: (id: string) => void;
  onCreateMeal: () => void;
  onExportBackup: () => void;
  onImportFileSelected: (file: File) => void;
  isExporting: boolean;
}

function SidebarThumb({ meal }: { meal: MealRecord }) {
  const coverId =
    meal.foodImages[0] ?? meal.logoImages[0] ?? meal.restaurantImages[0] ?? null;
  const { url } = useStoredImageUrl(coverId);

  return (
    <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#E6DFD3] bg-[#F3EDE2] shrink-0 flex items-center justify-center">
      {url ? (
        <img
          src={url}
          alt={meal.restaurantTitle || '外卖记录封面'}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <Utensils className="w-4 h-4 text-[#9C9083]" />
      )}
    </div>
  );
}

export function HistorySidebar({
  meals,
  totalMealsCount,
  selectedId,
  searchQuery,
  onSearchChange,
  onSelectMeal,
  onCreateMeal,
  onExportBackup,
  onImportFileSelected,
  isExporting,
}: HistorySidebarProps) {
  const importInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <aside className="w-[296px] shrink-0 h-full flex flex-col border-r border-[#E6DFD3] bg-[#F3EDE2]/65">
      {/* Brand + Primary Action */}
      <div className="px-5 pt-5 pb-4 border-b border-[#E6DFD3]">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h1 className="font-journal-serif text-xl font-semibold text-[#26201B] tracking-tight whitespace-nowrap">
            外卖口味手账
          </h1>
          <button
            type="button"
            onClick={onCreateMeal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8C4A27] hover:bg-[#733B1E] text-[#FAF7F2] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C4A27] focus-visible:ring-offset-2"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新建记录</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#8C8074] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="搜索店名或评价内容..."
            aria-label="搜索店名或评价内容"
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6DFD3] text-sm text-[#26201B] placeholder:text-[#9C9083] focus:outline-none focus:border-[#8C4A27] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="清空搜索"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C8074] hover:text-[#26201B] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Meal List */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1.5">
        {meals.length === 0 ? (
          <div className="px-3 py-10 text-center">
            <p className="text-sm text-[#756B62]">
              {totalMealsCount === 0
                ? '还没有保存任何外卖记录'
                : '没有找到匹配的外卖记录'}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="mt-2 text-xs font-medium text-[#8C4A27] hover:underline cursor-pointer"
              >
                清除搜索条件
              </button>
            )}
          </div>
        ) : (
          meals.map((meal) => {
            const isSelected = meal.id === selectedId;
            const totalImages =
              meal.restaurantImages.length +
              meal.logoImages.length +
              meal.foodImages.length;
            const displayTitle =
              meal.restaurantTitle.trim() || `未命名餐厅`;

            return (
              <button
                key={meal.id}
                type="button"
                onClick={() => onSelectMeal(meal.id)}
                className={`w-full text-left flex items-start gap-3 p-2.5 rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C4A27] ${
                  isSelected
                    ? 'bg-[#FFFFFF] border-[#CFC3B0] shadow-2xs'
                    : 'bg-transparent border-transparent hover:bg-[#FAF7F2]/80 hover:border-[#E6DFD3]'
                }`}
              >
                <SidebarThumb meal={meal} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#26201B] truncate">
                    {displayTitle}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5 text-xs text-[#756B62] font-tabular-mono">
                    <span>{meal.mealDate}</span>
                    <span aria-hidden="true">·</span>
                    <span>{totalImages} 张图</span>
                  </div>
                  {meal.notes.trim() && (
                    <p className="mt-1 text-xs text-[#756B62] truncate">
                      {meal.notes.trim()}
                    </p>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Footer Backup Controls */}
      <div className="px-4 py-3 border-t border-[#E6DFD3] bg-[#F3EDE2]/90 flex items-center justify-between gap-2">
        <input
          ref={importInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportFileSelected(file);
            }
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={onExportBackup}
          disabled={isExporting || totalMealsCount === 0}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-[#DDD3C3] bg-[#FFFFFF] hover:bg-[#FAF7F2] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium text-[#26201B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#8C4A27]" />
          <span>{isExporting ? '打包中...' : '导出备份'}</span>
        </button>
        <button
          type="button"
          onClick={() => importInputRef.current?.click()}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-[#DDD3C3] bg-[#FFFFFF] hover:bg-[#FAF7F2] text-xs font-medium text-[#26201B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-[#8C4A27]" />
          <span>导入恢复</span>
        </button>
      </div>
    </aside>
  );
}
