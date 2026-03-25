/**
 * config-panel.js - 可微调数值配置面板
 * 暴露所有关键数值供策划调整
 */

// 深拷贝工具：支持 Infinity / -Infinity / NaN（JSON.stringify 会丢失这些值）
function deepCloneConfig(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(item => deepCloneConfig(item));
    const result = {};
    for (const key of Object.keys(obj)) {
        result[key] = deepCloneConfig(obj[key]);
    }
    return result;
}

// 保存一份原始默认值用于恢复（可被"设为默认值"功能覆盖）
let CONFIG_DEFAULTS = deepCloneConfig(CONFIG);

// localStorage key，用于持久化自定义默认值
const CONFIG_DEFAULTS_STORAGE_KEY = 'city-sim-custom-defaults';

// 启动时尝试从 localStorage 加载自定义默认值
(function loadCustomDefaults() {
    try {
        // 先检测 localStorage 是否可用（file:// 协议下可能不可用）
        const testKey = '__ls_test__';
        localStorage.setItem(testKey, '1');
        localStorage.removeItem(testKey);

        const saved = localStorage.getItem(CONFIG_DEFAULTS_STORAGE_KEY);
        if (!saved) return;
        const parsed = JSON.parse(saved);
        // parsed 结构: { "path": value, ... }
        let loadedCount = 0;
        for (const [path, val] of Object.entries(parsed)) {
            const realVal = val === "Infinity" ? Infinity : val === "-Infinity" ? -Infinity : val;
            _setNestedValue(CONFIG_DEFAULTS, path, realVal);
            // 同时将自定义默认值应用到 CONFIG（使启动时就用自定义默认值）
            _setNestedValue(CONFIG, path, realVal);
            loadedCount++;
        }
        // 重算等级累计经验
        const table = CONFIG.LEVEL.TABLE;
        table[0].cumExp = 0;
        for (let i = 1; i < table.length; i++) {
            table[i].cumExp = table[i - 1].cumExp + table[i - 1].nextExp;
        }
        console.log(`[config-panel] Loaded ${loadedCount} custom default values from localStorage`);
    } catch (e) {
        console.warn('[config-panel] 加载自定义默认值失败 (localStorage可能不可用):', e.message);
    }
})();

