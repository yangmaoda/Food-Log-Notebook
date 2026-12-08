import type {
  JournalBackupPayload,
  MealRecord,
  SerializedImage,
  StoredImage,
} from '../types/journal';

const DB_NAME = 'takeout_taste_journal_db';
const DB_VERSION = 1;
const MEALS_STORE = 'meals';
const IMAGES_STORE = 'images';

const objectUrlCache = new Map<string, string>();

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createBlankMeal(): MealRecord {
  const now = Date.now();
  return {
    id: createId(),
    restaurantTitle: '',
    mealDate: getTodayDateString(),
    notes: '',
    restaurantImages: [],
    logoImages: [],
    foodImages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(MEALS_STORE)) {
        const mealStore = db.createObjectStore(MEALS_STORE, { keyPath: 'id' });
        mealStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(IMAGES_STORE)) {
        db.createObjectStore(IMAGES_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('无法打开本地数据库'));
  });
}

function txPromise<T>(
  mode: IDBTransactionMode,
  storeNames: string[],
  executor: (tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
        let resultValue: T;

        Promise.resolve(executor(tx))
          .then((val) => {
            resultValue = val;
          })
          .catch((err) => {
            try {
              tx.abort();
            } catch {
              // ignore abort error
            }
            reject(err);
          });

        tx.oncomplete = () => {
          db.close();
          resolve(resultValue);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error('本地存储写入失败'));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error('本地存储事务已中止'));
        };
      }),
  );
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllMeals(): Promise<MealRecord[]> {
  return txPromise('readonly', [MEALS_STORE], async (tx) => {
    const store = tx.objectStore(MEALS_STORE);
    const records = (await requestToPromise(store.getAll())) as MealRecord[];
    return records.sort((a, b) => {
      if (a.mealDate !== b.mealDate) {
        return b.mealDate.localeCompare(a.mealDate);
      }
      return b.createdAt - a.createdAt;
    });
  });
}

export async function saveMeal(meal: MealRecord): Promise<void> {
  await txPromise('readwrite', [MEALS_STORE], async (tx) => {
    const store = tx.objectStore(MEALS_STORE);
    await requestToPromise(store.put(meal));
  });
}

export async function deleteMealAndImages(meal: MealRecord): Promise<void> {
  const imageIds = [
    ...meal.restaurantImages,
    ...meal.logoImages,
    ...meal.foodImages,
  ];
  await txPromise('readwrite', [MEALS_STORE, IMAGES_STORE], async (tx) => {
    const mealStore = tx.objectStore(MEALS_STORE);
    const imageStore = tx.objectStore(IMAGES_STORE);
    await requestToPromise(mealStore.delete(meal.id));
    for (const imgId of imageIds) {
      await requestToPromise(imageStore.delete(imgId));
      const cached = objectUrlCache.get(imgId);
      if (cached) {
        URL.revokeObjectURL(cached);
        objectUrlCache.delete(imgId);
      }
    }
  });
}

async function compressImageFileIfNeeded(file: File): Promise<Blob> {
  // Preserve GIF / SVG / small images without re-encoding
  const isCompressibleType =
    file.type === 'image/jpeg' ||
    file.type === 'image/png' ||
    file.type === 'image/webp';

  if (!isCompressibleType || file.size <= 1_400_000) {
    return file;
  }

  return new Promise<Blob>((resolve) => {
    const img = new Image();
    const tempUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(tempUrl);
      const maxDimension = 2200;
      let { width, height } = img;

      if (width <= maxDimension && height <= maxDimension && file.size <= 2_200_000) {
        resolve(file);
        return;
      }

      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size < file.size) {
            resolve(blob);
          } else {
            resolve(file);
          }
        },
        outputType,
        0.88,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      resolve(file);
    };

    img.src = tempUrl;
  });
}

export async function saveImageFiles(files: File[]): Promise<StoredImage[]> {
  const imageFiles = files.filter((f) => f.type.startsWith('image/'));
  if (imageFiles.length === 0) return [];

  const prepared: StoredImage[] = [];
  for (const file of imageFiles) {
    const processedBlob = await compressImageFileIfNeeded(file);
    const id = createId();
    const item: StoredImage = {
      id,
      blob: processedBlob,
      name: file.name || `image-${id.slice(0, 6)}.jpg`,
      mimeType: processedBlob.type || file.type || 'image/jpeg',
      size: processedBlob.size,
      createdAt: Date.now(),
    };
    prepared.push(item);
    const url = URL.createObjectURL(item.blob);
    objectUrlCache.set(id, url);
  }

  await txPromise('readwrite', [IMAGES_STORE], async (tx) => {
    const store = tx.objectStore(IMAGES_STORE);
    for (const item of prepared) {
      await requestToPromise(store.put(item));
    }
  });

  return prepared;
}

