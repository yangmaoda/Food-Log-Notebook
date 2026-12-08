import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Plus, Sparkles } from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';
import { HistorySidebar } from './components/HistorySidebar';
import { ImageLightbox } from './components/ImageLightbox';
import { MealEditor } from './components/MealEditor';
import {
  createBlankMeal,
  createSampleMealRecord,
  deleteMealAndImages,
  deleteStoredImage,
  exportJournalBackup,
  getAllMeals,
  importJournalBackup,
  saveImageFiles,
  saveMeal,
} from './lib/db';
import type {
  ImageSlotKey,
  JournalBackupPayload,
  LightboxState,
  MealRecord,
} from './types/journal';

export default function App() {
  const [meals, setMeals] = useState<MealRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MealRecord | null>(null);
  const [pendingImport, setPendingImport] =
    useState<JournalBackupPayload | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNoticeMessage(msg);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeMessage(null);
    }, 3200);
  }, []);

  useEffect(() => {
    let active = true;
    getAllMeals()
      .then((loaded) => {
        if (!active) return;
        setMeals(loaded);
        if (loaded.length > 0) {
          setSelectedId(loaded[0].id);
        }
      })
      .catch(() => {
        if (active) {
          showNotice('读取本地存储失败，请检查浏览器权限');
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, [showNotice]);

  const filteredMeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return meals;
    return meals.filter(
      (m) =>
        m.restaurantTitle.toLowerCase().includes(q) ||
        m.notes.toLowerCase().includes(q) ||
        m.mealDate.includes(q),
    );
  }, [meals, searchQuery]);

  const selectedMeal = useMemo(
    () => meals.find((m) => m.id === selectedId) ?? null,
    [meals, selectedId],
  );

  const persistMealWithDebounce = useCallback(
    (updated: MealRecord) => {
      setSaveStatus('saving');
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(async () => {
        try {
          await saveMeal(updated);
          setSaveStatus('saved');
        } catch {
          showNotice('保存失败，请重试');
          setSaveStatus('saved');
        }
      }, 260);
    },
    [showNotice],
  );

  const handleCreateMeal = async () => {
    const blank = createBlankMeal();
    await saveMeal(blank);
    setMeals((prev) => [blank, ...prev]);
    setSelectedId(blank.id);
    setSearchQuery('');
  };

  const handleLoadSample = async () => {
    try {
      const sample = await createSampleMealRecord();
      setMeals((prev) => [sample, ...prev]);
      setSelectedId(sample.id);
      setSearchQuery('');
      showNotice('已载入示例手账，可点击图片体验悬停放大与滚轮缩放');
    } catch {
      showNotice('示例创建失败');
    }
  };

  const handleUpdateFields = (patch: Partial<MealRecord>) => {
    if (!selectedMeal) return;
    const updated: MealRecord = {
      ...selectedMeal,
      ...patch,
      updatedAt: Date.now(),
    };
    setMeals((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    persistMealWithDebounce(updated);
  };

  const handleAddSlotFiles = async (slot: ImageSlotKey, files: File[]) => {
    if (!selectedMeal) return;
    setSaveStatus('saving');
    try {
      const saved = await saveImageFiles(files);
      if (saved.length === 0) return;
      const newIds = saved.map((s) => s.id);
      const updated: MealRecord = {
        ...selectedMeal,
        [slot]: [...selectedMeal[slot], ...newIds],
        updatedAt: Date.now(),
      };
      setMeals((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      await saveMeal(updated);
      setSaveStatus('saved');
    } catch {
      showNotice('图片写入本地失败');
      setSaveStatus('saved');
    }
  };

  const handleRemoveSlotImage = async (
    slot: ImageSlotKey,
    imageId: string,
  ) => {
    if (!selectedMeal) return;
    setSaveStatus('saving');
    const updated: MealRecord = {
      ...selectedMeal,
      [slot]: selectedMeal[slot].filter((id) => id !== imageId),
      updatedAt: Date.now(),
    };
    setMeals((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    await saveMeal(updated);
    await deleteStoredImage(imageId);
    setSaveStatus('saved');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    await deleteMealAndImages(target);
    setMeals((prev) => {
      const next = prev.filter((m) => m.id !== target.id);
      if (selectedId === target.id) {
        setSelectedId(next[0]?.id ?? null);
      }
      return next;
    });
    showNotice('已删除该条外卖记录');
  };

  const handleExportBackup = async () => {
    setIsExporting(true);
    try {
      const payload = await exportJournalBackup();
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `外卖口味手账备份-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showNotice(`已导出 ${payload.meals.length} 条记录的完整备份`);
    } catch {
      showNotice('导出备份失败，请重试');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFileSelected = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as JournalBackupPayload;
      if (!parsed || !Array.isArray(parsed.meals) || !Array.isArray(parsed.images)) {
        showNotice('所选文件不是有效的手账备份格式');
        return;
      }
      if (meals.length === 0) {
        await executeImport(parsed, 'merge');
      } else {
        setPendingImport(parsed);
      }
    } catch {
      showNotice('备份文件解析失败，请确认文件完整');
    }
  };

  const executeImport = async (
    payload: JournalBackupPayload,
    mode: 'merge' | 'replace',
  ) => {
    setPendingImport(null);
    try {
      const { importedCount } = await importJournalBackup(payload, mode);
      const refreshed = await getAllMeals();
      setMeals(refreshed);
      if (refreshed.length > 0) {
        setSelectedId(refreshed[0].id);
      } else {
        setSelectedId(null);
      }
      showNotice(`成功恢复 ${importedCount} 条外卖记录`);
    } catch {
      showNotice('恢复备份失败，请重试');
    }
  };

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#FAF7F2] text-[#26201B]">
      {/* Left Sidebar: History List & Backup */}
      <HistorySidebar
        meals={filteredMeals}
        totalMealsCount={meals.length}
        selectedId={selectedId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectMeal={(id) => setSelectedId(id)}
        onCreateMeal={handleCreateMeal}
        onExportBackup={handleExportBackup}
        onImportFileSelected={handleImportFileSelected}
        isExporting={isExporting}
      />

      {/* Right Main Area */}
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center text-sm text-[#756B62]">
          正在打开本地手账...
        </div>
      ) : selectedMeal ? (
        <MealEditor
          meal={selectedMeal}
          saveStatus={saveStatus}
          onUpdateFields={handleUpdateFields}
          onAddSlotFiles={handleAddSlotFiles}
          onRemoveSlotImage={handleRemoveSlotImage}
          onOpenLightbox={(slotTitle, imageIds, index) =>
            setLightbox({ slotTitle, imageIds, initialIndex: index })
          }
          onRequestDelete={() => setDeleteTarget(selectedMeal)}
        />
      ) : (
        <main className="flex-1 flex items-center justify-center p-10 bg-[#FAF7F2]">
          <div className="max-w-lg w-full rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#F4EAE3] text-[#8C4A27] flex items-center justify-center mx-auto mb-5">
              <BookOpen className="w-6 h-6" />
            </div>
            <h2 className="font-journal-serif text-2xl font-semibold text-[#26201B] mb-3">
              记录值得记住的那一顿外卖
            </h2>
            <p className="text-sm text-[#595048] leading-relaxed mb-7">
              无需每天打卡，只在口味惊艳、分量特别或想避雷时随手存下图片与文字评价。所有照片与笔记均安全保存在本地浏览器中。
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleCreateMeal}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8C4A27] hover:bg-[#733B1E] text-[#FAF7F2] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>新建第一条记录</span>
              </button>
              <button
                type="button"
                onClick={handleLoadSample}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F3EDE2] text-[#26201B] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#8C4A27]" />
                <span>载入示例体验</span>
              </button>
            </div>
          </div>
        </main>
      )}

      {/* Lightbox Modal */}
      {lightbox && (
        <ImageLightbox
          slotTitle={lightbox.slotTitle}
          imageIds={lightbox.imageIds}
          initialIndex={lightbox.initialIndex}
          onClose={() => setLightbox(null)}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <ConfirmModal
          title="删除这条外卖记录？"
          description={`删除「${
            deleteTarget.restaurantTitle.trim() || deleteTarget.mealDate
          }」后，该记录中的图片和评价文字将从本地存储永久移除且无法撤销。`}
          confirmLabel="确认删除"
          destructive={true}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {/* Backup Import Mode Modal */}
      {pendingImport && (
        <ConfirmModal
          title="选择恢复方式"
          description={`备份文件中包含 ${pendingImport.meals.length} 条记录与 ${pendingImport.images.length} 张图片。你希望合并到现有手账，还是覆盖替换当前全部数据？`}
          confirmLabel="合并导入（保留现有）"
          secondaryLabel="覆盖替换"
          onConfirm={() => executeImport(pendingImport, 'merge')}
          onSecondary={() => executeImport(pendingImport, 'replace')}
          onCancel={() => setPendingImport(null)}
        />
      )}

      {/* Transient Feedback Toast */}
      {noticeMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-6 z-40 px-4 py-2.5 rounded-xl bg-[#26201B] text-[#FAF7F2] text-xs font-medium shadow-lg"
        >
          {noticeMessage}
        </div>
      )}
    </div>
  );
}
