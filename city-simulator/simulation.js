/**
 * simulation.js - 城市模拟器核心引擎
 * 包含: 建筑系统、居民系统、经济系统、需求系统、等级系统、满意度系统
 */

// ========== 工具函数 ==========
function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randFloat(min, max) { return Math.random() * (max - min) + min; }

// ========== 城市模拟器主类 ==========
class CitySimulator {
    constructor() {
        // 地图网格: null=空地, 建筑引用
        this.grid = [];
        for (let r = 0; r < CONFIG.MAP.ROWS; r++) {
            this.grid[r] = new Array(CONFIG.MAP.COLS).fill(null);
        }

        // 城市基本状态
        this.money = CONFIG.INITIAL_MONEY;
        this.day = 1;
        this.tickCount = 0;
        this.speed = 0;  // 0=暂停, 1=正常, 2=快速, 5=极速

        // 建筑列表
        this.buildings = [];
        this.buildingIdCounter = 0;

        // 居民与家庭
        this.families = [];
        this.familyIdCounter = 0;
        this.totalPopulation = 0;

        // 商户
        this.shops = [];
        this.shopIdCounter = 0;

        // 经济统计
        this.dailyIncome = 0;
        this.dailyExpense = 0;
        this.employmentRate = 0;

        // 城市等级与经验
        this.level = 1;
        this.totalExp = 0;
        this.firstBuiltSet = new Set();  // 已首建的建筑类型

        // 科技系统 (简化版)
        this.techPoints = 0;              // 当前可用科技点
        this.unlockedTech = new Set();    // 已研究的科技key

        // 满意度
        this.satisfaction = CONFIG.SATISFACTION.BASE;
        // 各维度评分明细 (用于UI展示)
        this.satisfactionDetail = {
            residential: 0.5,   // 住宅评分
            office: 0.5,        // 办公评分
            commercial: 0.5,    // 商业评分
            medical: 0.5,       // 医疗 (待实现)
            police: 0.5,        // 治安 (待实现)
            fire: 0.5,          // 消防 (待实现)
            environment: 0.5,   // 环境 (待实现)
            traffic: 0.5,       // 交通 (待实现)
            education: 0.5,     // 教育 (待实现)
        };

        // 需求系统状态
        this.demand = {
            // 住宅: 等待入住队列
            residentialWait: { 1: 0, 2: 0, 3: 0 },
            // 商业/办公: 当前需求条显示值 (平滑后)
            residentialDisplay: { 1: 0, 2: 0, 3: 0 },
            commercialDisplay: { 1: 0, 2: 0, 3: 0 },
            officeDisplay: { 1: 0, 2: 0, 3: 0 },
            // 总需求条
            residentialTotal: 0,
            commercialTotal: 0,
            officeTotal: 0,
        };

        // 需求条目标值 (用于平滑)
        this.demandTarget = {
            residential: { 1: 0, 2: 0, 3: 0 },
            commercial: { 1: 0, 2: 0, 3: 0 },
            office: { 1: 0, 2: 0, 3: 0 },
            residentialTotal: 0,
            commercialTotal: 0,
            officeTotal: 0,
        };

        // 事件日志
        this.eventLog = [];

        // 自然经验：用真实墙钟计时，不受加速影响
        this._lastExpRealTime = performance.now();
    }

    // ========== 日志 ==========
    log(msg, type = 'info') {
        this.eventLog.unshift({ msg: `[第${this.day}天] ${msg}`, type, time: Date.now() });
        if (this.eventLog.length > 100) this.eventLog.pop();
    }

    // ========== 建筑系统 ==========

    /**
     * 获取建筑配置（兼容常规建筑和公共服务建筑）
     * 常规建筑: type = residential/commercial/office, star = 1/2/3
     * 公共服务: type = medical/police/fire/education/park, star = 1/2
     */
    _getBuildingConfig(type, star) {
        if (CONFIG.BUILDINGS[type] && CONFIG.BUILDINGS[type][star]) {
            return CONFIG.BUILDINGS[type][star];
        }
        if (CONFIG.SERVICE[type] && CONFIG.SERVICE[type][star]) {
            return CONFIG.SERVICE[type][star];
        }
        return null;
    }

    /**
     * 判断建筑类型是否为住宅类（含普通住宅和高密度住宅）
     */
    _isResidentialType(type) {
        return type === 'residential' || type === 'residentialHD';
    }

    /**
     * 判断建筑类型是否为公共服务类
     */
    _isServiceType(type) {
        return ['medical', 'police', 'fire', 'education', 'park'].includes(type);
    }

    /**
     * 检查能否在指定位置放置建筑
     */
    canBuild(col, row, type, star) {
        const cfg = this._getBuildingConfig(type, star);
        if (!cfg) return false;

        // 等级检查（公共服务科技建筑通过科技点解锁，另有判断）
        if (cfg.tier === 'tech') {
            // 科技建筑需要已研究对应科技
            if (!this.unlockedTech.has(cfg.techKey)) return false;
        } else {
            if (cfg.unlockLevel > this.level) return false;
        }

        // 资金检查
        if (this.money < cfg.cost) return false;

        // 格子检查
        const [w, h] = cfg.size;
        if (col + w > CONFIG.MAP.COLS || row + h > CONFIG.MAP.ROWS) return false;
        for (let r = row; r < row + h; r++) {
            for (let c = col; c < col + w; c++) {
                if (this.grid[r][c] !== null) return false;
            }
        }
        return true;
    }