// 根据 path 字符串设置嵌套对象的值
function _setNestedValue(obj, path, value) {
    const keys = path.split('.');
    let cur = obj;
    for (let i = 0; i < keys.length - 1; i++) {
        if (cur[keys[i]] == null) return;
        cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = value;
}

/**
 * 数值表定义：每一项描述一个可调数值
 * path: 在CONFIG中的路径
 * label: 中文描述
 * type: number | select
 * min/max/step: 数值范围
 * group: 分组名
 */
const CONFIG_SCHEMA = [
    // ===== 时间 =====
    { group: '⏱️ 时间与节奏', path: 'TIME.TICK_INTERVAL', label: '基础Tick间隔(ms)', min: 50, max: 500, step: 10 },
    { group: '⏱️ 时间与节奏', path: 'TIME.TICKS_PER_DAY', label: '每天Tick数', min: 5, max: 120, step: 1 },
    { group: '⏱️ 时间与节奏', path: 'TIME.NATURAL_EXP_REAL_SEC', label: '自然经验结算间隔(秒)', min: 1, max: 60, step: 1 },

    // ===== 初始资金 =====
    { group: '💰 初始资金', path: 'INITIAL_MONEY', label: '初始资金', min: 10000, max: 10000000, step: 10000 },

    // ===== 满意度 =====
    { group: '😊 满意度', path: 'SATISFACTION.BASE', label: '基础满意度 B_基础', min: 0, max: 1, step: 0.01 },
    { group: '😊 满意度', path: 'SATISFACTION.MOVE_IN_THRESHOLD', label: '搬入满意度门槛', min: 0, max: 1, step: 0.01 },
    { group: '😊 满意度', path: 'SATISFACTION.MOVE_IN_LAMBDA', label: '搬入速度系数 λ', min: 0.1, max: 20, step: 0.1 },

    // ===== 满意度维度权重 =====
    { group: '😊 满意度维度权重', path: 'SATISFACTION.WEIGHTS.residential', label: '住宅维度权重', min: 0, max: 1, step: 0.05 },
    { group: '😊 满意度维度权重', path: 'SATISFACTION.WEIGHTS.office', label: '办公维度权重', min: 0, max: 1, step: 0.05 },
    { group: '😊 满意度维度权重', path: 'SATISFACTION.WEIGHTS.commercial', label: '商业维度权重', min: 0, max: 1, step: 0.05 },
    { group: '😊 满意度维度权重', path: 'SATISFACTION.WEIGHTS.medical', label: '医疗维度权重(待实现)', min: 0, max: 1, step: 0.05 },
    { group: '😊 满意度维度权重', path: 'SATISFACTION.WEIGHTS.police', label: '治安维度权重(待实现)', min: 0, max: 1, step: 0.05 },
    { group: '😊 满意度维度权重', path: 'SATISFACTION.WEIGHTS.fire', label: '消防维度权重(待实现)', min: 0, max: 1, step: 0.05 },
    { group: '😊 满意度维度权重', path: 'SATISFACTION.WEIGHTS.environment', label: '环境维度权重(待实现)', min: 0, max: 1, step: 0.05 },
    { group: '😊 满意度维度权重', path: 'SATISFACTION.WEIGHTS.traffic', label: '交通维度权重(待实现)', min: 0, max: 1, step: 0.05 },
    { group: '😊 满意度维度权重', path: 'SATISFACTION.WEIGHTS.education', label: '教育维度权重(待实现)', min: 0, max: 1, step: 0.05 },

    // ===== 住宅满意度子权重 =====
    { group: '🏠 住宅满意度', path: 'SATISFACTION.RESIDENTIAL.W_STAR_MATCH', label: '星级匹配权重 w1', min: 0, max: 1, step: 0.05 },
    { group: '🏠 住宅满意度', path: 'SATISFACTION.RESIDENTIAL.W_COMFORT_MATCH', label: '舒适度匹配权重 w2', min: 0, max: 1, step: 0.05 },
    { group: '🏠 住宅满意度', path: 'SATISFACTION.RESIDENTIAL.W_COVERAGE', label: '住房覆盖权重 w3', min: 0, max: 1, step: 0.05 },

    // ===== 办公满意度子权重 =====
    { group: '💼 办公满意度', path: 'SATISFACTION.OFFICE.W_JOB_MATCH', label: '就业匹配度权重', min: 0, max: 1, step: 0.05 },
    { group: '💼 办公满意度', path: 'SATISFACTION.OFFICE.W_EMPLOYMENT', label: '就业率权重', min: 0, max: 1, step: 0.05 },
    { group: '💼 办公满意度', path: 'SATISFACTION.OFFICE.DEFAULT_JOB_MATCH', label: '就业匹配度默认值', min: 0, max: 1, step: 0.05 },

    // ===== 等级经验 =====
    { group: '📈 城市等级', path: 'LEVEL.TABLE.0.nextExp', label: 'Lv1→2 所需经验', min: 10, max: 2000, step: 10 },
    { group: '📈 城市等级', path: 'LEVEL.TABLE.1.nextExp', label: 'Lv2→3 所需经验', min: 10, max: 2000, step: 10 },
    { group: '📈 城市等级', path: 'LEVEL.TABLE.2.nextExp', label: 'Lv3→4 所需经验', min: 10, max: 2000, step: 10 },
    { group: '📈 城市等级', path: 'LEVEL.TABLE.3.nextExp', label: 'Lv4→5 所需经验', min: 10, max: 2000, step: 10 },
    { group: '📈 城市等级', path: 'LEVEL.TABLE.4.nextExp', label: 'Lv5→6 所需经验', min: 10, max: 2000, step: 10 },
    { group: '📈 城市等级', path: 'LEVEL.TABLE.5.nextExp', label: 'Lv6→7 所需经验', min: 10, max: 2000, step: 10 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.res1', label: '首建1星住宅经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.com1', label: '首建1星商业经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.off1', label: '首建1星办公经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.res2', label: '首建2星住宅经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.com2', label: '首建2星商业经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.off2', label: '首建2星办公经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.res3', label: '首建3星住宅经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.com3', label: '首建3星商业经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.off3', label: '首建3星办公经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.resHD1', label: '首建1星公寓经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.resHD2', label: '首建2星公寓经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.resHD3', label: '首建3星公寓经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.medical1', label: '首建社区诊所经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.education1', label: '首建小学经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.police1', label: '首建治安岗亭经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.fire1', label: '首建小型消防站经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.park1', label: '首建小公园经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.medical2', label: '首建综合医院经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.police2', label: '首建警察分局经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.fire2', label: '首建区域消防局经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.education2', label: '首建中学经验', min: 0, max: 200, step: 1 },
    { group: '📈 城市等级', path: 'LEVEL.FIRST_BUILD_EXP.park2', label: '首建大型公园经验', min: 0, max: 200, step: 1 },

    // ===== 建筑 - 住宅 =====
    { group: '🏠 住宅建筑', path: 'BUILDINGS.residential.1.cost', label: '1星住宅造价', min: 1000, max: 200000, step: 1000 },
    { group: '🏠 住宅建筑', path: 'BUILDINGS.residential.1.maintenance', label: '1星住宅日维护费', min: 0, max: 5000, step: 10 },
    { group: '🏠 住宅建筑', path: 'BUILDINGS.residential.1.families', label: '1星住宅容纳家庭数', min: 1, max: 20, step: 1 },
    { group: '🏠 住宅建筑', path: 'BUILDINGS.residential.2.cost', label: '2星住宅造价', min: 1000, max: 500000, step: 1000 },
    { group: '🏠 住宅建筑', path: 'BUILDINGS.residential.2.maintenance', label: '2星住宅日维护费', min: 0, max: 5000, step: 10 },
    { group: '🏠 住宅建筑', path: 'BUILDINGS.residential.2.families', label: '2星住宅容纳家庭数', min: 1, max: 30, step: 1 },
    { group: '🏠 住宅建筑', path: 'BUILDINGS.residential.3.cost', label: '3星住宅造价', min: 1000, max: 1000000, step: 1000 },
    { group: '🏠 住宅建筑', path: 'BUILDINGS.residential.3.maintenance', label: '3星住宅日维护费', min: 0, max: 10000, step: 10 },
    { group: '🏠 住宅建筑', path: 'BUILDINGS.residential.3.families', label: '3星住宅容纳家庭数', min: 1, max: 20, step: 1 },

    // ===== 建筑 - 高密度住宅 =====
    { group: '🏢 高密度住宅', path: 'BUILDINGS.residentialHD.1.cost', label: '1星公寓造价', min: 1000, max: 500000, step: 1000 },
    { group: '🏢 高密度住宅', path: 'BUILDINGS.residentialHD.1.maintenance', label: '1星公寓日维护费', min: 0, max: 5000, step: 10 },
    { group: '🏢 高密度住宅', path: 'BUILDINGS.residentialHD.1.families', label: '1星公寓容纳家庭数', min: 1, max: 50, step: 1 },
    { group: '🏢 高密度住宅', path: 'BUILDINGS.residentialHD.2.cost', label: '2星公寓造价', min: 1000, max: 1000000, step: 1000 },
    { group: '🏢 高密度住宅', path: 'BUILDINGS.residentialHD.2.maintenance', label: '2星公寓日维护费', min: 0, max: 10000, step: 10 },
    { group: '🏢 高密度住宅', path: 'BUILDINGS.residentialHD.2.families', label: '2星公寓容纳家庭数', min: 1, max: 80, step: 1 },
    { group: '🏢 高密度住宅', path: 'BUILDINGS.residentialHD.3.cost', label: '3星公寓造价', min: 1000, max: 2000000, step: 1000 },
    { group: '🏢 高密度住宅', path: 'BUILDINGS.residentialHD.3.maintenance', label: '3星公寓日维护费', min: 0, max: 20000, step: 10 },
    { group: '🏢 高密度住宅', path: 'BUILDINGS.residentialHD.3.families', label: '3星公寓容纳家庭数', min: 1, max: 60, step: 1 },

    // ===== 建筑 - 商业 =====
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.1.cost', label: '1星商业造价', min: 1000, max: 200000, step: 1000 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.1.maintenance', label: '1星商业日维护费', min: 0, max: 5000, step: 10 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.1.slots', label: '1星商业商户槽位', min: 1, max: 10, step: 1 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.1.supplyPerSlot', label: '1星商业每槽供给', min: 1, max: 200, step: 1 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.2.cost', label: '2星商业造价', min: 1000, max: 500000, step: 1000 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.2.maintenance', label: '2星商业日维护费', min: 0, max: 5000, step: 10 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.2.slots', label: '2星商业商户槽位', min: 1, max: 10, step: 1 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.2.supplyPerSlot', label: '2星商业每槽供给', min: 1, max: 200, step: 1 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.3.cost', label: '3星商业造价', min: 1000, max: 1000000, step: 1000 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.3.maintenance', label: '3星商业日维护费', min: 0, max: 10000, step: 10 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.3.slots', label: '3星商业商户槽位', min: 1, max: 10, step: 1 },
    { group: '🏪 商业建筑', path: 'BUILDINGS.commercial.3.supplyPerSlot', label: '3星商业每槽供给', min: 1, max: 500, step: 1 },

    // ===== 建筑 - 办公 =====
    { group: '🏢 办公建筑', path: 'BUILDINGS.office.1.cost', label: '1星办公造价', min: 1000, max: 200000, step: 1000 },
    { group: '🏢 办公建筑', path: 'BUILDINGS.office.1.maintenance', label: '1星办公日维护费', min: 0, max: 5000, step: 10 },
    { group: '🏢 办公建筑', path: 'BUILDINGS.office.1.jobs', label: '1星办公岗位数', min: 1, max: 100, step: 1 },
    { group: '🏢 办公建筑', path: 'BUILDINGS.office.2.cost', label: '2星办公造价', min: 1000, max: 500000, step: 1000 },
    { group: '🏢 办公建筑', path: 'BUILDINGS.office.2.maintenance', label: '2星办公日维护费', min: 0, max: 5000, step: 10 },
    { group: '🏢 办公建筑', path: 'BUILDINGS.office.2.jobs', label: '2星办公岗位数', min: 1, max: 100, step: 1 },
    { group: '🏢 办公建筑', path: 'BUILDINGS.office.3.cost', label: '3星办公造价', min: 1000, max: 1000000, step: 1000 },
    { group: '🏢 办公建筑', path: 'BUILDINGS.office.3.maintenance', label: '3星办公日维护费', min: 0, max: 10000, step: 10 },
    { group: '🏢 办公建筑', path: 'BUILDINGS.office.3.jobs', label: '3星办公岗位数', min: 1, max: 100, step: 1 },

    // ===== 需求系统 =====
    { group: '📊 需求系统', path: 'DEMAND.SMOOTH_SPEED', label: '需求条平滑速度', min: 0.01, max: 1, step: 0.01 },
    { group: '📊 需求系统', path: 'DEMAND.RESIDENTIAL_K.1', label: '住宅1星队列上限K', min: 1, max: 200, step: 1 },
    { group: '📊 需求系统', path: 'DEMAND.RESIDENTIAL_K.2', label: '住宅2星队列上限K', min: 1, max: 200, step: 1 },
    { group: '📊 需求系统', path: 'DEMAND.RESIDENTIAL_K.3', label: '住宅3星队列上限K', min: 1, max: 200, step: 1 },
    { group: '📊 需求系统', path: 'DEMAND.COMMERCIAL_G_PER_PERSON', label: '每人商业需求值G', min: 0.1, max: 10, step: 0.1 },
    { group: '📊 需求系统', path: 'DEMAND.COMMERCIAL_K.1', label: '商业1星缺口上限K', min: 1, max: 500, step: 1 },
    { group: '📊 需求系统', path: 'DEMAND.COMMERCIAL_K.2', label: '商业2星缺口上限K', min: 1, max: 500, step: 1 },
    { group: '📊 需求系统', path: 'DEMAND.COMMERCIAL_K.3', label: '商业3星缺口上限K', min: 1, max: 500, step: 1 },
    { group: '📊 需求系统', path: 'DEMAND.OFFICE_G_PER_PERSON', label: '每人办公需求值G', min: 0.1, max: 10, step: 0.1 },
    { group: '📊 需求系统', path: 'DEMAND.OFFICE_K.1', label: '办公1星缺口上限K', min: 1, max: 500, step: 1 },
    { group: '📊 需求系统', path: 'DEMAND.OFFICE_K.2', label: '办公2星缺口上限K', min: 1, max: 500, step: 1 },
    { group: '📊 需求系统', path: 'DEMAND.OFFICE_K.3', label: '办公3星缺口上限K', min: 1, max: 500, step: 1 },

    // ===== 居民 =====
    { group: '👤 居民配置', path: 'CITIZEN.FAMILY_SIZE.min', label: '家庭最小人口', min: 1, max: 5, step: 1 },
    { group: '👤 居民配置', path: 'CITIZEN.FAMILY_SIZE.max', label: '家庭最大人口', min: 2, max: 10, step: 1 },
    { group: '👤 居民配置', path: 'CITIZEN.INITIAL_WEALTH.min', label: '初始财富下限', min: 0, max: 100000, step: 1000 },
    { group: '👤 居民配置', path: 'CITIZEN.INITIAL_WEALTH.max', label: '初始财富上限', min: 1000, max: 500000, step: 1000 },
    { group: '👤 居民配置', path: 'CITIZEN.DAILY_WAGE.low', label: '低级岗位日薪', min: 10, max: 5000, step: 10 },
    { group: '👤 居民配置', path: 'CITIZEN.DAILY_WAGE.mid', label: '中级岗位日薪', min: 10, max: 10000, step: 10 },
    { group: '👤 居民配置', path: 'CITIZEN.DAILY_WAGE.high', label: '高级岗位日薪', min: 10, max: 20000, step: 10 },
    { group: '👤 居民配置', path: 'CITIZEN.DAILY_EXPENSE', label: '居民每日消费基数', min: 10, max: 5000, step: 10 },

    // ===== 搬入家庭财富分布 (各城市等级) =====
    // 每个城市等级有若干财富区间，weight 控制抽中该区间的概率
    // 财富决定星级: <20w → 1星, 20w-100w → 2星, >100w → 3星
    { group: '🏙️ Lv1 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.1.0.weight', label: '低财富区间权重', min: 0, max: 1, step: 0.05 },

    { group: '🏙️ Lv2 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.2.0.weight', label: '低财富(→1星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv2 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.2.1.weight', label: '中财富(→2星)权重', min: 0, max: 1, step: 0.05 },

    { group: '🏙️ Lv3 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.3.0.weight', label: '低财富(→1星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv3 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.3.1.weight', label: '中财富(→2星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv3 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.3.2.weight', label: '高财富(→3星)权重', min: 0, max: 1, step: 0.05 },

    { group: '🏙️ Lv4 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.4.0.weight', label: '低财富(→1星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv4 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.4.1.weight', label: '中财富(→2星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv4 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.4.2.weight', label: '高财富(→3星)权重', min: 0, max: 1, step: 0.05 },

    { group: '🏙️ Lv5 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.5.0.weight', label: '低财富(→1星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv5 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.5.1.weight', label: '中财富(→2星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv5 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.5.2.weight', label: '高财富(→3星)权重', min: 0, max: 1, step: 0.05 },

    { group: '🏙️ Lv6 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.6.0.weight', label: '低财富(→1星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv6 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.6.1.weight', label: '中财富(→2星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv6 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.6.2.weight', label: '高财富(→3星)权重', min: 0, max: 1, step: 0.05 },

    { group: '🏙️ Lv7 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.7.0.weight', label: '低财富(→1星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv7 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.7.1.weight', label: '中财富(→2星)权重', min: 0, max: 1, step: 0.05 },
    { group: '🏙️ Lv7 搬入财富分布', path: 'CITIZEN.MOVE_IN_WEALTH.7.2.weight', label: '高财富(→3星)权重', min: 0, max: 1, step: 0.05 },

    // ===== 经济 =====
    { group: '💹 经济系统', path: 'ECONOMY.SHOP_DAILY_COST', label: '商户每日固定成本', min: 10, max: 10000, step: 10 },
    { group: '💹 经济系统', path: 'ECONOMY.BANKRUPTCY_DAYS', label: '倒闭判定天数', min: 5, max: 120, step: 1 },
    { group: '💹 经济系统', path: 'ECONOMY.TAX_RATE.BUSINESS', label: '营业税率', min: 0, max: 0.5, step: 0.01 },
    { group: '💹 经济系统', path: 'ECONOMY.TAX_RATE.INCOME', label: '个税税率', min: 0, max: 0.5, step: 0.01 },
    { group: '💹 经济系统', path: 'ECONOMY.TAX_RATE.PROPERTY', label: '房产税率', min: 0, max: 0.5, step: 0.01 },
    { group: '💹 经济系统', path: 'ECONOMY.SHOP_BASE_REVENUE.1', label: '1星商户基础日收入', min: 100, max: 20000, step: 100 },
    { group: '💹 经济系统', path: 'ECONOMY.SHOP_BASE_REVENUE.2', label: '2星商户基础日收入', min: 100, max: 50000, step: 100 },
    { group: '💹 经济系统', path: 'ECONOMY.SHOP_BASE_REVENUE.3', label: '3星商户基础日收入', min: 100, max: 100000, step: 100 },
    { group: '💹 经济系统', path: 'ECONOMY.REVENUE_POP_FACTOR', label: '收入人口影响系数', min: 0, max: 5, step: 0.1 },

    // ===== 公共服务 - 医疗 =====
    { group: '🏥 医疗建筑', path: 'SERVICE.medical.1.cost', label: '社区诊所造价', min: 1000, max: 100000, step: 1000 },
    { group: '🏥 医疗建筑', path: 'SERVICE.medical.1.maintenance', label: '社区诊所日维护费', min: 0, max: 5000, step: 10 },
    { group: '🏥 医疗建筑', path: 'SERVICE.medical.1.coverage', label: '社区诊所覆盖人口', min: 50, max: 2000, step: 50 },
    { group: '🏥 医疗建筑', path: 'SERVICE.medical.1.effect', label: '社区诊所满意度加成', min: 0, max: 0.2, step: 0.01 },
    { group: '🏥 医疗建筑', path: 'SERVICE.medical.2.cost', label: '综合医院造价', min: 10000, max: 500000, step: 5000 },
    { group: '🏥 医疗建筑', path: 'SERVICE.medical.2.maintenance', label: '综合医院日维护费', min: 0, max: 10000, step: 50 },
    { group: '🏥 医疗建筑', path: 'SERVICE.medical.2.coverage', label: '综合医院覆盖人口', min: 100, max: 5000, step: 100 },
    { group: '🏥 医疗建筑', path: 'SERVICE.medical.2.effect', label: '综合医院满意度加成', min: 0, max: 0.3, step: 0.01 },

    // ===== 公共服务 - 治安 =====
    { group: '🚔 治安建筑', path: 'SERVICE.police.1.cost', label: '治安岗亭造价', min: 1000, max: 100000, step: 1000 },
    { group: '🚔 治安建筑', path: 'SERVICE.police.1.maintenance', label: '治安岗亭日维护费', min: 0, max: 5000, step: 10 },
    { group: '🚔 治安建筑', path: 'SERVICE.police.1.coverage', label: '治安岗亭覆盖人口', min: 50, max: 2000, step: 50 },
    { group: '🚔 治安建筑', path: 'SERVICE.police.1.effect', label: '治安岗亭满意度加成', min: 0, max: 0.2, step: 0.01 },
    { group: '🚔 治安建筑', path: 'SERVICE.police.2.cost', label: '警察分局造价', min: 10000, max: 500000, step: 5000 },
    { group: '🚔 治安建筑', path: 'SERVICE.police.2.maintenance', label: '警察分局日维护费', min: 0, max: 10000, step: 50 },
    { group: '🚔 治安建筑', path: 'SERVICE.police.2.coverage', label: '警察分局覆盖人口', min: 100, max: 5000, step: 100 },
    { group: '🚔 治安建筑', path: 'SERVICE.police.2.effect', label: '警察分局满意度加成', min: 0, max: 0.3, step: 0.01 },

    // ===== 公共服务 - 消防 =====
    { group: '🚒 消防建筑', path: 'SERVICE.fire.1.cost', label: '小型消防站造价', min: 1000, max: 100000, step: 1000 },
    { group: '🚒 消防建筑', path: 'SERVICE.fire.1.maintenance', label: '小型消防站日维护费', min: 0, max: 5000, step: 10 },
    { group: '🚒 消防建筑', path: 'SERVICE.fire.1.coverage', label: '小型消防站覆盖人口', min: 50, max: 2000, step: 50 },
    { group: '🚒 消防建筑', path: 'SERVICE.fire.1.effect', label: '小型消防站满意度加成', min: 0, max: 0.2, step: 0.01 },
    { group: '🚒 消防建筑', path: 'SERVICE.fire.2.cost', label: '区域消防局造价', min: 10000, max: 500000, step: 5000 },
    { group: '🚒 消防建筑', path: 'SERVICE.fire.2.maintenance', label: '区域消防局日维护费', min: 0, max: 10000, step: 50 },
    { group: '🚒 消防建筑', path: 'SERVICE.fire.2.coverage', label: '区域消防局覆盖人口', min: 100, max: 5000, step: 100 },
    { group: '🚒 消防建筑', path: 'SERVICE.fire.2.effect', label: '区域消防局满意度加成', min: 0, max: 0.3, step: 0.01 },

    // ===== 公共服务 - 教育 =====
    { group: '🏫 教育建筑', path: 'SERVICE.education.1.cost', label: '小学造价', min: 1000, max: 100000, step: 1000 },
    { group: '🏫 教育建筑', path: 'SERVICE.education.1.maintenance', label: '小学日维护费', min: 0, max: 5000, step: 10 },
    { group: '🏫 教育建筑', path: 'SERVICE.education.1.coverage', label: '小学覆盖人口', min: 50, max: 2000, step: 50 },
    { group: '🏫 教育建筑', path: 'SERVICE.education.1.effect', label: '小学满意度加成', min: 0, max: 0.2, step: 0.01 },
    { group: '🏫 教育建筑', path: 'SERVICE.education.2.cost', label: '中学造价', min: 10000, max: 500000, step: 5000 },
    { group: '🏫 教育建筑', path: 'SERVICE.education.2.maintenance', label: '中学日维护费', min: 0, max: 10000, step: 50 },
    { group: '🏫 教育建筑', path: 'SERVICE.education.2.coverage', label: '中学覆盖人口', min: 100, max: 5000, step: 100 },
    { group: '🏫 教育建筑', path: 'SERVICE.education.2.effect', label: '中学满意度加成', min: 0, max: 0.3, step: 0.01 },

    // ===== 公共服务 - 环境 =====
    { group: '🌳 环境建筑', path: 'SERVICE.park.1.cost', label: '小公园造价', min: 1000, max: 100000, step: 1000 },
    { group: '🌳 环境建筑', path: 'SERVICE.park.1.maintenance', label: '小公园日维护费', min: 0, max: 5000, step: 10 },
    { group: '🌳 环境建筑', path: 'SERVICE.park.1.coverage', label: '小公园覆盖人口', min: 50, max: 2000, step: 50 },
    { group: '🌳 环境建筑', path: 'SERVICE.park.1.effect', label: '小公园满意度加成', min: 0, max: 0.2, step: 0.01 },
    { group: '🌳 环境建筑', path: 'SERVICE.park.2.cost', label: '大型公园造价', min: 10000, max: 500000, step: 5000 },
    { group: '🌳 环境建筑', path: 'SERVICE.park.2.maintenance', label: '大型公园日维护费', min: 0, max: 10000, step: 50 },
    { group: '🌳 环境建筑', path: 'SERVICE.park.2.coverage', label: '大型公园覆盖人口', min: 100, max: 5000, step: 100 },
    { group: '🌳 环境建筑', path: 'SERVICE.park.2.effect', label: '大型公园满意度加成', min: 0, max: 0.3, step: 0.01 },
];

// ===== 工具函数 =====

function getConfigValue(path) {
    const keys = path.split('.');
    let obj = CONFIG;
    for (const k of keys) {
        if (obj == null) return undefined;
        obj = obj[k];
    }
    return obj;
}

function setConfigValue(path, value) {
    const keys = path.split('.');
    let obj = CONFIG;
    for (let i = 0; i < keys.length - 1; i++) {
        obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;
}

function getDefaultValue(path) {
    const keys = path.split('.');
    let obj = CONFIG_DEFAULTS;
    for (const k of keys) {
        if (obj == null) return undefined;
        obj = obj[k];
    }
    return obj;
}

// ===== 面板渲染 =====

function renderConfigPanel() {
    const container = document.getElementById('config-panel-content');
    if (!container) return;

    // 按group分组
    const groups = {};
    for (const item of CONFIG_SCHEMA) {
        if (!groups[item.group]) groups[item.group] = [];
        groups[item.group].push(item);
    }

    let html = '';
    for (const [groupName, items] of Object.entries(groups)) {
        html += `<div class="config-group">`;
        html += `<div class="config-group-header" onclick="this.parentElement.classList.toggle('collapsed')">${groupName}</div>`;
        html += `<div class="config-group-body">`;
        for (const item of items) {
            const val = getConfigValue(item.path);
            const def = getDefaultValue(item.path);
            const isChanged = val !== def;
            html += `
                <div class="config-row ${isChanged ? 'changed' : ''}">
                    <label class="config-label" title="${item.path}">${item.label}</label>
                    <input type="number" 
                        class="config-input"
                        data-path="${item.path}"
                        value="${val}"
                        min="${item.min}" max="${item.max}" step="${item.step}">
                    <span class="config-default" title="默认值: ${def}">默认:${def}</span>
                </div>
            `;
        }
        html += `</div></div>`;
    }

    container.innerHTML = html;
}

// ===== 面板操作 =====

function toggleConfigPanel() {
    const panel = document.getElementById('config-panel');
    panel.classList.toggle('hidden');
    if (!panel.classList.contains('hidden')) {
        renderConfigPanel();
    }
}

function applyConfigChanges() {
    const inputs = document.querySelectorAll('.config-input');
    let changeCount = 0;
    for (const input of inputs) {
        const path = input.dataset.path;
        const newVal = parseFloat(input.value);
        const oldVal = getConfigValue(path);
        if (!isNaN(newVal) && newVal !== oldVal) {
            setConfigValue(path, newVal);
            changeCount++;
        }
    }

    // 更新等级表的cumExp (因为nextExp改变后cumExp要同步)
    _recalcLevelCumExp();

    renderConfigPanel(); // 刷新面板高亮

    if (changeCount > 0) {
        if (window.__citySimulator) {
            window.__citySimulator.log(`⚙️ 已应用 ${changeCount} 项数值修改`, 'info');
        }
        // 立即刷新建造面板按钮文字（显示最新的户数/商户/岗位等）
        if (window.__cityUI) {
            window.__cityUI.refreshBuildLocks();
        }
        alert(`已应用 ${changeCount} 项数值修改！\n注意：部分修改（如建筑造价）只影响新建建筑。`);
    } else {
        alert('没有检测到数值变化。');
    }
}

function _recalcLevelCumExp() {
    const table = CONFIG.LEVEL.TABLE;
    table[0].cumExp = 0;
    for (let i = 1; i < table.length; i++) {
        table[i].cumExp = table[i - 1].cumExp + table[i - 1].nextExp;
    }
}

function resetConfigDefaults() {
    if (!confirm('确认恢复所有数值到默认值？')) return;
    // 深拷贝回去（使用支持 Infinity 的深拷贝）
    const fresh = deepCloneConfig(CONFIG_DEFAULTS);
    for (const key of Object.keys(fresh)) {
        CONFIG[key] = fresh[key];
    }
    // 重算等级累计经验
    _recalcLevelCumExp();
    renderConfigPanel();
    if (window.__citySimulator) {
        window.__citySimulator.log('⚙️ 所有数值已恢复默认', 'info');
    }
    if (window.__cityUI) {
        window.__cityUI.refreshBuildLocks();
    }
    alert('已恢复默认数值！');
}

function exportConfig() {
    // 导出当前CONFIG的可调部分为JSON
    const exportObj = {};
    for (const item of CONFIG_SCHEMA) {
        const val = getConfigValue(item.path);
        const def = getDefaultValue(item.path);
        exportObj[item.path] = {
            label: item.label,
            // Infinity 无法被 JSON.stringify 正确处理，转为字符串标记
            value: val === Infinity ? "Infinity" : val === -Infinity ? "-Infinity" : val,
            default: def === Infinity ? "Infinity" : def === -Infinity ? "-Infinity" : def,
        };
    }
    const json = JSON.stringify(exportObj, null, 2);

    // 方案1：下载为文件（最可靠）
    try {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `city-config-${new Date().toISOString().slice(0,10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        alert('数值配置JSON文件已下载！');
    } catch (e1) {
        // 方案2：复制到剪贴板
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(json).then(() => {
                alert('数值配置JSON已复制到剪贴板！');
            }).catch(() => {
                _fallbackExport(json);
            });
        } else {
            _fallbackExport(json);
        }
    }
}

function _fallbackExport(json) {
    // 方案3：弹出文本框供手动复制
    const textarea = document.createElement('textarea');
    textarea.value = json;
    textarea.style.cssText = 'position:fixed;top:10%;left:10%;width:80%;height:70%;z-index:99999;font-size:12px;padding:10px;';
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕ 关闭';
    closeBtn.style.cssText = 'position:fixed;top:8%;right:10%;z-index:100000;padding:8px 16px;font-size:14px;cursor:pointer;';
    closeBtn.onclick = () => { document.body.removeChild(textarea); document.body.removeChild(closeBtn); };
    document.body.appendChild(textarea);
    document.body.appendChild(closeBtn);
    textarea.select();
    alert('请手动复制文本框中的JSON内容（Ctrl+C）');
}

// ===== 导入 JSON 配置 =====

function importConfig() {
    // 创建一个隐藏的文件选择器
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) { document.body.removeChild(fileInput); return; }

        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = JSON.parse(evt.target.result);
                _applyImportedConfig(data);
            } catch (err) {
                alert('❌ JSON 文件解析失败：\n' + err.message);
            }
            document.body.removeChild(fileInput);
        };
        reader.onerror = () => {
            alert('❌ 文件读取失败');
            document.body.removeChild(fileInput);
        };
        reader.readAsText(file);
    });

    fileInput.click();
}

function _applyImportedConfig(data) {
    // 支持两种格式：
    // 格式A（导出格式）: { "path": { label, value, default }, ... }
    // 格式B（简洁格式）: { "path": value, ... }
    let appliedCount = 0;
    let skippedPaths = [];
    const validPaths = new Set(CONFIG_SCHEMA.map(item => item.path));

    for (const [path, entry] of Object.entries(data)) {
        // 检查 path 是否在 CONFIG_SCHEMA 中注册
        if (!validPaths.has(path)) {
            skippedPaths.push(path);
            continue;
        }

        // 提取值：支持两种格式
        let rawVal;
        if (entry !== null && typeof entry === 'object' && 'value' in entry) {
            rawVal = entry.value; // 格式A
        } else {
            rawVal = entry; // 格式B
        }

        // 处理 Infinity 字符串标记
        let numVal;
        if (rawVal === "Infinity") {
            numVal = Infinity;
        } else if (rawVal === "-Infinity") {
            numVal = -Infinity;
        } else {
            numVal = parseFloat(rawVal);
        }

        if (isNaN(numVal) && numVal !== Infinity && numVal !== -Infinity) {
            skippedPaths.push(path + '(值无效)');
            continue;
        }

        setConfigValue(path, numVal);
        appliedCount++;
    }

    // 重算等级累计经验
    _recalcLevelCumExp();
    renderConfigPanel();

    // 反馈结果
    let msg = `✅ 已导入 ${appliedCount} 项配置`;
    if (skippedPaths.length > 0) {
        msg += `\n⚠️ 跳过 ${skippedPaths.length} 项无效路径`;
        if (skippedPaths.length <= 5) {
            msg += ':\n' + skippedPaths.join('\n');
        }
    }
    if (window.__citySimulator) {
        window.__citySimulator.log(`📥 导入了 ${appliedCount} 项配置`, 'info');
    }
    if (window.__cityUI) {
        window.__cityUI.refreshBuildLocks();
    }
    alert(msg);
}

// ===== localStorage 可用性检测 =====

function _isLocalStorageAvailable() {
    try {
        const testKey = '__test_ls__';
        localStorage.setItem(testKey, '1');
        localStorage.removeItem(testKey);
        return true;
    } catch (e) {
        return false;
    }
}

// ===== 设为默认值（将当前参数保存为新的默认值） =====

function setCurrentAsDefault() {
    console.log('[config-panel] setCurrentAsDefault() called');

    // 0. 先把面板上的输入值应用到 CONFIG（用户可能改了参数但没点"应用修改"）
    const inputs = document.querySelectorAll('.config-input');
    for (const input of inputs) {
        const path = input.dataset.path;
        const newVal = parseFloat(input.value);
        if (!isNaN(newVal)) {
            setConfigValue(path, newVal);
        }
    }
    _recalcLevelCumExp();

    // 1. 更新内存中的 CONFIG_DEFAULTS（这一步始终有效）
    CONFIG_DEFAULTS = deepCloneConfig(CONFIG);
    console.log('[config-panel] CONFIG_DEFAULTS updated in memory');

    // 2. 尝试持久化到 localStorage
    const saveObj = {};
    for (const item of CONFIG_SCHEMA) {
        const val = getConfigValue(item.path);
        saveObj[item.path] = val === Infinity ? "Infinity" : val === -Infinity ? "-Infinity" : val;
    }

    let savedToStorage = false;
    if (_isLocalStorageAvailable()) {
        try {
            localStorage.setItem(CONFIG_DEFAULTS_STORAGE_KEY, JSON.stringify(saveObj));
            savedToStorage = true;
            console.log('[config-panel] Saved to localStorage successfully');
        } catch (e) {
            console.warn('[config-panel] localStorage.setItem failed:', e);
        }
    } else {
        console.warn('[config-panel] localStorage not available (file:// protocol?)');
    }

    // 3. 刷新面板（此时所有值都等于默认值，不再高亮）
    renderConfigPanel();

    if (window.__citySimulator) {
        window.__citySimulator.log('⚙️ 当前数值已设为新的默认值', 'info');
    }
    if (window.__cityUI) {
        window.__cityUI.refreshBuildLocks();
    }

    if (savedToStorage) {
        alert('已将当前数值设为默认值！\n刷新页面后将自动使用这组数值。');
    } else {
        alert('已将当前数值设为本次会话的默认值！\n（注意：当前环境不支持持久化存储，刷新页面后会丢失。建议同时导出JSON备份。）');
    }
}

// ===== 清除自定义默认值（恢复出厂设置） =====

function clearCustomDefaults() {
    console.log('[config-panel] clearCustomDefaults() called');

    if (_isLocalStorageAvailable()) {
        try {
            localStorage.removeItem(CONFIG_DEFAULTS_STORAGE_KEY);
        } catch (e) {
            console.warn('[config-panel] localStorage.removeItem failed:', e);
        }
    }

    alert('已清除自定义默认值！\n页面将刷新以恢复内置默认值。');
    location.reload();
}

// 页面加载后自动初始化面板
window.addEventListener('DOMContentLoaded', () => {
    renderConfigPanel();
});
