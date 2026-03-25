/**
 * main.js - 启动入口
 */

window.addEventListener('DOMContentLoaded', () => {
    const simulator = new CitySimulator();
    const canvas = document.getElementById('game-map');
    const renderer = new CityRenderer(simulator, canvas);
    const ui = new CityUI(simulator, renderer);

    window.__citySimulator = simulator;
    window.__cityRenderer = renderer;
    window.__cityUI = ui;

    function handleResize() {
        renderer.resize();
        renderer.render();
    }

    window.addEventListener('resize', handleResize);

    // ---- 拖拽平移状态 ----
    let dragMoved = false;   // 本次mousedown到mouseup之间是否产生了真正的移动

    // ---- 拖拽连续建设状态 ----
    let isDragBuilding = false;    // 是否正在拖拽建造中
    let isDragDemolish = false;    // 是否正在拖拽拆除中
    let lastBuildCell = null;      // 上一次建造的格子（避免同一格重复触发）

    /**
     * 获取当前选中建筑工具的配置尺寸
     * 返回 { w, h } 或 null
     */
    function getToolBuildingSize() {
        if (!ui.selectedTool || ui.selectedTool.type === 'demolish') return null;
        const { type, star } = ui.selectedTool;
        const cfg = simulator._getBuildingConfig(type, star);
        if (!cfg) return null;
        return { w: cfg.size[0], h: cfg.size[1] };
    }

    /**
     * 更新建造预览（根据当前鼠标位置和选中工具）
     */
    function updateBuildPreview(cell) {
        if (!cell || !ui.selectedTool || ui.selectedTool.type === 'demolish') {
            renderer.setBuildPreview(null);
            return;
        }
        const size = getToolBuildingSize();
        if (!size) {
            renderer.setBuildPreview(null);
            return;
        }
        const { type, star } = ui.selectedTool;
        const canBuild = simulator.canBuild(cell.col, cell.row, type, star);
        renderer.setBuildPreview({
            col: cell.col,
            row: cell.row,
            w: size.w,
            h: size.h,
            canBuild,
        });
    }

    /**
     * 在指定格子尝试建造（拖拽连续建设核心逻辑）
     * 返回是否成功建造
     */
    function tryBuildAt(cell) {
        if (!cell || !ui.selectedTool || ui.selectedTool.type === 'demolish') return false;

        // 检查是否和上次建造在同一起始格（避免重复触发）
        if (lastBuildCell &&
            lastBuildCell.col === cell.col &&
            lastBuildCell.row === cell.row) {
            return false;
        }

        const { type, star } = ui.selectedTool;
        const built = simulator.build(cell.col, cell.row, type, star);
        if (built) {
            lastBuildCell = { col: cell.col, row: cell.row };
            ui.selectBuilding(built);
            return true;
        }
        return false;
    }

    /**
     * 在指定格子尝试拆除（拖拽连续拆除核心逻辑）
     */
    function tryDemolishAt(cell) {
        if (!cell) return false;
        const building = simulator.getBuildingAt(cell.col, cell.row);
        if (building) {
            // 检查是否和上次拆除的是同一栋（避免重复触发）
            if (lastBuildCell && lastBuildCell.id === building.id) return false;
            simulator.demolish(building.id);
            lastBuildCell = { id: building.id };
            ui.selectBuilding(null);
            return true;
        }
        return false;
    }

    // ---- mousedown ----
    canvas.addEventListener('mousedown', e => {
        if (e.button !== 0) return; // 只处理左键

        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const cell = renderer.screenToGrid(x, y);

        if (ui.selectedTool) {
            if (ui.selectedTool.type === 'demolish') {
                // 拆除模式：开始拖拽拆除
                isDragDemolish = true;
                lastBuildCell = null;
                if (cell) {
                    tryDemolishAt(cell);
                    ui.refreshAll();
                    renderer.render();
                }
            } else {
                // 建造模式：开始拖拽建造
                isDragBuilding = true;
                lastBuildCell = null;
                if (cell) {
                    tryBuildAt(cell);
                    ui.refreshAll();
                    renderer.render();
                }
            }
        } else {
            // 选择模式：拖拽移动地图
            renderer.startPan(x, y);
            canvas.classList.add('grabbing');
            dragMoved = false;
        }
    });

    // ---- mousemove ----
    canvas.addEventListener('mousemove', e => {
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // 如果正在拖拽地图（选择模式）
        if (renderer.isPanning) {
            const moved = renderer.movePan(x, y);
            if (moved) {
                dragMoved = true;
                renderer.render();
            }
            ui.updateTooltip(null, 0, 0);
            renderer.setBuildPreview(null);
            return;
        }

        const cell = renderer.screenToGrid(x, y);

        // 拖拽连续建造中
        if (isDragBuilding && cell) {
            const built = tryBuildAt(cell);
            if (built) {
                ui.refreshAll();
            }
            // 更新建造预览
            updateBuildPreview(cell);
            renderer.render();
            ui.updateTooltip(null, 0, 0); // 建造中不显示tooltip
            return;
        }

        // 拖拽连续拆除中
        if (isDragDemolish && cell) {
            const demolished = tryDemolishAt(cell);
            if (demolished) {
                ui.refreshAll();
                renderer.render();
            }
            ui.updateTooltip(null, 0, 0);
            return;
        }

        // 正常hover
        renderer.setHoverCell(cell);

        // 建造模式下显示建造预览
        if (ui.selectedTool && ui.selectedTool.type !== 'demolish') {
            updateBuildPreview(cell);
        } else {
            renderer.setBuildPreview(null);
        }

        if (cell) {
            const building = simulator.getBuildingAt(cell.col, cell.row);
            ui.updateTooltip(building, x, y);
        } else {
            ui.updateTooltip(null, x, y);
        }

        renderer.render();
    });

    // ---- mouseup ----
    canvas.addEventListener('mouseup', e => {
        if (e.button !== 0) return;

        // 结束拖拽建造/拆除
        if (isDragBuilding || isDragDemolish) {
            isDragBuilding = false;
            isDragDemolish = false;
            lastBuildCell = null;
            return;
        }

        // 结束拖拽地图
        if (renderer.isPanning) {
            renderer.endPan();
            canvas.classList.remove('grabbing');
            // 如果没有真正拖动（只是点击），执行点击操作
            if (!dragMoved) {
                const rect = canvas.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                const cell = renderer.screenToGrid(x, y);
                if (cell) {
                    ui.handleCanvasClick(cell.col, cell.row);
                    ui.refreshAll();
                    renderer.render();
                }
            }
        }
    });

    canvas.addEventListener('mouseleave', () => {
        renderer.endPan();
        canvas.classList.remove('grabbing');
        renderer.setHoverCell(null);
        renderer.setBuildPreview(null);
        ui.updateTooltip(null, 0, 0);
        isDragBuilding = false;
        isDragDemolish = false;
        lastBuildCell = null;
    });

    // 左键点击（仅在有建造/拆除工具且非拖拽时走这里，作为兜底）
    // 注：拖拽建造的 mousedown 已经处理了第一次点击放置
    canvas.addEventListener('click', () => {
        // 拖拽建造已在mousedown中处理，这里不再重复
        // 选择模式下的click由mouseup处理（区分拖拽/点击）
    });

    // ---- 右键快速拆除 ----
    canvas.addEventListener('contextmenu', e => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const cell = renderer.screenToGrid(x, y);
        if (!cell) return;

        const building = simulator.getBuildingAt(cell.col, cell.row);
        if (building) {
            simulator.demolish(building.id);
            ui.selectBuilding(null);
            ui.refreshAll();
            renderer.render();
        }
    });

    // ESC 键退出建造/拆除模式，回到选择模式
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && ui.selectedTool) {
            ui.clearTool();
            renderer.render();
        }
    });

    // 空白地图启动，暂停状态
    simulator.log('🏙️ 空白城市已就绪，选择建筑开始建设吧！', 'info');
    ui.refreshAll();
    renderer.render();

    let lastTime = performance.now();
    function loop(now) {
        const delta = now - lastTime;
        if (delta >= CONFIG.TIME.TICK_INTERVAL) {
            const steps = simulator.speed > 1 ? simulator.speed : 1;
            for (let i = 0; i < steps; i++) simulator.tick();

            // 自然经验: 按真实墙钟10秒结算，不受加速影响
            simulator.tryNaturalExp(now);

            ui.refreshAll();
            renderer.render();
            lastTime = now;
        }
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
});