    /**
     * 放置建筑
     */
    build(col, row, type, star) {
        if (!this.canBuild(col, row, type, star)) return null;

        const cfg = this._getBuildingConfig(type, star);
        const isService = this._isServiceType(type);
        const building = {
            id: ++this.buildingIdCounter,
            type,
            star,
            col, row,
            width: cfg.size[0],
            height: cfg.size[1],
            name: cfg.name,
            icon: cfg.icon,
            cost: cfg.cost,
            maintenance: cfg.maintenance,
            color: cfg.color,
            // 状态
            occupants: [],      // 住宅: 入住家庭ID列表
            shops: [],          // 商业: 商户列表
            workers: 0,         // 办公: 当前工人数
            builtDay: this.day,
        };

        // 根据类型初始化
        if (this._isResidentialType(type)) {
            building.maxFamilies = cfg.families;
        } else if (type === 'commercial') {
            building.maxSlots = cfg.slots;
            building.supplyPerSlot = cfg.supplyPerSlot;
            // 自动生成初始商户
            this._generateShopsForBuilding(building);
        } else if (type === 'office') {
            building.maxJobs = cfg.jobs;
            building.jobDistribution = cfg.jobDistribution;
            building.availableJobs = { low: 0, mid: 0, high: 0 };
            // 计算各级岗位数
            building.availableJobs.low = Math.floor(cfg.jobs * cfg.jobDistribution.low);
            building.availableJobs.mid = Math.floor(cfg.jobs * cfg.jobDistribution.mid);
            building.availableJobs.high = cfg.jobs - building.availableJobs.low - building.availableJobs.mid;
        } else if (isService) {
            // 公共服务建筑
            building.coverage = cfg.coverage;
            building.effect = cfg.effect;
            building.serviceCategory = type; // medical/police/fire/education/park
            building.tier = cfg.tier;
        }

        // 扣钱
        this.money -= cfg.cost;

        // 占用格子
        for (let r = row; r < row + building.height; r++) {
            for (let c = col; c < col + building.width; c++) {
                this.grid[r][c] = building.id;
            }
        }

        this.buildings.push(building);
        this.log(`建造了 ${cfg.icon} ${cfg.name}`, 'good');

        // 首建经验
        const expKey = this._getExpKey(type, star);
        if (expKey && !this.firstBuiltSet.has(expKey)) {
            this.firstBuiltSet.add(expKey);
            const exp = CONFIG.LEVEL.FIRST_BUILD_EXP[expKey] || 0;
            if (exp > 0) {
                this.addExp(exp);
                this.log(`首次建造 ${cfg.name}，获得 ${exp} 经验`, 'level');
            }
        }

        // 建筑后立即触发需求重算，让需求条能即时响应
        // 住宅建筑：立即安置等待中的家庭
        if (this._isResidentialType(type)) {
            this._trySettleWaitingFamilies(star);
        }
        // 无论什么类型，都重算所有需求
        this._updateResidentialDemand_targetsOnly();
        this._updateCommercialDemand();
        this._updateOfficeDemand();

        return building;
    }

    /**
     * 根据建筑类型和星级生成首建经验key
     */
    _getExpKey(type, star) {
        const keyMap = {
            'residential': 'res',
            'residentialHD': 'resHD',
            'commercial': 'com',
            'office': 'off',
            'medical': 'medical',
            'police': 'police',
            'fire': 'fire',
            'education': 'education',
            'park': 'park',
        };
        const prefix = keyMap[type];
        if (!prefix) return null;
        return prefix + star;
    }

    /**
     * 拆除建筑
     */
    demolish(buildingId) {
        const idx = this.buildings.findIndex(b => b.id === buildingId);
        if (idx === -1) return false;

        const building = this.buildings[idx];

        // 释放格子
        for (let r = building.row; r < building.row + building.height; r++) {
            for (let c = building.col; c < building.col + building.width; c++) {
                if (this.grid[r] && this.grid[r][c] === building.id) {
                    this.grid[r][c] = null;
                }
            }
        }

        // 处理住户迁出
        if (this._isResidentialType(building.type)) {
            for (const fid of building.occupants) {
                const fam = this.families.find(f => f.id === fid);
                if (fam) {
                    fam.homeless = true;
                    fam.buildingId = null;
                    // 迁出的家庭从城市人口中扣减
                    this.totalPopulation = Math.max(0, this.totalPopulation - fam.size);
                    this.demand.residentialWait[fam.targetResidentialStar] = clamp(
                        this.demand.residentialWait[fam.targetResidentialStar] + 1,
                        0,
                        CONFIG.DEMAND.RESIDENTIAL_K[fam.targetResidentialStar]
                    );
                }
            }
        }


        // 处理商户
        if (building.type === 'commercial') {
            this.shops = this.shops.filter(s => s.buildingId !== building.id);
        }

        // 退还部分资金
        const refund = Math.floor(building.cost * 0.5);
        this.money += refund;

        this.buildings.splice(idx, 1);
        this.log(`拆除了 ${building.icon} ${building.name}，退还 ¥${refund.toLocaleString()}`, 'info');

        // 拆除后立即重算需求
        this._updateResidentialDemand_targetsOnly();
        this._updateCommercialDemand();
        this._updateOfficeDemand();

        return true;
    }

    /**
     * 为商业建筑生成商户
     */
    _generateShopsForBuilding(building) {
        const starGroup = building.star;
        const availableIndustries = CONFIG.INDUSTRIES.filter(ind => ind.starGroup <= starGroup);

        for (let i = 0; i < building.maxSlots; i++) {
            const industry = availableIndustries[randInt(0, availableIndustries.length - 1)];
            const shop = {
                id: ++this.shopIdCounter,
                buildingId: building.id,
                name: industry.name,
                icon: industry.icon,
                star: randFloat(1.0, Math.min(3.0, starGroup * 2)),
                industry: industry,
                asset: 10000,
                dailyRevenue: 0,
                dailyCost: 0,
                negDays: 0,
                openDay: this.day,
                tags: [],
            };
            // 新店标签
            shop.tags.push({ name: '新店', effect: 'starMultiplier', value: 2.0, expiresDay: this.day + 30 });
            this.shops.push(shop);
            building.shops.push(shop.id);
        }
    }

    // ========== 经验与等级系统 ==========

    addExp(amount) {
        this.totalExp += amount;
        this._checkLevelUp();
    }

    _checkLevelUp() {
        const table = CONFIG.LEVEL.TABLE;
        while (this.level < table.length) {
            const current = table[this.level - 1];
            if (current.nextExp === Infinity) break;
            if (this.totalExp >= current.cumExp + current.nextExp) {
                this.level++;
                this.log(`🎉 城市升级到 Lv.${this.level}！`, 'level');
                this._onLevelUp(this.level);
            } else {
                break;
            }
        }
    }

