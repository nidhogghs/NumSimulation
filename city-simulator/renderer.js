/**
 * renderer.js - 地图与建筑渲染
 */

class CityRenderer {
    constructor(simulator, canvas) {
        this.simulator = simulator;
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.gridSize = CONFIG.MAP.GRID_SIZE;
        this.hoverCell = null;
        this.selectedBuildingId = null;

        // 地图平移偏移量
        this.panX = 0;
        this.panY = 0;
        this.isPanning = false;
        this.panStartX = 0;
        this.panStartY = 0;

        // 建造预览状态
        this.buildPreview = null;  // { col, row, w, h, canBuild }

        this.decorations = Array.from({ length: 24 }, (_, i) => ({
            x: ((i * 97) % CONFIG.MAP.COLS) * CONFIG.MAP.GRID_SIZE + 12,
            y: ((i * 53) % CONFIG.MAP.ROWS) * CONFIG.MAP.GRID_SIZE + 12,
            r: 18 + (i % 5) * 10,
        }));
        this.resize();
    }


    resize() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth;
        this.canvas.height = container.clientHeight;
        this.gridSize = Math.max(
            24,
            Math.floor(
                Math.min(
                    container.clientWidth / CONFIG.MAP.COLS,
                    container.clientHeight / CONFIG.MAP.ROWS
                )
            )
        );
    }

    /** 开始拖拽 */
    startPan(screenX, screenY) {
        this.isPanning = true;
        this.panStartX = screenX - this.panX;
        this.panStartY = screenY - this.panY;
    }

    /** 拖拽中 */
    movePan(screenX, screenY) {
        if (!this.isPanning) return false;
        this.panX = screenX - this.panStartX;
        this.panY = screenY - this.panStartY;
        return true;
    }

    /** 结束拖拽 */
    endPan() {
        this.isPanning = false;
    }

    /** 屏幕坐标转换为网格坐标（考虑平移偏移） */
    screenToGrid(x, y) {
        const col = Math.floor((x - this.panX) / this.gridSize);
        const row = Math.floor((y - this.panY) / this.gridSize);
        if (col < 0 || row < 0 || col >= CONFIG.MAP.COLS || row >= CONFIG.MAP.ROWS) return null;
        return { col, row };
    }

    setHoverCell(cell) {
        this.hoverCell = cell;
    }

    setSelectedBuilding(id) {
        this.selectedBuildingId = id;
    }

    /** 设置建造预览信息 */
    setBuildPreview(preview) {
        this.buildPreview = preview;
    }

    render() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        ctx.save();
        ctx.translate(this.panX, this.panY);

        this.drawBackground();
        this.drawGrid();
        this.drawBuildings();
        this.drawBuildPreview();
        this.drawHoverHighlight();
        this.drawSelectedHighlight();

        ctx.restore();
    }

    drawBackground() {
        const ctx = this.ctx;
        const width = CONFIG.MAP.COLS * this.gridSize;
        const height = CONFIG.MAP.ROWS * this.gridSize;

        const gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, '#12263a');
        gradient.addColorStop(1, '#0d1b2a');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = 'rgba(60, 179, 113, 0.08)';
        for (const dot of this.decorations) {
            ctx.beginPath();
            ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
            ctx.fill();
        }

    }

    drawGrid() {
        const ctx = this.ctx;
        const width = CONFIG.MAP.COLS * this.gridSize;
        const height = CONFIG.MAP.ROWS * this.gridSize;

        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 1;

        for (let c = 0; c <= CONFIG.MAP.COLS; c++) {
            const x = c * this.gridSize;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
        }
        for (let r = 0; r <= CONFIG.MAP.ROWS; r++) {
            const y = r * this.gridSize;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }
    }

    drawBuildings() {
        const ctx = this.ctx;
        for (const building of this.simulator.buildings) {
            const x = building.col * this.gridSize;
            const y = building.row * this.gridSize;
            const w = building.width * this.gridSize;
            const h = building.height * this.gridSize;

            ctx.save();

            const gradient = ctx.createLinearGradient(x, y, x, y + h);
            gradient.addColorStop(0, this.lightenColor(building.color, 20));
            gradient.addColorStop(1, building.color);
            ctx.fillStyle = gradient;
            ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

            ctx.strokeStyle = 'rgba(255,255,255,0.25)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);

            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.fillRect(x + 6, y + 6, w - 12, 20);

            ctx.fillStyle = '#fff';
            ctx.font = '20px Segoe UI Emoji, Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(building.icon, x + w / 2, y + h / 2 - 4);

            ctx.font = '11px Microsoft YaHei';
            ctx.fillStyle = '#fff';
            ctx.fillText(`${'★'.repeat(building.star)}`, x + w / 2, y + h - 12);

            if (building.type === 'residential' || building.type === 'residentialHD') {
                const ratio = building.maxFamilies > 0 ? building.occupants.length / building.maxFamilies : 0;
                this.drawMiniBar(x + 6, y + 6, w - 12, 6, ratio, '#2ecc71');
            } else if (building.type === 'commercial') {
                const ratio = building.maxSlots > 0 ? this.simulator.shops.filter(s => s.buildingId === building.id).length / building.maxSlots : 0;
                this.drawMiniBar(x + 6, y + 6, w - 12, 6, ratio, '#3498db');
            } else if (building.type === 'office') {
                const ratio = building.maxJobs > 0 ? (building.workers || 0) / building.maxJobs : 0;
                this.drawMiniBar(x + 6, y + 6, w - 12, 6, ratio, '#f1c40f');
            } else if (building.coverage) {
                // 公共服务建筑：按人口覆盖率显示
                const pop = this.simulator.totalPopulation;
                const ratio = building.coverage > 0 ? Math.min(1, pop / building.coverage) : 0;
                this.drawMiniBar(x + 6, y + 6, w - 12, 6, ratio, '#e74c3c');
            }

            ctx.restore();
        }
    }

    drawMiniBar(x, y, w, h, ratio, color) {
        const ctx = this.ctx;
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
    }

    drawHoverHighlight() {
        if (!this.hoverCell) return;
        const { col, row } = this.hoverCell;
        const ctx = this.ctx;
        ctx.save();
        ctx.strokeStyle = 'rgba(233, 69, 96, 0.9)';
        ctx.lineWidth = 2;
        ctx.strokeRect(col * this.gridSize + 1, row * this.gridSize + 1, this.gridSize - 2, this.gridSize - 2);
        ctx.restore();
    }

    drawBuildPreview() {
        if (!this.buildPreview) return;
        const { col, row, w, h, canBuild } = this.buildPreview;
        const ctx = this.ctx;
        const x = col * this.gridSize;
        const y = row * this.gridSize;
        const pw = w * this.gridSize;
        const ph = h * this.gridSize;

        ctx.save();
        // 半透明填充：绿色=可建，红色=不可建
        ctx.fillStyle = canBuild ? 'rgba(46, 204, 113, 0.30)' : 'rgba(231, 76, 60, 0.30)';
        ctx.fillRect(x + 1, y + 1, pw - 2, ph - 2);

        // 边框
        ctx.strokeStyle = canBuild ? 'rgba(46, 204, 113, 0.8)' : 'rgba(231, 76, 60, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(x + 1, y + 1, pw - 2, ph - 2);
        ctx.restore();
    }

    drawSelectedHighlight() {
        if (!this.selectedBuildingId) return;
        const building = this.simulator.buildings.find(b => b.id === this.selectedBuildingId);
        if (!building) return;
        const ctx = this.ctx;
        const x = building.col * this.gridSize;
        const y = building.row * this.gridSize;
        const w = building.width * this.gridSize;
        const h = building.height * this.gridSize;
        ctx.save();
        ctx.strokeStyle = '#f5a623';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        ctx.restore();
    }

    lightenColor(hex, amount) {
        const clean = hex.replace('#', '');
        const num = parseInt(clean, 16);
        let r = (num >> 16) + amount;
        let g = ((num >> 8) & 0x00FF) + amount;
        let b = (num & 0x0000FF) + amount;
        r = Math.max(0, Math.min(255, r));
        g = Math.max(0, Math.min(255, g));
        b = Math.max(0, Math.min(255, b));
        return `rgb(${r}, ${g}, ${b})`;
    }
}
