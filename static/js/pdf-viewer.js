// PDF Page-by-Page Viewer using PDF.js

class PDFPageViewer {
    constructor(pdfUrl, canvasId) {
        this.pdfUrl = pdfUrl;
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) {
            console.error('Canvas element not found:', canvasId);
            return;
        }
        this.ctx = this.canvas.getContext('2d');
        this.pdfDoc = null;
        this.currentPage = 1;
        this.totalPages = 0;
        this.scale = Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1.5));

        this.init();
    }

    async init() {
        try {
            // Show loading message
            this.showLoading();

            // Wait for PDF.js library to load
            if (typeof window.pdfjsLib === 'undefined') {
                throw new Error('PDF.js library not loaded');
            }

            const pdfjsLib = window.pdfjsLib;
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

            console.log('Loading PDF from:', this.pdfUrl);

            // Load PDF document
            const loadingTask = pdfjsLib.getDocument(this.pdfUrl);
            this.pdfDoc = await loadingTask.promise;
            this.totalPages = this.pdfDoc.numPages;

            console.log('PDF loaded successfully. Total pages:', this.totalPages);

            // Update page info
            this.updatePageInfo();

            // Render first page
            await this.renderPage(this.currentPage);

            // Setup event listeners
            this.setupControls();

            // Enable swipe gestures on mobile
            this.setupSwipeGestures();

        } catch (error) {
            console.error('Error loading PDF:', error);
            this.showError(`PDFの読み込みに失敗しました: ${error.message}`);
        }
    }

    async renderPage(pageNum) {
        try {
            const page = await this.pdfDoc.getPage(pageNum);
            const viewport = page.getViewport({ scale: this.scale });

            // Set canvas dimensions
            this.canvas.width = viewport.width;
            this.canvas.height = viewport.height;

            // Render page
            const renderContext = {
                canvasContext: this.ctx,
                viewport: viewport
            };

            await page.render(renderContext).promise;

            const loadingEl = this.canvas.parentElement.querySelector('.pdf-loading');
            if (loadingEl) {
                loadingEl.remove();
            }

            // Update controls
            this.updateControls();

        } catch (error) {
            console.error('Error rendering page:', error);
        }
    }

    setupControls() {
        const prevBtn = document.getElementById('pdf-prev');
        const nextBtn = document.getElementById('pdf-next');

        if (prevBtn) {
            prevBtn.addEventListener('click', () => this.previousPage());
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => this.nextPage());
        }

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft') this.previousPage();
            if (e.key === 'ArrowRight') this.nextPage();
        });
    }

    setupSwipeGestures() {
        let touchStartX = 0;
        let touchEndX = 0;

        this.canvas.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
        });

        this.canvas.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches[0].screenX;
            this.handleSwipe();
        });

        const handleSwipe = () => {
            const swipeThreshold = 50;
            const diff = touchStartX - touchEndX;

            if (Math.abs(diff) > swipeThreshold) {
                if (diff > 0) {
                    // Swipe left - next page
                    this.nextPage();
                } else {
                    // Swipe right - previous page
                    this.previousPage();
                }
            }
        };

        this.handleSwipe = handleSwipe;
    }

    previousPage() {
        if (this.currentPage > 1) {
            this.currentPage--;
            this.renderPage(this.currentPage);
            this.updatePageInfo();
        }
    }

    nextPage() {
        if (this.currentPage < this.totalPages) {
            this.currentPage++;
            this.renderPage(this.currentPage);
            this.updatePageInfo();
        }
    }

    updatePageInfo() {
        const pageInfo = document.getElementById('pdf-page-info');
        if (pageInfo) {
            pageInfo.textContent = `${this.currentPage} / ${this.totalPages}`;
        }
    }

    updateControls() {
        const prevBtn = document.getElementById('pdf-prev');
        const nextBtn = document.getElementById('pdf-next');

        if (prevBtn) {
            prevBtn.disabled = this.currentPage === 1;
        }

        if (nextBtn) {
            nextBtn.disabled = this.currentPage === this.totalPages;
        }
    }

    showLoading() {
        const container = this.canvas.parentElement;
        container.innerHTML = '<div class="pdf-loading">PDFを読み込んでいます</div><canvas id="pdf-canvas"></canvas>';
        this.canvas = document.getElementById('pdf-canvas');
        this.ctx = this.canvas.getContext('2d');
    }

    showError(message) {
        const container = this.canvas.parentElement;
        container.innerHTML = `<div class="pdf-error" style="padding: 2rem; text-align: center; color: #d32f2f;">${message}</div>`;
    }
}

function loadPdfJsAndInit(pdfUrl) {
    if (window.pdfjsLib) {
        new PDFPageViewer(pdfUrl, 'pdf-canvas');
        return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = () => new PDFPageViewer(pdfUrl, 'pdf-canvas');
    script.onerror = () => {
        const container = document.querySelector('.pdf-canvas-container');
        if (container) {
            container.innerHTML = '<div class="pdf-error" style="padding: 1.5rem; text-align: center; color: #d32f2f;">PDFビューアの読み込みに失敗しました。下のボタンからPDFをダウンロードしてください。</div>';
        }
    };
    document.head.appendChild(script);
}

// Initialize PDF viewer on mobile (when .pdf-page-viewer is visible)
document.addEventListener('DOMContentLoaded', () => {
    const pdfViewerElement = document.querySelector('[data-pdf-url]');
    if (!pdfViewerElement) return;

    let initialized = false;
    const maybeInit = () => {
        if (initialized) return;
        if (window.getComputedStyle(pdfViewerElement).display !== 'none') {
            initialized = true;
            loadPdfJsAndInit(pdfViewerElement.getAttribute('data-pdf-url'));
        }
    };

    maybeInit();
    window.addEventListener('resize', maybeInit);
});