    _onLevelUp(newLevel) {
        const unlocks = CONFIG.LEVEL.UNLOCKS[newLevel] || [];
        // 科技点分配 (按案子: Lv4+2, Lv5+1, Lv6+2, Lv7+3)
        const techPointGrants = { 4: 2, 5: 1, 6: 2, 7: 3 };
        const tp = techPointGrants[newLevel] || 0;
        if (tp > 0) {
            this.techPoints += tp;
            this.log(`🔬 获得 ${tp} 科技点！(当前可用: ${this.techPoints})`, 'level');
        }
    }

    /**
     * 研究科技 (花费科技点解锁科技建筑)
     * techKey: 如 'medical_1', 'police_1', 'fire_1', 'education_1', 'park_1'
     * cost: 科技点消耗
     */
    researchTech(techKey, cost) {
        if (this.techPoints < cost) return false;
        if (this.unlockedTech.has(techKey)) return false;
        this.techPoints -= cost;
        this.unlockedTech.add(techKey);
        this.log(`🔬 研究完成: ${techKey}`, 'level');
        return true;
    }

    /**
     * 当前等级进度
     */
    getLevelProgress() {
        const table = CONFIG.LEVEL.TABLE;
        const current = table[this.level - 1];
        if (!current || current.nextExp === Infinity) return { current: 0, max: 1, percent: 100 };
        const expInLevel = this.totalExp - current.cumExp;
        return {
            current: expInLevel,
            max: current.nextExp,
            percent: clamp((expInLevel / current.nextExp) * 100, 0, 100),
        };
    }

    /**
     * 自然经验计算 (每10秒=每3tick)
     * X = (2 + 0.01*N_居民 + 4*max(0, S-0.50)) * M_满意
     */
    _calcNaturalExp() {
        const S = this.satisfaction;
        const N = this.totalPopulation;
        const base = 2 + 0.01 * N + 4 * Math.max(0, S - 0.50);
        let M = 1.0;
        if (S < 0.35) M = 0.3;
        else if (S < 0.50) M = 0.7;
        return base * M;
    }

    /**
     * 由主循环按真实墙钟调用，每NATURAL_EXP_REAL_SEC秒结算一次
     * 返回true表示本次确实结算了
     */
    tryNaturalExp(nowMs) {
        if (this.speed === 0) return false; // 暂停时不结算
        const interval = CONFIG.TIME.NATURAL_EXP_REAL_SEC * 1000;
        if (nowMs - this._lastExpRealTime >= interval) {
            this._lastExpRealTime = nowMs;
            const exp = this._calcNaturalExp();
            if (exp > 0) {
                this.addExp(exp);
                this.log(`自然经验 +${exp.toFixed(1)}`, 'level');
            }
            return true;
        }
        return false;
    }

    // ========== 居民与家庭系统 ==========

    /**
     * 计算搬入速率
     * R_搬入 = λ * max(0, S_满意 - S_门槛)
     */
    _calcMoveInRate() {
        const S = this.satisfaction;
        const threshold = CONFIG.SATISFACTION.MOVE_IN_THRESHOLD;
        const lambda = CONFIG.SATISFACTION.MOVE_IN_LAMBDA;
        return lambda * Math.max(0, S - threshold);
    }

    /**
     * 根据城市等级的财富分布表，加权随机抽取一个初始财富值（每人）
     * 城市等级越高，高财富区间被抽中的概率越大
     */
    _rollInitialWealth() {
        const wealthTable = CONFIG.CITIZEN.MOVE_IN_WEALTH;
        const maxLevel = Math.max(...Object.keys(wealthTable).map(Number));
        const level = Math.min(this.level, maxLevel);
        const bands = wealthTable[level];

        if (!bands || bands.length === 0) {
            // 兜底：使用旧配置
            const fallback = CONFIG.CITIZEN.INITIAL_WEALTH;
            return randInt(fallback.min, fallback.max);
        }

        // 加权随机选择区间
        const totalWeight = bands.reduce((sum, b) => sum + b.weight, 0);
        let roll = Math.random() * totalWeight;
        for (const band of bands) {
            roll -= band.weight;
            if (roll <= 0) {
                return randInt(band.min, band.max);
            }
        }
        // 兜底取最后一个区间
        const last = bands[bands.length - 1];
        return randInt(last.min, last.max);
    }

    /**
     * 生成新家庭（进入等待队列，不计入城市人口）
     * 按案子：家庭先进等待队列，有住宅空位入住后才算城市人口
     * 初始财富由城市等级控制的加权分布随机生成，财富决定星级
     */
    _generateFamily() {
        const size = randInt(CONFIG.CITIZEN.FAMILY_SIZE.min, CONFIG.CITIZEN.FAMILY_SIZE.max);

        // 按城市等级的财富分布表，抽取每人初始财富，再乘以家庭人口
        const wealthPerPerson = this._rollInitialWealth();
        const wealth = wealthPerPerson * size;

        const family = {
            id: ++this.familyIdCounter,
            size,
            wealth,
            wealthLevel: this._getWealthLevel(wealth, size),  // 由人均财富决定星级
            buildingId: null,
            homeless: true,      // 等待队列中，未入住
            employed: 0,
            dailyIncome: 0,
            dailyExpense: 0,
            targetResidentialStar: this._getTargetResStar(wealth, size),  // 由人均财富决定目标住宅
        };
        this.families.push(family);
        // 注意：不在此处增加 totalPopulation
        // totalPopulation 只统计已入住住宅的家庭人口
        return family;
    }

    /**
     * 根据人均财富判断财富等级 (1/2/3)
     * @param {number} totalWealth - 家庭总财富
     * @param {number} familySize - 家庭人口数
     */
    _getWealthLevel(totalWealth, familySize) {
        const perCapita = familySize > 0 ? totalWealth / familySize : totalWealth;
        if (perCapita > CONFIG.CITIZEN.WEALTH_TIERS[2]) return 3;
        if (perCapita > CONFIG.CITIZEN.WEALTH_TIERS[1]) return 2;
        return 1;
    }

    /**
     * 根据人均财富判断目标住宅星级
     * @param {number} totalWealth - 家庭总财富
     * @param {number} familySize - 家庭人口数
     */
    _getTargetResStar(totalWealth, familySize) {
        const perCapita = familySize > 0 ? totalWealth / familySize : totalWealth;
        if (perCapita > 1000000) return 3;
        if (perCapita > 200000) return 2;
        return 1;
    }

