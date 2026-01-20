/**
 * Camera Handler - Handle camera stream with advanced controls
 * Supports: Flash/Torch, Zoom, Focus, Switch Camera
 */

const CameraHandler = {
    stream: null,
    videoElement: null,
    canvasElement: null,
    overlayCtx: null,
    isActive: false,
    facingMode: 'environment',
    originalDocument: null,
    overlayEnabled: false, // Disabled by default for privacy - only sends data when user clicks compare
    analysisInterval: null,
    lastAnalysisTime: 0,
    ANALYSIS_COOLDOWN: 3000,

    // Advanced camera state
    torchEnabled: false,
    currentZoom: 1,
    minZoom: 1,
    maxZoom: 1,
    capabilities: null,
    track: null,

    /**
     * Initialize camera handler
     */
    init(videoElement, canvasElement) {
        this.videoElement = videoElement;
        this.canvasElement = canvasElement;
        this.overlayCtx = canvasElement.getContext('2d');
    },

    /**
     * Start camera stream with advanced constraints
     */
    async start() {
        try {
            this.stop();

            const constraints = {
                video: {
                    facingMode: this.facingMode,
                    width: { ideal: 1920 },
                    height: { ideal: 1080 }
                },
                audio: false
            };

            this.stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.videoElement.srcObject = this.stream;
            this.isActive = true;

            // Get video track for advanced controls
            this.track = this.stream.getVideoTracks()[0];

            // Get camera capabilities
            await this.getCapabilities();

            // Wait for video to be ready
            await new Promise(resolve => {
                this.videoElement.onloadedmetadata = () => {
                    this.resizeCanvas();
                    resolve();
                };
            });

            // Start overlay rendering if document is set
            if (this.originalDocument && this.overlayEnabled) {
                this.startOverlayAnalysis();
            }

            return true;
        } catch (error) {
            console.error('Camera start error:', error);
            throw error;
        }
    },

    /**
     * Get camera capabilities (torch, zoom, focus)
     */
    async getCapabilities() {
        if (!this.track) return;

        try {
            this.capabilities = this.track.getCapabilities();
            console.log('Camera capabilities:', this.capabilities);

            // Set zoom range
            if (this.capabilities.zoom) {
                this.minZoom = this.capabilities.zoom.min || 1;
                this.maxZoom = this.capabilities.zoom.max || 1;
                this.currentZoom = 1;
            }

            return this.capabilities;
        } catch (error) {
            console.log('Could not get capabilities:', error);
            this.capabilities = null;
        }
    },

    /**
     * Check if torch/flash is supported
     */
    hasTorch() {
        return this.capabilities?.torch === true;
    },

    /**
     * Check if zoom is supported
     */
    hasZoom() {
        return this.capabilities?.zoom && this.maxZoom > 1;
    },

    /**
     * Toggle torch/flash
     */
    async toggleTorch() {
        if (!this.track || !this.hasTorch()) {
            console.log('Torch not supported');
            return false;
        }

        try {
            this.torchEnabled = !this.torchEnabled;
            await this.track.applyConstraints({
                advanced: [{ torch: this.torchEnabled }]
            });
            return this.torchEnabled;
        } catch (error) {
            console.error('Toggle torch error:', error);
            this.torchEnabled = false;
            return false;
        }
    },

    /**
     * Set torch state
     */
    async setTorch(enabled) {
        if (!this.track || !this.hasTorch()) return false;

        try {
            this.torchEnabled = enabled;
            await this.track.applyConstraints({
                advanced: [{ torch: enabled }]
            });
            return true;
        } catch (error) {
            console.error('Set torch error:', error);
            return false;
        }
    },

    /**
     * Set zoom level (1.0 to maxZoom)
     */
    async setZoom(level) {
        if (!this.track || !this.hasZoom()) {
            console.log('Zoom not supported');
            return false;
        }

        try {
            // Clamp zoom level
            const zoom = Math.max(this.minZoom, Math.min(this.maxZoom, level));
            this.currentZoom = zoom;

            await this.track.applyConstraints({
                advanced: [{ zoom: zoom }]
            });
            return true;
        } catch (error) {
            console.error('Set zoom error:', error);
            return false;
        }
    },

    /**
     * Zoom in by step
     */
    async zoomIn(step = 0.5) {
        return this.setZoom(this.currentZoom + step);
    },

    /**
     * Zoom out by step
     */
    async zoomOut(step = 0.5) {
        return this.setZoom(this.currentZoom - step);
    },

    /**
     * Get current zoom info
     */
    getZoomInfo() {
        return {
            current: this.currentZoom,
            min: this.minZoom,
            max: this.maxZoom,
            supported: this.hasZoom()
        };
    },

    /**
     * Set focus mode (if supported)
     */
    async setFocusMode(mode) {
        if (!this.track) return false;

        try {
            const capabilities = this.track.getCapabilities();
            if (capabilities.focusMode && capabilities.focusMode.includes(mode)) {
                await this.track.applyConstraints({
                    advanced: [{ focusMode: mode }]
                });
                return true;
            }
        } catch (error) {
            console.error('Set focus mode error:', error);
        }
        return false;
    },

    /**
     * Stop camera stream
     */
    stop() {
        // Turn off torch before stopping
        if (this.torchEnabled && this.track) {
            this.track.applyConstraints({
                advanced: [{ torch: false }]
            }).catch(() => { });
        }

        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
        }

        this.track = null;
        this.isActive = false;
        this.torchEnabled = false;
        this.currentZoom = 1;
        this.stopOverlayAnalysis();
        this.clearOverlay();
    },

    /**
     * Switch between front and back camera
     */
    async switchCamera() {
        this.facingMode = this.facingMode === 'environment' ? 'user' : 'environment';
        if (this.isActive) {
            await this.start();
        }
    },

    /**
     * Set original document for comparison
     */
    setOriginalDocument(base64, mimeType) {
        this.originalDocument = { base64, mimeType };
    },

    /**
     * Resize canvas to match video
     */
    resizeCanvas() {
        if (this.videoElement && this.canvasElement) {
            this.canvasElement.width = this.videoElement.videoWidth || this.videoElement.clientWidth;
            this.canvasElement.height = this.videoElement.videoHeight || this.videoElement.clientHeight;
        }
    },

    /**
     * Capture current frame
     */
    captureFrame() {
        if (!this.isActive || !this.videoElement) return null;

        const canvas = document.createElement('canvas');
        canvas.width = this.videoElement.videoWidth;
        canvas.height = this.videoElement.videoHeight;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(this.videoElement, 0, 0);

        return {
            dataUrl: canvas.toDataURL('image/jpeg', 0.9),
            base64: canvas.toDataURL('image/jpeg', 0.9).split(',')[1],
            blob: null
        };
    },

    /**
     * Capture frame as blob
     */
    async captureFrameAsBlob() {
        if (!this.isActive || !this.videoElement) return null;

        const canvas = document.createElement('canvas');
        canvas.width = this.videoElement.videoWidth;
        canvas.height = this.videoElement.videoHeight;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(this.videoElement, 0, 0);

        return new Promise(resolve => {
            canvas.toBlob(blob => {
                resolve(blob);
            }, 'image/jpeg', 0.9);
        });
    },

    /**
     * Start real-time overlay analysis
     */
    startOverlayAnalysis() {
        if (this.analysisInterval) return;

        const render = () => {
            if (!this.isActive || !this.overlayEnabled) return;

            const now = Date.now();
            if (now - this.lastAnalysisTime > this.ANALYSIS_COOLDOWN) {
                this.runAnalysis();
                this.lastAnalysisTime = now;
            }

            requestAnimationFrame(render);
        };

        render();
    },

    /**
     * Stop overlay analysis
     */
    stopOverlayAnalysis() {
        if (this.analysisInterval) {
            clearInterval(this.analysisInterval);
            this.analysisInterval = null;
        }
    },

    /**
     * Run AI analysis on current frame
     */
    async runAnalysis() {
        if (!this.originalDocument || !this.isActive) return;

        const apiKey = StorageService.getApiKey();
        if (!apiKey) return;

        try {
            const frame = this.captureFrame();
            if (!frame) return;

            const result = await GeminiService.analyzeFrame(
                this.originalDocument.base64,
                this.originalDocument.mimeType,
                frame.base64,
                apiKey
            );

            if (result && result.regions) {
                this.drawOverlay(result.regions, result.overall_match);
            }
        } catch (error) {
            console.error('Analysis error:', error);
        }
    },

    /**
     * Draw overlay on canvas
     */
    drawOverlay(regions, overallMatch) {
        if (!this.overlayCtx || !this.canvasElement) return;

        const ctx = this.overlayCtx;
        const width = this.canvasElement.width;
        const height = this.canvasElement.height;

        ctx.clearRect(0, 0, width, height);

        regions.forEach(region => {
            const x = (region.x / 100) * width;
            const y = (region.y / 100) * height;
            const w = (region.width / 100) * width;
            const h = (region.height / 100) * height;

            if (region.type === 'match') {
                ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
                ctx.strokeStyle = 'rgba(16, 185, 129, 0.8)';
            } else {
                ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
                ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
            }

            ctx.lineWidth = 2;
            ctx.fillRect(x, y, w, h);
            ctx.strokeRect(x, y, w, h);
        });

        if (typeof overallMatch === 'number') {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(10, 10, 100, 30);

            ctx.fillStyle = overallMatch >= 80 ? '#10b981' : overallMatch >= 50 ? '#f59e0b' : '#ef4444';
            ctx.font = 'bold 16px Inter, sans-serif';
            ctx.fillText(`${overallMatch}% match`, 20, 30);
        }
    },

    /**
     * Clear overlay
     */
    clearOverlay() {
        if (this.overlayCtx && this.canvasElement) {
            this.overlayCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);
        }
    },

    /**
     * Toggle overlay visibility
     */
    toggleOverlay() {
        this.overlayEnabled = !this.overlayEnabled;
        if (!this.overlayEnabled) {
            this.clearOverlay();
        }
        return this.overlayEnabled;
    },

    /**
     * Check if camera is available
     */
    async isAvailable() {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            return devices.some(device => device.kind === 'videoinput');
        } catch {
            return false;
        }
    },

    /**
     * Get all available camera controls info
     */
    getControlsInfo() {
        return {
            torch: {
                supported: this.hasTorch(),
                enabled: this.torchEnabled
            },
            zoom: this.getZoomInfo(),
            facingMode: this.facingMode
        };
    }
};
