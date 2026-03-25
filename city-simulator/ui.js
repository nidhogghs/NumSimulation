/**
 * ui.js - UI交互与DOM更新
 */

class CityUI {
    constructor(simulator, renderer) {
        this.simulator = simulator;
        this.renderer = renderer;
        this.selectedTool = null;      // null = 选择模式（鼠标自由查看）
        this.selectedBuilding = null;
        this.tooltip = document.getElementById('hover-tooltip');
        this._cursorMode = 'select';   // 'select' | 'build' | 'demolish'
        this.bindBuildButtons();
        this.bindSpeedButtons();
        this._updateCursorStyle();
    }

    /**
     * 更新鼠标光标样式，反映当前操作模式
     */
    _updateCursorStyle() {
        const canvas = document.getElementById('game-map');
        if (!canvas) return;
        if (this._cursorMode === 'select') {
            canvas.style.cursor = 'grab';       // 可拖拽移动地图
        } else if (this._cursorMode === 'demolish') {
            canvas.style.cursor = 'not-allowed';
        } else {
            canvas.style.cursor = 'crosshair';
        }
        // 更新状态指示器
        this._updateModeIndicator();
    }

    /**
     * 更新地图上方的操作模式提示
     */
    _updateModeIndicator() {
        let indicator = document.getElementById('mode-indicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'mode-indicator';
            const container = document.getElementById('map-container');
            if (container) container.appendChild(indicator);
        }
        if (this._cursorMode === 'select') {
            indicator.textContent = '🖱️ 选择模式 — 拖拽移动地图 | 左键查看建筑 | 右键拆除';
            indicator.className = 'mode-indicator mode-select';
        } else if (this._cursorMode === 'demolish') {
            indicator.textContent = '🔨 拆除模式 — 点击/拖拽连续拆除建筑（再次点击按钮或按ESC退出）';
            indicator.className = 'mode-indicator mode-demolish';
        } else {
            const toolName = this.selectedTool ? `${this.selectedTool.type} ★${this.selectedTool.star}` : '';
            indicator.textContent = `🏗️ 建造模式 — ${toolName}（点击放置 | 拖拽连续建造 | 再次点击按钮或按ESC退出）`;
            indicator.className = 'mode-indicator mode-build';
        }
    }

    /**
     * 退出当前工具，回到自由选择模式
     */
    clearTool() {
        this.selectedTool = null;
        this._cursorMode = 'select';
        document.querySelectorAll('.build-btn').forEach(b => b.classList.remove('active'));
        this._updateCursorStyle();
        // 清除建造预览
        if (this.renderer) this.renderer.setBuildPreview(null);
    }