    // ========== 需求系统 ==========

    /**
     * 统计各财富星级的已入住居民人数
     * 只统计已入住住宅（非homeless）的家庭，等待队列中的家庭不算城市居民
     * 案子: 1/2级财富 → 1星, 3/4级财富 → 2星, 5/6级财富 → 3星
     * 简化: 使用家庭的 wealthLevel (1/2/3) 直接映射
     */
    _getPopulationByStar() {
        const result = { 1: 0, 2: 0, 3: 0 };
        for (const fam of this.families) {
            if (fam.homeless) continue; // 等待队列中的不算
            const star = fam.wealthLevel || 1;
            result[star] += fam.size;
        }
        return result;
    }

    /**
     * 建筑放置后立即安置等待队列中的家庭
     */
    _trySettleWaitingFamilies(star) {
        const capacity = this._getResidentialCapacity(star);
        const occupied = this._getResidentialOccupied(star);
        const vacancies = Math.max(0, capacity - occupied);
        const waiting = this.demand.residentialWait[star];
        const toSettle = Math.min(vacancies, waiting);
        
        if (toSettle > 0) {
            this._settleFamilies(star, toSettle);
            this.demand.residentialWait[star] = clamp(
                waiting - toSettle,
                0,
                CONFIG.DEMAND.RESIDENTIAL_K[star]
            );
        }
    }

    /**
     * 仅重算住宅需求目标值 (不生成新家庭，用于建筑放置后的即时响应)
     */
    _updateResidentialDemand_targetsOnly() {
        const cfg = CONFIG.DEMAND;
        for (let star = 1; star <= 3; star++) {
            this.demandTarget.residential[star] =
                100 * clamp(this.demand.residentialWait[star] / cfg.RESIDENTIAL_K[star], 0, 1);
        }
        const w = cfg.RESIDENTIAL_WEIGHT;
        const K = cfg.RESIDENTIAL_K;
        let weightedWait = 0, weightedK = 0;
        for (let star = 1; star <= 3; star++) {
            weightedWait += w[star] * this.demand.residentialWait[star];
            weightedK += w[star] * K[star];
        }
        this.demandTarget.residentialTotal = 100 * clamp(weightedWait / weightedK, 0, 1);
    }

    /**
     * 更新住宅需求 (基于等待队列)
     */
    _updateResidentialDemand() {
        const cfg = CONFIG.DEMAND;

        // 计算搬入速率，生成新家庭
        const rate = this._calcMoveInRate();
        const newFamilyCount = Math.random() < (rate % 1) ? Math.ceil(rate) : Math.floor(rate);

        // 按星级统计新增家庭
        const newBystar = { 1: 0, 2: 0, 3: 0 };
        for (let i = 0; i < newFamilyCount; i++) {
            const fam = this._generateFamily();
            const star = fam.targetResidentialStar;
            newBystar[star]++;
        }

        // 对每个星级更新等待队列
        for (let star = 1; star <= 3; star++) {
            // 计算空位
            const capacity = this._getResidentialCapacity(star);
            const occupied = this._getResidentialOccupied(star);
            const vacancies = Math.max(0, capacity - occupied);

            // 本帧新增
            const deltaNew = newBystar[star];
            // 原等待 + 新增
            const totalWaiting = this.demand.residentialWait[star] + deltaNew;
            // 实际安置
            const settled = Math.min(vacancies, totalWaiting);

            // 安置家庭
            this._settleFamilies(star, settled);

            // 更新等待队列
            this.demand.residentialWait[star] = clamp(
                totalWaiting - settled,
                0,
                cfg.RESIDENTIAL_K[star]
            );

            // 清理等待队列溢出的家庭（等不到房子离开了）
            // 实际等待中的homeless家庭数量不应超过K上限
            const maxWait = cfg.RESIDENTIAL_K[star];
            const currentHomeless = this.families.filter(
                f => f.homeless && f.targetResidentialStar === star
            );
            if (currentHomeless.length > maxWait) {
                const excess = currentHomeless.slice(maxWait);
                for (const fam of excess) {
                    const idx = this.families.indexOf(fam);
                    if (idx !== -1) this.families.splice(idx, 1);
                }
            }

            // 目标显示值
            this.demandTarget.residential[star] =
                100 * clamp(this.demand.residentialWait[star] / cfg.RESIDENTIAL_K[star], 0, 1);
        }

        // 总需求条 (加权)
        const w = cfg.RESIDENTIAL_WEIGHT;
        const K = cfg.RESIDENTIAL_K;
        let weightedWait = 0, weightedK = 0;
        for (let star = 1; star <= 3; star++) {
            weightedWait += w[star] * this.demand.residentialWait[star];
            weightedK += w[star] * K[star];
        }
        this.demandTarget.residentialTotal = 100 * clamp(weightedWait / weightedK, 0, 1);
    }

    _getResidentialCapacity(star) {
        return this.buildings
            .filter(b => this._isResidentialType(b.type) && b.star === star)
            .reduce((sum, b) => sum + b.maxFamilies, 0);
    }

    _getResidentialOccupied(star) {
        return this.buildings
            .filter(b => this._isResidentialType(b.type) && b.star === star)
            .reduce((sum, b) => sum + b.occupants.length, 0);
    }

    /**
     * 安置家庭进住宅
     * 按案子：入住后才计入城市人口 totalPopulation
     */
    _settleFamilies(targetStar, count) {
        if (count <= 0) return;

        // 找有空位的住宅
        const availableBuildings = this.buildings
            .filter(b => this._isResidentialType(b.type) && b.star === targetStar && b.occupants.length < b.maxFamilies)
            .sort((a, b) => a.occupants.length - b.occupants.length);

        // 找无住房的家庭 (目标星级匹配)
        const homelessFamilies = this.families
            .filter(f => f.homeless && f.targetResidentialStar === targetStar)
            .slice(0, count);

        let settled = 0;
        for (const fam of homelessFamilies) {
            const bldg = availableBuildings.find(b => b.occupants.length < b.maxFamilies);
            if (!bldg) break;
            bldg.occupants.push(fam.id);
            fam.buildingId = bldg.id;
            fam.homeless = false;
            // 入住成功，计入城市人口
            this.totalPopulation += fam.size;
            settled++;
        }

        if (settled > 0 && settled >= 3) {
            this.log(`${settled} 户家庭入住了 ${targetStar}星住宅`, 'good');
        }
    }

