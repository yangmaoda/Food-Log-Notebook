export type ImageSlotKey = 'restaurantImages' | 'logoImages' | 'foodImages';

export interface MealRecord {
  id: string;
  restaurantTitle: string;
  mealDate: string;
  notes: string;
  restaurantImages: string[];
  logoImages: string[];
  foodImages: string[];
  createdAt: number;
  updatedAt: number;
}

export interface StoredImage {
  id: string;
  blob: Blob;
  name: string;
  mimeType: string;
  size: number;
  createdAt: number;
}

export interface LightboxState {
  slotTitle: string;
  imageIds: string[];
  initialIndex: number;
}

export interface SerializedImage {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: number;
  dataUrl: string;
}

export interface JournalBackupPayload {
  version: number;
  app: string;
  exportedAt: string;
  meals: MealRecord[];
  images: SerializedImage[];
}
