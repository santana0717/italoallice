const DB_NAME = "financeflow-db";
const DB_VERSION = 1;
const STORES = [
  "accounts",
  "transactions",
  "categories",
  "budgets",
  "goals",
  "settings",
  "attachments",
];

const fallbackKey = "financeflow-fallback";

const generateId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

class Store {
  constructor() {
    this.db = null;
    this.useFallback = false;
  }

  async init() {
    // IndexedDB é preferencial para grandes volumes e anexos.
    if (!window.indexedDB) {
      this.useFallback = true;
      return;
    }

    this.db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onerror = () => {
        this.useFallback = true;
        reject(request.error);
      };
      request.onsuccess = () => resolve(request.result);
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        STORES.forEach((store) => {
          if (!db.objectStoreNames.contains(store)) {
            db.createObjectStore(store, { keyPath: "id" });
          }
        });
      };
    });
  }

  _fallbackLoad() {
    // Fallback em LocalStorage para ambientes sem IndexedDB.
    const raw = localStorage.getItem(fallbackKey);
    return raw ? JSON.parse(raw) : {};
  }

  _fallbackSave(data) {
    localStorage.setItem(fallbackKey, JSON.stringify(data));
  }

  async _withStore(storeName, mode = "readonly") {
    const tx = this.db.transaction(storeName, mode);
    return tx.objectStore(storeName);
  }

  async getAll(storeName) {
    if (this.useFallback) {
      const data = this._fallbackLoad();
      return data[storeName] || [];
    }

    const store = await this._withStore(storeName);
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async put(storeName, item) {
    const record = { ...item };
    if (!record.id) record.id = generateId();

    if (this.useFallback) {
      const data = this._fallbackLoad();
      const list = data[storeName] || [];
      const idx = list.findIndex((entry) => entry.id === record.id);
      if (idx >= 0) list[idx] = record;
      else list.push(record);
      data[storeName] = list;
      this._fallbackSave(data);
      return record;
    }

    const store = await this._withStore(storeName, "readwrite");
    return new Promise((resolve, reject) => {
      const request = store.put(record);
      request.onsuccess = () => resolve(record);
      request.onerror = () => reject(request.error);
    });
  }

  async remove(storeName, id) {
    if (this.useFallback) {
      const data = this._fallbackLoad();
      data[storeName] = (data[storeName] || []).filter((item) => item.id !== id);
      this._fallbackSave(data);
      return;
    }

    const store = await this._withStore(storeName, "readwrite");
    return new Promise((resolve, reject) => {
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getSettings() {
    const settings = await this.getAll("settings");
    return settings[0] || null;
  }

  async saveSettings(settings) {
    return this.put("settings", { ...settings, id: "settings" });
  }

  async saveAttachment(file) {
    const id = generateId();
    const attachment = {
      id,
      name: file.name,
      type: file.type,
      size: file.size,
      createdAt: new Date().toISOString(),
    };

    if (this.useFallback) {
      const data = this._fallbackLoad();
      const list = data.attachments || [];
      const reader = await file.arrayBuffer();
      attachment.data = Array.from(new Uint8Array(reader));
      list.push(attachment);
      data.attachments = list;
      this._fallbackSave(data);
      return attachment;
    }

    const store = await this._withStore("attachments", "readwrite");
    return new Promise((resolve, reject) => {
      const request = store.put({ ...attachment, data: file });
      request.onsuccess = () => resolve(attachment);
      request.onerror = () => reject(request.error);
    });
  }

  async exportAll() {
    const data = {};
    for (const storeName of STORES) {
      data[storeName] = await this.getAll(storeName);
    }
    return data;
  }

  async importAll(data) {
    const keys = Object.keys(data);
    for (const key of keys) {
      if (!STORES.includes(key)) continue;
      const list = data[key] || [];
      for (const item of list) {
        await this.put(key, item);
      }
    }
  }
}

export { Store, generateId };