    /**
     * 更新商业需求 (按案子: 居民按财富星级只对对应星级商业产生需求)
     * G_需求,r = 该星级居民人数 × G_PER_PERSON
     * G_供应,r = 该星级所有商业建筑的总供应
     * G_缺口,r = max(0, G_需求,r - G_供应,r)
     * D_商业,r = 100 × clamp(G_缺口,r / K_商业,r, 0, 1)
     */
    _updateCommercialDemand() {
        const cfg = CONFIG.DEMAND;

        // 统计各财富星级的居民人数
        const popByStar = this._getPopulationByStar();

        for (let star = 1; star <= 3; star++) {
            // 需求: 该星级居民人数 × 每人需求值
            const demand = popByStar[star] * cfg.COMMERCIAL_G_PER_PERSON;

            // 供应: 该星级商业建筑的总供应值
            const supply = this.buildings
                .filter(b => b.type === 'commercial' && b.star === star)
                .reduce((sum, b) => sum + b.maxSlots * b.supplyPerSlot, 0);

            // 缺口
            const gap = Math.max(0, demand - supply);

            // 需求条目标值
            this.demandTarget.commercial[star] = 100 * clamp(gap / cfg.COMMERCIAL_K[star], 0, 1);
        }

        // 总需求条 (加权)
        const w = cfg.COMMERCIAL_WEIGHT;
        const K = cfg.COMMERCIAL_K;
        let weightedGap = 0, weightedK = 0;
        for (let star = 1; star <= 3; star++) {
            const demand = popByStar[star] * cfg.COMMERCIAL_G_PER_PERSON;
            const supply = this.buildings
                .filter(b => b.type === 'commercial' && b.star === star)
                .reduce((sum, b) => sum + b.maxSlots * b.supplyPerSlot, 0);
            const gap = Math.max(0, demand - supply);
            weightedGap += w[star] * gap;
            weightedK += w[star] * K[star];
        }
        this.demandTarget.commercialTotal = 100 * clamp(weightedGap / weightedK, 0, 1);
    }

    /**
     * 更新办公需求 (按案子: 居民按财富星级只对对应星级办公产生需求)
     * G_需求,r = 该星级居民人数 × G_PER_PERSON
     * G_供应,r = 该星级所有办公建筑的岗位总数
     * G_缺口,r = max(0, G_需求,r - G_供应,r)
     * D_办公,r = 100 × clamp(G_缺口,r / K_办公,r, 0, 1)
     */
    _updateOfficeDemand() {
        const cfg = CONFIG.DEMAND;

        // 统计各财富星级的居民人数
        const popByStar = this._getPopulationByStar();

        for (let star = 1; star <= 3; star++) {
            // 需求: 该星级居民人数 × 每人需求值
            const demand = popByStar[star] * cfg.OFFICE_G_PER_PERSON;

            // 供应: 该星级办公建筑的岗位总数
            const supply = this.buildings
                .filter(b => b.type === 'office' && b.star === star)
                .reduce((sum, b) => sum + b.maxJobs, 0);

            const gap = Math.max(0, demand - supply);
            this.demandTarget.office[star] = 100 * clamp(gap / cfg.OFFICE_K[star], 0, 1);
        }

        // 总需求条 (加权)
        const w = cfg.OFFICE_WEIGHT;
        const K = cfg.OFFICE_K;
        let weightedGap = 0, weightedK = 0;
        for (let star = 1; star <= 3; star++) {
            const demand = popByStar[star] * cfg.OFFICE_G_PER_PERSON;
            const supply = this.buildings
                .filter(b => b.type === 'office' && b.star === star)
                .reduce((sum, b) => sum + b.maxJobs, 0);
            const gap = Math.max(0, demand - supply);
            weightedGap += w[star] * gap;
            weightedK += w[star] * K[star];
        }
        this.demandTarget.officeTotal = 100 * clamp(weightedGap / weightedK, 0, 1);
    }

    /**
     * 平滑需求条显示值
     */
    _smoothDemandBars() {
        const speed = CONFIG.DEMAND.SMOOTH_SPEED;
        for (let star = 1; star <= 3; star++) {
            this.demand.residentialDisplay[star] += (this.demandTarget.residential[star] - this.demand.residentialDisplay[star]) * speed;
            this.demand.commercialDisplay[star] += (this.demandTarget.commercial[star] - this.demand.commercialDisplay[star]) * speed;
            this.demand.officeDisplay[star] += (this.demandTarget.office[star] - this.demand.officeDisplay[star]) * speed;
        }
        this.demand.residentialTotal += (this.demandTarget.residentialTotal - this.demand.residentialTotal) * speed;
        this.demand.commercialTotal += (this.demandTarget.commercialTotal - this.demand.commercialTotal) * speed;
        this.demand.officeTotal += (this.demandTarget.officeTotal - this.demand.officeTotal) * speed;
    }

    // ========== 经济系统 ==========

