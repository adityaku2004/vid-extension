/**
 * IndexedDB Abstraction for Cine Media Player
 * Handles Watch History, Continue Watching, Library Folders, and Playlists.
 */

import { WatchHistoryItem, LibraryFolder, LibraryItem } from './types';
import {
  LibraryVideoRecord,
  LibraryCollection,
  TVShowRecord,
  CustomPlaylist,
  ThumbnailRecord,
  StorageEstimateInfo
} from '../types/library';
import { ConversionCacheRecord } from '../types/codec';

const DB_NAME = 'CineMediaPlayerDB';
const DB_VERSION = 4;

export interface DBWriteResult {
  ok: boolean;
  quotaExceeded?: boolean;
  error?: string;
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name || '';
  const message = (err as { message?: string }).message || '';
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    /quota/i.test(message)
  );
}

export class IndexedDBManager {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<IDBDatabase | null> | null = null;

  private async getDB(): Promise<IDBDatabase | null> {
    if (this.db) return this.db;
    if (this.initPromise) return this.initPromise;

    if (typeof window === 'undefined' || !window.indexedDB) {
      console.warn('IndexedDB not supported in this environment');
      return null;
    }

    this.initPromise = new Promise((resolve) => {
      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          const db = (event.target as IDBOpenDBRequest).result;

          // 1. History Store (existing)
          if (!db.objectStoreNames.contains('history')) {
            const historyStore = db.createObjectStore('history', { keyPath: 'id' });
            historyStore.createIndex('lastPlayed', 'lastPlayed', { unique: false });
            historyStore.createIndex('isFavorite', 'isFavorite', { unique: false });
            historyStore.createIndex('completed', 'completed', { unique: false });
          }

          // 2. Library Folders Store (existing)
          if (!db.objectStoreNames.contains('folders')) {
            db.createObjectStore('folders', { keyPath: 'id' });
          }

          // 3. Library Files Store (existing legacy items)
          if (!db.objectStoreNames.contains('libraryItems')) {
            const itemsStore = db.createObjectStore('libraryItems', { keyPath: 'id' });
            itemsStore.createIndex('folderId', 'folderId', { unique: false });
          }

          // 4. Rich Media Library Videos Store (v2)
          if (!db.objectStoreNames.contains('libraryVideos')) {
            const videoStore = db.createObjectStore('libraryVideos', { keyPath: 'id' });
            videoStore.createIndex('dateAdded', 'dateAdded', { unique: false });
            videoStore.createIndex('lastPlayed', 'lastPlayed', { unique: false });
            videoStore.createIndex('playCount', 'playCount', { unique: false });
            videoStore.createIndex('isFavorite', 'isFavorite', { unique: false });
            videoStore.createIndex('completed', 'completed', { unique: false });
            videoStore.createIndex('folderId', 'folderId', { unique: false });
            videoStore.createIndex('fileExtension', 'fileExtension', { unique: false });
          }

          // 5. Custom Collections Store (v2)
          if (!db.objectStoreNames.contains('collections')) {
            const colStore = db.createObjectStore('collections', { keyPath: 'id' });
            colStore.createIndex('parentId', 'parentId', { unique: false });
          }

          // 6. Thumbnail / Poster / Backdrop Cache Store (v2)
          if (!db.objectStoreNames.contains('thumbnails')) {
            db.createObjectStore('thumbnails', { keyPath: 'id' });
          }

          // 7. TV Shows Store (v3)
          if (!db.objectStoreNames.contains('tvShows')) {
            const showStore = db.createObjectStore('tvShows', { keyPath: 'id' });
            showStore.createIndex('dateAdded', 'dateAdded', { unique: false });
            showStore.createIndex('title', 'title', { unique: false });
          }

          // 8. Custom Playlists Store (v3)
          if (!db.objectStoreNames.contains('playlists')) {
            db.createObjectStore('playlists', { keyPath: 'id' });
          }

          // 9. Conversion Cache Store (v4)
          if (!db.objectStoreNames.contains('conversionCache')) {
            const cacheStore = db.createObjectStore('conversionCache', { keyPath: 'cacheKey' });
            cacheStore.createIndex('sourceFingerprint', 'sourceFingerprint', { unique: false });
            cacheStore.createIndex('lastAccessedAt', 'lastAccessedAt', { unique: false });
          }
        };

        request.onsuccess = () => {
          this.db = request.result;
          this.db.onversionchange = () => {
            this.db?.close();
            this.db = null;
            this.initPromise = null;
          };
          resolve(this.db);
        };

        request.onerror = (e) => {
          console.warn('IndexedDB connection error:', e);
          this.initPromise = null;
          resolve(null);
        };
      } catch (e) {
        console.warn('IndexedDB open failed:', e);
        this.initPromise = null;
        resolve(null);
      }
    });

    return this.initPromise;
  }

  // ==================== WATCH HISTORY ====================

  async saveHistoryItem(item: WatchHistoryItem): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction('history', 'readwrite');
        const store = tx.objectStore('history');
        store.put({
          ...item,
          lastPlayed: item.lastPlayed ?? Date.now()
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      } catch (e) {
        console.warn('Error saving history item:', e);
        resolve();
      }
    });
  }

  async getHistory(): Promise<WatchHistoryItem[]> {
    const db = await this.getDB();
    if (!db) return [];

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('history', 'readonly');
        const store = tx.objectStore('history');
        const index = store.index('lastPlayed');
        const request = index.openCursor(null, 'prev'); // Most recent first
        const items: WatchHistoryItem[] = [];

        request.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest).result;
          if (cursor) {
            items.push(cursor.value);
            cursor.continue();
          } else {
            resolve(items);
          }
        };

        request.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  async getContinueWatching(): Promise<WatchHistoryItem[]> {
    const all = await this.getHistory();
    return all.filter((item) => {
      if (item.completed) return false;
      if (item.position < 5) return false;
      if (item.duration > 0 && item.position / item.duration > 0.95) return false;
      return true;
    });
  }

  async getFavorites(): Promise<WatchHistoryItem[]> {
    const all = await this.getHistory();
    return all.filter((item) => item.isFavorite);
  }

  async removeHistoryItem(id: string): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('history', 'readwrite');
        const store = tx.objectStore('history');
        store.delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async clearHistory(): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('history', 'readwrite');
        const store = tx.objectStore('history');
        store.clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async toggleFavorite(id: string): Promise<boolean> {
    const db = await this.getDB();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('history', 'readwrite');
        const store = tx.objectStore('history');
        const req = store.get(id);

        req.onsuccess = () => {
          const item: WatchHistoryItem | undefined = req.result;
          if (item) {
            item.isFavorite = !item.isFavorite;
            store.put(item);
            tx.oncomplete = () => resolve(!!item.isFavorite);
          } else {
            resolve(false);
          }
        };
        req.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  // ==================== LIBRARY FOLDERS ====================

  async saveFolder(folder: LibraryFolder): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('folders', 'readwrite');
        const store = tx.objectStore('folders');
        store.put(folder);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async getFolders(): Promise<LibraryFolder[]> {
    const db = await this.getDB();
    if (!db) return [];

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('folders', 'readonly');
        const store = tx.objectStore('folders');
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  async removeFolder(folderId: string): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(['folders', 'libraryItems'], 'readwrite');
        tx.objectStore('folders').delete(folderId);
        const itemsStore = tx.objectStore('libraryItems');
        const index = itemsStore.index('folderId');
        const req = index.openCursor(IDBKeyRange.only(folderId));
        req.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest).result;
          if (cursor) {
            cursor.delete();
            cursor.continue();
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async saveLibraryItems(items: LibraryItem[]): Promise<void> {
    const db = await this.getDB();
    if (!db || items.length === 0) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('libraryItems', 'readwrite');
        const store = tx.objectStore('libraryItems');
        for (const item of items) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async getLibraryItems(folderId?: string): Promise<LibraryItem[]> {
    const db = await this.getDB();
    if (!db) return [];

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('libraryItems', 'readonly');
        const store = tx.objectStore('libraryItems');
        if (folderId) {
          const index = store.index('folderId');
          const req = index.getAll(IDBKeyRange.only(folderId));
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        } else {
          const req = store.getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        }
      } catch {
        resolve([]);
      }
    });
  }

  // ==================== RICH MEDIA LIBRARY VIDEOS (v2) ====================

  async getAllLibraryVideos(): Promise<LibraryVideoRecord[]> {
    const db = await this.getDB();
    if (!db) return [];

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('libraryVideos', 'readonly');
        const req = tx.objectStore('libraryVideos').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  async getLibraryVideo(id: string): Promise<LibraryVideoRecord | null> {
    const db = await this.getDB();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('libraryVideos', 'readonly');
        const req = tx.objectStore('libraryVideos').get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async saveLibraryVideo(video: LibraryVideoRecord): Promise<DBWriteResult> {
    const db = await this.getDB();
    if (!db) return { ok: false, error: 'IndexedDB unavailable' };

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('libraryVideos', 'readwrite');
        tx.objectStore('libraryVideos').put(video);
        tx.oncomplete = () => resolve({ ok: true });
        tx.onerror = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Failed to save video metadata'
          });
        tx.onabort = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Transaction aborted'
          });
      } catch (err) {
        resolve({
          ok: false,
          quotaExceeded: isQuotaError(err),
          error: (err as Error)?.message || 'Storage error'
        });
      }
    });
  }

  async saveLibraryVideosBatch(videos: LibraryVideoRecord[]): Promise<DBWriteResult> {
    const db = await this.getDB();
    if (!db) return { ok: false, error: 'IndexedDB unavailable' };
    if (videos.length === 0) return { ok: true };

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('libraryVideos', 'readwrite');
        const store = tx.objectStore('libraryVideos');
        for (const v of videos) {
          store.put(v);
        }
        tx.oncomplete = () => resolve({ ok: true });
        tx.onerror = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Batch save failed'
          });
        tx.onabort = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Batch save aborted'
          });
      } catch (err) {
        resolve({
          ok: false,
          quotaExceeded: isQuotaError(err),
          error: (err as Error)?.message || 'Storage error'
        });
      }
    });
  }

  async deleteLibraryVideos(ids: string[]): Promise<void> {
    const db = await this.getDB();
    if (!db || ids.length === 0) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(['libraryVideos', 'thumbnails'], 'readwrite');
        const videoStore = tx.objectStore('libraryVideos');
        const thumbStore = tx.objectStore('thumbnails');
        for (const id of ids) {
          videoStore.delete(id);
          thumbStore.delete(id);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  // ==================== COLLECTIONS (v2) ====================

  async getCollections(): Promise<LibraryCollection[]> {
    const db = await this.getDB();
    if (!db) return [];

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('collections', 'readonly');
        const req = tx.objectStore('collections').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  async saveCollection(collection: LibraryCollection): Promise<DBWriteResult> {
    const db = await this.getDB();
    if (!db) return { ok: false, error: 'IndexedDB unavailable' };

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('collections', 'readwrite');
        tx.objectStore('collections').put(collection);
        tx.oncomplete = () => resolve({ ok: true });
        tx.onerror = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Failed to save collection'
          });
      } catch (err) {
        resolve({
          ok: false,
          quotaExceeded: isQuotaError(err),
          error: (err as Error)?.message || 'Storage error'
        });
      }
    });
  }

  async deleteCollection(collectionId: string): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(['collections', 'libraryVideos'], 'readwrite');
        const colStore = tx.objectStore('collections');
        colStore.delete(collectionId);

        // Detach child collections (promote to root)
        const colReq = colStore.openCursor();
        colReq.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest).result;
          if (cursor) {
            const col: LibraryCollection = cursor.value;
            if (col.parentId === collectionId) {
              col.parentId = null;
              cursor.update(col);
            }
            cursor.continue();
          }
        };

        // Remove collectionId from videos without deleting the videos
        const videoStore = tx.objectStore('libraryVideos');
        const vReq = videoStore.openCursor();
        vReq.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest).result;
          if (cursor) {
            const v: LibraryVideoRecord = cursor.value;
            if (Array.isArray(v.collectionIds) && v.collectionIds.includes(collectionId)) {
              v.collectionIds = v.collectionIds.filter((c) => c !== collectionId);
              cursor.update(v);
            }
            cursor.continue();
          }
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  // ==================== THUMBNAILS CACHE (v2) ====================

  async saveThumbnail(id: string, dataUrl: string): Promise<DBWriteResult> {
    const db = await this.getDB();
    if (!db) return { ok: false, error: 'IndexedDB unavailable' };

    const record: ThumbnailRecord = {
      id,
      dataUrl,
      updatedAt: Date.now(),
      sizeBytes: dataUrl.length
    };

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('thumbnails', 'readwrite');
        tx.objectStore('thumbnails').put(record);
        tx.oncomplete = () => resolve({ ok: true });
        tx.onerror = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Thumbnail cache write failed'
          });
        tx.onabort = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Thumbnail cache write aborted'
          });
      } catch (err) {
        resolve({
          ok: false,
          quotaExceeded: isQuotaError(err),
          error: (err as Error)?.message || 'Storage error'
        });
      }
    });
  }

  async getThumbnail(id: string): Promise<string | null> {
    const db = await this.getDB();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('thumbnails', 'readonly');
        const req = tx.objectStore('thumbnails').get(id);
        req.onsuccess = () => {
          const rec: ThumbnailRecord | undefined = req.result;
          resolve(rec?.dataUrl || null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async getAllThumbnails(): Promise<Record<string, string>> {
    const db = await this.getDB();
    if (!db) return {};

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('thumbnails', 'readonly');
        const req = tx.objectStore('thumbnails').getAll();
        req.onsuccess = () => {
          const result: Record<string, string> = {};
          const list: ThumbnailRecord[] = req.result || [];
          for (const rec of list) {
            if (rec?.id && rec?.dataUrl) {
              result[rec.id] = rec.dataUrl;
            }
          }
          resolve(result);
        };
        req.onerror = () => resolve({});
      } catch {
        resolve({});
      }
    });
  }

  async deleteThumbnail(id: string): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('thumbnails', 'readwrite');
        tx.objectStore('thumbnails').delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async clearThumbnails(): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(['thumbnails', 'libraryVideos'], 'readwrite');
        tx.objectStore('thumbnails').clear();

        // Keep all library video entries; just reset thumbnail flag
        const req = tx.objectStore('libraryVideos').openCursor();
        req.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest).result;
          if (cursor) {
            const v: LibraryVideoRecord = cursor.value;
            if (v.hasThumbnail || v.customPoster) {
              v.hasThumbnail = false;
              v.customPoster = false;
              v.thumbnailUpdatedAt = undefined;
              v.thumbnailFailed = false;
              cursor.update(v);
            }
            cursor.continue();
          }
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async getStorageInfo(): Promise<StorageEstimateInfo> {
    let usageBytes: number | undefined;
    let quotaBytes: number | undefined;
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage;
        quotaBytes = est.quota;
      } catch {
        // Ignore estimate errors
      }
    }

    const db = await this.getDB();
    if (!db) {
      return { usageBytes, quotaBytes, thumbnailCount: 0, thumbnailBytes: 0 };
    }

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('thumbnails', 'readonly');
        const req = tx.objectStore('thumbnails').openCursor();
        let thumbnailCount = 0;
        let thumbnailBytes = 0;
        req.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest).result;
          if (cursor) {
            const rec: ThumbnailRecord = cursor.value;
            thumbnailCount += 1;
            thumbnailBytes += rec.sizeBytes || rec.dataUrl?.length || 0;
            cursor.continue();
          } else {
            resolve({ usageBytes, quotaBytes, thumbnailCount, thumbnailBytes });
          }
        };
        req.onerror = () =>
          resolve({ usageBytes, quotaBytes, thumbnailCount: 0, thumbnailBytes: 0 });
      } catch {
        resolve({ usageBytes, quotaBytes, thumbnailCount: 0, thumbnailBytes: 0 });
      }
    });
  }

  // ==================== TV SHOWS (v3) ====================

  async getTVShows(): Promise<TVShowRecord[]> {
    const db = await this.getDB();
    if (!db) return [];

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('tvShows', 'readonly');
        const req = tx.objectStore('tvShows').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  async saveTVShow(show: TVShowRecord): Promise<DBWriteResult> {
    const db = await this.getDB();
    if (!db) return { ok: false, error: 'IndexedDB unavailable' };

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('tvShows', 'readwrite');
        tx.objectStore('tvShows').put(show);
        tx.oncomplete = () => resolve({ ok: true });
        tx.onerror = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Failed to save TV show'
          });
      } catch (err) {
        resolve({
          ok: false,
          quotaExceeded: isQuotaError(err),
          error: (err as Error)?.message || 'Storage error'
        });
      }
    });
  }

  async deleteTVShow(showId: string): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(['tvShows', 'thumbnails'], 'readwrite');
        tx.objectStore('tvShows').delete(showId);
        tx.objectStore('thumbnails').delete(`show:${showId}`);
        tx.objectStore('thumbnails').delete(`backdrop:show:${showId}`);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  // ==================== CUSTOM PLAYLISTS (v3) ====================

  async getPlaylists(): Promise<CustomPlaylist[]> {
    const db = await this.getDB();
    if (!db) return [];

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('playlists', 'readonly');
        const req = tx.objectStore('playlists').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  async savePlaylist(playlist: CustomPlaylist): Promise<DBWriteResult> {
    const db = await this.getDB();
    if (!db) return { ok: false, error: 'IndexedDB unavailable' };

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('playlists', 'readwrite');
        tx.objectStore('playlists').put(playlist);
        tx.oncomplete = () => resolve({ ok: true });
        tx.onerror = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Failed to save playlist'
          });
      } catch (err) {
        resolve({
          ok: false,
          quotaExceeded: isQuotaError(err),
          error: (err as Error)?.message || 'Storage error'
        });
      }
    });
  }

  async deletePlaylist(playlistId: string): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('playlists', 'readwrite');
        tx.objectStore('playlists').delete(playlistId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  // ==================== CONVERSION CACHE (v4) ====================

  async getConversionCache(cacheKey: string): Promise<ConversionCacheRecord | null> {
    const db = await this.getDB();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('conversionCache', 'readwrite');
        const store = tx.objectStore('conversionCache');
        const req = store.get(cacheKey);
        req.onsuccess = () => {
          const rec: ConversionCacheRecord | undefined = req.result;
          if (rec) {
            rec.lastAccessedAt = Date.now();
            try {
              store.put(rec);
            } catch {
              // Non-fatal touch failure
            }
          }
          resolve(rec || null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async findConversionCacheByFingerprint(
    sourceFingerprint: string,
    sourceSize: number,
    sourceLastModified: number
  ): Promise<ConversionCacheRecord | null> {
    const db = await this.getDB();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('conversionCache', 'readonly');
        const idx = tx.objectStore('conversionCache').index('sourceFingerprint');
        const req = idx.getAll(IDBKeyRange.only(sourceFingerprint));
        req.onsuccess = () => {
          const matches: ConversionCacheRecord[] = req.result || [];
          const valid = matches
            .filter(
              (m) =>
                m.sourceSize === sourceSize &&
                Math.abs((m.sourceLastModified || 0) - (sourceLastModified || 0)) < 2000 &&
                Boolean(m.blob)
            )
            .sort((a, b) => b.validatedAt - a.validatedAt);
          resolve(valid[0] || null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async getAllConversionCache(): Promise<ConversionCacheRecord[]> {
    const db = await this.getDB();
    if (!db) return [];

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('conversionCache', 'readonly');
        const req = tx.objectStore('conversionCache').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  async saveConversionCache(
    record: ConversionCacheRecord,
    maxCacheMB = 500
  ): Promise<DBWriteResult> {
    const db = await this.getDB();
    if (!db) return { ok: false, error: 'IndexedDB unavailable' };

    const maxBytes = Math.max(50, maxCacheMB) * 1024 * 1024;
    if (record.blob && record.blob.size > maxBytes) {
      return { ok: false, quotaExceeded: true, error: 'Converted file exceeds configured cache limit' };
    }

    // LRU eviction before inserting so cache stays within configured size limit
    const existing = await this.getAllConversionCache();
    let totalBytes = existing.reduce((sum, r) => sum + (r.blobStored ? r.outputSize : 0), 0);
    const sorted = [...existing]
      .filter((r) => r.cacheKey !== record.cacheKey)
      .sort((a, b) => a.lastAccessedAt - b.lastAccessedAt);

    const toDelete: string[] = [];
    const incomingBytes = record.blobStored ? record.outputSize : 0;
    for (const old of sorted) {
      if (totalBytes + incomingBytes <= maxBytes) break;
      toDelete.push(old.cacheKey);
      totalBytes -= old.blobStored ? old.outputSize : 0;
    }

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('conversionCache', 'readwrite');
        const store = tx.objectStore('conversionCache');
        for (const k of toDelete) store.delete(k);
        store.put(record);
        tx.oncomplete = () => resolve({ ok: true });
        tx.onerror = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Conversion cache write failed'
          });
        tx.onabort = () =>
          resolve({
            ok: false,
            quotaExceeded: isQuotaError(tx.error),
            error: tx.error?.message || 'Conversion cache write aborted'
          });
      } catch (err) {
        resolve({
          ok: false,
          quotaExceeded: isQuotaError(err),
          error: (err as Error)?.message || 'Storage error'
        });
      }
    });
  }

  async deleteConversionCache(cacheKey: string): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('conversionCache', 'readwrite');
        tx.objectStore('conversionCache').delete(cacheKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async clearConversionCache(): Promise<void> {
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction('conversionCache', 'readwrite');
        tx.objectStore('conversionCache').clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async getConversionCacheStats(): Promise<{ count: number; totalBytes: number }> {
    const all = await this.getAllConversionCache();
    return {
      count: all.length,
      totalBytes: all.reduce((sum, r) => sum + (r.blobStored ? r.outputSize : 0), 0)
    };
  }
}

export const indexedDBManager = new IndexedDBManager();

