/**
 * config.js - 城市模拟器核心配置数据
 * 所有数值均来自数值策划案文档
 */

const CONFIG = {
    // ========== 地图配置 ==========
    MAP: {
        GRID_SIZE: 40,      // 每格像素
        COLS: 50,           // 地图列数
        ROWS: 35,           // 地图行数
    },

    // ========== 时间配置 ==========
    TIME: {
        TICK_INTERVAL: 100,         // 基础tick间隔(ms)
        TICKS_PER_DAY: 30,          // 每天tick数
        NATURAL_EXP_REAL_SEC: 10,   // 自然经验结算间隔(真实秒)，不受加速影响
    },

    // ========== 初始资金 ==========
    INITIAL_MONEY: 500000,

    // ========== 满意度配置 ==========
    // 公式: S_满意 = clamp(B_基础 + Σ W_i * (P_i - 0.5), 0, 1)
    SATISFACTION: {
        BASE: 0.50,             // 基础满意度 B_基础
        MOVE_IN_THRESHOLD: 0.40, // S_门槛: 开始愿意搬入的满意度阈值
        MOVE_IN_LAMBDA: 2.0,    // λ: 搬入速度系数 (每tick生成家庭数的基础)

        // ---- 各维度权重 W_i ----
        // 尚未细化的维度权重设为0，其P_i固定为0.5，不影响总分
        WEIGHTS: {
            residential: 0.25,   // 住宅
            office:      0.25,   // 办公
            commercial:  0.25,   // 商业
            medical:     0,      // 医疗 (待实现)
            police:      0,      // 治安 (待实现)
            fire:        0,      // 消防 (待实现)
            environment: 0,      // 环境 (待实现)
            traffic:     0,      // 交通 (待实现)
            education:   0,      // 教育 (待实现)
        },

        // ---- 住宅维度子权重 ----
        // S_住宅 = w1 * S_星级 + w2 * S_舒适 + w3 * C_覆盖
        RESIDENTIAL: {
            W_STAR_MATCH:    0.35,  // 星级匹配权重 w1
            W_COMFORT_MATCH: 0.25,  // 舒适度匹配权重 w2
            W_COVERAGE:      0.40,  // 住房覆盖得分权重 w3

            // 星级匹配得分表: STAR_MATCH[家庭等级][住宅星级]
            // 家庭等级: 1=1-2级家庭, 2=3-4级家庭, 3=5级家庭
            STAR_MATCH: {
                1: { 1: 1.0, 2: 0.8, 3: 0.4 },
                2: { 1: 0.6, 2: 1.0, 3: 0.8 },
                3: { 1: 0.2, 2: 0.7, 3: 1.0 },
            },

            // 舒适度匹配得分表: COMFORT_MATCH[家庭等级][住宅密度]
            // 密度: 'low'=低密度(residential), 'high'=高密度(residentialHD)
            COMFORT_MATCH: {
                1: { low: 1.0, high: 0.8 },
                2: { low: 1.0, high: 0.5 },
                3: { low: 0.1, high: 0.3 },
            },
        },

        // ---- 办公维度子权重 ----
        // S_办公 = w1 * L_匹配 + w2 * R_就业
        // 简化版: 暂不计算就业匹配度(L_匹配固定为0.7)，主要看就业率
        OFFICE: {
            W_JOB_MATCH:     0.3,   // 就业匹配度权重 w1
            W_EMPLOYMENT:    0.7,   // 就业率权重 w2
            DEFAULT_JOB_MATCH: 0.7, // 就业匹配度默认值(暂未实现NPC匹配计算)
        },

        // ---- 商业维度 ----
        // S_商业 = R_商业 (商品需求满足率)
        // 无额外子权重，直接使用满足率
    },

    // ========== 城市等级配置 ==========
    LEVEL: {
        // 等级经验表: [累计经验, 升到下一级所需经验]
        TABLE: [
            { level: 1, cumExp: 0,    nextExp: 120 },
            { level: 2, cumExp: 120,  nextExp: 180 },
            { level: 3, cumExp: 300,  nextExp: 220 },
            { level: 4, cumExp: 520,  nextExp: 260 },
            { level: 5, cumExp: 780,  nextExp: 320 },
            { level: 6, cumExp: 1100, nextExp: 420 },
            { level: 7, cumExp: 1520, nextExp: Infinity },
        ],
        // 等级解锁内容
        UNLOCKS: {
            1: ['res1', 'resHD1', 'com1', 'off1', 'medical1'], // 1星住宅+公寓、社区诊所
            2: ['education1', 'police1'],                        // 小学、治安岗亭
            3: ['res2', 'resHD2', 'com2', 'off2', 'fire1'],    // 2星住宅+公寓、小型消防站
            4: ['park1'],                                        // 小公园 (+ 市政厅、科技树)
            5: ['res3', 'resHD3', 'com3', 'off3'],              // 3星住宅+公寓
            6: [],
            7: [],
        },
        // 首建经验
        FIRST_BUILD_EXP: {
            // 常规建筑
            'res1': 25, 'com1': 20, 'off1': 25,
            'res2': 20, 'com2': 18, 'off2': 20,
            'res3': 22, 'com3': 22, 'off3': 25,
            // 公共服务建筑 (基础)
            'medical1': 15,        // 社区诊所
            'education1': 35,      // 小学
            'police1': 35,         // 治安岗亭
            'fire1': 30,           // 小型消防站
            'park1': 30,           // 小公园
            // 科技建筑
            'medical2': 40,        // 综合医院
            'police2': 40,         // 警察分局
            'fire2': 40,           // 区域消防局
            'education2': 45,      // 中学
            'park2': 35,           // 大型公园
        },
    },

    // ========== 建筑配置 ==========
    BUILDINGS: {
        // 住宅建筑
        residential: {
            1: {
                name: '一星住宅',
                icon: '🏠',
                cost: 5000,
                maintenance: 30,         // 每日维护费
                families: 4,             // 可容纳家庭数
                color: '#27ae60',
                size: [2, 2],            // 占格 [宽, 高]
                unlockLevel: 1,
            },
            2: {
                name: '二星住宅',
                icon: '🏘️',
                cost: 15000,
                maintenance: 80,
                families: 8,
                color: '#2ecc71',
                size: [2, 2],
                unlockLevel: 3,
            },
            3: {
                name: '三星住宅',
                icon: '🏗️',
                cost: 40000,
                maintenance: 200,
                families: 6,
                color: '#1abc9c',
                size: [2, 2],
                unlockLevel: 5,
            },
        },
        // 高密度住宅建筑（占地更大，容纳更多家庭）
        residentialHD: {
            1: {
                name: '一星公寓',
                icon: '🏢',
                cost: 15000,
                maintenance: 100,
                families: 12,
                color: '#229954',
                size: [3, 3],
                unlockLevel: 1,          // 与一星住宅同时解锁
            },
            2: {
                name: '二星公寓',
                icon: '🏙️',
                cost: 45000,
                maintenance: 250,
                families: 24,
                color: '#28b463',
                size: [3, 3],
                unlockLevel: 3,          // 与二星住宅同时解锁
            },
            3: {
                name: '三星公寓',
                icon: '🌆',
                cost: 100000,
                maintenance: 550,
                families: 18,
                color: '#17a589',
                size: [3, 3],
                unlockLevel: 5,          // 与三星住宅同时解锁
            },
        },
        // 商业建筑
        commercial: {
            1: {
                name: '一星商业',
                icon: '🏪',
                cost: 8000,
                maintenance: 50,
                slots: 3,               // 商户插槽
                supplyPerSlot: 20,      // 每商户商品供应值
                color: '#2980b9',
                size: [2, 2],
                unlockLevel: 1,
            },
            2: {
                name: '二星商业',
                icon: '🏬',
                cost: 25000,
                maintenance: 120,
                slots: 5,
                supplyPerSlot: 30,
                color: '#3498db',
                size: [2, 2],
                unlockLevel: 3,
            },
            3: {
                name: '三星商业',
                icon: '🛍️',
                cost: 60000,
                maintenance: 280,
                slots: 4,
                supplyPerSlot: 50,
                color: '#1e90ff',
                size: [2, 2],
                unlockLevel: 5,
            },
        },
        // 办公建筑
        office: {
            1: {
                name: '一星办公',
                icon: '🏢',
                cost: 10000,
                maintenance: 60,
                jobs: 20,               // 提供岗位数
                color: '#f39c12',
                size: [2, 2],
                unlockLevel: 1,
                // 岗位分布: 100%低级岗位
                jobDistribution: { low: 1.0, mid: 0.0, high: 0.0 },
            },
            2: {
                name: '二星办公',
                icon: '🏛️',
                cost: 30000,
                maintenance: 150,
                jobs: 35,
                color: '#e67e22',
                size: [2, 2],
                unlockLevel: 3,
                // 50%低级, 50%中级
                jobDistribution: { low: 0.5, mid: 0.5, high: 0.0 },
            },
            3: {
                name: '三星办公',
                icon: '🏦',
                cost: 70000,
                maintenance: 350,
                jobs: 30,
                color: '#d35400',
                size: [2, 2],
                unlockLevel: 5,
                // 25%低级, 50%中级, 25%高级
                jobDistribution: { low: 0.25, mid: 0.50, high: 0.25 },
            },
        },
    },

    // ========== 公共服务建筑配置 ==========
    // 按案子: 医疗、治安、消防、教育、环境(公园) 五大板块
    // 基础版通过等级解锁，升级版通过科技点解锁
    SERVICE: {
        // ----- 医疗 -----
        medical: {
            1: {
                name: '社区诊所',
                icon: '🏥',
                cost: 6000,
                maintenance: 40,
                coverage: 200,       // 覆盖人口上限
                effect: 0.03,        // 对满意度的加成（每栋满覆盖时）
                color: '#e74c3c',
                size: [2, 2],
                unlockLevel: 1,
                tier: 'basic',       // basic=等级解锁, tech=科技解锁
            },
            2: {
                name: '综合医院',
                icon: '🏨',
                cost: 45000,
                maintenance: 300,
                coverage: 600,
                effect: 0.05,
                color: '#c0392b',
                size: [3, 3],
                unlockLevel: 99,     // 科技解锁，设超高等级防止等级直接解锁
                tier: 'tech',
                techKey: 'medical_1', // 对应科技树key
            },
        },
        // ----- 治安 -----
        police: {
            1: {
                name: '治安岗亭',
                icon: '🚔',
                cost: 7000,
                maintenance: 45,
                coverage: 250,
                effect: 0.03,
                color: '#2c3e50',
                size: [2, 2],
                unlockLevel: 2,
                tier: 'basic',
            },
            2: {
                name: '警察分局',
                icon: '👮',
                cost: 50000,
                maintenance: 320,
                coverage: 700,
                effect: 0.05,
                color: '#1a252f',
                size: [3, 3],
                unlockLevel: 99,
                tier: 'tech',
                techKey: 'police_1',
            },
        },
        // ----- 消防 -----
        fire: {
            1: {
                name: '小型消防站',
                icon: '🚒',
                cost: 8000,
                maintenance: 50,
                coverage: 300,
                effect: 0.03,
                color: '#e67e22',
                size: [2, 2],
                unlockLevel: 3,
                tier: 'basic',
            },
            2: {
                name: '区域消防局',
                icon: '🧯',
                cost: 55000,
                maintenance: 350,
                coverage: 800,
                effect: 0.05,
                color: '#d35400',
                size: [3, 3],
                unlockLevel: 99,
                tier: 'tech',
                techKey: 'fire_1',
            },
        },
        // ----- 教育 -----
        education: {
            1: {
                name: '小学',
                icon: '🏫',
                cost: 9000,
                maintenance: 55,
                coverage: 200,
                effect: 0.04,
                color: '#8e44ad',
                size: [2, 2],
                unlockLevel: 2,
                tier: 'basic',
            },
            2: {
                name: '中学',
                icon: '🎓',
                cost: 50000,
                maintenance: 350,
                coverage: 500,
                effect: 0.06,
                color: '#6c3483',
                size: [3, 3],
                unlockLevel: 99,
                tier: 'tech',
                techKey: 'education_1',
            },
        },
        // ----- 环境 (公园) -----
        park: {
            1: {
                name: '小公园',
                icon: '🌳',
                cost: 5000,
                maintenance: 25,
                coverage: 300,
                effect: 0.03,
                color: '#27ae60',
                size: [2, 2],
                unlockLevel: 4,
                tier: 'basic',
            },
            2: {
                name: '大型公园',
                icon: '🏞️',
                cost: 40000,
                maintenance: 200,
                coverage: 1000,
                effect: 0.06,
                color: '#1e8449',
                size: [3, 3],
                unlockLevel: 99,
                tier: 'tech',
                techKey: 'park_1',
            },
        },
    },

    // ========== 需求系统配置 ==========
    DEMAND: {
        // 需求条平滑速度 (每tick变化比例)
        SMOOTH_SPEED: 0.08,

        // ----- 住宅需求 -----
        // K值: 等待队列满值上限 (队列达到K时需求条满)
        RESIDENTIAL_K: { 1: 30, 2: 20, 3: 10 },
        // 权重: 高星级在总需求条中的占比更大
        RESIDENTIAL_WEIGHT: { 1: 1, 2: 5, 3: 10 },

        // ----- 商业需求 (按案子: 居民按财富星级只产生对应星级的需求) -----
        // G_{i,r}: 每个居民对自己对应星级商业的需求值
        COMMERCIAL_G_PER_PERSON: 1,
        // S_{j,r}: 每栋商业建筑的供应值(= slots * supplyPerSlot, 由建筑配置自动计算)
        // K_{商业,r}: 该星级缺口上限(缺口达到K时需求条满)
        COMMERCIAL_K: { 1: 100, 2: 60, 3: 30 },
        // 总体商业需求权重
        COMMERCIAL_WEIGHT: { 1: 1, 2: 5, 3: 10 },

        // ----- 办公需求 (按案子: 居民按财富星级只产生对应星级的需求) -----
        // G_{i,r}: 每个居民对自己对应星级办公的需求值
        OFFICE_G_PER_PERSON: 1,
        // K_{办公,r}: 该星级缺口上限
        OFFICE_K: { 1: 100, 2: 60, 3: 30 },
        // 总体办公需求权重
        OFFICE_WEIGHT: { 1: 1, 2: 1, 3: 5 },
    },

    // ========== 居民配置 ==========
    CITIZEN: {
        // 家庭初始人口范围
        FAMILY_SIZE: { min: 2, max: 5 },

        // ---- 搬入家庭初始财富分布 (按城市等级) ----
        // 财富决定星级: <20w → 1星, 20w~100w → 2星, >100w → 3星
        // 城市等级越高，搬入的富裕家庭越多 → 高星级人口自然增加
        //
        // MOVE_IN_WEALTH[cityLevel] = 加权随机表
        //   每项 { min, max, weight } 代表一个财富区间及其抽取权重
        //   weight 越大，该区间被抽中的概率越高
        MOVE_IN_WEALTH: {
            1: [  // Lv1: 只有低财富人口
                { min: 5000,    max: 50000,   weight: 1.0 },
            ],
            2: [  // Lv2: 少量中产开始出现
                { min: 5000,    max: 50000,   weight: 0.90 },
                { min: 200000,  max: 500000,  weight: 0.10 },
            ],
            3: [  // Lv3: 2星住宅解锁，中产明显增加
                { min: 5000,    max: 50000,   weight: 0.65 },
                { min: 200000,  max: 600000,  weight: 0.30 },
                { min: 1000000, max: 2000000, weight: 0.05 },
            ],
            4: [  // Lv4: 过渡期
                { min: 5000,    max: 50000,   weight: 0.50 },
                { min: 200000,  max: 700000,  weight: 0.38 },
                { min: 1000000, max: 2500000, weight: 0.12 },
            ],
            5: [  // Lv5: 3星住宅解锁，三档趋向均衡
                { min: 5000,    max: 80000,   weight: 0.38 },
                { min: 250000,  max: 800000,  weight: 0.40 },
                { min: 1200000, max: 3000000, weight: 0.22 },
            ],
            6: [  // Lv6: 高端人口持续增加
                { min: 5000,    max: 80000,   weight: 0.28 },
                { min: 300000,  max: 900000,  weight: 0.40 },
                { min: 1500000, max: 4000000, weight: 0.32 },
            ],
            7: [  // Lv7: 满级，富裕人口占主导
                { min: 10000,   max: 100000,  weight: 0.20 },
                { min: 350000,  max: 1000000, weight: 0.38 },
                { min: 2000000, max: 5000000, weight: 0.42 },
            ],
        },

        // 居民初始财富范围 (兜底，当城市等级找不到对应配置时使用)
        INITIAL_WEALTH: { min: 5000, max: 50000 },

        // 财富等级阈值 (对应住宅星级)
        WEALTH_TIERS: {
            1: 200000,     // <20w → 1星住宅
            2: 1000000,    // 20w-100w → 2星住宅
            // >100w → 3星住宅
        },
        // 居民每日工资 (按岗位等级)
        DAILY_WAGE: { low: 200, mid: 500, high: 1000 },
        // 居民每日消费基数
        DAILY_EXPENSE: 80,
        // 每人每日商品消费需求值
        GOODS_DEMAND_PER_PERSON: 2.0,
    },

    // ========== 经济配置 ==========
    ECONOMY: {
        // 商户基础供给系数 (每日供给 = 数量 * 系数)
        BASE_SUPPLY_FACTOR: 2000,
        // 创业成本
        STARTUP_COST: 200000,
        // 商户每日固定成本
        SHOP_DAILY_COST: 500,
        // 倒闭判定天数
        BANKRUPTCY_DAYS: 30,
        // 税率
        TAX_RATE: {
            BUSINESS: 0.10,     // 营业税 10%
            INCOME: 0.05,       // 个税 5%
            PROPERTY: 0.08,     // 房产税 8%
        },
        // 商户基础日收入 (简化模型，按星级)
        SHOP_BASE_REVENUE: { 1: 800, 2: 2000, 3: 5000 },
        // 收入受人口影响系数
        REVENUE_POP_FACTOR: 0.5,
    },

    // ========== 商业行业配置 (18个行业 - 来自商业数值文档) ==========
    // starGroup: 1=低端(1星商业可入驻), 2=中端(2星商业可入驻), 3=高端(3星商业可入驻)
    INDUSTRIES: [
        // --- 1星 (低端行业) ---
        { name: '快餐店',   icon: '🍔', basePrice: 25,  costRate: 0.35, freq: 0.40, starGroup: 1 },
        { name: '便利店',   icon: '🏪', basePrice: 25,  costRate: 0.60, freq: 0.50, starGroup: 1 },
        { name: '饮品店',   icon: '🧋', basePrice: 20,  costRate: 0.25, freq: 0.35, starGroup: 1 },
        { name: '公园游乐场', icon: '🎡', basePrice: 40, costRate: 0.30, freq: 0.12, starGroup: 1 },
        // --- 2星 (中端行业) ---
        { name: '特色餐厅', icon: '🍽️', basePrice: 80,  costRate: 0.30, freq: 0.12, starGroup: 2 },
        { name: '咖啡茶馆', icon: '☕',  basePrice: 35,  costRate: 0.20, freq: 0.25, starGroup: 2 },
        { name: '大型商超', icon: '🛒', basePrice: 60,  costRate: 0.75, freq: 0.30, starGroup: 2 },
        { name: '服饰店',   icon: '👗', basePrice: 150, costRate: 0.50, freq: 0.08, starGroup: 2 },
        { name: '健身房',   icon: '💪', basePrice: 80,  costRate: 0.30, freq: 0.10, starGroup: 2 },
        { name: '美容美发', icon: '✨',  basePrice: 50,  costRate: 0.25, freq: 0.08, starGroup: 2 },
        { name: '谷子店',   icon: '🎒', basePrice: 80,  costRate: 0.50, freq: 0.05, starGroup: 2 },
        { name: '培训机构', icon: '📚', basePrice: 100, costRate: 0.15, freq: 0.06, starGroup: 2 },
        { name: '宠物服务', icon: '🐾', basePrice: 50,  costRate: 0.45, freq: 0.08, starGroup: 2 },
        // --- 3星 (高端行业) ---
        { name: '电子商城', icon: '📱', basePrice: 800, costRate: 0.70, freq: 0.03, starGroup: 3 },
        { name: '汽车服务', icon: '🚗', basePrice: 150, costRate: 0.55, freq: 0.02, starGroup: 3 },
        { name: '电影院',   icon: '🎬', basePrice: 50,  costRate: 0.40, freq: 0.05, starGroup: 3 },
        { name: 'KTV/酒吧', icon: '🎤', basePrice: 100, costRate: 0.35, freq: 0.06, starGroup: 3 },
        { name: '医疗机构', icon: '🏥', basePrice: 80,  costRate: 0.45, freq: 0.08, starGroup: 3 },
    ],

    // ========== 行业专属标签配置 ==========
    // 来自商业数值文档附录E
    INDUSTRY_TAGS: {
        '快餐店':   { name: '速度之王',  icon: '⚡',  days: 20, revMul: 1.5, costMul: 1.0, starAdd: 0 },
        '特色餐厅': { name: '黑珍珠',    icon: '🖤',  days: 30, revMul: 1.6, costMul: 1.2, starAdd: 0.8 },
        '咖啡茶馆': { name: '第三空间',  icon: '☕',  days: 25, revMul: 1.8, costMul: 1.1, starAdd: 0.3 },
        '饮品店':   { name: '排队王',    icon: '🧋',  days: 15, revMul: 2.0, costMul: 1.0, starAdd: 0 },
        '大型商超': { name: '会员日',    icon: '🛒',  days: 7,  revMul: 1.8, costMul: 0.9, starAdd: 0 },
        '服饰店':   { name: '联名款',    icon: '👗',  days: 20, revMul: 1.7, costMul: 1.3, starAdd: 0.5 },
        '电子商城': { name: '首发店',    icon: '📱',  days: 14, revMul: 1.8, costMul: 1.0, starAdd: 0.5 },
        '便利店':   { name: '深夜食堂',  icon: '🌙',  days: 20, revMul: 1.5, costMul: 1.15, starAdd: 0.3 },
        '电影院':   { name: '首映礼',    icon: '🎬',  days: 7,  revMul: 2.0, costMul: 1.0, starAdd: 0 },
        'KTV/酒吧': { name: '包场王',    icon: '🎤',  days: 15, revMul: 2.0, costMul: 1.2, starAdd: 0.5 },
        '健身房':   { name: '私教课王',  icon: '💪',  days: 25, revMul: 1.6, costMul: 1.3, starAdd: 0.5 },
        '美容美发': { name: 'Tony老师',  icon: '✂️',  days: 20, revMul: 1.7, costMul: 1.2, starAdd: 0.8 },
        '谷子店':   { name: '痛包圣地',  icon: '🎒',  days: 20, revMul: 1.8, costMul: 1.0, starAdd: 0.3 },
        '汽车服务': { name: '4S金牌',    icon: '🚗',  days: 30, revMul: 1.4, costMul: 1.0, starAdd: 0.5 },
        '培训机构': { name: '名师坐镇',  icon: '📚',  days: 30, revMul: 1.6, costMul: 1.4, starAdd: 0.8 },
        '医疗机构': { name: '专家号',    icon: '👨‍⚕️', days: 20, revMul: 1.8, costMul: 1.5, starAdd: 1.0 },
        '公园游乐场': { name: '网红打卡', icon: '📷', days: 20, revMul: 1.7, costMul: 1.0, starAdd: 0.3 },
        '宠物服务': { name: '铲屎官天堂', icon: '🐾', days: 25, revMul: 1.5, costMul: 1.0, starAdd: 0.5 },
    },
};
