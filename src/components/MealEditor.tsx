import { Calendar, Search, Trash2 } from 'lucide-react';
import type { ImageSlotKey, MealRecord } from '../types/journal';
import { ImageDropSlot } from './ImageDropSlot';

interface MealEditorProps {
  meal: MealRecord;
  saveStatus: 'saved' | 'saving';
  onUpdateFields: (patch: Partial<MealRecord>) => void;
  onAddSlotFiles: (slot: ImageSlotKey, files: File[]) => Promise<void>;
  onRemoveSlotImage: (slot: ImageSlotKey, imageId: string) => Promise<void>;
  onOpenLightbox: (slotTitle: string, imageIds: string[], index: number) => void;
  onRequestDelete: () => void;
}

export function MealEditor({
  meal,
  saveStatus,
  onUpdateFields,
  onAddSlotFiles,
  onRemoveSlotImage,
  onOpenLightbox,
  onRequestDelete,
}: MealEditorProps) {
  const totalPhotos =
    meal.restaurantImages.length +
    meal.logoImages.length +
    meal.foodImages.length;

  return (
    <div className="flex-1 h-full flex flex-col min-w-0 overflow-y-auto bg-[#FAF7F2]">
      {/* Contextual Top Bar */}
      <header className="px-7 py-4 border-b border-[#E6DFD3] bg-[#FAF7F2] flex items-center justify-between gap-6 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <label className="flex items-center gap-2 text-sm text-[#595048] cursor-pointer">
            <Calendar className="w-4 h-4 text-[#8C4A27] shrink-0" />
            <input
              type="date"
              value={meal.mealDate}
              onChange={(e) => onUpdateFields({ mealDate: e.target.value })}
              aria-label="记录日期"
              className="font-tabular-mono text-sm text-[#26201B] bg-transparent border border-transparent hover:border-[#DDD3C3] focus:border-[#8C4A27] rounded-lg px-2 py-1 focus:outline-none transition-colors cursor-pointer"
            />
          </label>
          <span aria-hidden="true" className="text-[#C7BBA8]">
            ·
          </span>
          <span className="font-tabular-mono text-xs text-[#756B62] whitespace-nowrap">
            共 {totalPhotos} 张图片
          </span>
          <span aria-hidden="true" className="text-[#C7BBA8]">
            ·
          </span>
          <span className="text-xs text-[#756B62] whitespace-nowrap">
            {saveStatus === 'saving' ? '正在保存...' : '已本地保存'}
          </span>
        </div>

        <button
          type="button"
          onClick={onRequestDelete}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[#756B62] hover:text-[#B93829] hover:bg-[#F7EAE8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>删除此记录</span>
        </button>
      </header>

      {/* Four-Quadrant Grid */}
      <main className="flex-1 p-6 lg:p-7">
        <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          {/* Slot 1: Restaurant Name (Image + optional search title) */}
          <ImageDropSlot
            title="餐厅名称"
            subtitle="店铺截图或门头照"
            imageIds={meal.restaurantImages}
            onAddFiles={(files) => onAddSlotFiles('restaurantImages', files)}
            onRemoveImage={(imgId) =>
              onRemoveSlotImage('restaurantImages', imgId)
            }
            onOpenLightbox={(idx) =>
              onOpenLightbox('餐厅名称', meal.restaurantImages, idx)
            }
            topSlot={
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#9C9083] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={meal.restaurantTitle}
                  onChange={(e) =>
                    onUpdateFields({ restaurantTitle: e.target.value })
                  }
                  placeholder="输入文字店名方便搜索（可选，如：老街手工拌面铺）"
                  aria-label="餐厅文字标题（可选）"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] text-sm text-[#26201B] placeholder:text-[#9C9083] focus:bg-[#FFFFFF] focus:border-[#8C4A27] focus:outline-none transition-colors"
                />
              </div>
            }
          />

          {/* Slot 2: Representative Logo */}
          <ImageDropSlot
            title="代表性标志"
            subtitle="店铺头像、封口贴或包装标识"
            imageIds={meal.logoImages}
            onAddFiles={(files) => onAddSlotFiles('logoImages', files)}
            onRemoveImage={(imgId) => onRemoveSlotImage('logoImages', imgId)}
            onOpenLightbox={(idx) =>
              onOpenLightbox('代表性标志', meal.logoImages, idx)
            }
          />

          {/* Slot 3: Food Photos */}
          <ImageDropSlot
            title="餐品实拍"
            subtitle="菜品份量、卖相与打包细节"
            imageIds={meal.foodImages}
            onAddFiles={(files) => onAddSlotFiles('foodImages', files)}
            onRemoveImage={(imgId) => onRemoveSlotImage('foodImages', imgId)}
            onOpenLightbox={(idx) =>
              onOpenLightbox('餐品实拍', meal.foodImages, idx)
            }
          />

          {/* Slot 4: Text-Only Review (No Star Ratings) */}
          <section
            aria-label="评价文字区"
            className="flex flex-col h-full rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-5"
          >
            <div className="flex items-baseline justify-between gap-4 mb-3">
              <div className="flex items-baseline gap-2.5 min-w-0">
                <h2 className="font-journal-serif text-lg font-semibold text-[#26201B] tracking-tight whitespace-nowrap">
                  评价
                </h2>
                <span className="text-xs text-[#756B62] truncate">
                  纯文字记录口味与分量，无需打分
                </span>
              </div>
              <span className="font-tabular-mono text-xs text-[#756B62] whitespace-nowrap shrink-0">
                {meal.notes.length} 字
              </span>
            </div>

            <textarea
              value={meal.notes}
              onChange={(e) => onUpdateFields({ notes: e.target.value })}
              placeholder={
                '记录这顿外卖的真实体验：\n• 口味如何：咸淡、辣度、调味是否惊艳或踩雷？\n• 分量怎样：主食与配菜够吃吗？\n• 下次提醒：下次点单要备注少放什么，或推荐哪道配菜？'
              }
              aria-label="外卖评价正文"
              className="flex-1 w-full min-h-[240px] rounded-2xl border border-[#E6DFD3] bg-[#FAF7F2] p-4 text-[15px] leading-[1.75] text-[#26201B] placeholder:text-[#9C9083] resize-none focus:bg-[#FFFFFF] focus:border-[#8C4A27] focus:outline-none transition-colors"
            />
          </section>
        </div>
      </main>
    </div>
  );
}