export async function getImageUrl(imageId: string): Promise<string | null> {
  const cached = objectUrlCache.get(imageId);
  if (cached) {
    return cached;
  }

  const record = await txPromise('readonly', [IMAGES_STORE], async (tx) => {
    const store = tx.objectStore(IMAGES_STORE);
    return (await requestToPromise(store.get(imageId))) as StoredImage | undefined;
  });

  if (!record?.blob) {
    return null;
  }

  const url = URL.createObjectURL(record.blob);
  objectUrlCache.set(imageId, url);
  return url;
}

export async function getImageMeta(imageId: string): Promise<StoredImage | null> {
  const record = await txPromise('readonly', [IMAGES_STORE], async (tx) => {
    const store = tx.objectStore(IMAGES_STORE);
    return (await requestToPromise(store.get(imageId))) as StoredImage | undefined;
  });
  return record ?? null;
}

export async function deleteStoredImage(imageId: string): Promise<void> {
  await txPromise('readwrite', [IMAGES_STORE], async (tx) => {
    const store = tx.objectStore(IMAGES_STORE);
    await requestToPromise(store.delete(imageId));
  });
  const cached = objectUrlCache.get(imageId);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(imageId);
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('图片编码失败'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string, fallbackMime: string): Blob {
  const parts = dataUrl.split(',');
  if (parts.length !== 2) {
    throw new Error('无效的图片备份数据');
  }
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch?.[1] || fallbackMime || 'image/jpeg';
  const binary = atob(parts[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function exportJournalBackup(): Promise<JournalBackupPayload> {
  const { meals, images } = await txPromise(
    'readonly',
    [MEALS_STORE, IMAGES_STORE],
    async (tx) => {
      const m = (await requestToPromise(
        tx.objectStore(MEALS_STORE).getAll(),
      )) as MealRecord[];
      const imgs = (await requestToPromise(
        tx.objectStore(IMAGES_STORE).getAll(),
      )) as StoredImage[];
      return { meals: m, images: imgs };
    },
  );

  const serializedImages: SerializedImage[] = [];
  for (const img of images) {
    const dataUrl = await blobToDataUrl(img.blob);
    serializedImages.push({
      id: img.id,
      name: img.name,
      mimeType: img.mimeType,
      size: img.size,
      createdAt: img.createdAt,
      dataUrl,
    });
  }

  return {
    version: 1,
    app: 'takeout-taste-journal',
    exportedAt: new Date().toISOString(),
    meals,
    images: serializedImages,
  };
}

export async function importJournalBackup(
  payload: JournalBackupPayload,
  mode: 'merge' | 'replace',
): Promise<{ importedCount: number }> {
  if (!payload || !Array.isArray(payload.meals) || !Array.isArray(payload.images)) {
    throw new Error('备份文件格式不正确');
  }

  const decodedImages: StoredImage[] = payload.images.map((item) => {
    const blob = dataUrlToBlob(item.dataUrl, item.mimeType);
    return {
      id: item.id,
      blob,
      name: item.name,
      mimeType: item.mimeType || blob.type,
      size: blob.size,
      createdAt: item.createdAt || Date.now(),
    };
  });

  await txPromise('readwrite', [MEALS_STORE, IMAGES_STORE], async (tx) => {
    const mealStore = tx.objectStore(MEALS_STORE);
    const imageStore = tx.objectStore(IMAGES_STORE);

    if (mode === 'replace') {
      await requestToPromise(mealStore.clear());
      await requestToPromise(imageStore.clear());
      objectUrlCache.forEach((url) => URL.revokeObjectURL(url));
      objectUrlCache.clear();
    }

    for (const img of decodedImages) {
      await requestToPromise(imageStore.put(img));
    }

    for (const meal of payload.meals) {
      await requestToPromise(mealStore.put(meal));
    }
  });

  return { importedCount: payload.meals.length };
}

/**
 * Generates clean, self-contained illustration blobs via Canvas so users can
 * immediately preview multi-image grids, hover zoom, and lightbox zoom/swipe
 * without relying on any external image URLs.
 */
async function renderEditorialCardBlob(options: {
  width: number;
  height: number;
  bgTop: string;
  bgBottom: string;
  accent: string;
  ink: string;
  kicker: string;
  headline: string;
  caption: string;
  motif: 'storefront' | 'logo' | 'bowl' | 'side';
}): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = options.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new Blob([], { type: 'image/png' });
  }

  const grad = ctx.createLinearGradient(0, 0, 0, options.height);
  grad.addColorStop(0, options.bgTop);
  grad.addColorStop(1, options.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, options.width, options.height);

  // Subtle paper border
  ctx.strokeStyle = 'rgba(38, 32, 27, 0.12)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, options.width - 48, options.height - 48);

  const cx = options.width / 2;
  const cy = options.height * 0.44;

  // Draw simple warm geometric culinary motif
  ctx.save();
  if (options.motif === 'storefront') {
    ctx.fillStyle = options.accent;
    ctx.beginPath();
    ctx.roundRect(cx - 170, cy - 90, 340, 175, 18);
    ctx.fill();

    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(cx - 140, cy - 58, 280, 112);

    ctx.fillStyle = options.ink;
    ctx.font = '600 42px "Noto Serif SC", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('老街手工拌面铺', cx, cy + 12);
  } else if (options.motif === 'logo') {
    ctx.strokeStyle = options.accent;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 115, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = options.accent;
    ctx.beginPath();
    ctx.arc(cx, cy, 92, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FAF7F2';
    ctx.font = '700 64px "Noto Serif SC", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('街拌', cx, cy + 22);
  } else if (options.motif === 'bowl') {
    // Overhead noodle bowl graphic
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, 155, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = options.ink;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#E8C58E';
    ctx.beginPath();
    ctx.arc(cx, cy, 128, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#B84A27';
    ctx.beginPath();
    ctx.arc(cx - 34, cy - 22, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4B7B47';
    ctx.beginPath();
    ctx.arc(cx + 42, cy - 18, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F6D365';
    ctx.beginPath();
    ctx.arc(cx + 12, cy + 36, 32, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Side dish box
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(cx - 140, cy - 100, 280, 200, 28);
    ctx.fill();
    ctx.strokeStyle = options.accent;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#C87D44';
    ctx.beginPath();
    ctx.roundRect(cx - 95, cy - 55, 190, 110, 16);
    ctx.fill();
  }
  ctx.restore();

  // Caption block
  ctx.fillStyle = options.accent;
  ctx.font = '600 22px "Plus Jakarta Sans", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(options.kicker, cx, options.height - 155);

  ctx.fillStyle = options.ink;
  ctx.font = '600 34px "Noto Serif SC", Georgia, serif';
  ctx.fillText(options.headline, cx, options.height - 105);

  ctx.fillStyle = 'rgba(38, 32, 27, 0.68)';
  ctx.font = '400 22px "Noto Sans SC", sans-serif';
  ctx.fillText(options.caption, cx, options.height - 62);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? new Blob()), 'image/png');
  });
}

export async function createSampleMealRecord(): Promise<MealRecord> {
  const blobs = await Promise.all([
    renderEditorialCardBlob({
      width: 1000,
      height: 750,
      bgTop: '#F8F2E7',
      bgBottom: '#EFE4D2',
      accent: '#8C4A27',
      ink: '#26201B',
      kicker: '示例 · 店铺页面截图',
      headline: '老街手工拌面铺（科技园店）',
      caption: '营业时间 10:30 - 20:30 · 配送约 28 分钟',
      motif: 'storefront',
    }),
    renderEditorialCardBlob({
      width: 900,
      height: 900,
      bgTop: '#F4EDE1',
      bgBottom: '#E9DEC9',
      accent: '#8C4A27',
      ink: '#26201B',
      kicker: '示例 · 品牌印章标志',
      headline: '纸袋与封口贴实拍',
      caption: '牛皮纸打包袋 · 汤面分装防撒',
      motif: 'logo',
    }),
    renderEditorialCardBlob({
      width: 1200,
      height: 900,
      bgTop: '#FAF5EC',
      bgBottom: '#EFE5D5',
      accent: '#9E4D24',
      ink: '#26201B',
      kicker: '示例 · 主食实拍 01',
      headline: '葱油猪油拌面 + 溏心蛋',
      caption: '面条筋道不坨 · 葱香浓郁偏咸鲜',
      motif: 'bowl',
    }),
    renderEditorialCardBlob({
      width: 1200,
      height: 900,
      bgTop: '#F5F1E9',
      bgBottom: '#EAE2D3',
      accent: '#6F5841',
      ink: '#26201B',
      kicker: '示例 · 配菜实拍 02',
      headline: '炸酥肉拼小青菜',
      caption: '外皮微酥不油腻 · 份量刚好配完一碗面',
      motif: 'side',
    }),
  ]);

  const files = [
    new File([blobs[0]], '示例-店铺截图.png', { type: 'image/png' }),
    new File([blobs[1]], '示例-店铺标志.png', { type: 'image/png' }),
    new File([blobs[2]], '示例-主食实拍.png', { type: 'image/png' }),
    new File([blobs[3]], '示例-配菜实拍.png', { type: 'image/png' }),
  ];

  const savedImages = await saveImageFiles(files);
  const now = Date.now();
  const sampleMeal: MealRecord = {
    id: createId(),
    restaurantTitle: '老街手工拌面铺（示例）',
    mealDate: getTodayDateString(),
    notes:
      '【口味】葱油很香，酱汁偏咸鲜一点，拌开之后不干不腻，溏心蛋火候刚好。\n【分量】标准份女生吃略饱，男生加一份炸酥肉刚刚好。\n【下次备忘】记得备注少放半勺酱油，汤面分装非常稳，可以作为工作日午饭常备。',
    restaurantImages: [savedImages[0].id],
    logoImages: [savedImages[1].id],
    foodImages: [savedImages[2].id, savedImages[3].id],
    createdAt: now,
    updatedAt: now,
  };

  await saveMeal(sampleMeal);
  return sampleMeal;
}