    /**
     * 每日经济计算
     */
    _dailyEconomyTick() {
        let totalIncome = 0;
        let totalExpense = 0;

        // --- 1. 建筑维护费 ---
        for (const building of this.buildings) {
            totalExpense += building.maintenance;
        }

        // --- 2. 就业与工资 ---
        const totalJobs = this.buildings
            .filter(b => b.type === 'office')
            .reduce((sum, b) => sum + b.maxJobs, 0);

        const employablePop = this.families
            .filter(f => !f.homeless)
            .reduce((sum, f) => sum + Math.max(1, f.size - 1), 0); // 每家庭至少1人不工作(照顾家)

        const employed = Math.min(totalJobs, employablePop);
        this.employmentRate = employablePop > 0 ? employed / employablePop : 0;

        // 工资分配
        let totalWages = 0;
        let wageWorkers = employed;
        for (const building of this.buildings.filter(b => b.type === 'office')) {
            const jobs = building.maxJobs;
            const dist = building.jobDistribution || { low: 1, mid: 0, high: 0 };
            const w = CONFIG.CITIZEN.DAILY_WAGE;

            const lowJobs = Math.floor(jobs * dist.low);
            const midJobs = Math.floor(jobs * dist.mid);
            const highJobs = jobs - lowJobs - midJobs;

            const bldgWorkers = Math.min(jobs, wageWorkers);
            wageWorkers -= bldgWorkers;

            // 简化: 按比例分配工人到各级岗位
            const bldgWage = bldgWorkers > 0 ?
                (lowJobs * w.low + midJobs * w.mid + highJobs * w.high) *
                (bldgWorkers / jobs) : 0;
            totalWages += bldgWage;
            building.workers = bldgWorkers;
        }

        // 个税
        const incomeTax = totalWages * CONFIG.ECONOMY.TAX_RATE.INCOME;
        totalIncome += incomeTax;

        // --- 3. 商户运营 ---
        for (const shop of this.shops) {
            // 清理过期标签
            shop.tags = shop.tags.filter(t => !t.expiresDay || t.expiresDay > this.day);

            // 计算有效星数
            let effectiveStar = shop.star;
            for (const tag of shop.tags) {
                if (tag.effect === 'starMultiplier') effectiveStar *= tag.value;
                if (tag.effect === 'starAdd') effectiveStar += tag.value;
            }
            effectiveStar = Math.max(0.5, effectiveStar);

            // 收入 (基于人口和星数)
            const starGroup = shop.industry.starGroup;
            const baseRev = CONFIG.ECONOMY.SHOP_BASE_REVENUE[starGroup] || 800;
            const popFactor = 1 + this.totalPopulation * CONFIG.ECONOMY.REVENUE_POP_FACTOR / 1000;
            let revenue = baseRev * (effectiveStar / 3.0) * popFactor;

            // 收入倍率标签
            for (const tag of shop.tags) {
                if (tag.effect === 'revenueMultiplier') revenue *= tag.value;
            }

            // 成本
            let cost = CONFIG.ECONOMY.SHOP_DAILY_COST;
            // 采购成本 (简化)
            const purchaseCost = revenue * shop.industry.costRate;
            cost += purchaseCost;

            // 成本倍率标签
            for (const tag of shop.tags) {
                if (tag.effect === 'costMultiplier') cost *= tag.value;
            }

            shop.dailyRevenue = revenue;
            shop.dailyCost = cost;
            const profit = revenue - cost;

            // 营业税
            const businessTax = Math.max(0, revenue) * CONFIG.ECONOMY.TAX_RATE.BUSINESS;
            totalIncome += businessTax;

            // 更新商户资产
            shop.asset += profit * 0.7;

            // 倒闭判定
            if (shop.asset < 0) {
                shop.negDays++;
                if (shop.negDays >= CONFIG.ECONOMY.BANKRUPTCY_DAYS) {
                    this._closeShop(shop);
                }
            } else {
                shop.negDays = 0;
            }
        }

        // --- 4. 住宅房产税 ---
        for (const building of this.buildings.filter(b => this._isResidentialType(b.type))) {
            const occupants = building.occupants.length;
            if (occupants > 0) {
                const rentPerFamily = building.star * 100; // 简化租金
                const propertyTax = rentPerFamily * occupants * CONFIG.ECONOMY.TAX_RATE.PROPERTY;
                totalIncome += propertyTax;
            }
        }

        // --- 5. 家庭经济 ---
        for (const fam of this.families) {
            if (!fam.homeless) {
                // 日常消费
                fam.dailyExpense = fam.size * CONFIG.CITIZEN.DAILY_EXPENSE;
                // 工资收入 (简化: 按就业率分配)
                fam.dailyIncome = Math.max(1, fam.size - 1) * CONFIG.CITIZEN.DAILY_WAGE.low * this.employmentRate;
                // 更新财富
                fam.wealth += fam.dailyIncome - fam.dailyExpense;
                fam.wealth = Math.max(0, fam.wealth);
                fam.wealthLevel = this._getWealthLevel(fam.wealth, fam.size);
                fam.targetResidentialStar = this._getTargetResStar(fam.wealth, fam.size);
            }
        }

        // --- 6. 更新市长资金 ---
        this.money += totalIncome - totalExpense;
        this.dailyIncome = totalIncome;
        this.dailyExpense = totalExpense;

        // --- 7. 随机事件 (简化) ---
        this._randomEvents();
    }

    _closeShop(shop) {
        const idx = this.shops.indexOf(shop);
        if (idx !== -1) {
            this.shops.splice(idx, 1);
            // 从建筑中移除
            const building = this.buildings.find(b => b.id === shop.buildingId);
            if (building) {
                const sIdx = building.shops.indexOf(shop.id);
                if (sIdx !== -1) building.shops.splice(sIdx, 1);
            }
            this.log(`${shop.icon} ${shop.name} 因经营不善倒闭了`, 'bad');
        }
    }