    bindBuildButtons() {
        document.querySelectorAll('.build-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.classList.contains('locked')) return;

                const newType = btn.dataset.type;
                const newStar = btn.dataset.star ? Number(btn.dataset.star) : null;

                // 如果再次点击已选中的同一按钮 → 退出建造/拆除模式
                if (this.selectedTool &&
                    this.selectedTool.type === newType &&
                    this.selectedTool.star === newStar) {
                    this.clearTool();
                    return;
                }

                // 选中新工具
                document.querySelectorAll('.build-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                this.selectedTool = { type: newType, star: newStar };
                this._cursorMode = newType === 'demolish' ? 'demolish' : 'build';
                this._updateCursorStyle();
            });
        });
    }

    bindSpeedButtons() {
        const bind = (id, speed) => {
            document.getElementById(id).addEventListener('click', () => {
                this.simulator.speed = speed;
                document.querySelectorAll('.speed-btn').forEach(btn => btn.classList.remove('active'));
                document.getElementById(id).classList.add('active');
            });
        };
        bind('btn-pause', 0);
        bind('btn-speed1', 1);
        bind('btn-speed2', 2);
        bind('btn-speed3', 5);
    }

    isUnlocked(type, star) {
        // 常规建筑
        if (CONFIG.BUILDINGS[type] && CONFIG.BUILDINGS[type][star]) {
            return this.simulator.level >= CONFIG.BUILDINGS[type][star].unlockLevel;
        }
        // 公共服务建筑
        if (CONFIG.SERVICE[type] && CONFIG.SERVICE[type][star]) {
            const cfg = CONFIG.SERVICE[type][star];
            if (cfg.tier === 'tech') {
                return this.simulator.unlockedTech.has(cfg.techKey);
            }
            return this.simulator.level >= cfg.unlockLevel;
        }
        return false;
    }

    handleCanvasClick(col, row) {
        // ---- 有工具：建造/拆除模式 ----
        if (this.selectedTool) {
            if (this.selectedTool.type === 'demolish') {
                const building = this.simulator.getBuildingAt(col, row);
                if (building) {
                    this.simulator.demolish(building.id);
                    this.selectBuilding(null);
                }
                return;
            }

            const { type, star } = this.selectedTool;
            const built = this.simulator.build(col, row, type, star);
            if (built) {
                this.selectBuilding(built);
            }
            return;
        }

        // ---- 无工具：选择模式 → 点击建筑查看详情 ----
        const building = this.simulator.getBuildingAt(col, row);
        if (building) {
            this.selectBuilding(building);
        } else {
            // 点击空地，取消选中
            this.selectBuilding(null);
        }
    }

    selectBuilding(building) {
        this.selectedBuilding = building;
        this.renderer.setSelectedBuilding(building ? building.id : null);
        this.renderSelectedInfo();
    }

    renderSelectedInfo() {
        const container = document.getElementById('selected-info');
        if (!this.selectedBuilding) {
            container.innerHTML = '<p class="placeholder">点击地图上的建筑查看详情</p>';
            return;
        }

        const info = this.simulator.getBuildingInfo(this.selectedBuilding);
        let html = `
            <div class="selected-header"><strong>${info.name}</strong> <span class="star-badge">${'★'.repeat(info.star)}</span></div>
            <div>建造日：第 ${info.builtDay} 天</div>
            <div>维护费：¥${info.maintenance.toLocaleString()} / 天</div>
        `;

        if (info.type === 'residential' || info.type === 'residentialHD') {
            html += `
                <div>入住家庭：${info.families}</div>
                <div>入住人口：${info.population}</div>
            `;
        } else if (info.type === 'commercial') {
            html += `<div>商户插槽：${info.shops}</div>`;
            // 详细商户列表
            if (info.shopDetails && info.shopDetails.length > 0) {
                html += '<div class="shop-list-header">━━━ 商户列表 ━━━</div>';
                for (const shop of info.shopDetails) {
                    const profitClass = shop.profit >= 0 ? 'profit-positive' : 'profit-negative';
                    html += `
                        <div class="shop-card">
                            <div class="shop-card-title">
                                ${shop.icon} ${shop.name}
                                <span class="shop-star">★${shop.star}</span>
                            </div>
                            <div class="shop-card-row">
                                <span>行业：${shop.industryName}</span>
                                <span>星组：${shop.starGroup}星</span>
                            </div>
                            <div class="shop-card-row">
                                <span>日收入：<span class="text-green">¥${shop.dailyRevenue}</span></span>
                                <span>日成本：<span class="text-red">¥${shop.dailyCost}</span></span>
                            </div>
                            <div class="shop-card-row">
                                <span>日利润：<span class="${profitClass}">¥${shop.profit}</span></span>
                                <span>资产：¥${shop.asset}</span>
                            </div>
                            <div class="shop-card-row">
                                <span>开业：第${shop.openDay}天</span>
                                ${shop.negDays > 0 ? `<span class="text-red">⚠ 连续亏损${shop.negDays}天</span>` : ''}
                            </div>
                            ${shop.tags.length > 0 ? `<div class="shop-tags">${shop.tags.map(t => `<span class="shop-tag">${t}</span>`).join('')}</div>` : ''}
                        </div>
                    `;
                }
            } else {
                html += '<div class="placeholder" style="margin-top:6px;">暂无商户</div>';
            }
        } else if (info.type === 'office') {
            html += `
                <div>岗位总数：${info.jobs}</div>
                <div>当前就业：${info.workers}</div>
                <div>岗位分布：低 ${Math.round((info.jobDist.low || 0) * 100)}% / 中 ${Math.round((info.jobDist.mid || 0) * 100)}% / 高 ${Math.round((info.jobDist.high || 0) * 100)}%</div>
            `;
        } else if (info.serviceCategory) {
            html += `
                <div>类别：${info.categoryName}</div>
                <div>覆盖人口：${info.coverage}</div>
                <div>满意度加成：+${(info.effect * 100).toFixed(0)}%</div>
                <div>等级：${info.tier === 'tech' ? '科技建筑' : '基础建筑'}</div>
            `;
        }

        container.innerHTML = html;
    }

    updateTooltip(building, x, y) {
        if (!building) {
            this.tooltip.classList.add('hidden');
            return;
        }
        const info = this.simulator.getBuildingInfo(building);
        let text = `${info.name}<br>`;
        if (info.type === 'residential' || info.type === 'residentialHD') text += `入住 ${info.families}<br>人口 ${info.population}`;
        if (info.type === 'commercial') text += `商户 ${info.shops}`;
        if (info.type === 'office') text += `岗位 ${info.workers}/${info.jobs}`;
        if (info.serviceCategory) text += `${info.categoryName} | 覆盖${info.coverage}人`;

        this.tooltip.innerHTML = text;
        this.tooltip.style.left = `${x + 16}px`;
        this.tooltip.style.top = `${y + 16}px`;
        this.tooltip.classList.remove('hidden');
    }

    refreshTopBar() {
        const stats = this.simulator.getStats();
        const levelProgress = this.simulator.getLevelProgress();

        document.getElementById('money').textContent = `💰 ¥${Math.floor(stats.money).toLocaleString()}`;
        document.getElementById('population').textContent = `👥 人口: ${stats.population}`;
        document.getElementById('families').textContent = `🏠 家庭: ${stats.families}${stats.waitingFamilies > 0 ? ` (等待: ${stats.waitingFamilies})` : ''}`;
        document.getElementById('city-level').textContent = `Lv.${stats.level}`;
        document.getElementById('satisfaction').textContent = `😊 满意度: ${Math.round(stats.satisfaction * 100)}%`;
        const satEl = document.getElementById('satisfaction');
        if (stats.satisfaction >= 0.6) {
            satEl.style.color = '#2ecc71';
        } else if (stats.satisfaction >= 0.4) {
            satEl.style.color = '#f39c12';
        } else {
            satEl.style.color = '#e74c3c';
        }
        document.getElementById('game-day').textContent = `📅 第 ${stats.day} 天`;
        document.getElementById('exp-bar').style.width = `${levelProgress.percent}%`;
        document.getElementById('exp-text').textContent = `${Math.floor(levelProgress.current)} / ${Math.floor(levelProgress.max)}`;
    }

    refreshDemandPanel() {
        const d = this.simulator.demand;
        const setBar = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.style.width = `${Math.max(0, Math.min(100, value))}%`;
        };
        const setVal = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = Math.round(value);
        };

        setBar('demand-residential', d.residentialTotal);
        setBar('demand-commercial', d.commercialTotal);
        setBar('demand-office', d.officeTotal);
        setVal('demand-residential-val', d.residentialTotal);
        setVal('demand-commercial-val', d.commercialTotal);
        setVal('demand-office-val', d.officeTotal);

        for (let star = 1; star <= 3; star++) {
            setBar(`demand-res${star}`, d.residentialDisplay[star]);
            setBar(`demand-com${star}`, d.commercialDisplay[star]);
            setBar(`demand-off${star}`, d.officeDisplay[star]);
            setVal(`demand-res${star}-val`, d.residentialDisplay[star]);
            setVal(`demand-com${star}-val`, d.commercialDisplay[star]);
            setVal(`demand-off${star}-val`, d.officeDisplay[star]);
        }
    }

    refreshEconomyPanel() {
        const stats = this.simulator.getStats();
        document.getElementById('daily-income').textContent = `¥${Math.floor(stats.dailyIncome).toLocaleString()}`;
        document.getElementById('daily-expense').textContent = `¥${Math.floor(stats.dailyExpense).toLocaleString()}`;
        document.getElementById('shop-count').textContent = stats.shopCount;
        document.getElementById('employment-rate').textContent = `${Math.round(stats.employmentRate * 100)}%`;
    }

    refreshSatisfactionPanel() {
        const stats = this.simulator.getStats();
        const detail = stats.satisfactionDetail;
        if (!detail) return;

        const activeDimensions = ['residential', 'office', 'commercial'];
        const allDimensions = ['residential', 'office', 'commercial', 'medical', 'police', 'fire', 'environment', 'traffic', 'education'];

        for (const dim of allDimensions) {
            const bar = document.getElementById(`sat-${dim}`);
            const val = document.getElementById(`sat-${dim}-val`);
            if (!bar || !val) continue;

            const score = detail[dim] || 0.5;
            const pct = Math.round(score * 100);
            bar.style.width = `${pct}%`;

            // 根据分数设置颜色
            if (activeDimensions.includes(dim)) {
                if (score >= 0.7) {
                    bar.style.backgroundColor = '#27ae60';
                } else if (score >= 0.4) {
                    bar.style.backgroundColor = '#f39c12';
                } else {
                    bar.style.backgroundColor = '#e74c3c';
                }
                val.textContent = `${pct}%`;
            } else {
                bar.style.width = '50%';
                bar.style.backgroundColor = '#666';
                val.textContent = '--';
            }
        }
    }

    refreshBuildLocks() {
        // 常规建筑（住宅/商业/办公，含1星）
        const regularMappings = [
            ['build-res1', 'residential', 1], ['build-res2', 'residential', 2], ['build-res3', 'residential', 3],
            ['build-com1', 'commercial', 1], ['build-com2', 'commercial', 2], ['build-com3', 'commercial', 3],
            ['build-off1', 'office', 1], ['build-off2', 'office', 2], ['build-off3', 'office', 3],
        ];

        for (const [id, type, star] of regularMappings) {
            const btn = document.getElementById(id);
            if (!btn) continue;
            const unlocked = this.isUnlocked(type, star);
            btn.classList.toggle('locked', !unlocked);
            if (unlocked) {
                const cfg = CONFIG.BUILDINGS[type][star];
                const suffix = type === 'residential' ? `${cfg.families}户` : type === 'commercial' ? `${cfg.slots}商户` : `${cfg.jobs}岗位`;
                btn.innerHTML = `${cfg.icon} ${cfg.name}<br><small>¥${cfg.cost.toLocaleString()} | ${suffix}</small>`;
            }
        }

        // 高密度住宅
        const hdMappings = [
            ['build-resHD1', 'residentialHD', 1],
            ['build-resHD2', 'residentialHD', 2],
            ['build-resHD3', 'residentialHD', 3],
        ];

        for (const [id, type, star] of hdMappings) {
            const btn = document.getElementById(id);
            if (!btn) continue;
            const unlocked = this.isUnlocked(type, star);
            btn.classList.toggle('locked', !unlocked);
            if (unlocked) {
                const cfg = CONFIG.BUILDINGS[type][star];
                btn.innerHTML = `${cfg.icon} ${cfg.name}<br><small>¥${cfg.cost.toLocaleString()} | ${cfg.families}户</small>`;
            }
        }

        // 公共服务建筑
        const serviceMappings = [
            ['build-medical1', 'medical', 1], ['build-medical2', 'medical', 2],
            ['build-police1', 'police', 1], ['build-police2', 'police', 2],
            ['build-fire1', 'fire', 1], ['build-fire2', 'fire', 2],
            ['build-education1', 'education', 1], ['build-education2', 'education', 2],
            ['build-park1', 'park', 1], ['build-park2', 'park', 2],
        ];

        for (const [id, type, star] of serviceMappings) {
            const btn = document.getElementById(id);
            if (!btn) continue;
            const unlocked = this.isUnlocked(type, star);
            btn.classList.toggle('locked', !unlocked);
            if (unlocked) {
                const cfg = CONFIG.SERVICE[type][star];
                btn.innerHTML = `${cfg.icon} ${cfg.name}<br><small>¥${cfg.cost.toLocaleString()} | 覆盖${cfg.coverage}人</small>`;
            }
        }
    }

    refreshLog() {
        const container = document.getElementById('event-log');
        container.innerHTML = this.simulator.eventLog.slice(0, 20).map(item => 
            `<div class="log-entry ${item.type}">${item.msg}</div>`
        ).join('');
    }

    refreshAll() {
        this.refreshTopBar();
        this.refreshDemandPanel();
        this.refreshEconomyPanel();
        this.refreshSatisfactionPanel();
        this.refreshBuildLocks();
        this.refreshLog();
        this.renderSelectedInfo();
    }
}

function toggleDemandDetail(type) {
    const el = document.getElementById(`detail-${type}`);
    if (el) el.classList.toggle('open');
}
