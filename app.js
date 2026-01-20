/**
 * PDF Compare AI - Main Application
 */

document.addEventListener('DOMContentLoaded', () => {
    const App = {
        // State
        originalFile: null,
        scanFile: null,
        currentTab: 'upload',

        // DOM Elements
        elements: {},

        /**
         * Initialize application
         */
        init() {
            this.cacheElements();
            this.bindEvents();
            this.loadSettings();
            this.checkApiKey();
            this.registerServiceWorker();
        },

        /**
         * Cache DOM elements
         */
        cacheElements() {
            this.elements = {
                // Tabs
                tabBtns: document.querySelectorAll('.tab-btn'),
                uploadTab: document.getElementById('uploadTab'),
                cameraTab: document.getElementById('cameraTab'),
                resultsTab: document.getElementById('resultsTab'),

                // Upload
                originalZone: document.getElementById('originalZone'),
                scanZone: document.getElementById('scanZone'),
                originalFile: document.getElementById('originalFile'),
                scanFile: document.getElementById('scanFile'),
                compareBtn: document.getElementById('compareBtn'),

                // Camera
                cameraStream: document.getElementById('cameraStream'),
                overlayCanvas: document.getElementById('overlayCanvas'),
                captureBtn: document.getElementById('captureBtn'),
                switchCameraBtn: document.getElementById('switchCameraBtn'),
                toggleOverlayBtn: document.getElementById('toggleOverlayBtn'),
                cameraInfo: document.getElementById('cameraInfo'),
                // Advanced camera controls
                flashBtn: document.getElementById('flashBtn'),
                zoomInBtn: document.getElementById('zoomInBtn'),
                zoomOutBtn: document.getElementById('zoomOutBtn'),
                zoomLevel: document.getElementById('zoomLevel'),
                zoomIndicator: document.getElementById('zoomIndicator'),
                compareNowBtn: document.getElementById('compareNowBtn'),

                // Results
                resultsContainer: document.getElementById('resultsContainer'),

                // Loading
                loadingOverlay: document.getElementById('loadingOverlay'),
                loadingText: document.getElementById('loadingText'),

                // Settings Modal
                settingsBtn: document.getElementById('settingsBtn'),
                settingsModal: document.getElementById('settingsModal'),
                apiKeyInput: document.getElementById('apiKeyInput'),
                toggleApiKey: document.getElementById('toggleApiKey'),
                saveSettings: document.getElementById('saveSettings'),

                // History Modal
                historyBtn: document.getElementById('historyBtn'),
                historyModal: document.getElementById('historyModal'),
                historyList: document.getElementById('historyList')
            };
        },

        /**
         * Bind event listeners
         */
        bindEvents() {
            // Tab navigation
            this.elements.tabBtns.forEach(btn => {
                btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
            });

            // File upload zones
            this.setupUploadZone(this.elements.originalZone, this.elements.originalFile, 'original');
            this.setupUploadZone(this.elements.scanZone, this.elements.scanFile, 'scan');

            // Compare button
            this.elements.compareBtn.addEventListener('click', () => this.startComparison());

            // Camera controls
            this.elements.captureBtn.addEventListener('click', () => this.captureAndCompare());
            this.elements.switchCameraBtn.addEventListener('click', () => CameraHandler.switchCamera());
            this.elements.toggleOverlayBtn.addEventListener('click', () => this.toggleCameraOverlay());

            // Advanced camera controls
            this.elements.flashBtn?.addEventListener('click', () => this.toggleFlash());
            this.elements.zoomInBtn?.addEventListener('click', () => this.zoomIn());
            this.elements.zoomOutBtn?.addEventListener('click', () => this.zoomOut());
            this.elements.compareNowBtn?.addEventListener('click', () => this.captureAndCompare());

            // Settings modal
            this.elements.settingsBtn.addEventListener('click', () => this.showModal('settings'));
            this.elements.toggleApiKey.addEventListener('click', () => this.toggleApiKeyVisibility());
            this.elements.saveSettings.addEventListener('click', () => this.saveSettings());

            // History modal
            this.elements.historyBtn.addEventListener('click', () => this.showHistory());

            // Modal close buttons
            document.querySelectorAll('.close-modal').forEach(btn => {
                btn.addEventListener('click', () => this.closeModals());
            });

            // Modal backdrop close
            document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
                backdrop.addEventListener('click', () => this.closeModals());
            });

            // Window resize for canvas
            window.addEventListener('resize', () => {
                if (CameraHandler.isActive) {
                    CameraHandler.resizeCanvas();
                }
            });
        },

        /**
         * Setup upload zone with drag & drop
         */
        setupUploadZone(zone, input, type) {
            // Click to upload
            zone.addEventListener('click', (e) => {
                if (!e.target.closest('.remove-file')) {
                    input.click();
                }
            });

            // File input change
            input.addEventListener('change', (e) => {
                if (e.target.files.length > 0) {
                    this.handleFileSelect(e.target.files[0], type);
                }
            });

            // Drag & drop
            zone.addEventListener('dragover', (e) => {
                e.preventDefault();
                zone.classList.add('dragover');
            });

            zone.addEventListener('dragleave', () => {
                zone.classList.remove('dragover');
            });

            zone.addEventListener('drop', (e) => {
                e.preventDefault();
                zone.classList.remove('dragover');
                if (e.dataTransfer.files.length > 0) {
                    this.handleFileSelect(e.dataTransfer.files[0], type);
                }
            });

            // Remove file button
            const removeBtn = zone.querySelector('.remove-file');
            removeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.removeFile(type);
            });
        },

        /**
         * Handle file selection
         */
        async handleFileSelect(file, type) {
            const zone = type === 'original' ? this.elements.originalZone : this.elements.scanZone;
            const placeholder = zone.querySelector('.upload-placeholder');
            const preview = zone.querySelector('.file-preview');
            const fileName = preview.querySelector('.file-name');

            // Validate file type
            const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'];
            if (!validTypes.includes(file.type)) {
                alert('Vui lòng chọn file PDF hoặc hình ảnh (JPG, PNG)');
                return;
            }

            // Validate file size (max 50MB)
            if (file.size > 50 * 1024 * 1024) {
                alert('File quá lớn. Kích thước tối đa là 50MB');
                return;
            }

            // Store file
            if (type === 'original') {
                this.originalFile = file;
                // Also set for camera comparison
                const base64 = await GeminiService.fileToBase64(file);
                CameraHandler.setOriginalDocument(base64, file.type);
            } else {
                this.scanFile = file;
            }

            // Update UI
            placeholder.hidden = true;
            preview.hidden = false;
            fileName.textContent = file.name;
            zone.classList.add('has-file');

            // Update compare button
            this.updateCompareButton();

            // Update camera info
            if (type === 'original') {
                this.elements.cameraInfo.innerHTML = '<p>✅ File gốc đã được tải. Bạn có thể quét camera để so sánh.</p>';
            }
        },

        /**
         * Remove selected file
         */
        removeFile(type) {
            const zone = type === 'original' ? this.elements.originalZone : this.elements.scanZone;
            const input = type === 'original' ? this.elements.originalFile : this.elements.scanFile;
            const placeholder = zone.querySelector('.upload-placeholder');
            const preview = zone.querySelector('.file-preview');

            if (type === 'original') {
                this.originalFile = null;
                CameraHandler.setOriginalDocument(null, null);
                this.elements.cameraInfo.innerHTML = '<p>📄 Vui lòng upload file gốc trước khi sử dụng camera</p>';
            } else {
                this.scanFile = null;
            }

            input.value = '';
            placeholder.hidden = false;
            preview.hidden = true;
            zone.classList.remove('has-file');

            this.updateCompareButton();
        },

        /**
         * Update compare button state
         */
        updateCompareButton() {
            this.elements.compareBtn.disabled = !(this.originalFile && this.scanFile);
        },

        /**
         * Switch tabs
         */
        async switchTab(tab) {
            // Update tab buttons
            this.elements.tabBtns.forEach(btn => {
                btn.classList.toggle('active', btn.dataset.tab === tab);
            });

            // Update tab content
            document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.remove('active');
            });
            document.getElementById(`${tab}Tab`).classList.add('active');

            this.currentTab = tab;

            // Handle camera
            if (tab === 'camera') {
                await this.startCamera();
            } else {
                CameraHandler.stop();
            }
        },

        /**
         * Start camera
         */
        async startCamera() {
            try {
                CameraHandler.init(this.elements.cameraStream, this.elements.overlayCanvas);
                await CameraHandler.start();
            } catch (error) {
                console.error('Camera error:', error);
                this.elements.cameraInfo.innerHTML = `
                    <p>❌ Không thể truy cập camera</p>
                    <p style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.5rem;">
                        ${error.message || 'Vui lòng kiểm tra quyền truy cập camera'}
                    </p>
                `;
            }
        },

        /**
         * Toggle camera overlay
         */
        toggleCameraOverlay() {
            const enabled = CameraHandler.toggleOverlay();
            this.elements.toggleOverlayBtn.style.background = enabled ? 'var(--primary)' : 'var(--bg-tertiary)';
        },

        /**
         * Toggle flash/torch
         */
        async toggleFlash() {
            if (!CameraHandler.hasTorch()) {
                alert('Đèn flash không khả dụng trên thiết bị này');
                return;
            }

            const enabled = await CameraHandler.toggleTorch();
            this.elements.flashBtn.classList.toggle('flash-on', enabled);
        },

        /**
         * Zoom in camera
         */
        async zoomIn() {
            if (!CameraHandler.hasZoom()) {
                return;
            }
            await CameraHandler.zoomIn(0.5);
            this.updateZoomDisplay();
        },

        /**
         * Zoom out camera
         */
        async zoomOut() {
            if (!CameraHandler.hasZoom()) {
                return;
            }
            await CameraHandler.zoomOut(0.5);
            this.updateZoomDisplay();
        },

        /**
         * Update zoom level display
         */
        updateZoomDisplay() {
            const zoomInfo = CameraHandler.getZoomInfo();
            if (this.elements.zoomLevel) {
                this.elements.zoomLevel.textContent = zoomInfo.current.toFixed(1) + 'x';
            }
            if (this.elements.zoomIndicator && zoomInfo.current > 1) {
                this.elements.zoomIndicator.textContent = zoomInfo.current.toFixed(1) + 'x';
                this.elements.zoomIndicator.hidden = false;
            } else if (this.elements.zoomIndicator) {
                this.elements.zoomIndicator.hidden = true;
            }
        },

        /**
         * Capture camera frame and compare
         */
        async captureAndCompare() {
            if (!this.originalFile) {
                alert('Vui lòng upload file gốc trước');
                return;
            }

            if (!this.checkApiKey()) return;

            try {
                this.showLoading('Đang chụp và phân tích...');

                // Capture frame
                const frame = CameraHandler.captureFrame();
                if (!frame) {
                    throw new Error('Không thể chụp hình');
                }

                // Create a blob from the frame
                const blob = await CameraHandler.captureFrameAsBlob();
                this.scanFile = new File([blob], 'camera-capture.jpg', { type: 'image/jpeg' });

                // Run comparison
                await this.runComparison();

                // Switch to results tab
                this.switchTab('results');
            } catch (error) {
                console.error('Capture error:', error);
                alert('Lỗi: ' + error.message);
            } finally {
                this.hideLoading();
            }
        },

        /**
         * Start comparison from upload
         */
        async startComparison() {
            if (!this.originalFile || !this.scanFile) {
                alert('Vui lòng upload cả 2 file');
                return;
            }

            if (!this.checkApiKey()) return;

            try {
                this.showLoading('Đang phân tích với Gemini AI...');
                await this.runComparison();
                this.switchTab('results');
            } catch (error) {
                console.error('Comparison error:', error);
                alert('Lỗi so sánh: ' + error.message);
            } finally {
                this.hideLoading();
            }
        },

        /**
         * Run the actual comparison
         */
        async runComparison() {
            const apiKey = StorageService.getApiKey();

            // Convert files to base64
            const originalBase64 = await GeminiService.fileToBase64(this.originalFile);
            const scanBase64 = await GeminiService.fileToBase64(this.scanFile);

            // Call Gemini API
            const result = await GeminiService.compareDocuments(
                originalBase64,
                GeminiService.getMimeType(this.originalFile),
                scanBase64,
                GeminiService.getMimeType(this.scanFile),
                apiKey
            );

            // Save to history
            const historyData = {
                originalName: this.originalFile.name,
                scanName: this.scanFile.name,
                result: result
            };
            await StorageService.saveComparison(historyData);

            // Display results
            this.displayResults(result, this.originalFile.name, this.scanFile.name);
        },

        /**
         * Display comparison results with visual highlighting
         */
        displayResults(result, originalName, scanName) {
            const container = this.elements.resultsContainer;

            const matchesHtml = (result.matches || [])
                .map(m => `<li>${this.escapeHtml(m)}</li>`)
                .join('') || '<li>Không tìm thấy nội dung giống nhau</li>';

            const differencesHtml = (result.differences || [])
                .map(d => `<li>${this.escapeHtml(d)}</li>`)
                .join('') || '<li>Không phát hiện sự khác biệt</li>';

            const warningsHtml = (result.warnings || []).length > 0
                ? `<div class="result-warnings">
                    <p>⚠️ ${result.warnings.map(w => this.escapeHtml(w)).join(', ')}</p>
                   </div>`
                : '';

            // Visual regions info
            const hasVisualRegions = result.visual_regions && result.visual_regions.length > 0;
            const regionsHtml = hasVisualRegions
                ? `<div class="visual-comparison-section">
                    <h3>🔍 Bản đồ khác biệt</h3>
                    <div class="visual-comparison-container">
                        <div class="comparison-image-wrapper" id="scanImageWrapper">
                            <img id="scanPreviewImg" class="comparison-image" alt="Scan Preview">
                            <canvas id="highlightCanvas" class="highlight-overlay"></canvas>
                        </div>
                        <div class="region-legend">
                            <div class="legend-item"><span class="legend-box match"></span> Giống nhau</div>
                            <div class="legend-item"><span class="legend-box diff"></span> Khác nhau</div>
                        </div>
                    </div>
                   </div>`
                : '';

            container.innerHTML = `
                <div class="result-card">
                    <div class="result-header">
                        <div class="result-score">
                            <span class="score-value">${result.similarity_score || 0}%</span>
                            <span class="score-label">Độ tương đồng</span>
                        </div>
                        <div class="result-meta">
                            <p class="date">${new Date().toLocaleString('vi-VN')}</p>
                            <p class="files">${this.escapeHtml(originalName)} ↔ ${this.escapeHtml(scanName)}</p>
                        </div>
                    </div>
                    <div class="result-body">
                        ${result.summary ? `<p class="result-summary">${this.escapeHtml(result.summary)}</p>` : ''}
                        
                        ${regionsHtml}
                        
                        <div class="result-section matches">
                            <h3>✓ Nội dung giống nhau</h3>
                            <ul>${matchesHtml}</ul>
                        </div>
                        
                        <div class="result-section differences">
                            <h3>✗ Nội dung khác nhau</h3>
                            <ul>${differencesHtml}</ul>
                        </div>
                        
                        ${warningsHtml}
                    </div>
                </div>
            `;

            // Draw visual regions if available
            if (hasVisualRegions && this.scanFile) {
                this.drawVisualComparison(result.visual_regions);
            }
        },

        /**
         * Draw visual comparison with highlighted regions
         */
        async drawVisualComparison(regions) {
            const img = document.getElementById('scanPreviewImg');
            const canvas = document.getElementById('highlightCanvas');

            if (!img || !canvas || !this.scanFile) return;

            // Load scan image
            const reader = new FileReader();
            reader.onload = (e) => {
                img.onload = () => {
                    // Set canvas size to match image
                    canvas.width = img.naturalWidth;
                    canvas.height = img.naturalHeight;

                    const ctx = canvas.getContext('2d');
                    ctx.clearRect(0, 0, canvas.width, canvas.height);

                    // Draw each region
                    regions.forEach(region => {
                        const x = (region.x / 100) * canvas.width;
                        const y = (region.y / 100) * canvas.height;
                        const width = (region.width / 100) * canvas.width;
                        const height = (region.height / 100) * canvas.height;

                        if (region.type === 'match') {
                            ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
                            ctx.strokeStyle = 'rgba(16, 185, 129, 0.8)';
                        } else {
                            ctx.fillStyle = 'rgba(239, 68, 68, 0.3)';
                            ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
                        }

                        ctx.lineWidth = 3;
                        ctx.fillRect(x, y, width, height);
                        ctx.strokeRect(x, y, width, height);

                        // Draw label for diff regions
                        if (region.type === 'diff' && region.description) {
                            ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
                            ctx.fillRect(x, y - 20, Math.min(width, 150), 20);
                            ctx.fillStyle = 'white';
                            ctx.font = 'bold 12px Inter, sans-serif';
                            ctx.fillText(region.description.substring(0, 20), x + 4, y - 6);
                        }
                    });
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(this.scanFile);
        },


        /**
         * Show history modal
         */
        async showHistory() {
            try {
                const comparisons = await StorageService.getAllComparisons();

                if (comparisons.length === 0) {
                    this.elements.historyList.innerHTML = `
                        <div class="empty-history">
                            <p>Chưa có lịch sử so sánh</p>
                        </div>
                    `;
                } else {
                    this.elements.historyList.innerHTML = comparisons.map(item => `
                        <div class="history-item" data-id="${item.id}">
                            <div class="history-item-info">
                                <span class="history-item-date">${new Date(item.date).toLocaleString('vi-VN')}</span>
                                <span class="history-item-files">${this.escapeHtml(item.originalName)} ↔ ${this.escapeHtml(item.scanName)}</span>
                            </div>
                            <span class="history-item-score">${item.result?.similarity_score || 0}%</span>
                            <button class="history-item-delete" data-id="${item.id}">🗑</button>
                        </div>
                    `).join('');

                    // Bind click events
                    this.elements.historyList.querySelectorAll('.history-item').forEach(item => {
                        item.addEventListener('click', async (e) => {
                            if (e.target.closest('.history-item-delete')) {
                                e.stopPropagation();
                                const id = parseInt(e.target.dataset.id);
                                await StorageService.deleteComparison(id);
                                this.showHistory(); // Refresh
                            } else {
                                const id = parseInt(item.dataset.id);
                                const data = await StorageService.getComparison(id);
                                if (data) {
                                    this.displayResults(data.result, data.originalName, data.scanName);
                                    this.closeModals();
                                    this.switchTab('results');
                                }
                            }
                        });
                    });
                }

                this.showModal('history');
            } catch (error) {
                console.error('History error:', error);
            }
        },

        /**
         * Show modal
         */
        showModal(type) {
            const modal = type === 'settings'
                ? this.elements.settingsModal
                : this.elements.historyModal;
            modal.hidden = false;
        },

        /**
         * Close all modals
         */
        closeModals() {
            this.elements.settingsModal.hidden = true;
            this.elements.historyModal.hidden = true;
        },

        /**
         * Toggle API key visibility
         */
        toggleApiKeyVisibility() {
            const input = this.elements.apiKeyInput;
            input.type = input.type === 'password' ? 'text' : 'password';
            this.elements.toggleApiKey.textContent = input.type === 'password' ? '👁' : '🔒';
        },

        /**
         * Load settings
         */
        loadSettings() {
            const apiKey = StorageService.getApiKey();
            if (apiKey) {
                this.elements.apiKeyInput.value = apiKey;
            }
        },

        /**
         * Save settings
         */
        saveSettings() {
            const apiKey = this.elements.apiKeyInput.value.trim();
            if (apiKey) {
                StorageService.saveApiKey(apiKey);
                alert('Đã lưu API key!');
                this.closeModals();
            } else {
                alert('Vui lòng nhập API key');
            }
        },

        /**
         * Check if API key is set
         */
        checkApiKey() {
            const apiKey = StorageService.getApiKey();
            if (!apiKey) {
                alert('Vui lòng cài đặt Gemini API key trước khi sử dụng');
                this.showModal('settings');
                return false;
            }
            return true;
        },

        /**
         * Show loading overlay
         */
        showLoading(text = 'Đang xử lý...') {
            this.elements.loadingText.textContent = text;
            this.elements.loadingOverlay.hidden = false;
        },

        /**
         * Hide loading overlay
         */
        hideLoading() {
            this.elements.loadingOverlay.hidden = true;
        },

        /**
         * Escape HTML to prevent XSS
         */
        escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        },

        /**
         * Register service worker for PWA
         */
        async registerServiceWorker() {
            if ('serviceWorker' in navigator) {
                try {
                    await navigator.serviceWorker.register('sw.js');
                    console.log('Service Worker registered');
                } catch (error) {
                    console.log('Service Worker registration failed:', error);
                }
            }
        }
    };

    // Initialize app
    App.init();
});
