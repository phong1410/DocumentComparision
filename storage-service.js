/**
 * Storage Service - IndexedDB for comparison history
 */

const StorageService = {
    DB_NAME: 'PDFCompareDB',
    DB_VERSION: 1,
    STORE_NAME: 'comparisons',
    db: null,

    /**
     * Initialize IndexedDB
     */
    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(this.STORE_NAME)) {
                    const store = db.createObjectStore(this.STORE_NAME, { 
                        keyPath: 'id', 
                        autoIncrement: true 
                    });
                    store.createIndex('date', 'date', { unique: false });
                }
            };
        });
    },

    /**
     * Save comparison result
     */
    async saveComparison(data) {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.STORE_NAME], 'readwrite');
            const store = transaction.objectStore(this.STORE_NAME);
            
            const record = {
                ...data,
                date: new Date().toISOString()
            };
            
            const request = store.add(record);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    },

    /**
     * Get all comparisons
     */
    async getAllComparisons() {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.STORE_NAME], 'readonly');
            const store = transaction.objectStore(this.STORE_NAME);
            const index = store.index('date');
            
            const request = index.getAll();
            request.onsuccess = () => {
                // Return in reverse order (newest first)
                resolve(request.result.reverse());
            };
            request.onerror = () => reject(request.error);
        });
    },

    /**
     * Get single comparison by ID
     */
    async getComparison(id) {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.STORE_NAME], 'readonly');
            const store = transaction.objectStore(this.STORE_NAME);
            
            const request = store.get(id);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    },

    /**
     * Delete comparison by ID
     */
    async deleteComparison(id) {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.STORE_NAME], 'readwrite');
            const store = transaction.objectStore(this.STORE_NAME);
            
            const request = store.delete(id);
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    },

    /**
     * Clear all history
     */
    async clearAll() {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.STORE_NAME], 'readwrite');
            const store = transaction.objectStore(this.STORE_NAME);
            
            const request = store.clear();
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    },

    /**
     * Save API key to localStorage
     */
    saveApiKey(apiKey) {
        localStorage.setItem('gemini_api_key', apiKey);
    },

    /**
     * Get API key from localStorage
     */
    getApiKey() {
        return localStorage.getItem('gemini_api_key');
    },

    /**
     * Remove API key
     */
    removeApiKey() {
        localStorage.removeItem('gemini_api_key');
    }
};

// Initialize on load
StorageService.init().catch(console.error);