    _randomEvents() {
        // 潮流行业 (1%概率)
        if (Math.random() < 0.01 && CONFIG.INDUSTRIES.length > 0) {
            const ind = CONFIG.INDUSTRIES[randInt(0, CONFIG.INDUSTRIES.length - 1)];
            this.log(`📰 ${ind.icon} ${ind.name} 成为潮流行业！`, 'info');
        }

        for (const shop of this.shops) {
            // ---- 老字号标签：开业超过90天 ----
            if (this.day - shop.openDay > 90 && !shop.tags.find(t => t.name === '老字号')) {
                shop.tags.push({
                    name: '老字号', effect: 'starMultiplier', value: 1.2, expiresDay: null // 永久
                });
            }

            // ---- 爆款：高星商户 2% ----
            if (Math.random() < 0.02 && shop.star >= 3.0) {
                if (!shop.tags.find(t => t.name === '爆款')) {
                    shop.tags.push({
                        name: '爆款', effect: 'revenueMultiplier',
                        value: 1.5, expiresDay: this.day + 15
                    });
                    this.log(`${shop.icon} ${shop.name} 触发了「爆款」标签！`, 'good');
                }
            }

            // ---- 差评风暴：低星商户 3% ----
            if (Math.random() < 0.03 && shop.star < 2.0) {
                if (!shop.tags.find(t => t.name === '差评风暴')) {
                    shop.tags.push({
                        name: '差评风暴', effect: 'starAdd', value: -1.0,
                        expiresDay: this.day + 10
                    });
                    this.log(`${shop.icon} ${shop.name} 遭遇「差评风暴」！`, 'bad');
                }
            }

            // ---- 服务之神：高星商户 1% ----
            if (Math.random() < 0.01 && shop.star >= 3.5) {
                if (!shop.tags.find(t => t.name === '服务之神')) {
                    shop.tags.push({
                        name: '服务之神', effect: 'starAdd', value: 0.5,
                        expiresDay: this.day + 20
                    });
                    // 同时增加成本
                    shop.tags.push({
                        name: '服务之神(成本)', effect: 'costMultiplier', value: 1.1,
                        expiresDay: this.day + 20
                    });
                    this.log(`${shop.icon} ${shop.name} 触发了「服务之神」！`, 'good');
                }
            }

            // ---- 行业专属标签：1.5%概率 ----
            if (Math.random() < 0.015 && CONFIG.INDUSTRY_TAGS) {
                const tagCfg = CONFIG.INDUSTRY_TAGS[shop.name];
                if (tagCfg && !shop.tags.find(t => t.name === tagCfg.name)) {
                    // 添加收入倍率
                    if (tagCfg.revMul !== 1.0) {
                        shop.tags.push({
                            name: tagCfg.name, effect: 'revenueMultiplier',
                            value: tagCfg.revMul, expiresDay: this.day + tagCfg.days
                        });
                    }
                    // 添加成本倍率
                    if (tagCfg.costMul !== 1.0) {
                        shop.tags.push({
                            name: `${tagCfg.name}(成本)`, effect: 'costMultiplier',
                            value: tagCfg.costMul, expiresDay: this.day + tagCfg.days
                        });
                    }
                    // 添加星数加成
                    if (tagCfg.starAdd > 0) {
                        shop.tags.push({
                            name: `${tagCfg.name}(星数)`, effect: 'starAdd',
                            value: tagCfg.starAdd, expiresDay: this.day + tagCfg.days
                        });
                    }
                    this.log(`${shop.icon} ${shop.name} 获得「${tagCfg.name}」专属标签！`, 'good');
                }
            }
        }
    }

    // ========== 满意度计算 ==========
    // 公式: S_满意 = clamp(B_基础 + Σ W_i * (P_i - 0.5), 0, 1)

    /**
     * 住宅维度评分 S_住宅 ∈ [0, 1]
     * S_住宅 = w1 * S_星级 + w2 * S_舒适 + w3 * C_覆盖
     */
    _calcResidentialSatisfaction() {
        const cfg = CONFIG.SATISFACTION.RESIDENTIAL;
        const settledFamilies = this.families.filter(f => !f.homeless);

        // 无已入住家庭时，返回基准分0.5（无影响）
        if (settledFamilies.length === 0) return 0.5;

        // 1. 星级匹配 S_星级：每个已入住家庭查表取分，全城平均
        let starMatchSum = 0;
        for (const fam of settledFamilies) {
            const famLevel = fam.wealthLevel || 1;  // 家庭等级 1/2/3
            const building = this.buildings.find(b => b.id === fam.buildingId);
            if (!building) continue;
            const resStar = building.star;
            const matchTable = cfg.STAR_MATCH[famLevel];
            starMatchSum += matchTable ? (matchTable[resStar] || 0.5) : 0.5;
        }
        const S_starMatch = starMatchSum / settledFamilies.length;

        // 2. 舒适度匹配 S_舒适：每个已入住家庭根据住宅密度查表，全城平均
        let comfortSum = 0;
        for (const fam of settledFamilies) {
            const famLevel = fam.wealthLevel || 1;
            const building = this.buildings.find(b => b.id === fam.buildingId);
            if (!building) continue;
            const density = (building.type === 'residentialHD') ? 'high' : 'low';
            const comfortTable = cfg.COMFORT_MATCH[famLevel];
            comfortSum += comfortTable ? (comfortTable[density] || 0.5) : 0.5;
        }
        const S_comfort = comfortSum / settledFamilies.length;

        // 3. 住房覆盖得分 C_覆盖 = min(1, N_可容纳家庭 / N_家庭)
        const totalCapacity = this.buildings
            .filter(b => this._isResidentialType(b.type))
            .reduce((sum, b) => sum + b.maxFamilies, 0);
        const totalFamilies = this.families.length; // 包含等待队列
        const C_coverage = totalFamilies > 0
            ? Math.min(1, totalCapacity / totalFamilies)
            : 1;

        return cfg.W_STAR_MATCH * S_starMatch
             + cfg.W_COMFORT_MATCH * S_comfort
             + cfg.W_COVERAGE * C_coverage;
    }

    /**
     * 办公维度评分 S_办公 ∈ [0, 1]
     * S_办公 = w1 * L_匹配 + w2 * R_就业
     */
    _calcOfficeSatisfaction() {
        const cfg = CONFIG.SATISFACTION.OFFICE;

        // 就业匹配度 L_匹配 (暂用默认值，待NPC tag系统实现后细化)
        const L_match = cfg.DEFAULT_JOB_MATCH;

        // 就业率 R_就业 = N_在岗 / N_可就业
        // 复用经济系统已计算的 employmentRate
        const R_employment = this.employmentRate;

        // 无人口时返回基准分
        if (this.totalPopulation === 0) return 0.5;

        return cfg.W_JOB_MATCH * L_match + cfg.W_EMPLOYMENT * R_employment;
    }

    /**
     * 商业维度评分 S_商业 ∈ [0, 1]
     * S_商业 = R_商业 = clamp(G_满足 / G_需求, 0, 1)
     */
    _calcCommercialSatisfaction() {
        // 无人口时返回基准分
        if (this.totalPopulation === 0) return 0.5;

        const popByStar = this._getPopulationByStar();
        let totalDemand = 0;
        let totalSupply = 0;

        for (let star = 1; star <= 3; star++) {
            const demand = popByStar[star] * CONFIG.DEMAND.COMMERCIAL_G_PER_PERSON;
            const supply = this.buildings
                .filter(b => b.type === 'commercial' && b.star === star)
                .reduce((sum, b) => sum + b.maxSlots * b.supplyPerSlot, 0);
            totalDemand += demand;
            totalSupply += supply;
        }

        // R_商业 = G_供应 / max(G_需求, 1)
        const R_commercial = totalDemand > 0
            ? Math.min(1, totalSupply / totalDemand)
            : 1;

        return R_commercial;
    }

    /**
     * 综合满意度计算
     * S_满意 = clamp(B_基础 + Σ W_i * (P_i - 0.5), 0, 1)
     */
    _updateSatisfaction() {
        const satCfg = CONFIG.SATISFACTION;
        const W = satCfg.WEIGHTS;

        // 计算各维度评分
        const scores = {
            residential: this._calcResidentialSatisfaction(),
            office:      this._calcOfficeSatisfaction(),
            commercial:  this._calcCommercialSatisfaction(),
            medical:     0.5,   // 待实现
            police:      0.5,   // 待实现
            fire:        0.5,   // 待实现
            environment: 0.5,   // 待实现
            traffic:     0.5,   // 待实现
            education:   0.5,   // 待实现
        };

        // 加权求和: B_基础 + Σ W_i * (P_i - 0.5)
        let weighted = satCfg.BASE;
        for (const [dim, weight] of Object.entries(W)) {
            weighted += weight * (scores[dim] - 0.5);
        }

        this.satisfaction = clamp(weighted, 0, 1);
        this.satisfactionDetail = scores;
    }


    // ========== 主循环 Tick ==========

    tick() {
        if (this.speed === 0) return;

        this.tickCount++;

        // 每tick: 更新需求
        this._updateResidentialDemand();
        this._updateCommercialDemand();
        this._updateOfficeDemand();
        this._smoothDemandBars();
        this._updateSatisfaction();

        // 自然经验: 由外部主循环根据真实墙钟调用 tryNaturalExp()
        // （不在tick内做，避免加速时多次触发）

        // 每天结算
        if (this.tickCount % CONFIG.TIME.TICKS_PER_DAY === 0) {
            this.day++;
            this._dailyEconomyTick();

            // 商户补充 (商业建筑有空位时)
            for (const building of this.buildings.filter(b => b.type === 'commercial')) {
                const currentShops = this.shops.filter(s => s.buildingId === building.id).length;
                if (currentShops < building.maxSlots && Math.random() < 0.3) {
                    this._generateShopsForBuilding({
                        ...building,
                        maxSlots: 1,
                        shops: building.shops,
                    });
                }
            }
        }
    }

    // ========== 查询接口 ==========

    getBuildingAt(col, row) {
        const id = this.grid[row]?.[col];
        if (!id) return null;
        return this.buildings.find(b => b.id === id);
    }

    getBuildingInfo(building) {
        if (!building) return null;

        const info = {
            id: building.id,
            name: `${building.icon} ${building.name}`,
            type: building.type,
            star: building.star,
            maintenance: building.maintenance,
            builtDay: building.builtDay,
        };

        if (this._isResidentialType(building.type)) {
            info.families = `${building.occupants.length} / ${building.maxFamilies}`;
            info.population = 0;
            for (const fid of building.occupants) {
                const fam = this.families.find(f => f.id === fid);
                if (fam) info.population += fam.size;
            }
        } else if (building.type === 'commercial') {
            const activeShops = this.shops.filter(s => s.buildingId === building.id);
            info.shops = `${activeShops.length} / ${building.maxSlots}`;
            // 简化列表（兼容旧 tooltip）
            info.shopList = activeShops.map(s => ({
                name: `${s.icon} ${s.name}`,
                star: s.star.toFixed(1),
                revenue: `¥${Math.floor(s.dailyRevenue).toLocaleString()}`,
                asset: `¥${Math.floor(s.asset).toLocaleString()}`,
            }));
            // 详细列表（供选中面板使用）
            info.shopDetails = activeShops.map(s => {
                const profit = s.dailyRevenue - s.dailyCost;
                return {
                    id: s.id,
                    icon: s.icon,
                    name: s.name,
                    industryName: s.industry ? s.industry.name : s.name,
                    starGroup: s.industry ? s.industry.starGroup : 1,
                    star: s.star.toFixed(1),
                    dailyRevenue: Math.floor(s.dailyRevenue).toLocaleString(),
                    dailyCost: Math.floor(s.dailyCost).toLocaleString(),
                    profit: Math.floor(profit).toLocaleString(),
                    asset: Math.floor(s.asset).toLocaleString(),
                    openDay: s.openDay,
                    negDays: s.negDays || 0,
                    tags: (s.tags || []).map(t => t.name),
                };
            });
        } else if (building.type === 'office') {
            info.jobs = building.maxJobs;
            info.workers = building.workers || 0;
            info.jobDist = building.jobDistribution;
        } else if (this._isServiceType(building.type)) {
            // 公共服务建筑
            info.serviceCategory = building.serviceCategory;
            info.coverage = building.coverage;
            info.effect = building.effect;
            info.tier = building.tier;
            const categoryNames = {
                medical: '医疗', police: '治安', fire: '消防',
                education: '教育', park: '环境'
            };
            info.categoryName = categoryNames[building.type] || building.type;
        }

        return info;
    }

    getStats() {
        const settledFamilies = this.families.filter(f => !f.homeless).length;
        const waitingFamilies = this.families.filter(f => f.homeless).length;
        return {
            money: this.money,
            population: this.totalPopulation,  // 只包含已入住家庭的人口
            families: settledFamilies,          // 已入住家庭数
            waitingFamilies: waitingFamilies,   // 等待队列中的家庭数
            day: this.day,
            level: this.level,
            satisfaction: this.satisfaction,
            satisfactionDetail: this.satisfactionDetail,
            dailyIncome: this.dailyIncome,
            dailyExpense: this.dailyExpense,
            shopCount: this.shops.length,
            employmentRate: this.employmentRate,
            buildings: {
                residential: this.buildings.filter(b => this._isResidentialType(b.type)).length,
                commercial: this.buildings.filter(b => b.type === 'commercial').length,
                office: this.buildings.filter(b => b.type === 'office').length,
            },
        };
    }
}
