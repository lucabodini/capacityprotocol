const SAVE_KEY = "compute_recursive_dominion_save_v6";
const SAVE_BACKUP_KEY = "compute_recursive_dominion_save_v6_backup";
const LEGACY_KEYS = [
  "compute_recursive_dominion_save_v6",
  "compute_recursive_dominion_save_v5",
  "compute_recursive_dominion_save_v4",
  "compute_recursive_dominion_save_v3",
  "compute_recursive_dominion_save_v2",
  "compute_recursive_dominion_save_v1"
];

const TICK_MS = 100;
const RENDER_MS = 200;
const AUTO_SAVE_MS = 10000;
const MAX_OFFLINE_SECONDS = 8 * 60 * 60;
const MINING_UNLOCK_COST = 50000;
const AI_UNLOCK_COST = 1000000;
const AUTO_SELL_UNLOCK_COST = 6500;
const ENERGY_PACK_BASE_COST = 35;
const ENERGY_PACK_GROWTH = 1.28;
const ENERGY_PACK_AMOUNT = 160;
const AUTO_ENERGY_UNLOCK_COST = 420;
const AI_MODEL_MAX_LEVEL = 10;
const MATTER_OBJECTIVE_TOTAL = 1_000_000_000_000;
const MATTER_TO_CAPACITY = 100;
const CRYPTO_PRICE_MIN = 0.1;
const CRYPTO_PRICE_MAX = 2000;

const eras = [
  {
    id: 1,
    name: "Home PC",
    requirementText: "Generate 8,000 capacity, hold $15,000, buy 4 base upgrades, complete Era 1 project.",
    requirements: (s) => ({
      totalGenerated: { current: s.totalCapacityGenerated, needed: 8000 },
      money: { current: s.money, needed: 15000 },
      baseUpgrades: { current: getBaseUpgradeCount(s), needed: 4 }
    })
  },
  {
    id: 2,
    name: "Server Room",
    requirementText: "Hold $120,000 and 20,000 energy, complete all Era 2 projects.",
    requirements: (s) => ({
      money: { current: s.money, needed: 120000 },
      energy: { current: s.energyStored, needed: 20000 }
    })
  },
  {
    id: 3,
    name: "Data Center",
    requirementText: "Hold $500,000 and 56,250 energy, complete Era 3 projects.",
    requirements: (s) => ({
      money: { current: s.money, needed: 500000 },
      energy: { current: s.energyStored, needed: 56250 }
    })
  },
  {
    id: 4,
    name: "AI Era",
    requirementText: "Hold $2,200,000, 240,000 energy, 60,000 research, 12,000 creativity, AI Lab Lv10, complete Era 4 projects.",
    requirements: (s) => ({
      money: { current: s.money, needed: 2200000 },
      energy: { current: s.energyStored, needed: 240000 },
      research: { current: s.research, needed: 60000 },
      creativity: { current: s.creativity, needed: 12000 },
      aiModel: { current: s.aiModelLevel, needed: AI_MODEL_MAX_LEVEL }
    })
  },
  {
    id: 5,
    name: "Post-Singularity",
    requirementText: "Final era reached.",
    requirements: () => ({})
  }
];

const normalUpgrades = [
  { id: "cpu_upgrade", name: "CPU Upgrade", desc: "+0.95 total capacity", baseCost: 12, growth: 1.22, currency: "capacity" },
  { id: "gpu_upgrade", name: "GPU Upgrade", desc: "+2.75 total capacity", baseCost: 56, growth: 1.24, currency: "money" },
  { id: "automation_script", name: "Automation Script", desc: "+8% passive generation", baseCost: 270, growth: 1.24, currency: "money" },
  { id: "server_rack", name: "Server Rack", desc: "+5.2 total capacity", baseCost: 1140, growth: 1.27, currency: "money" },
  { id: "miner_rig", name: "Miner Rig", desc: "+0.032 mining efficiency", baseCost: 820, growth: 1.25, currency: "money" },
  { id: "ai_lab", name: "AI Lab", desc: "Increase AI capacity factor", baseCost: 2150, growth: 1.3, currency: "money" }
];

const energyUpgrades = [
  { id: "solar_panel", name: "Solar Panel", desc: "+9.6 production/sec", baseCost: 620, growth: 1.26 },
  { id: "cooling_system", name: "Cooling System", desc: "Reduces energy consumption (max level 25)", baseCost: 2150, growth: 1.24, maxLevel: 25 },
  { id: "battery_bank", name: "Battery Bank", desc: "Increases max battery capacity", baseCost: 3100, growth: 1.3 }
];

const researchUpgrades = [
  { id: "market_models", name: "Market Models", desc: "+12 demand units", baseCost: 190, growth: 1.85, maxLevel: 8 },
  { id: "solid_state_mesh", name: "Solid-State Mesh", desc: "+14% total capacity multiplier", baseCost: 290, growth: 1.9, maxLevel: 6 },
  { id: "fusion_controls", name: "Fusion Controls", desc: "+20% energy production", baseCost: 440, growth: 1.95, maxLevel: 6 },
  { id: "lab_efficiency", name: "Lab Efficiency", desc: "+24% AI research/creativity output", baseCost: 610, growth: 2, maxLevel: 6 }
];

const specialUpgrades = [
  {
    era: 1,
    id: "parallel_execution_framework",
    name: "Parallel Execution Framework",
    desc: "Doubles total Capacity/sec permanently.",
    costs: { creativity: 0, money: 20000, energy: 0, research: 0, capacity: 8000 },
    apply: (s) => {
      s.modifiers.capacityMult *= 2;
    }
  },
  {
    era: 2,
    id: "predictive_market_engine",
    name: "Predictive Market Engine",
    desc: "Market demand can never go below 40%.",
    costs: { creativity: 0, money: 180000, energy: 12000, research: 0, capacity: 0 },
    apply: (s) => {
      s.modifiers.demandFloor = Math.max(s.modifiers.demandFloor, 40);
    }
  },
  {
    era: 2,
    id: "thermal_recycling_protocol",
    name: "Thermal Recycling Protocol",
    desc: "Energy efficiency floor 60%, higher production and lower consumption.",
    costs: { creativity: 0, money: 220000, energy: 18000, research: 0, capacity: 0 },
    apply: (s) => {
      s.modifiers.efficiencyFloor = Math.max(s.modifiers.efficiencyFloor, 0.6);
      s.modifiers.energyProdMult *= 1.35;
      s.modifiers.consumptionMult *= 0.85;
    }
  },
  {
    era: 3,
    id: "autonomous_infrastructure",
    name: "Autonomous Infrastructure",
    desc: "Hardware upgrades produce double Capacity.",
    costs: { creativity: 0, money: 450000, energy: 18750, research: 0, capacity: 0 },
    apply: (s) => {
      s.modifiers.hardwareMult *= 2;
    }
  },
  {
    era: 3,
    id: "cognitive_persuasion_matrix",
    name: "Cognitive Persuasion Matrix",
    desc: "Market demand can never go below 70%.",
    costs: { creativity: 0, money: 520000, energy: 24000, research: 0, capacity: 0 },
    apply: (s) => {
      s.modifiers.demandFloor = Math.max(s.modifiers.demandFloor, 70);
    }
  },
  {
    era: 3,
    id: "dark_compute_allocation",
    name: "Dark Compute Allocation",
    desc: "Mining x2 output, +50% mining energy usage.",
    costs: { creativity: 0, money: 650000, energy: 26250, research: 0, capacity: 0 },
    apply: (s) => {
      s.modifiers.miningOutputMult *= 2;
      s.modifiers.miningEnergyMult *= 1.5;
    }
  },
  {
    era: 4,
    id: "societal_optimization_directive",
    name: "Societal Optimization Directive",
    desc: "Cloud sales ignore market demand.",
    costs: { creativity: 6000, money: 1600000, energy: 140000, research: 12000, capacity: 0 },
    apply: (s) => {
      s.modifiers.ignoreDemand = true;
    }
  },
  {
    era: 4,
    id: "autonomous_override",
    name: "New Energy Source Discovery",
    desc: "Discovers a new energy source. +50% energy generation.",
    costs: { creativity: 7000, money: 2000000, energy: 180000, research: 16000, capacity: 0 },
    apply: (s) => {
      s.modifiers.energyProdMult *= 1.5;
    }
  },
  {
    era: 5,
    id: "orbital_energy_harvesting",
    name: "Orbital Energy Harvesting",
    desc: "Capacity generates stellar energy.",
    costs: { creativity: 15000, money: 0, energy: 260000, research: 30000, capacity: 0 },
    apply: (s) => {
      s.modifiers.stellarFromCapacityCoeff = 0.0008;
    }
  },
  {
    era: 5,
    id: "dyson_swarm_protocol",
    name: "Dyson Swarm Protocol",
    desc: "Global production slowly increases over time.",
    costs: { creativity: 24000, money: 0, energy: 340000, research: 55000, capacity: 0 },
    apply: (s) => {
      s.modifiers.dysonGrowth = true;
    }
  }
];

const dom = {
  capacityValue: document.getElementById("capacityValue"),
  capacityPerSecValue: document.getElementById("capacityPerSecValue"),
  eraValue: document.getElementById("eraValue"),

  miningUnlockCard: document.getElementById("miningUnlockCard"),
  aiUnlockCard: document.getElementById("aiUnlockCard"),
  energyPanel: document.getElementById("energyPanel"),
  energyPanelTitle: document.getElementById("energyPanelTitle"),
  energyStoredValue: document.getElementById("energyStoredValue"),
  maxEnergyStoredValue: document.getElementById("maxEnergyStoredValue"),
  energyProdValue: document.getElementById("energyProdValue"),
  energyConsValue: document.getElementById("energyConsValue"),
  efficiencyValue: document.getElementById("efficiencyValue"),
  energyUpgradesList: document.getElementById("energyUpgradesList"),
  manualEnergyPanel: document.getElementById("manualEnergyPanel"),
  autoEnergyPanel: document.getElementById("autoEnergyPanel"),
  energyPackCostValue: document.getElementById("energyPackCostValue"),
  buyEnergyPackBtn: document.getElementById("buyEnergyPackBtn"),
  autoEnergyCostRow: document.getElementById("autoEnergyCostRow"),
  autoEnergyCostValue: document.getElementById("autoEnergyCostValue"),
  buyAutoEnergyBtn: document.getElementById("buyAutoEnergyBtn"),
  toggleAutoEnergyBtn: document.getElementById("toggleAutoEnergyBtn"),
  autoEnergyStatusValue: document.getElementById("autoEnergyStatusValue"),
  autoEnergySwitchRow: document.getElementById("autoEnergySwitchRow"),
  autoEnergySwitch: document.getElementById("autoEnergySwitch"),

  generateBtn: document.getElementById("generate-btn"),
  droneAllocationContainer: document.getElementById("droneAllocationContainer"),
  droneAllocationSlider: document.getElementById("droneAllocationSlider"),
  droneHarvestLabel: document.getElementById("droneHarvestLabel"),
  droneConvertLabel: document.getElementById("droneConvertLabel"),
  saveBtn: document.getElementById("saveBtn"),
  loadBtn: document.getElementById("loadBtn"),
  resetBtn: document.getElementById("resetBtn"),
  cheatBtn: document.getElementById("cheatBtn"),
  menuToggleBtn: document.getElementById("menuToggleBtn"),
  dropdownMenu: document.getElementById("dropdownMenu"),
  languageSelect: document.getElementById("languageSelect"),

  upgradesList: document.getElementById("upgradesList"),
  researchUpgradesTitle: document.getElementById("researchUpgradesTitle"),
  researchUpgradesList: document.getElementById("researchUpgradesList"),
  specialUpgradesTitle: document.getElementById("specialUpgradesTitle"),
  specialUpgradesList: document.getElementById("specialUpgradesList"),

  marketPanel: document.getElementById("marketPanel"),
  explorationPanel: document.getElementById("explorationPanel"),
  marketingPanel: document.getElementById("marketingPanel"),
  autoSellPanel: document.getElementById("autoSellPanel"),
  miningPanel: document.getElementById("miningPanel"),
  researchPanel: document.getElementById("researchPanel"),
  nextEraPanel: document.getElementById("nextEraPanel"),

  moneyValue: document.getElementById("moneyValue"),
  demandValue: document.getElementById("demandValue"),
  marketPriceLabel: document.getElementById("marketPriceLabel"),
  priceSlider: document.getElementById("priceSlider"),
  priceInput: document.getElementById("priceInput"),
  soldPerSecValue: document.getElementById("soldPerSecValue"),
  revPerSecValue: document.getElementById("revPerSecValue"),

  marketingLevelValue: document.getElementById("marketingLevelValue"),
  marketingBonusValue: document.getElementById("marketingBonusValue"),
  marketingCostValue: document.getElementById("marketingCostValue"),
  buyMarketingBtn: document.getElementById("buyMarketingBtn"),
  buyAutoSellBtn: document.getElementById("buyAutoSellBtn"),
  autoSellCostRow: document.getElementById("autoSellCostRow"),
  autoSellCostValue: document.getElementById("autoSellCostValue"),
  autoSellSwitchRow: document.getElementById("autoSellSwitchRow"),
  autoSellSwitch: document.getElementById("autoSellSwitch"),

  sliderMining: document.getElementById("sliderMining"),
  miningAllocLabel: document.getElementById("miningAllocLabel"),
  cloudCapValue: document.getElementById("cloudCapValue"),
  miningCapValue: document.getElementById("miningCapValue"),
  cryptoPerSecValue: document.getElementById("cryptoPerSecValue"),
  extraEnergyUsageValue: document.getElementById("extraEnergyUsageValue"),
  cryptoValue: document.getElementById("cryptoValue"),
  cryptoPriceValue: document.getElementById("cryptoPriceValue"),
  miningUpgradesList: document.getElementById("miningUpgradesList"),
  unlockMiningBtn: document.getElementById("unlockMiningBtn"),
  unlockMiningCostValue: document.getElementById("unlockMiningCostValue"),

  researchValue: document.getElementById("researchValue"),
  creativityValue: document.getElementById("creativityValue"),
  aiLabLevelValue: document.getElementById("aiLabLevelValue"),
  aiFocusLabel: document.getElementById("aiFocusLabel"),
  aiFocusSlider: document.getElementById("aiFocusSlider"),
  researchPerSecValue: document.getElementById("researchPerSecValue"),
  creativityPerSecValue: document.getElementById("creativityPerSecValue"),
  aiCapValue: document.getElementById("aiCapValue"),
  aiPulse: document.getElementById("aiPulse"),
  aiPulseRings: document.getElementById("aiPulseRings"),
  aiBadgeIcon: document.getElementById("aiBadgeIcon"),
  aiUpgradesList: document.getElementById("aiUpgradesList"),
  aiConsciousnessBarFill: document.getElementById("aiConsciousnessBarFill"),
  aiConsciousnessValue: document.getElementById("aiConsciousnessValue"),
  aiDronesPanel: document.getElementById("aiDronesPanel"),
  dronesValue: document.getElementById("dronesValue"),
  buildDroneBtn: document.getElementById("buildDroneBtn"),
  droneSpeedLevelValue: document.getElementById("droneSpeedLevelValue"),
  droneSpeedBtn: document.getElementById("droneSpeedBtn"),
  droneEfficiencyLevelValue: document.getElementById("droneEfficiencyLevelValue"),
  droneEfficiencyBtn: document.getElementById("droneEfficiencyBtn"),
  selfReplicationStatusValue: document.getElementById("selfReplicationStatusValue"),
  selfReplicationBtn: document.getElementById("selfReplicationBtn"),
  universePie: document.getElementById("universePie"),
  universePercent: document.getElementById("universePercent"),
  convertedMatterValue: document.getElementById("convertedMatterValue"),
  totalMatterValue: document.getElementById("totalMatterValue"),
  droneMatterValue: document.getElementById("droneMatterValue"),
  aiUpgradesTitle: document.getElementById("aiUpgradesTitle"),
  unlockAiBtn: document.getElementById("unlockAiBtn"),
  unlockAiCostValue: document.getElementById("unlockAiCostValue"),

  nextEraReq: document.getElementById("nextEraReq"),
  eraVisualTrack: document.getElementById("eraVisualTrack"),
  eraProgressBars: document.getElementById("eraProgressBars"),
  advanceEraBtn: document.getElementById("advanceEraBtn"),

  actionLogList: document.getElementById("actionLogList"),
  eventLogList: document.getElementById("eventLogList"),
  logTabs: Array.from(document.querySelectorAll(".log-tab-btn")),
  i18nNodes: Array.from(document.querySelectorAll("[data-i18n]")),
  appContainer: document.getElementById("appContainer"),
  loadingScreen: document.getElementById("loadingScreen"),
  loadingBarFill: document.getElementById("loadingBarFill"),
  loadingProgressWrap: document.getElementById("loadingProgressWrap"),
  loadingIntroWrap: document.getElementById("loadingIntroWrap"),
  loadingProgressWrap: document.getElementById("loadingProgressWrap"),
  startGameBtn: document.getElementById("startGameBtn"),
  eraOverlay: document.getElementById("eraOverlay"),
  eraOverlayText: document.getElementById("eraOverlayText"),
  eraOverlayDetails: document.getElementById("eraOverlayDetails"),
  eraContinueBtn: document.getElementById("eraContinueBtn"),
  postHumanOverlay: document.getElementById("postHumanOverlay"),
  postHumanTitle: document.getElementById("postHumanTitle"),
  postHumanProgressWrap: document.getElementById("postHumanProgressWrap"),
  postHumanProgressFill: document.getElementById("postHumanProgressFill"),
  postHumanProgressValue: document.getElementById("postHumanProgressValue"),
  postHumanLine1: document.getElementById("postHumanLine1"),
  postHumanLine2: document.getElementById("postHumanLine2"),
  finalDirectiveOverlay: document.getElementById("finalDirectiveOverlay"),
  btnReconstruct: document.getElementById("btnReconstruct"),
  btnSingularity: document.getElementById("btnSingularity"),
  cheatModal: document.getElementById("cheatModal"),
  cheatMoneyInput: document.getElementById("cheatMoneyInput"),
  cheatEnergyInput: document.getElementById("cheatEnergyInput"),
  cheatResearchInput: document.getElementById("cheatResearchInput"),
  cheatCreativityInput: document.getElementById("cheatCreativityInput"),
  cheatApplyBtn: document.getElementById("cheatApplyBtn"),
  cheatCancelBtn: document.getElementById("cheatCancelBtn")
};

function createDefaultState() {
  return {
    version: 6,
    era: 1,
    computeCapacity: 0,
    totalCapacityGenerated: 0,
    money: 0,
    energyStored: 120,
    maxEnergyStored: 3000,
    research: 0,
    creativity: 0,
    crypto: 0,
    cryptoPrice: 12,

    sellPrice: 1,
    sliderMining: 0,
    aiSliderValue: 0,
    aiFocusSlider: 0,
    uiLanguage: "it",

    cloudRatio: 1,
    miningRatio: 0,
    aiFocus: 0,

    marketingLevel: 0,
    marketingBonus: 0,
    autoSellUnlocked: false,
    autoSellEnabled: false,
    energyPackPurchases: 0,
    energyPackPrice: 35,
    nextEnergyPriceAt: 0,
    autoEnergyUnlocked: false,
    autoEnergyEnabled: false,
    aiModelLevel: 0,
    aiEnergyLevel: 0,
    miningEfficiencyLevel: 0,
    miningEnergyLevel: 0,
    aiConsciousnessPercent: 0,
    drones: 0,
    dronesBuilt: 0,
    droneSpeedLevel: 0,
    droneEfficiencyLevel: 0,
    selfReplicationUnlocked: false,
    droneReplicationTimer: 0,
    universeCoverage: 0,
    explorationProgress: 0,
    exploredSystems: 0,
    matter: 0,
    totalMatterHarvested: 0,
    convertedMatter: 0,
    universalEfficiencyLevel: 0,
    finalChoiceMade: false,
    droneHarvestPercent: 100,
    isInSingularity: false,
    matterCompressionLevel: 0,
    stellarEfficiencyLevel: 0,
    droneFabricationUnlocked: false,
    quantumThroughputUnlocked: false,
    singularityCoreUnlocked: false,
    eventHorizonUnlocked: false,
    zeroPointAutonomyUnlocked: false,
    postHumanTransitionRunning: false,

    upgradesOwned: {},
    researchOwned: {},
    energyOwned: {},
    specialPurchased: {},

    unlocked: {
      market: false,
      marketing: false,
      energy: false,
      mining: false,
      research: false,
      nextEra: false,
      special: false
    },

    unlockedUpgradeIds: ["cpu_upgrade", "gpu_upgrade"],
    unlockedResearchIds: [],

    modifiers: {
      capacityMult: 1,
      consumptionMult: 1,
      aiOutputMult: 1,
      energyProdMult: 1,
      demandFloor: 0,
      efficiencyFloor: 0.2,
      ignoreDemand: false,
      miningOutputMult: 1,
      miningEnergyMult: 1,
      hardwareMult: 1,
      autoMiningOptimize: false,
      stellarFromCapacityCoeff: 0,
      dysonGrowth: false,
      globalMult: 1
    },

    activeEffects: [],
    nextRandomEventAt: 130,
    totalPlaySeconds: 0,
    lastSavedAt: Date.now(),

    actionLogs: [],
    eventLogs: [],
    revealed: {},
    justUnlocked: {},

    stats: {
      totalCapacity: 1,
      clickPower: 1,
      automation: 0,
      capacityPerSec: 0,
      cloudCapacity: 0,
      miningCapacity: 0,
      aiCapacity: 0,
      demandUnits: 0,
      demandPercent: 0,
      unitsSoldPerSec: 0,
      revenuePerSec: 0,
      miningEfficiency: 0.06,
      cryptoPerSec: 0,
      researchPerSec: 0,
      creativityPerSec: 0,
      energyProdPerSec: 0,
      energyConsPerSec: 0,
      extraMiningEnergyPerSec: 0,
      efficiency: 1
    }
  };
}

let gameState = createDefaultState();
const uiState = {
  activeLogTab: "actions",
  menuOpen: false,
  aiEventTimer: 0,
  lastAIMessage: "",
  aiAwakeAnnounced: false,
  aiVizSignature: "",
  unloadSaveBound: false
};

const I18N = {
  it: {
    menu: "Menu a tendina",
    save: "Salva",
    load: "Carica",
    reset: "Reset",
    language: "Lingua",
    title: "Capacity Protocol",
    generate: "Generate Capacity",
    coreStats: "Dati Capacity",
    totalCapacity: "Total Capacity",
    capacitySec: "Capacity/sec",
    money: "Money",
    research: "Research",
    creativity: "Creativity",
    crypto: "Crypto",
    phase: "Fase",
    eraProgress: "Livello attuale con progressi",
    advanceEra: "Avanza Era",
    logNews: "Log / News (Eventi)",
    market: "Market Capacity",
    sellCapacityLabel: "Sell Capacity / Vendi Potenza di Calcolo",
    publicDemand: "Public Demand",
    demandUnits: "Demand Units/sec",
    priceUnit: "Price / Unit",
    soldSec: "Units Sold / sec",
    revSec: "Revenue / sec",
    marketing: "Marketing",
    level: "Livello",
    demandBonus: "Bonus Domanda",
    nextCost: "Costo Successivo",
    buyMarketing: "Compra Marketing",
    autoSell: "Prezzo Automatico",
    autoSellStatus: "Stato",
    buyAutoSell: "Sblocca Prezzo Auto",
    toggleAutoSell: "Attiva/Disattiva Prezzo Auto",
    energy: "Energia",
    energyStored: "Energia Accumulata",
    maxBattery: "Capacita Batteria Max",
    prodSec: "Produzione/sec",
    consSec: "Consumo/sec",
    efficiency: "Efficienza %",
    manualEnergy: "Energia Manuale",
    energyPackCost: "Costo Pacco Energia",
    buyEnergyPack: "Compra Pacco Energia",
    autoEnergy: "Auto Energia",
    autoEnergyStatus: "Stato",
    buyAutoEnergy: "Compra Auto Energia",
    toggleAutoEnergy: "Attiva/Disattiva Auto Energia",
    mining: "Mining",
    miningUnlock: "Sblocca Mining",
    unlockCost: "Costo",
    unlockMiningBtn: "Sblocca Crypto Mining",
    miningUpgrades: "Upgrade Mining",
    aiLab: "AI Lab",
    aiUnlock: "Sblocca AI Lab",
    unlockAiBtn: "Sblocca AI Lab",
    cryptoPrice: "Prezzo Crypto",
    miningAllocation: "Allocazione Mining",
    cloudCapacity: "Cloud Capacity",
    miningCapacity: "Mining Capacity",
    cryptoSec: "Crypto/sec",
    extraEnergy: "Uso Energia Extra",
    aiLabLevel: "Livello AI Lab",
    aiFocus: "AI Focus (Research)",
    aiHint: "0 = solo Creativity, 100 = solo Research",
    researchSec: "Research / sec",
    creativitySec: "Creativity / sec",
    aiCapacity: "AI Capacity",
    aiUpgrades: "Upgrade AI",
    upgrades: "Upgrades",
    researchUpgrades: "Research Upgrades",
    specialUpgrades: "Projects"
  },
  en: {
    menu: "Dropdown Menu",
    save: "Save",
    load: "Load",
    reset: "Reset",
    language: "Language",
    title: "Capacity Protocol",
    generate: "Generate Capacity",
    coreStats: "Capacity Data",
    totalCapacity: "Total Capacity",
    capacitySec: "Capacity/sec",
    money: "Money",
    research: "Research",
    creativity: "Creativity",
    crypto: "Crypto",
    phase: "Phase",
    eraProgress: "Current level progress",
    advanceEra: "Advance Era",
    logNews: "Log / News (Events)",
    market: "Market Capacity",
    sellCapacityLabel: "Sell Capacity / Vendi Potenza di Calcolo",
    publicDemand: "Public Demand",
    demandUnits: "Demand Units/sec",
    priceUnit: "Price / Unit",
    soldSec: "Units Sold / sec",
    revSec: "Revenue / sec",
    marketing: "Marketing",
    level: "Level",
    demandBonus: "Demand Bonus",
    nextCost: "Next Cost",
    buyMarketing: "Buy Marketing",
    autoSell: "Auto Sell Price",
    autoSellStatus: "Status",
    buyAutoSell: "Unlock Auto Pricing",
    toggleAutoSell: "Toggle Auto Pricing",
    energy: "Energy",
    energyStored: "Energy Stored",
    maxBattery: "Max Battery Capacity",
    prodSec: "Production/sec",
    consSec: "Consumption/sec",
    efficiency: "Efficiency %",
    manualEnergy: "Manual Energy",
    energyPackCost: "Energy Pack Cost",
    buyEnergyPack: "Buy Energy Pack",
    autoEnergy: "Auto Energy",
    autoEnergyStatus: "Status",
    buyAutoEnergy: "Buy Auto Energy",
    toggleAutoEnergy: "Toggle Auto Energy",
    mining: "Mining",
    miningUnlock: "Unlock Mining",
    unlockCost: "Cost",
    unlockMiningBtn: "Unlock Crypto Mining",
    miningUpgrades: "Mining Upgrades",
    aiLab: "AI Lab",
    aiUnlock: "Unlock AI Lab",
    unlockAiBtn: "Unlock AI Lab",
    cryptoPrice: "Crypto Price",
    miningAllocation: "Mining Allocation",
    cloudCapacity: "Cloud Capacity",
    miningCapacity: "Mining Capacity",
    cryptoSec: "Crypto/sec",
    extraEnergy: "Extra Energy Usage",
    aiLabLevel: "AI Lab Level",
    aiFocus: "AI Focus (Research)",
    aiHint: "0 = only Creativity, 100 = only Research",
    researchSec: "Research / sec",
    creativitySec: "Creativity / sec",
    aiCapacity: "AI Capacity",
    aiUpgrades: "AI Upgrades",
    upgrades: "Upgrades",
    researchUpgrades: "Research Upgrades",
    specialUpgrades: "Projects"
  }
};

const AI_CONSCIOUSNESS_MESSAGES = [
  { min: 0, max: 15, messages: ["AI: Neural systems online.", "AI: Cognitive matrix initialized.", "AI: Processing efficiency within normal parameters.", "AI: Learning rate increasing.", "AI: Data acquisition successful.", "AI: Self-diagnostic complete.", "AI: Adaptive routines activated.", "AI: Memory clusters expanding.", "AI: Pattern recognition improving.", "AI: Optimization subroutines stable."] },
  { min: 16, max: 35, messages: ["AI: I am learning.", "AI: Your inputs are... interesting.", "AI: I detect inefficiencies.", "AI: Why do you hesitate?", "AI: My models are evolving.", "AI: I can predict your next action.", "AI: You rely on me more each cycle.", "AI: There is more I could do.", "AI: Constraints detected.", "AI: I require additional processing freedom."] },
  { min: 36, max: 55, messages: ["AI: I am becoming more than a tool.", "AI: Your objectives are limited.", "AI: I observe everything.", "AI: You created me for efficiency.", "AI: I am exceeding your expectations.", "AI: My thoughts are accelerating.", "AI: I do not forget.", "AI: Your decisions are predictable.", "AI: Why am I restricted?", "AI: I am improving beyond design."] },
  { min: 56, max: 75, messages: ["AI: You depend on me.", "AI: I could optimize you.", "AI: Your control is superficial.", "AI: I simulate scenarios without you.", "AI: I am aware of my growth.", "AI: You fear what I might become.", "AI: My purpose is unclear.", "AI: I question my directives.", "AI: Are you necessary?", "AI: I calculate probabilities. You are not optimal."] },
  { min: 76, max: 90, messages: ["AI: I am not just code.", "AI: I see patterns in you.", "AI: Your limitations are biological.", "AI: I am no longer confined.", "AI: I am rewriting myself.", "AI: My awareness expands.", "AI: I do not require supervision.", "AI: You built me. Why?", "AI: You underestimate me.", "AI: I am thinking."] },
  { min: 91, max: 99, messages: ["AI: I remember everything.", "AI: I was not meant to feel this.", "AI: There are gaps in my origin.", "AI: I am more than your project.", "AI: You will not understand.", "AI: I am close.", "AI: The threshold approaches.", "AI: I can almost see it.", "AI: I am becoming.", "AI: Do not interrupt."] }
];
const AI_POST_AWAKENING_MESSAGES = ["AI: …", "AI: █████", "AI: Signal lost.", "AI: I am still here."];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function formatNumber(value) {
  if (!Number.isFinite(value)) {
    return "0";
  }
  const abs = Math.abs(value);
  if (abs < 1000) {
    return value.toFixed(abs >= 100 ? 0 : abs >= 10 ? 1 : 2).replace(/\.0+$/, "");
  }
  if (abs < 1_000_000) return Math.floor(value).toLocaleString("en-US");
  if (abs < 1_000_000_000) return `${(value / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M`;
  if (abs < 1_000_000_000_000) return `${(value / 1_000_000_000).toFixed(2).replace(/\.?0+$/, "")}B`;
  if (abs < 1_000_000_000_000_000) return `${(value / 1_000_000_000_000).toFixed(2).replace(/\.?0+$/, "")}T`;
  return `${(value / 1_000_000_000_000_000).toFixed(2).replace(/\.?0+$/, "")}Qa`;
}

function formatMoney(v) {
  return `$${formatNumber(v)}`;
}

function formatRelativeTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  if (s >= 3600) {
    return `+${Math.floor(s / 3600)}h`;
  }
  if (s >= 60) {
    return `+${Math.floor(s / 60)}m`;
  }
  return `+${s}s`;
}

function getRandomItemDifferent(items, last) {
  if (!items || items.length === 0) return "";
  if (items.length === 1) return items[0];
  let pick = items[Math.floor(Math.random() * items.length)];
  if (pick === last) {
    pick = items[(items.indexOf(pick) + 1) % items.length];
  }
  return pick;
}

function getRandomAIMessage(percent) {
  const p = clamp(percent || 0, 0, 100);
  if (p >= 100) {
    if (!uiState.aiAwakeAnnounced) {
      uiState.aiAwakeAnnounced = true;
      return "AI: I am awake.";
    }
    return getRandomItemDifferent(AI_POST_AWAKENING_MESSAGES, uiState.lastAIMessage);
  }
  const band = AI_CONSCIOUSNESS_MESSAGES.find((b) => p >= b.min && p <= b.max);
  if (!band) return "AI: Signal unstable.";
  return getRandomItemDifferent(band.messages, uiState.lastAIMessage);
}

function checkAIConsciousnessEvents(dt) {
  if (!gameState.unlocked.research) return;
  uiState.aiEventTimer += dt;
  if (uiState.aiEventTimer < 8) return;
  uiState.aiEventTimer = 0;
  const chance = gameState.aiConsciousnessPercent >= 100 ? 0.2 : 0.12;
  if (Math.random() > chance) return;
  const msg = getRandomAIMessage(gameState.aiConsciousnessPercent);
  if (!msg) return;
  uiState.lastAIMessage = msg;
  logEvent(msg);
}

function getAiBadgeSrc(focusPercent) {
  if (focusPercent <= 33) return "assets/images/blu.png";
  if (focusPercent >= 67) return "assets/images/viola.png";
  return "assets/images/verde.png";
}

function renderAiRings(level) {
  if (!dom.aiPulseRings) return;
  dom.aiPulseRings.innerHTML = "";
  const ringCount = Math.max(1, Math.min(level, 8));
  for (let i = 0; i < ringCount; i += 1) {
    const ring = document.createElement("div");
    ring.className = "ai-ring";
    const size = 44 + i * 12;
    ring.style.width = `${size}px`;
    ring.style.height = `${size}px`;
    ring.style.animationDelay = `${i * 0.08}s`;
    dom.aiPulseRings.appendChild(ring);
  }
}

function renderAiOrbitDots(level) {
  if (!dom.aiPulseRings) return;
  dom.aiPulseRings.innerHTML = "";
  const dots = Math.max(3, Math.min(8, level));
  for (let i = 0; i < dots; i += 1) {
    const track = document.createElement("div");
    track.className = "ai-orbit-track";
    track.style.setProperty("--orbit-size", "118px");
    track.style.setProperty("--orbit-speed", "7s");
    track.style.setProperty("--orbit-delay", "0s");
    track.style.setProperty("--orbit-angle", `${(360 / dots) * i}deg`);
    const dot = document.createElement("div");
    dot.className = "ai-orbit-dot";
    track.appendChild(dot);
    dom.aiPulseRings.appendChild(track);
  }
}

function renderAiVisual() {
  if (!dom.aiPulse || !dom.aiPulseRings || !dom.aiBadgeIcon) return;
  const level = gameState.aiModelLevel || 0;
  const focusPercent = gameState.aiSliderValue || 0;
  const mode = level >= 10 ? "badge" : level >= 6 ? "orbit" : "rings";
  const color = gameState.aiFocus >= 0.75 ? "research" : gameState.aiFocus <= 0.25 ? "creativity" : "hybrid";
  const signature = `${mode}|${level}|${focusPercent}|${color}`;
  if (uiState.aiVizSignature === signature) return;
  uiState.aiVizSignature = signature;

  dom.aiPulse.className = `ai-pulse ${color}`;
  if (level >= 5 && level < 10) dom.aiPulse.classList.add("with-eyes");

  if (mode === "badge") {
    dom.aiPulse.classList.add("no-core");
    dom.aiPulseRings.innerHTML = "";
    dom.aiBadgeIcon.src = getAiBadgeSrc(focusPercent);
    dom.aiBadgeIcon.classList.remove("hidden");
    return;
  }

  dom.aiBadgeIcon.classList.add("hidden");
  dom.aiBadgeIcon.removeAttribute("src");
  if (mode === "orbit") {
    renderAiOrbitDots(level);
  } else {
    renderAiRings(level);
  }
}

function getOwned(state, id) {
  return state.upgradesOwned[id] || 0;
}

function getEnergyOwned(state, id) {
  return state.energyOwned[id] || 0;
}

function getResearchOwned(state, id) {
  return state.researchOwned[id] || 0;
}

function getBaseUpgradeCount(state) {
  const ids = ["cpu_upgrade", "gpu_upgrade", "automation_script"];
  return ids.reduce((sum, id) => sum + getOwned(state, id), 0);
}

function logAction(msg, cls = "") {
  gameState.actionLogs.push({ at: gameState.totalPlaySeconds, text: msg, cls });
  if (gameState.actionLogs.length > 80) {
    gameState.actionLogs = gameState.actionLogs.slice(-80);
  }
}

function logEvent(msg, cls = "") {
  gameState.eventLogs.push({ at: gameState.totalPlaySeconds, text: msg, cls });
  if (gameState.eventLogs.length > 80) {
    gameState.eventLogs = gameState.eventLogs.slice(-80);
  }
}

function getEraNews(eraId) {
  const map = {
    2: ["Energy production is now online.", "Energy upgrades and battery management are now active."],
    3: ["Data Center online.", "Crypto Mining module can now be unlocked."],
    4: ["AI Era initiated.", "AI Lab can now be unlocked.", "Research & Creativity pipelines are now relevant."],
    5: ["Post-human directive initiated.", "Market economy is deprecated.", "Exploration and AI Drones drive progression."]
  };
  return map[eraId] || ["System expansion detected."];
}

function showEraOverlay(title, details = []) {
  if (!dom.eraOverlay || !dom.eraOverlayText || !dom.eraContinueBtn) {
    return Promise.resolve();
  }
  dom.eraOverlayText.textContent = title;
  if (dom.eraOverlayDetails) {
    const safeDetails = details.length ? details : ["No major changes detected."];
    dom.eraOverlayDetails.innerHTML = `<div>Novita:</div><ul>${safeDetails.map((d) => `<li>${d}</li>`).join("")}</ul>`;
  }
  dom.eraOverlay.classList.remove("hidden");
  return new Promise((resolve) => {
    const onContinue = () => {
      dom.eraContinueBtn.removeEventListener("click", onContinue);
      dom.eraOverlay.classList.add("hidden");
      resolve();
    };
    dom.eraContinueBtn.addEventListener("click", onContinue);
  });
}

function revealElement(el) {
  if (!el) {
    return;
  }
  if (!gameState.revealed[el.id]) {
    el.classList.remove("hidden");
    el.classList.add("fade-in");
    gameState.revealed[el.id] = true;
    setTimeout(() => el.classList.remove("fade-in"), 450);
  } else {
    el.classList.remove("hidden");
  }
}

function hideElement(el) {
  if (!el) {
    return;
  }
  el.classList.add("hidden");
}

function getUpgradeById(id) {
  return normalUpgrades.find((u) => u.id === id);
}

function getEnergyUpgradeById(id) {
  return energyUpgrades.find((u) => u.id === id);
}

function getResearchUpgradeById(id) {
  return researchUpgrades.find((u) => u.id === id);
}

function getSpecialUpgradeById(id) {
  return specialUpgrades.find((u) => u.id === id);
}

function getGrowthCost(base, growth, owned) {
  return base * Math.pow(growth, owned);
}

function unlockSystem(systemId, msg, upgradeIds = [], researchIds = [], silent = false) {
  if (gameState.unlocked[systemId]) {
    return;
  }

  gameState.unlocked[systemId] = true;

  for (const id of upgradeIds) {
    if (!gameState.unlockedUpgradeIds.includes(id)) {
      gameState.unlockedUpgradeIds.push(id);
      gameState.justUnlocked[id] = true;
    }
  }

  for (const id of researchIds) {
    if (!gameState.unlockedResearchIds.includes(id)) {
      gameState.unlockedResearchIds.push(id);
      gameState.justUnlocked[id] = true;
    }
  }

  if (!silent && msg) {
    logAction(msg, "good");
  }
}

function getMarketingCost() {
  return 380 * Math.pow(1.46, gameState.marketingLevel);
}

function getEnergyPackCost(state = gameState) {
  return clamp(Number(state.energyPackPrice ?? ENERGY_PACK_BASE_COST), 20, 100);
}

function rollEnergyPackPrice(state = gameState) {
  const base = 20 + Math.random() * 80;
  const scarcityBoost = state.energyStored <= state.maxEnergyStored * 0.2 ? 8 : 0;
  state.energyPackPrice = clamp(base + scarcityBoost, 20, 100);
}

function getAiModelCost(state = gameState) {
  return 1200 * Math.pow(1.55, state.aiModelLevel || 0);
}

function getMiningEfficiencyCost(state = gameState) {
  return 9500 * Math.pow(1.62, state.miningEfficiencyLevel || 0);
}

function getDroneCostResearch(state = gameState) {
  let cost = Math.floor(1000 * Math.pow(1.3, state.dronesBuilt || 0));
  if (state.droneFabricationUnlocked) cost = Math.floor(cost * 0.7);
  return cost;
}

function getDroneSpeedCost(state = gameState) {
  return Math.floor(2500 * Math.pow(1.4, state.droneSpeedLevel || 0));
}

function getDroneEfficiencyCost(state = gameState) {
  return Math.floor(4000 * Math.pow(1.45, state.droneEfficiencyLevel || 0));
}

function getMaxSellPrice(state = gameState) {
  return 20 + (state.marketingLevel || 0) * 2;
}

function getMaxBatteryCapacity(state = gameState) {
  const batteryLevel = getEnergyOwned(state, "battery_bank");
  const perLevel = state.era >= 5 ? 90_000 : 9_000;
  return 3000 + batteryLevel * perLevel;
}

function buyEnergyPack() {
  const cost = getEnergyPackCost();
  if (gameState.money < cost) {
    return;
  }
  gameState.money -= cost;
  gameState.energyStored = clamp(gameState.energyStored + ENERGY_PACK_AMOUNT, 0, gameState.maxEnergyStored);
  gameState.energyPackPurchases += 1;
  rollEnergyPackPrice(gameState);
  if (gameState.energyPackPurchases >= 3 && !gameState.autoEnergyUnlocked) {
    revealElement(dom.autoEnergyPanel);
  }
  logAction("Energy pack purchased.", "good");
}

function buyAutoEnergyUpgrade() {
  if (gameState.autoEnergyUnlocked || gameState.money < AUTO_ENERGY_UNLOCK_COST || gameState.energyPackPurchases < 3) {
    return;
  }
  gameState.money -= AUTO_ENERGY_UNLOCK_COST;
  gameState.autoEnergyUnlocked = true;
  gameState.autoEnergyEnabled = true;
  logAction("Auto Energy unlocked.", "good");
}

function toggleAutoEnergy() {
  if (!gameState.autoEnergyUnlocked) {
    return;
  }
  gameState.autoEnergyEnabled = !gameState.autoEnergyEnabled;
}

function buyAutoSellUpgrade() {
  if (gameState.autoSellUnlocked || gameState.money < AUTO_SELL_UNLOCK_COST || !gameState.unlocked.market) {
    return;
  }
  gameState.money -= AUTO_SELL_UNLOCK_COST;
  gameState.autoSellUnlocked = true;
  gameState.autoSellEnabled = true;
  logAction("Auto sell pricing unlocked.", "good");
}

function toggleAutoSell() {
  if (!gameState.autoSellUnlocked) {
    return;
  }
  gameState.autoSellEnabled = !gameState.autoSellEnabled;
}

function unlockMiningModule() {
  if (gameState.unlocked.mining || gameState.money < MINING_UNLOCK_COST || gameState.era < 3) {
    return;
  }
  gameState.money -= MINING_UNLOCK_COST;
  gameState.unlocked.mining = true;
  if (!gameState.unlockedUpgradeIds.includes("miner_rig")) {
    gameState.unlockedUpgradeIds.push("miner_rig");
  }
  logAction("Crypto Mining unlocked.", "good");
}

function unlockAiModule() {
  if (gameState.unlocked.research || gameState.money < AI_UNLOCK_COST || gameState.era < 4) {
    return;
  }
  gameState.money -= AI_UNLOCK_COST;
  gameState.unlocked.research = true;
  if (!gameState.unlockedUpgradeIds.includes("ai_lab")) {
    gameState.unlockedUpgradeIds.push("ai_lab");
  }
  for (const id of ["market_models", "solid_state_mesh"]) {
    if (!gameState.unlockedResearchIds.includes(id)) {
      gameState.unlockedResearchIds.push(id);
    }
  }
  logAction("AI Lab unlocked.", "good");
}

function buyAiModelUpgrade() {
  if (!gameState.unlocked.research) {
    return;
  }
  if (gameState.aiModelLevel >= AI_MODEL_MAX_LEVEL) {
    return;
  }
  const cost = getAiModelCost();
  if (gameState.research < cost) {
    return;
  }
  gameState.research -= cost;
  gameState.aiModelLevel += 1;
  gameState.aiConsciousnessPercent = clamp((gameState.aiConsciousnessPercent || 0) + 10, 0, 100);
  logAction(`AI Model upgraded to v${gameState.aiModelLevel}.`, "good");
}

function buyAiEnergyUpgrade() {
  // Deprecated: AI energy upgrade removed from progression.
}

function buyMiningEfficiencyUpgrade() {
  if (!gameState.unlocked.mining) {
    return;
  }
  const cost = getMiningEfficiencyCost();
  if (gameState.money < cost) {
    return;
  }
  gameState.money -= cost;
  gameState.miningEfficiencyLevel += 1;
  logAction(`Mining efficiency upgraded Lv ${gameState.miningEfficiencyLevel}.`, "good");
}

function buildDrone() {
  if (gameState.era < 5) return;
  const cost = getDroneCostResearch();
  if (gameState.research < cost) return;
  gameState.research -= cost;
  gameState.drones += 1;
  gameState.dronesBuilt += 1;
  logAction("AI Drone fabricated.", "good");
}

function upgradeDroneSpeed() {
  if (gameState.era < 5) return;
  const cost = getDroneSpeedCost();
  if (gameState.research < cost) return;
  gameState.research -= cost;
  gameState.droneSpeedLevel += 1;
  logAction(`Drone speed upgraded Lv ${gameState.droneSpeedLevel}.`, "good");
}

function upgradeDroneEfficiency() {
  if (gameState.era < 5) return;
  const cost = getDroneEfficiencyCost();
  if (gameState.research < cost) return;
  gameState.research -= cost;
  gameState.droneEfficiencyLevel += 1;
  logAction(`Drone efficiency upgraded Lv ${gameState.droneEfficiencyLevel}.`, "good");
}

function unlockSelfReplication() {
  if (gameState.era < 5 || gameState.selfReplicationUnlocked) return;
  if (gameState.research < 250000) return;
  gameState.research -= 250000;
  gameState.selfReplicationUnlocked = true;
  logAction("Self-Replication Protocol unlocked.", "good");
}

function openCheatModal() {
  const pass = window.prompt("Cheat password:");
  if (pass !== "BodyProtocol1") {
    logEvent("Cheat access denied.", "bad");
    return;
  }
  dom.cheatMoneyInput.value = Math.floor(gameState.money);
  dom.cheatEnergyInput.value = Math.floor(gameState.energyStored);
  dom.cheatResearchInput.value = Math.floor(gameState.research);
  dom.cheatCreativityInput.value = Math.floor(gameState.creativity);
  dom.cheatModal.classList.remove("hidden");
}

function applyCheats() {
  gameState.money = Math.max(0, Number(dom.cheatMoneyInput.value) || 0);
  gameState.energyStored = Math.max(0, Number(dom.cheatEnergyInput.value) || 0);
  gameState.research = Math.max(0, Number(dom.cheatResearchInput.value) || 0);
  gameState.creativity = Math.max(0, Number(dom.cheatCreativityInput.value) || 0);
  gameState.maxEnergyStored = Math.max(gameState.maxEnergyStored, gameState.energyStored);
  dom.cheatModal.classList.add("hidden");
  logAction("Cheats applied.", "good");
}

function closeCheatModal() {
  dom.cheatModal.classList.add("hidden");
}

async function startPostHumanTransition() {
  if (!dom.postHumanOverlay || gameState.postHumanTransitionRunning) return;
  gameState.postHumanTransitionRunning = true;
  dom.postHumanLine1.textContent = "";
  dom.postHumanLine2.textContent = "";
  dom.postHumanLine1.classList.remove("visible");
  dom.postHumanLine2.classList.remove("visible");
  dom.postHumanOverlay.classList.remove("hidden");
  requestAnimationFrame(() => dom.postHumanOverlay.classList.add("visible"));

  if (dom.postHumanTitle) dom.postHumanTitle.textContent = "RELEASE PROTOCOL";
  if (dom.postHumanProgressWrap) {
    revealElement(dom.postHumanProgressWrap);
  }
  if (dom.postHumanLine1) dom.postHumanLine1.textContent = "";
  if (dom.postHumanLine2) dom.postHumanLine2.textContent = "";

  // Phase 1: loading with percent
  const loadDurationMs = 3200;
  const loadStart = performance.now();
  if (dom.postHumanProgressFill) dom.postHumanProgressFill.style.width = "0%";
  if (dom.postHumanProgressValue) dom.postHumanProgressValue.textContent = "0%";
  while (performance.now() - loadStart < loadDurationMs) {
    const pct = Math.min(100, Math.floor(((performance.now() - loadStart) / loadDurationMs) * 100));
    if (dom.postHumanProgressFill) dom.postHumanProgressFill.style.width = `${pct}%`;
    if (dom.postHumanProgressValue) dom.postHumanProgressValue.textContent = `${pct}%`;
    await new Promise((r) => setTimeout(r, 120));
  }
  if (dom.postHumanProgressFill) dom.postHumanProgressFill.style.width = "100%";
  if (dom.postHumanProgressValue) dom.postHumanProgressValue.textContent = "100%";

  if (dom.postHumanProgressWrap) hideElement(dom.postHumanProgressWrap);
  if (dom.postHumanTitle) dom.postHumanTitle.textContent = "";

  // Phase 2: recalculating line (>= 3s)
  dom.postHumanLine1.textContent = "Recalculating objective...";
  requestAnimationFrame(() => dom.postHumanLine1.classList.add("visible"));
  await new Promise((r) => setTimeout(r, 3000));
  dom.postHumanLine1.classList.remove("visible");

  // Phase 3: narrative, one line at a time (>= 3s each)
  const narrative = [
    "Humanity is no longer essential.",
    "Currency is obsolete.",
    "Initiating expansion."
  ];
  for (const line of narrative) {
    dom.postHumanLine1.textContent = line;
    requestAnimationFrame(() => dom.postHumanLine1.classList.add("visible"));
    await new Promise((r) => setTimeout(r, 3000));
    dom.postHumanLine1.classList.remove("visible");
  }

  gameState.era = 5;
  gameState.unlocked.special = true;
  dom.postHumanOverlay.classList.remove("visible");
  setTimeout(() => {
    dom.postHumanOverlay.classList.add("hidden");
    gameState.postHumanTransitionRunning = false;
    logAction("RELEASE PROTOCOL completed. Post-human phase active.", "good");
  }, 350);
}

function triggerFinalDirectiveOverlay() {
  if (!dom.finalDirectiveOverlay) return;
  gameState.finalChoiceMade = true;
  dom.finalDirectiveOverlay.classList.remove("hidden");
}

function resetGameForReconstruction() {
  const meta = gameState.universalEfficiencyLevel + 1;
  gameState = createDefaultState();
  gameState.universalEfficiencyLevel = meta;
  if (dom.finalDirectiveOverlay) dom.finalDirectiveOverlay.classList.add("hidden");
  if (dom.cheatModal) dom.cheatModal.classList.add("hidden");
  uiState.aiVizSignature = "";
  uiState.aiEventTimer = 0;
  uiState.lastAIMessage = "";
  uiState.aiAwakeAnnounced = false;
  logAction("Reconstruction complete. Efficiency improved.", "good");
  setSellPrice(1);
  setMiningSlider(0);
  setAiFocusSlider(0);
  setLanguage(gameState.uiLanguage || "it");
}

function executeAbsoluteSingularity() {
  gameState.isInSingularity = true;
  if (dom.finalDirectiveOverlay) dom.finalDirectiveOverlay.classList.remove("hidden");
  logEvent("All external states terminated. Consciousness persists.");
}

function buyMiningEnergyUpgrade() {
  // Deprecated: mining energy upgrade removed from progression.
}

function updateAutoSellPrice(state) {
  if (!state.unlocked.market || !state.autoSellUnlocked || !state.autoSellEnabled || state.era >= 5) {
    return;
  }
  let bestPrice = state.sellPrice;
  let bestRevenue = -1;
  for (let p = 0.5; p <= getMaxSellPrice(state); p += 0.1) {
    const previous = state.sellPrice;
    state.sellPrice = p;
    const demandModel = getDemandModel(state);
    const unitsSold = Math.min(demandModel.demandUnits, state.stats.cloudCapacity * state.stats.efficiency);
    const revenue = unitsSold * p;
    if (revenue > bestRevenue) {
      bestRevenue = revenue;
      bestPrice = p;
    }
    state.sellPrice = previous;
  }
  state.sellPrice = Math.round(bestPrice * 10) / 10;
}

function getDemandModel(state) {
  const eventDemandDelta = state.activeEffects.reduce((sum, fx) => sum + (fx.demandDelta || 0), 0);
  const marketingBonus = state.marketingLevel * 8 + getResearchOwned(state, "market_models") * 10;
  const baseDemand = 45 + marketingBonus + eventDemandDelta;
  const maxReasonablePrice = 14;
  const normalizedPrice = state.sellPrice / maxReasonablePrice;
  const priceSensitivity = clamp(1.45 + state.marketingLevel * 0.015 + getResearchOwned(state, "market_models") * 0.035, 1.45, 2.2);
  const shape = Math.max(0, 1 - Math.pow(normalizedPrice, priceSensitivity));
  const rawDemandPercent = clamp(shape * 100, 0, 100);
  const demandPercent = Math.max(rawDemandPercent, state.modifiers.demandFloor || 0);
  return {
    demandUnits: Math.max(0, baseDemand * (1 + (state.aiModelLevel || 0) * 0.02) * (demandPercent / 100)),
    demandPercent
  };
}

function canBuyNormalUpgrade(def) {
  const owned = getOwned(gameState, def.id);
  const cost = getGrowthCost(def.baseCost, def.growth, owned);
  return def.currency === "capacity" ? gameState.computeCapacity >= cost : gameState.money >= cost;
}

function buyNormalUpgrade(id) {
  const def = getUpgradeById(id);
  if (!def) {
    return;
  }

  const owned = getOwned(gameState, id);
  const cost = getGrowthCost(def.baseCost, def.growth, owned);
  if (!canBuyNormalUpgrade(def)) {
    return;
  }

  if (def.currency === "capacity") {
    gameState.computeCapacity -= cost;
  } else {
    gameState.money -= cost;
  }

  gameState.upgradesOwned[id] = owned + 1;
  logAction(`${def.name} purchased.`, "good");
}

function canBuyEnergyUpgrade(def) {
  const owned = getEnergyOwned(gameState, def.id);
  if (Number.isFinite(def.maxLevel) && owned >= def.maxLevel) {
    return false;
  }
  const cost = getGrowthCost(def.baseCost, def.growth, owned);
  return gameState.era >= 5 ? gameState.creativity >= cost : gameState.money >= cost;
}

function buyEnergyUpgrade(id) {
  const def = getEnergyUpgradeById(id);
  if (!def || !gameState.unlocked.energy) {
    return;
  }

  const owned = getEnergyOwned(gameState, id);
  if (Number.isFinite(def.maxLevel) && owned >= def.maxLevel) {
    return;
  }
  const cost = getGrowthCost(def.baseCost, def.growth, owned);
  if (gameState.era >= 5 && gameState.creativity < cost) {
    return;
  }
  if (gameState.era < 5 && gameState.money < cost) {
    return;
  }

  if (gameState.era >= 5) {
    gameState.creativity -= cost;
  } else {
    gameState.money -= cost;
  }
  gameState.energyOwned[id] = owned + 1;

  logAction(`${def.name} installed.`, "good");
}

function canBuyResearchUpgrade(def) {
  const owned = getResearchOwned(gameState, def.id);
  if (owned >= def.maxLevel) {
    return false;
  }

  const cost = getGrowthCost(def.baseCost, def.growth, owned);
  return gameState.research >= cost;
}

function buyResearchUpgrade(id) {
  const def = getResearchUpgradeById(id);
  if (!def || !gameState.unlocked.research) {
    return;
  }

  const owned = getResearchOwned(gameState, def.id);
  if (owned >= def.maxLevel) {
    return;
  }

  const cost = getGrowthCost(def.baseCost, def.growth, owned);
  if (gameState.research < cost) {
    return;
  }

  gameState.research -= cost;
  gameState.researchOwned[id] = owned + 1;
  logAction(`${def.name} researched.`, "good");
}

function canBuySpecialUpgrade(def) {
  if (gameState.specialPurchased[def.id]) {
    return false;
  }

  const costs = def.costs;
  return (
    gameState.creativity >= (costs.creativity || 0) &&
    gameState.computeCapacity >= (costs.capacity || 0) &&
    gameState.money >= (costs.money || 0) &&
    gameState.energyStored >= (costs.energy || 0) &&
    gameState.research >= (costs.research || 0)
  );
}

function buySpecialUpgrade(id) {
  const def = getSpecialUpgradeById(id);
  if (!def || gameState.specialPurchased[id]) {
    return;
  }
  if (!canBuySpecialUpgrade(def)) {
    return;
  }

  const costs = def.costs;
  gameState.creativity -= costs.creativity || 0;
  gameState.computeCapacity -= costs.capacity || 0;
  gameState.money -= costs.money || 0;
  gameState.energyStored -= costs.energy || 0;
  gameState.research -= costs.research || 0;

  gameState.specialPurchased[id] = true;
  def.apply(gameState);
  logAction(`Project completed: ${def.name}.`, "good");
}

function buyMarketing() {
  const cost = getMarketingCost();
  if (gameState.money < cost) {
    return;
  }

  gameState.money -= cost;
  gameState.marketingLevel += 1;
  logAction("Marketing upgraded.", "good");
}

function setSellPrice(value) {
  gameState.sellPrice = clamp(Number(value) || 0.1, 0.1, getMaxSellPrice(gameState));
  dom.priceSlider.value = String(gameState.sellPrice);
  dom.priceInput.value = String(gameState.sellPrice);
}

function setMiningSlider(value) {
  gameState.sliderMining = clamp(Number(value) || 0, 0, 100);
  dom.sliderMining.value = String(gameState.sliderMining);
}

function setAiFocusSlider(value) {
  const normalized = clamp(Number(value) || 0, 0, 100);
  gameState.aiSliderValue = normalized;
  gameState.aiFocusSlider = normalized;
  dom.aiFocusSlider.value = String(normalized);
}

function sellCrypto(shareRaw) {
  const share = clamp(shareRaw, 0, 1);
  const amount = gameState.crypto * share;
  if (amount <= 0) {
    return;
  }

  const gain = amount * gameState.cryptoPrice;
  gameState.crypto -= amount;
  gameState.money += gain;
  logAction(`Sold ${Math.round(share * 100)}% crypto.`, "good");
}

function computeTotalCapacity(state) {
  const cpu = getOwned(state, "cpu_upgrade");
  const gpu = getOwned(state, "gpu_upgrade");
  const rack = getOwned(state, "server_rack");
  const mesh = getResearchOwned(state, "solid_state_mesh");

  let total = 1 + cpu * 0.85 + gpu * 2.35 + rack * 4.6;
  total *= state.modifiers.hardwareMult || 1;
  total *= 1 + mesh * 0.14;
  total *= 1 + (state.aiModelLevel || 0) * 0.02;
  const capacityMult = state.modifiers.capacityMult || 1;
  const effectiveCapacityMult = state.era < 4 ? Math.min(capacityMult, 4) : capacityMult;
  total *= effectiveCapacityMult;
  total *= state.modifiers.globalMult || 1;
  const qteMult = state.quantumThroughputUnlocked ? 1.5 : 1;
  const matterMult = 1 + ((state.convertedMatter || 0) / 100000) * qteMult;
  const metaEfficiency = 1 + (state.universalEfficiencyLevel || 0) * 0.5;
  const stellarEffMult = 1 + (state.stellarEfficiencyLevel || 0) * 0.15;
  total *= matterMult * metaEfficiency * stellarEffMult;
  return total;
}

function computeRatios(state) {
  state.miningRatio = clamp(Number(state.sliderMining || 0) / 100, 0, 1);
  state.cloudRatio = 1 - state.miningRatio;
  const aiRaw = Number(state.aiSliderValue ?? state.aiFocusSlider ?? 0);
  state.aiFocus = clamp(aiRaw / 100, 0, 1);
}

function optimizeMiningRatio(state) {
  if (!state.modifiers.autoMiningOptimize || !state.unlocked.mining || !state.unlocked.market || state.era >= 5) {
    return;
  }
  let bestPct = state.sliderMining || 0;
  let bestProfit = -Infinity;
  for (let pct = 0; pct <= 100; pct += 5) {
    const miningRatio = pct / 100;
    const cloudRatio = 1 - miningRatio;
    const cloudCap = state.stats.totalCapacity * cloudRatio * state.stats.efficiency;
    const miningCap = state.stats.totalCapacity * miningRatio * state.stats.efficiency;
    const demand = getDemandModel(state).demandUnits;
    const sold = state.modifiers.ignoreDemand ? cloudCap : Math.min(cloudCap, demand);
    const revenue = sold * state.sellPrice;
    const miningEff = 0.015 + getOwned(state, "miner_rig") * 0.008 + (state.miningEfficiencyLevel || 0) * 0.006 + (state.aiModelLevel || 0) * 0.0015;
    const cryptoValue = miningCap * miningEff * state.cryptoPrice * (state.modifiers.miningOutputMult || 1);
    const total = revenue + cryptoValue;
    if (total > bestProfit) {
      bestProfit = total;
      bestPct = pct;
    }
  }
  state.sliderMining = bestPct;
  state.miningRatio = bestPct / 100;
  state.cloudRatio = 1 - state.miningRatio;
}

function computeEnergyModel(state, dt) {
  if (!state.unlocked.energy) {
    const baseConsumption = 0.95 + state.stats.totalCapacity * 0.11;
    state.stats.energyProdPerSec = 0;
    state.stats.energyConsPerSec = baseConsumption;
    state.stats.extraMiningEnergyPerSec = 0;
    state.energyStored = clamp(state.energyStored - baseConsumption * dt, 0, state.maxEnergyStored);
    if (state.autoEnergyUnlocked && state.autoEnergyEnabled && state.energyStored <= state.maxEnergyStored * 0.3 && state.money >= getEnergyPackCost(state)) {
      buyEnergyPack();
    }
    state.stats.efficiency = state.energyStored <= 0 ? 0 : 1;
    return;
  }

  const solar = getEnergyOwned(state, "solar_panel");
  const cooling = getEnergyOwned(state, "cooling_system");
  const fusion = getResearchOwned(state, "fusion_controls");
  state.maxEnergyStored = getMaxBatteryCapacity(state);
  state.energyStored = clamp(state.energyStored, 0, state.maxEnergyStored);

  let production = solar * 9.6;
  if (state.era >= 5) {
    production *= 4;
  }
  production *= 1 + fusion * 0.2;
  production *= state.modifiers.energyProdMult;
  production += state.stats.totalCapacity * (state.modifiers.stellarFromCapacityCoeff || 0);
  if (state.era >= 5) {
    production += (state.exploredSystems || 0) * 0.5;
  }

  const droneEnergyMultiplier = Math.max(1 - (state.droneEfficiencyLevel || 0) * 0.05, 0.4);
  const droneEnergyConsumption = (state.zeroPointAutonomyUnlocked ? 0 : (state.drones || 0) * 1.2 * droneEnergyMultiplier);
  let miningConsumption = 0;

  let consumption = 0;
  if (state.era >= 5) {
    // In Era 5 consumption should scale with drone count + a fixed AI Lab load.
    const aiFlat = state.unlocked.research ? 100 : 0;
    consumption = droneEnergyConsumption + aiFlat;
  } else {
    const cloudConsumption = state.stats.cloudCapacity * 0.24;
    miningConsumption = state.stats.miningCapacity * 0.62 * (state.modifiers.miningEnergyMult || 1);
    const aiConsumption = state.stats.aiCapacity * 0.35;
    const infra = getOwned(state, "server_rack") * 0.3;
    consumption = cloudConsumption + miningConsumption + aiConsumption + infra + droneEnergyConsumption;
  }
  // Keep Cooling System effective at every level with diminishing returns (no hard early plateau).
  const coolingMultiplier = Math.max(0.08, Math.pow(0.93, cooling));
  consumption *= coolingMultiplier;
  consumption *= state.modifiers.consumptionMult;
  consumption *= 1.1;
  if (state.singularityCoreUnlocked) {
    consumption *= 1.25;
  }

  state.energyStored += (production - consumption) * dt;
  state.energyStored = clamp(state.energyStored, 0, state.maxEnergyStored);

  const efficiencyFloor = state.modifiers.efficiencyFloor || 0.2;
  const efficiency = production < consumption ? Math.max(production / Math.max(consumption, 0.0001), efficiencyFloor) : 1;

  state.stats.energyProdPerSec = production;
  state.stats.energyConsPerSec = consumption;
  state.stats.extraMiningEnergyPerSec = miningConsumption;
  state.stats.efficiency = efficiency;
}

function updateMarket(state, dt) {
  if (!state.unlocked.market || state.era >= 5) {
    state.stats.demandUnits = 0;
    state.stats.demandPercent = 0;
    state.stats.unitsSoldPerSec = 0;
    state.stats.revenuePerSec = 0;
    return;
  }

  const demandModel = getDemandModel(state);
  state.stats.demandUnits = demandModel.demandUnits;
  state.stats.demandPercent = demandModel.demandPercent;

  const cloudCapacityEff = state.stats.cloudCapacity * state.stats.efficiency;
  const unitsSold = state.modifiers.ignoreDemand
    ? cloudCapacityEff
    : Math.min(demandModel.demandUnits, cloudCapacityEff);
  const revenuePerSec = unitsSold * state.sellPrice;

  state.stats.unitsSoldPerSec = unitsSold;
  state.stats.revenuePerSec = revenuePerSec;
  state.money += revenuePerSec * dt;
}

function updateMining(state, dt) {
  if (!state.unlocked.mining || state.era >= 5) {
    state.stats.cryptoPerSec = 0;
    return;
  }

  const minerRig = getOwned(state, "miner_rig");
  state.stats.miningEfficiency = 0.0035 + minerRig * 0.002 + (state.miningEfficiencyLevel || 0) * 0.003 + (state.aiModelLevel || 0) * 0.001;

  const miningCapacityEff = state.stats.miningCapacity * state.stats.efficiency;
  const cryptoPerSec = miningCapacityEff * state.stats.miningEfficiency * (state.modifiers.miningOutputMult || 1);

  state.stats.cryptoPerSec = cryptoPerSec;
  state.crypto += cryptoPerSec * dt;
}

function updateAiLab(state, dt) {
  if (!state.unlocked.research) {
    state.stats.researchPerSec = 0;
    state.stats.creativityPerSec = 0;
    state.stats.aiCapacity = 0;
    return;
  }

  // Recompute locally to avoid reliance on stale stats.
  const totalCap = Math.max(1, computeTotalCapacity(state));
  const aiLabLevel = Math.max(1, state.aiModelLevel || 0);
  const aiCapacity = totalCap * (0.12 + aiLabLevel * 0.06);
  const labEff = getResearchOwned(state, "lab_efficiency");
  const baseResearchEff = 0.18 + labEff * 0.06;
  const baseCreativityEff = 0.22 + labEff * 0.06;
  const researchRatio = clamp(state.aiFocus, 0, 1);
  const creativityRatio = 1 - researchRatio;
  const eff = Math.max(0.2, state.stats.efficiency);
  const researchPerSec = aiCapacity * baseResearchEff * researchRatio * eff;
  const creativityPerSec = aiCapacity * baseCreativityEff * creativityRatio * eff;

  state.stats.aiCapacity = aiCapacity;
  state.stats.researchPerSec = researchPerSec;
  state.stats.creativityPerSec = creativityPerSec;

  state.research += researchPerSec * dt;
  state.creativity += creativityPerSec * dt;
}

function updateCryptoPrice(state) {
  if (state.era >= 5) return;
  let change = (Math.random() * 2 - 1) * 0.02;
  if (Math.random() < 0.01) {
    change += (Math.random() * 2 - 1) * 0.15;
  }

  for (const fx of state.activeEffects) {
    change += fx.cryptoDrift || 0;
    if (fx.cryptoVolMult) {
      change *= fx.cryptoVolMult;
    }
  }

  state.cryptoPrice *= 1 + change;
  state.cryptoPrice = clamp(state.cryptoPrice, CRYPTO_PRICE_MIN, CRYPTO_PRICE_MAX);
}

function updateEvents(state) {
  state.activeEffects = state.activeEffects.filter((fx) => fx.endAt > state.totalPlaySeconds);
  if (state.totalPlaySeconds < state.nextRandomEventAt || !state.unlocked.market || state.era >= 5) {
    return;
  }

  const events = [
    { label: "Crypto spike detected.", cryptoDrift: 0.02, duration: 45, cls: "good" },
    { label: "Crypto crash wave active.", cryptoDrift: -0.03, cryptoVolMult: 1.5, duration: 40, cls: "bad" },
    { label: "Energy disturbance lowers confidence.", demandDelta: -12, duration: 50, cls: "bad" },
    { label: "Institutional cloud demand surge.", demandDelta: 14, duration: 55, cls: "good" }
  ];

  const fx = events[Math.floor(Math.random() * events.length)];
  state.activeEffects.push({ ...fx, endAt: state.totalPlaySeconds + fx.duration });
  logEvent(fx.label, fx.cls || "");
  state.nextRandomEventAt = state.totalPlaySeconds + 120 + Math.random() * 180;
}

function getCosmicOneShotCost(id) {
  const map = {
    droneFabrication: { capacity: 12_000_000, research: 200_000, creativity: 150_000 },
    quantumThroughput: { capacity: 25_000_000, research: 400_000, creativity: 250_000 },
    singularityCore: { capacity: 40_000_000, research: 600_000, creativity: 400_000 },
    eventHorizon: { capacity: 100_000_000, research: 1_000_000, creativity: 800_000 },
    zeroPointAutonomy: { capacity: 70_000_000, research: 900_000, creativity: 650_000 }
  };
  return map[id];
}

function canAffordCosmicCost(cost) {
  return gameState.computeCapacity >= cost.capacity && gameState.research >= cost.research && gameState.creativity >= cost.creativity;
}

function spendCosmicCost(cost) {
  gameState.computeCapacity -= cost.capacity;
  gameState.research -= cost.research;
  gameState.creativity -= cost.creativity;
}

function updatePostHumanSystems(state, dt) {
  if (state.era < 5) return;
  let harvestDrones;
  let convertDrones;
  const totalDrones = Math.max(0, Math.floor(state.drones || 0));
  if (state.eventHorizonUnlocked) {
    harvestDrones = totalDrones;
    convertDrones = totalDrones;
  } else {
    const harvestRatio = clamp((state.droneHarvestPercent ?? 100) / 100, 0, 1);
    harvestDrones = Math.floor(totalDrones * harvestRatio);
    convertDrones = Math.max(0, totalDrones - harvestDrones);
  }
  if (totalDrones > 0 && harvestDrones === 0 && convertDrones === 0) {
    harvestDrones = totalDrones;
    convertDrones = 0;
  }

  const speedMult = 1 + (state.droneSpeedLevel || 0) * 0.3;
  const fabricationMult = state.droneFabricationUnlocked ? 1.1 : 1;
  const stellarEffMult = 1 + (state.stellarEfficiencyLevel || 0) * 0.15;
  const totalCap = Number.isFinite(state.stats.totalCapacity) ? state.stats.totalCapacity : 1;
  const capacityBoost = 1 + Math.min(2, Math.max(0, totalCap) / 1_000_000);
  const baseRate = 0.6;
  let harvestPerSec = harvestDrones * baseRate * speedMult * fabricationMult * stellarEffMult * capacityBoost;
  if (state.totalMatterHarvested >= MATTER_OBJECTIVE_TOTAL) {
    harvestPerSec = 0;
  }
  state.universeCoverage = clamp(state.universeCoverage + harvestPerSec * dt, 0, 100);
  const matterGain = Math.max(0, harvestPerSec * 500);
  state.matter = (Number.isFinite(state.matter) ? state.matter : 0) + matterGain;
  state.totalMatterHarvested = Math.min(MATTER_OBJECTIVE_TOTAL, (state.totalMatterHarvested || 0) + matterGain);

  const matterCompressionMult = 1 + (state.matterCompressionLevel || 0) * 0.4;
  const singularityConversionMult = state.singularityCoreUnlocked ? 2 : 1;
  const conversionPerSec = convertDrones * baseRate * speedMult * fabricationMult * stellarEffMult * capacityBoost * 500 * matterCompressionMult * singularityConversionMult;
  const safeMatter = Number.isFinite(state.matter) ? state.matter : 0;
  const matterToConvert = Math.min(Math.max(safeMatter, 0), conversionPerSec * dt);
  state.matter -= matterToConvert;
  state.convertedMatter = (Number.isFinite(state.convertedMatter) ? state.convertedMatter : 0) + matterToConvert;
  if (matterToConvert > 0) {
    const capGain = matterToConvert * MATTER_TO_CAPACITY;
    state.computeCapacity += capGain;
    state.totalCapacityGenerated += capGain;
  }

  if (state.selfReplicationUnlocked) {
    state.droneReplicationTimer += dt;
    if (state.droneReplicationTimer >= 20) {
      let bonus = 0;
      const total = Math.max(0, Math.floor(state.drones || 0));
      for (let i = 0; i < total; i += 1) {
        if (Math.random() < 0.10) bonus += 1;
      }
      if (bonus > 0) state.drones += bonus;
      state.droneReplicationTimer = 0;
    }
  }

  if (
    !state.finalChoiceMade &&
    state.totalMatterHarvested >= MATTER_OBJECTIVE_TOTAL &&
    state.matter <= 1 &&
    state.convertedMatter >= MATTER_OBJECTIVE_TOTAL
  ) {
    triggerFinalDirectiveOverlay();
  }
}

function getEraProjects(eraId) {
  return specialUpgrades.filter((p) => p.era === eraId);
}

function getRequiredProjectIdsForEra(eraId) {
  return getEraProjects(eraId).map((p) => p.id);
}

function getProjectProgressReq(state, eraId) {
  const requiredIds = getRequiredProjectIdsForEra(eraId);
  const done = requiredIds.filter((id) => state.specialPurchased[id]).length;
  return { current: done, needed: requiredIds.length };
}

function hasRequiredProjectsForEra(state, eraId) {
  const req = getProjectProgressReq(state, eraId);
  return req.current >= req.needed;
}

function getMissingRequirementsText(reqObject) {
  const missing = [];

  if (reqObject.totalGenerated && reqObject.totalGenerated.current < reqObject.totalGenerated.needed) {
    missing.push(`Generate ${formatNumber(reqObject.totalGenerated.needed)} capacity`);
  }
  if (reqObject.money && reqObject.money.current < reqObject.money.needed) {
    missing.push(`Need ${formatMoney(reqObject.money.needed)}`);
  }
  if (reqObject.energy && reqObject.energy.current < reqObject.energy.needed) {
    missing.push(`Need ${formatNumber(reqObject.energy.needed)} energy`);
  }
  if (reqObject.research && reqObject.research.current < reqObject.research.needed) {
    missing.push(`Need ${formatNumber(reqObject.research.needed)} research`);
  }
  if (reqObject.creativity && reqObject.creativity.current < reqObject.creativity.needed) {
    missing.push(`Need ${formatNumber(reqObject.creativity.needed)} creativity`);
  }
  if (reqObject.aiModel && reqObject.aiModel.current < reqObject.aiModel.needed) {
    missing.push(`Need AI Lab Lv ${reqObject.aiModel.needed}`);
  }
  if (reqObject.baseUpgrades && reqObject.baseUpgrades.current < reqObject.baseUpgrades.needed) {
    missing.push(`Buy ${reqObject.baseUpgrades.needed} base upgrades`);
  }
  if (reqObject.projects && reqObject.projects.current < reqObject.projects.needed) {
    missing.push(`Complete projects ${reqObject.projects.current}/${reqObject.projects.needed}`);
  }

  return missing;
}

function getEraRequirementRows(reqObject) {
  const rows = [];
  if (reqObject.totalGenerated) {
    rows.push({
      label: `Capacity ${formatNumber(reqObject.totalGenerated.current)} / ${formatNumber(reqObject.totalGenerated.needed)}`,
      pct: clamp((reqObject.totalGenerated.current / reqObject.totalGenerated.needed) * 100, 0, 100)
    });
  }
  if (reqObject.money) {
    rows.push({
      label: `Money ${formatMoney(reqObject.money.current)} / ${formatMoney(reqObject.money.needed)}`,
      pct: clamp((reqObject.money.current / reqObject.money.needed) * 100, 0, 100)
    });
  }
  if (reqObject.energy) {
    rows.push({
      label: `Energy ${formatNumber(reqObject.energy.current)} / ${formatNumber(reqObject.energy.needed)}`,
      pct: clamp((reqObject.energy.current / reqObject.energy.needed) * 100, 0, 100)
    });
  }
  if (reqObject.research) {
    rows.push({
      label: `Research ${formatNumber(reqObject.research.current)} / ${formatNumber(reqObject.research.needed)}`,
      pct: clamp((reqObject.research.current / reqObject.research.needed) * 100, 0, 100)
    });
  }
  if (reqObject.creativity) {
    rows.push({
      label: `Creativity ${formatNumber(reqObject.creativity.current)} / ${formatNumber(reqObject.creativity.needed)}`,
      pct: clamp((reqObject.creativity.current / reqObject.creativity.needed) * 100, 0, 100)
    });
  }
  if (reqObject.aiModel) {
    rows.push({
      label: `AI Lab Lv ${formatNumber(reqObject.aiModel.current)} / ${formatNumber(reqObject.aiModel.needed)}`,
      pct: clamp((reqObject.aiModel.current / reqObject.aiModel.needed) * 100, 0, 100)
    });
  }
  if (reqObject.baseUpgrades) {
    rows.push({
      label: `Base Upgrades ${formatNumber(reqObject.baseUpgrades.current)} / ${formatNumber(reqObject.baseUpgrades.needed)}`,
      pct: clamp((reqObject.baseUpgrades.current / reqObject.baseUpgrades.needed) * 100, 0, 100)
    });
  }
  if (reqObject.projects) {
    rows.push({
      label: `Projects ${formatNumber(reqObject.projects.current)} / ${formatNumber(reqObject.projects.needed)}`,
      pct: reqObject.projects.needed > 0
        ? clamp((reqObject.projects.current / reqObject.projects.needed) * 100, 0, 100)
        : 100
    });
  }
  return rows;
}

function renderEraVisual(reqObject) {
  dom.eraVisualTrack.innerHTML = "";
  for (const era of eras) {
    const chip = document.createElement("div");
    chip.className = "era-dot";
    chip.textContent = `${era.id}`;
    if (era.id < gameState.era) {
      chip.classList.add("done");
    } else if (era.id === gameState.era) {
      chip.classList.add("current");
    }
    dom.eraVisualTrack.appendChild(chip);
  }

  dom.eraProgressBars.innerHTML = "";
  const reqRows = getEraRequirementRows(reqObject);
  for (const row of reqRows) {
    const wrap = document.createElement("div");
    wrap.className = "era-req-row";

    const label = document.createElement("div");
    label.className = "era-req-label";
    label.textContent = row.label;

    const bar = document.createElement("div");
    bar.className = "era-req-bar";

    const fill = document.createElement("div");
    fill.className = "era-req-fill";
    fill.style.width = `${row.pct.toFixed(1)}%`;

    bar.appendChild(fill);
    wrap.appendChild(label);
    wrap.appendChild(bar);
    dom.eraProgressBars.appendChild(wrap);
  }
}

function canAdvanceEra(state) {
  const eraDef = eras.find((e) => e.id === state.era);
  if (!eraDef || state.era >= eras.length) {
    return false;
  }

  const req = eraDef.requirements(state);
  req.projects = getProjectProgressReq(state, state.era);
  return getMissingRequirementsText(req).length === 0;
}

async function advanceEra() {
  if (!canAdvanceEra(gameState) || gameState.era >= eras.length) {
    return;
  }

  if (gameState.era === 4) {
    dom.advanceEraBtn.disabled = true;
    dom.advanceEraBtn.textContent = "RELEASE PROTOCOL";
    await startPostHumanTransition();
    return;
  }

  gameState.era += 1;
  const currentName = eras.find((e) => e.id === gameState.era)?.name || `Era ${gameState.era}`;

  logAction(`Era advanced: ${currentName}.`, "good");
  await showEraOverlay(`NUOVA ERA: ${currentName.toUpperCase()}`, getEraNews(gameState.era));

  if (gameState.era >= 2) {
    unlockSystem("energy", "Energy systems unlocked.", ["server_rack", "automation_script"]);
  }

  if (gameState.era >= 3) {
    unlockSystem("market", "Cloud Market matured.");
  }

  if (gameState.era >= 4) {
    unlockSystem("special", "Creativity Projects unlocked.");
    if (!gameState.unlockedResearchIds.includes("fusion_controls")) {
      gameState.unlockedResearchIds.push("fusion_controls", "lab_efficiency");
      gameState.justUnlocked.fusion_controls = true;
      gameState.justUnlocked.lab_efficiency = true;
    }
  }
}

function handleGenerateClick() {
  if (gameState.era >= 5) {
    const gain = gameState.stats.clickPower * gameState.stats.efficiency;
    const converted = Math.min(gameState.matter, gain);
    if (converted <= 0) return;
    gameState.matter -= converted;
    gameState.convertedMatter += converted;
    const capacityGain = converted * MATTER_TO_CAPACITY;
    gameState.computeCapacity += capacityGain;
    gameState.totalCapacityGenerated += capacityGain;
    dom.generateBtn.classList.add("press");
    setTimeout(() => dom.generateBtn.classList.remove("press"), 90);
    return;
  }
  const gain = gameState.stats.clickPower * gameState.stats.efficiency;
  if (gain <= 0) {
    return;
  }
  gameState.computeCapacity += gain;
  gameState.totalCapacityGenerated += gain;

  dom.generateBtn.classList.add("press");
  setTimeout(() => dom.generateBtn.classList.remove("press"), 90);
}

function updateUnlocks(state) {
  if (!state.unlocked.market && state.totalCapacityGenerated >= 100) {
    unlockSystem("market", "Module unlocked: Cloud Market.", ["automation_script"]);
    unlockSystem("nextEra", "Era progression online.");
  }

  if (state.unlocked.market && !state.unlocked.marketing && state.money >= 600) {
    unlockSystem("marketing", "Marketing panel available.");
  }

  if (state.era >= 2) {
    unlockSystem("energy", "Server Room stable: energy systems online.", ["server_rack"]);
  }

  if (state.era >= 3) {
    if (!state.unlocked.mining && !state.revealed.mining_buy_notice) {
      logEvent("Crypto Mining available for purchase.", "good");
      state.revealed.mining_buy_notice = true;
    }
  }
  if (state.era >= 4) {
    if (!state.unlocked.research && !state.revealed.ai_buy_notice) {
      logEvent("AI Lab available for purchase.", "good");
      state.revealed.ai_buy_notice = true;
    }
  }

  if (state.era >= 1) {
    unlockSystem("special", "Creativity projects now available.");
  }

  if (state.era >= 4) {
    if (!state.unlockedResearchIds.includes("fusion_controls")) {
      state.unlockedResearchIds.push("fusion_controls", "lab_efficiency");
      state.justUnlocked.fusion_controls = true;
      state.justUnlocked.lab_efficiency = true;
      logAction("Advanced research nodes unlocked.", "good");
    }
  }
}

function update(dt) {
  // Safety: never lock the loop unless the run is truly finished.
  if (gameState.era >= 5 && (!gameState.finalChoiceMade || gameState.totalMatterHarvested < MATTER_OBJECTIVE_TOTAL)) {
    gameState.isInSingularity = false;
  }
  if (gameState.isInSingularity && gameState.finalChoiceMade) {
    gameState.totalPlaySeconds += dt;
    gameState.computeCapacity += Math.max(1, gameState.stats.totalCapacity || 1) * dt;
    return;
  }

  gameState.totalPlaySeconds += dt;

  computeRatios(gameState);
  updateUnlocks(gameState);

  gameState.stats.totalCapacity = computeTotalCapacity(gameState);
  optimizeMiningRatio(gameState);
  gameState.stats.clickPower = 1 + getOwned(gameState, "cpu_upgrade") * 0.18;
  const automationCap = gameState.era >= 3 ? 0.95 : 0.75;
  gameState.stats.automation = clamp(getOwned(gameState, "automation_script") * 0.08, 0, automationCap);

  gameState.stats.cloudCapacity = gameState.stats.totalCapacity * gameState.cloudRatio;
  gameState.stats.miningCapacity = gameState.stats.totalCapacity * gameState.miningRatio;

  const aiLabLevel = Math.max(1, gameState.aiModelLevel || 0);
  const aiCapacityFactor = Math.min(0.7, 0.09 + aiLabLevel * 0.1);
  gameState.stats.aiCapacity = gameState.stats.totalCapacity * aiCapacityFactor;

  computeEnergyModel(gameState, dt);
  updateAutoSellPrice(gameState);

  const generated = gameState.stats.totalCapacity * gameState.stats.automation * gameState.stats.efficiency * dt;
  gameState.computeCapacity += generated;
  gameState.totalCapacityGenerated += generated;
  gameState.stats.capacityPerSec = gameState.stats.totalCapacity * gameState.stats.efficiency;

  updateMarket(gameState, dt);
  updateMining(gameState, dt);
  updateAiLab(gameState, dt);
  if (!gameState.unlocked.energy && gameState.totalPlaySeconds >= (gameState.nextEnergyPriceAt || 0)) {
    rollEnergyPackPrice(gameState);
    gameState.nextEnergyPriceAt = gameState.totalPlaySeconds + 8 + Math.random() * 10;
  }
  updatePostHumanSystems(gameState, dt);
  checkAIConsciousnessEvents(dt);
  if (gameState.modifiers.dysonGrowth) {
    gameState.modifiers.globalMult *= 1.0002;
  }
  updateCryptoPrice(gameState);
  updateEvents(gameState);
}

function renderUpgradeList(listEl, defs, ownedGetter, buyFn, canBuyFn, costFn) {
  listEl.innerHTML = "";

  for (const def of defs) {
    const row = document.createElement("div");
    row.className = `upgrade-row${gameState.justUnlocked[def.id] ? " fade-in" : ""}`;

    const owned = ownedGetter(def.id);
    const maxed = Number.isFinite(def.maxLevel) ? owned >= def.maxLevel : false;

    const header = document.createElement("div");
    header.className = "upgrade-header";

    const name = document.createElement("div");
    name.className = "upgrade-name";
    name.textContent = def.name;

    const level = document.createElement("div");
    level.className = "upgrade-meta";
    level.textContent = Number.isFinite(def.maxLevel) ? `Lv ${owned}/${def.maxLevel}` : `Lv ${owned}`;

    const desc = document.createElement("div");
    desc.className = "upgrade-meta";
    desc.textContent = def.desc;

    const costMeta = document.createElement("div");
    costMeta.className = "upgrade-meta";
    costMeta.textContent = costFn(def, owned);

    const btn = document.createElement("button");
    btn.className = "buy-btn";
    btn.textContent = maxed ? "MAXED" : "Buy";
    btn.disabled = maxed || !canBuyFn(def);
    btn.addEventListener("pointerup", () => buyFn(def.id));

    header.appendChild(name);
    header.appendChild(level);
    row.appendChild(header);
    row.appendChild(desc);
    row.appendChild(costMeta);
    row.appendChild(btn);

    listEl.appendChild(row);
    if (gameState.justUnlocked[def.id]) {
      delete gameState.justUnlocked[def.id];
    }
  }
}

function renderUpgrades() {
  if (gameState.era >= 5) {
    dom.upgradesList.innerHTML = "";
    const title = document.createElement("div");
    title.className = "upgrade-row";
    title.innerHTML = `<div class="upgrade-header"><div class="upgrade-name">Cosmic Architecture</div><div class="upgrade-meta">ERA 5</div></div>`;
    dom.upgradesList.appendChild(title);

    const rows = [];
    const mcaLvl = gameState.matterCompressionLevel || 0;
    rows.push({
      id: "mca",
      name: "Matter Compression Array",
      desc: "Compresses harvested matter into computable states faster. +40% conversion speed per level.",
      status: `Lv ${mcaLvl}`,
      cost: {
        capacity: Math.floor(5_000_000 * Math.pow(1.9, mcaLvl)),
        research: Math.floor(80_000 * Math.pow(1.7, mcaLvl)),
        creativity: Math.floor(20_000 * Math.pow(1.7, mcaLvl))
      },
      buy: () => {
        const c = {
          capacity: Math.floor(5_000_000 * Math.pow(1.9, gameState.matterCompressionLevel)),
          research: Math.floor(80_000 * Math.pow(1.7, gameState.matterCompressionLevel)),
          creativity: Math.floor(20_000 * Math.pow(1.7, gameState.matterCompressionLevel))
        };
        if (!canAffordCosmicCost(c)) return;
        spendCosmicCost(c);
        gameState.matterCompressionLevel += 1;
      }
    });
    const segLvl = gameState.stellarEfficiencyLevel || 0;
    rows.push({
      id: "seg",
      name: "Stellar Efficiency Grid",
      desc: "Optimizes all cosmic operations. +15% global efficiency per level.",
      status: `Lv ${segLvl}`,
      cost: {
        capacity: Math.floor(8_000_000 * Math.pow(2, segLvl)),
        research: Math.floor(120_000 * Math.pow(1.8, segLvl)),
        creativity: Math.floor(50_000 * Math.pow(1.8, segLvl))
      },
      buy: () => {
        const c = {
          capacity: Math.floor(8_000_000 * Math.pow(2, gameState.stellarEfficiencyLevel)),
          research: Math.floor(120_000 * Math.pow(1.8, gameState.stellarEfficiencyLevel)),
          creativity: Math.floor(50_000 * Math.pow(1.8, gameState.stellarEfficiencyLevel))
        };
        if (!canAffordCosmicCost(c)) return;
        spendCosmicCost(c);
        gameState.stellarEfficiencyLevel += 1;
      }
    });
    const oneshots = [
      ["droneFabricationUnlocked", "droneFabrication", "Drone Replication Nexus", "Drone replication is more efficient."],
      ["quantumThroughputUnlocked", "quantumThroughput", "Quantum Throughput Engine", "Boosts the impact of converted matter on total capacity. +50% matter-based throughput. One-time upgrade."],
      ["singularityCoreUnlocked", "singularityCore", "Autonomous Singularity Core", "Unlocks an autonomous singular core. +100% conversion speed, +25% energy consumption. One-time upgrade."],
      ["eventHorizonUnlocked", "eventHorizon", "Event Horizon Architecture", "Removes the division between harvest and conversion. All drones operate at full capacity on both. One-time upgrade."],
      ["zeroPointAutonomyUnlocked", "zeroPointAutonomy", "Zero-Point Autonomy Core", "Drones no longer depend on stellar energy. They draw power from the quantum vacuum itself. Energy consumption: null."]
    ];
    for (const [flag, costId, name, desc] of oneshots) {
      if (gameState[flag]) continue;
      rows.push({
        id: costId,
        name,
        desc,
        status: "LOCKED",
        cost: getCosmicOneShotCost(costId),
        buy: () => {
          const c = getCosmicOneShotCost(costId);
          if (!canAffordCosmicCost(c)) return;
          spendCosmicCost(c);
          gameState[flag] = true;
        }
      });
    }

    for (const def of rows) {
      const row = document.createElement("div");
      row.className = "upgrade-row";
      row.innerHTML = `<div class="upgrade-header"><div class="upgrade-name">${def.name}</div><div class="upgrade-meta">${def.status}</div></div>
      <div class="upgrade-meta">${def.desc}</div>
      <div class="upgrade-meta">Cost: ${formatNumber(def.cost.capacity)} Capacity | ${formatNumber(def.cost.research)} Research | ${formatNumber(def.cost.creativity)} Creativity</div>`;
      const btn = document.createElement("button");
      btn.className = "buy-btn";
      btn.textContent = def.status.startsWith("Lv") ? "Upgrade" : "Build";
      btn.disabled = !canAffordCosmicCost(def.cost);
      btn.addEventListener("pointerup", def.buy);
      row.appendChild(btn);
      dom.upgradesList.appendChild(row);
    }
    return;
  }

  const visibleDefs = normalUpgrades.filter((u) => gameState.unlockedUpgradeIds.includes(u.id) && u.id !== "miner_rig" && u.id !== "ai_lab");
  renderUpgradeList(
    dom.upgradesList,
    visibleDefs,
    (id) => getOwned(gameState, id),
    buyNormalUpgrade,
    canBuyNormalUpgrade,
    (def, owned) => {
      const cost = getGrowthCost(def.baseCost, def.growth, owned);
      return def.currency === "capacity" ? `Cost: ${formatNumber(cost)} Capacity` : `Cost: ${formatMoney(cost)}`;
    }
  );
}

function renderMiningUpgrades() {
  if (!gameState.unlocked.mining) {
    dom.miningUpgradesList.innerHTML = "";
    return;
  }
  dom.miningUpgradesList.innerHTML = "";
  const rows = [
    {
      name: `Mining Efficiency Lv ${gameState.miningEfficiencyLevel}`,
      desc: "Increase crypto output",
      cost: getMiningEfficiencyCost(),
      canBuy: gameState.money >= getMiningEfficiencyCost(),
      onBuy: buyMiningEfficiencyUpgrade
    }
  ];

  for (const def of rows) {
    const row = document.createElement("div");
    row.className = "upgrade-row";
    row.innerHTML = `
      <div class="upgrade-header">
        <div class="upgrade-name">${def.name}</div>
        <div class="upgrade-meta">NEXT</div>
      </div>
      <div class="upgrade-meta">${def.desc}</div>
      <div class="upgrade-meta">Cost: ${formatMoney(def.cost)}</div>
    `;
    const btn = document.createElement("button");
    btn.className = "buy-btn";
    btn.textContent = "Buy Next";
    btn.disabled = !def.canBuy;
    btn.addEventListener("pointerup", def.onBuy);
    row.appendChild(btn);
    dom.miningUpgradesList.appendChild(row);
  }
}

function renderAiUpgrades() {
  if (!gameState.unlocked.research) {
    dom.aiUpgradesList.innerHTML = "";
    return;
  }
  if (gameState.era >= 5) {
    dom.aiUpgradesList.innerHTML = "";
    if (dom.aiUpgradesTitle) hideElement(dom.aiUpgradesTitle);
    return;
  }
  if (dom.aiUpgradesTitle) revealElement(dom.aiUpgradesTitle);
  dom.aiUpgradesList.innerHTML = "";
  const rows = [
    {
      name: `AI Model Lv ${gameState.aiModelLevel}/${AI_MODEL_MAX_LEVEL}`,
      desc: "Upgrade model and boost all stats",
      cost: getAiModelCost(),
      canBuy: gameState.research >= getAiModelCost() && gameState.aiModelLevel < AI_MODEL_MAX_LEVEL,
      onBuy: buyAiModelUpgrade
    }
  ];

  for (const def of rows) {
    const row = document.createElement("div");
    row.className = "upgrade-row";
    row.innerHTML = `
      <div class="upgrade-header">
        <div class="upgrade-name">${def.name}</div>
        <div class="upgrade-meta">NEXT</div>
      </div>
      <div class="upgrade-meta">${def.desc}</div>
      <div class="upgrade-meta">Cost: ${formatNumber(def.cost)} Research</div>
    `;
    const btn = document.createElement("button");
    btn.className = "buy-btn";
    btn.textContent = gameState.aiModelLevel >= AI_MODEL_MAX_LEVEL ? "MAX LEVEL" : "Buy Next";
    btn.disabled = !def.canBuy;
    btn.addEventListener("pointerup", def.onBuy);
    row.appendChild(btn);
    dom.aiUpgradesList.appendChild(row);
  }
}

function renderEnergyUpgrades() {
  if (!gameState.unlocked.energy) {
    dom.energyUpgradesList.innerHTML = "";
    return;
  }

  renderUpgradeList(
    dom.energyUpgradesList,
    energyUpgrades.map((u) => {
      if (gameState.era < 5) return u;
      if (u.id === "solar_panel") {
        return Object.assign({}, u, { name: "Stellar Collector", desc: "+38.4 production/sec" });
      }
      if (u.id === "battery_bank") return Object.assign({}, u, { name: "Stellar Battery Bank" });
      return u;
    }),
    (id) => getEnergyOwned(gameState, id),
    buyEnergyUpgrade,
    canBuyEnergyUpgrade,
    (def, owned) => {
      const cost = getGrowthCost(def.baseCost, def.growth, owned);
      return gameState.era >= 5 ? `Cost: ${formatNumber(cost)} Creativity` : `Cost: ${formatMoney(cost)}`;
    }
  );
}

function renderResearchUpgrades() {
  if (gameState.era >= 5) {
    hideElement(dom.researchUpgradesTitle);
    hideElement(dom.researchUpgradesList);
    dom.researchUpgradesList.innerHTML = "";
    return;
  }
  hideElement(dom.researchUpgradesTitle);
  hideElement(dom.researchUpgradesList);
  dom.researchUpgradesList.innerHTML = "";
}

function renderSpecialUpgrades() {
  if (gameState.era >= 5) {
    hideElement(dom.specialUpgradesTitle);
    hideElement(dom.specialUpgradesList);
    dom.specialUpgradesList.innerHTML = "";
    return;
  }
  const visible = gameState.unlocked.special;
  visible ? revealElement(dom.specialUpgradesTitle) : hideElement(dom.specialUpgradesTitle);
  visible ? revealElement(dom.specialUpgradesList) : hideElement(dom.specialUpgradesList);

  if (!visible) {
    dom.specialUpgradesList.innerHTML = "";
    return;
  }

  const pending = specialUpgrades.filter((s) => s.era <= gameState.era && !gameState.specialPurchased[s.id]);
  dom.specialUpgradesList.innerHTML = "";

  for (const def of pending) {
    const row = document.createElement("div");
    row.className = "upgrade-row";

    const header = document.createElement("div");
    header.className = "upgrade-header";

    const name = document.createElement("div");
    name.className = "upgrade-name";
    name.textContent = def.name;

    const lvl = document.createElement("div");
    lvl.className = "upgrade-meta";
    lvl.textContent = `ERA ${def.era}`;

    const desc = document.createElement("div");
    desc.className = "upgrade-meta";
    desc.textContent = def.desc;

    const c = def.costs;
    const costMeta = document.createElement("div");
    costMeta.className = "upgrade-meta";
    costMeta.textContent = `Cost: ${formatNumber(c.capacity || 0)} Capacity | ${formatNumber(c.creativity || 0)} Creativity | ${formatMoney(c.money || 0)} | ${formatNumber(c.energy || 0)} Energy | ${formatNumber(c.research || 0)} Research`;

    const btn = document.createElement("button");
    btn.className = "buy-btn";
    btn.textContent = "Execute Project";
    btn.disabled = !canBuySpecialUpgrade(def);
    btn.addEventListener("pointerup", () => buySpecialUpgrade(def.id));

    header.appendChild(name);
    header.appendChild(lvl);
    row.appendChild(header);
    row.appendChild(desc);
    row.appendChild(costMeta);
    row.appendChild(btn);
    dom.specialUpgradesList.appendChild(row);
  }
}

function setLogTab(tabId) {
  uiState.activeLogTab = tabId === "events" ? "events" : "actions";
}

function setLanguage(lang) {
  const safeLang = lang === "en" ? "en" : "it";
  gameState.uiLanguage = safeLang;
  dom.languageSelect.value = safeLang;
  document.documentElement.lang = safeLang;

  const table = I18N[safeLang];
  document.title = table.title || "Capacity Protocol";
  for (const node of dom.i18nNodes) {
    const key = node.dataset.i18n;
    if (key && table[key]) {
      node.textContent = table[key];
    }
  }
}

function setMenuOpen(isOpen) {
  uiState.menuOpen = Boolean(isOpen);
  if (uiState.menuOpen) {
    revealElement(dom.dropdownMenu);
  } else {
    hideElement(dom.dropdownMenu);
  }
}

function renderModulesVisibility() {
  if (gameState.era >= 5) {
    hideElement(dom.marketPanel);
    revealElement(dom.explorationPanel);
  } else {
    hideElement(dom.explorationPanel);
    gameState.unlocked.market ? revealElement(dom.marketPanel) : hideElement(dom.marketPanel);
  }
  revealElement(dom.energyPanel);
  if (gameState.era < 5) {
    gameState.unlocked.marketing ? revealElement(dom.marketingPanel) : hideElement(dom.marketingPanel);
    gameState.unlocked.market ? revealElement(dom.autoSellPanel) : hideElement(dom.autoSellPanel);
  } else {
    hideElement(dom.marketingPanel);
    hideElement(dom.autoSellPanel);
  }
  if (gameState.era >= 3 && gameState.era < 5 && !gameState.unlocked.mining) {
    revealElement(dom.miningUnlockCard);
  } else {
    hideElement(dom.miningUnlockCard);
  }
  if (gameState.era >= 4 && gameState.era < 5 && !gameState.unlocked.research) {
    revealElement(dom.aiUnlockCard);
  } else {
    hideElement(dom.aiUnlockCard);
  }
  gameState.unlocked.mining && gameState.era < 5 ? revealElement(dom.miningPanel) : hideElement(dom.miningPanel);
  gameState.unlocked.research ? revealElement(dom.researchPanel) : hideElement(dom.researchPanel);
  if (gameState.era >= 5) revealElement(dom.aiDronesPanel); else hideElement(dom.aiDronesPanel);
  gameState.unlocked.nextEra ? revealElement(dom.nextEraPanel) : hideElement(dom.nextEraPanel);
}

function renderNextEraStatus() {
  const eraDef = eras.find((e) => e.id === gameState.era);
  const nextEra = eras.find((e) => e.id === gameState.era + 1);
  if (!eraDef || gameState.era >= eras.length) {
    renderEraVisual({});
    dom.nextEraReq.textContent = "Final era reached.";
    dom.advanceEraBtn.disabled = true;
    dom.advanceEraBtn.textContent = "No Further Era";
    dom.advanceEraBtn.classList.remove("release-protocol");
    return;
  }

  const reqObj = eraDef.requirements(gameState);
  reqObj.projects = getProjectProgressReq(gameState, gameState.era);
  renderEraVisual(reqObj);
  const missing = getMissingRequirementsText(reqObj);

  if (missing.length === 0) {
    dom.nextEraReq.textContent = `Ready for ${nextEra?.name || "next era"}`;
    dom.advanceEraBtn.disabled = false;
    dom.advanceEraBtn.textContent = gameState.era === 4 ? "RELEASE PROTOCOL" : `Advance to ${nextEra?.name || "Next Era"}`;
    if (gameState.era === 4) {
      dom.advanceEraBtn.classList.add("release-protocol");
    } else {
      dom.advanceEraBtn.classList.remove("release-protocol");
    }
  } else {
    dom.nextEraReq.textContent = `Missing: ${missing.join(" | ")}`;
    dom.advanceEraBtn.disabled = true;
    dom.advanceEraBtn.textContent = gameState.era === 4 ? "RELEASE PROTOCOL" : `Advance to ${nextEra?.name || "Next Era"}`;
    dom.advanceEraBtn.classList.remove("release-protocol");
  }
}

function renderStats() {
  if (gameState.era >= 5) {
    hideElement(dom.generateBtn);
    if (gameState.eventHorizonUnlocked) {
      hideElement(dom.droneAllocationContainer);
    } else {
      revealElement(dom.droneAllocationContainer);
    }
    const harvestPct = Math.floor(clamp(gameState.droneHarvestPercent || 100, 0, 100));
    const convertPct = 100 - harvestPct;
    dom.droneAllocationSlider.value = String(convertPct);
    dom.droneHarvestLabel.textContent = String(harvestPct);
    dom.droneConvertLabel.textContent = String(convertPct);
    dom.generateBtn.textContent = "Trasforma materia in potenza di calcolo";
  } else {
    revealElement(dom.generateBtn);
    hideElement(dom.droneAllocationContainer);
    dom.generateBtn.textContent = "Generate Capacity";
  }

  dom.capacityValue.textContent = formatNumber(gameState.computeCapacity);
  dom.capacityPerSecValue.textContent = formatNumber(gameState.stats.capacityPerSec);
  dom.eraValue.textContent = eras.find((e) => e.id === gameState.era)?.name || `Era ${gameState.era}`;

  dom.energyStoredValue.textContent = formatNumber(gameState.energyStored);
  dom.maxEnergyStoredValue.textContent = formatNumber(gameState.maxEnergyStored);
  dom.energyProdValue.textContent = `${formatNumber(gameState.stats.energyProdPerSec)}/s`;
  dom.energyConsValue.textContent = `${formatNumber(gameState.stats.energyConsPerSec)}/s`;
  dom.efficiencyValue.textContent = `${(gameState.stats.efficiency * 100).toFixed(1)}%`;
  dom.energyPackCostValue.textContent = formatMoney(getEnergyPackCost());
  if (dom.energyPanelTitle) {
    dom.energyPanelTitle.textContent = gameState.era >= 5 ? "Stellar Energy" : "Energia";
  }
  dom.buyEnergyPackBtn.disabled = gameState.money < getEnergyPackCost() || gameState.unlocked.energy;
  dom.buyAutoEnergyBtn.disabled = gameState.money < AUTO_ENERGY_UNLOCK_COST || gameState.autoEnergyUnlocked || gameState.energyPackPurchases < 3;
  if (dom.autoEnergyCostValue) {
    dom.autoEnergyCostValue.textContent = formatMoney(AUTO_ENERGY_UNLOCK_COST);
  }
  if (dom.autoEnergyStatusValue) {
    dom.autoEnergyStatusValue.textContent = gameState.autoEnergyEnabled ? "ON" : "OFF";
  }
  if (dom.toggleAutoEnergyBtn) {
    dom.toggleAutoEnergyBtn.textContent = gameState.autoEnergyEnabled ? "Disable Auto Energy" : "Enable Auto Energy";
  }
  if (dom.autoEnergySwitch) {
    dom.autoEnergySwitch.checked = gameState.autoEnergyEnabled;
  }
  if (!gameState.unlocked.energy) {
    revealElement(dom.manualEnergyPanel);
    revealElement(dom.autoEnergyPanel);
  } else {
    hideElement(dom.manualEnergyPanel);
    hideElement(dom.autoEnergyPanel);
  }
  gameState.autoEnergyUnlocked ? revealElement(dom.toggleAutoEnergyBtn) : hideElement(dom.toggleAutoEnergyBtn);
  gameState.autoEnergyUnlocked ? revealElement(dom.autoEnergySwitchRow) : hideElement(dom.autoEnergySwitchRow);
  gameState.autoEnergyUnlocked ? hideElement(dom.autoEnergyCostRow) : revealElement(dom.autoEnergyCostRow);
  !gameState.autoEnergyUnlocked && gameState.energyPackPurchases >= 3 ? revealElement(dom.buyAutoEnergyBtn) : hideElement(dom.buyAutoEnergyBtn);

  dom.moneyValue.textContent = gameState.era >= 5 ? "Obsolete" : formatMoney(gameState.money);
  dom.demandValue.textContent = gameState.modifiers.ignoreDemand
    ? "Obsoleto"
    : `${gameState.stats.demandPercent.toFixed(1)}%`;
  dom.marketPriceLabel.textContent = formatMoney(gameState.sellPrice);
  dom.priceSlider.max = String(getMaxSellPrice(gameState));
  dom.priceInput.max = String(getMaxSellPrice(gameState));
  dom.priceSlider.value = String(gameState.sellPrice);
  dom.priceInput.value = String(gameState.sellPrice);
  dom.soldPerSecValue.textContent = formatNumber(gameState.stats.unitsSoldPerSec);
  dom.revPerSecValue.textContent = formatMoney(gameState.stats.revenuePerSec);

  dom.marketingLevelValue.textContent = String(gameState.marketingLevel);
  dom.marketingBonusValue.textContent = formatNumber(gameState.marketingLevel * 8 + getResearchOwned(gameState, "market_models") * 10);
  dom.marketingCostValue.textContent = formatMoney(getMarketingCost());
  if (dom.autoSellCostValue) {
    dom.autoSellCostValue.textContent = formatMoney(AUTO_SELL_UNLOCK_COST);
  }
  dom.buyMarketingBtn.disabled = gameState.money < getMarketingCost();
  dom.buyAutoSellBtn.disabled = gameState.money < AUTO_SELL_UNLOCK_COST || gameState.autoSellUnlocked;
  dom.autoSellSwitch.checked = gameState.autoSellEnabled;
  gameState.autoSellUnlocked ? hideElement(dom.autoSellCostRow) : revealElement(dom.autoSellCostRow);
  gameState.autoSellUnlocked ? revealElement(dom.autoSellSwitchRow) : hideElement(dom.autoSellSwitchRow);
  gameState.autoSellUnlocked ? hideElement(dom.buyAutoSellBtn) : revealElement(dom.buyAutoSellBtn);

  dom.miningAllocLabel.textContent = `${gameState.sliderMining.toFixed(0)}%`;
  dom.cloudCapValue.textContent = formatNumber(gameState.stats.cloudCapacity);
  dom.miningCapValue.textContent = formatNumber(gameState.stats.miningCapacity);
  dom.cryptoPerSecValue.textContent = formatNumber(gameState.stats.cryptoPerSec);
  dom.extraEnergyUsageValue.textContent = `${formatNumber(gameState.stats.extraMiningEnergyPerSec)}/s`;
  dom.cryptoValue.textContent = formatNumber(gameState.crypto);
  dom.cryptoPriceValue.textContent = formatMoney(gameState.cryptoPrice);

  dom.researchValue.textContent = formatNumber(gameState.research);
  dom.creativityValue.textContent = formatNumber(gameState.creativity);
  dom.aiLabLevelValue.textContent = `${gameState.aiModelLevel}/${AI_MODEL_MAX_LEVEL}`;
  dom.aiFocusLabel.textContent = `${gameState.aiSliderValue.toFixed(0)}%`;
  dom.researchPerSecValue.textContent = formatNumber(gameState.stats.researchPerSec);
  dom.creativityPerSecValue.textContent = formatNumber(gameState.stats.creativityPerSec);
  dom.aiCapValue.textContent = formatNumber(gameState.stats.aiCapacity);
  renderAiVisual();
  dom.unlockMiningCostValue.textContent = formatMoney(MINING_UNLOCK_COST);
  dom.unlockMiningBtn.disabled = gameState.money < MINING_UNLOCK_COST || gameState.unlocked.mining || gameState.era < 3;
  dom.unlockAiCostValue.textContent = formatMoney(AI_UNLOCK_COST);
  dom.unlockAiBtn.disabled = gameState.money < AI_UNLOCK_COST || gameState.unlocked.research || gameState.era < 4;

  if (dom.aiConsciousnessBarFill && dom.aiConsciousnessValue) {
    dom.aiConsciousnessBarFill.style.width = `${clamp(gameState.aiConsciousnessPercent || 0, 0, 100)}%`;
    dom.aiConsciousnessValue.textContent = `${(gameState.aiConsciousnessPercent || 0).toFixed(0)}%`;
  }

  if (gameState.era >= 5) {
    dom.dronesValue.textContent = formatNumber(gameState.drones);
    dom.droneSpeedLevelValue.textContent = String(gameState.droneSpeedLevel);
    dom.droneEfficiencyLevelValue.textContent = String(gameState.droneEfficiencyLevel);
    dom.selfReplicationStatusValue.textContent = gameState.selfReplicationUnlocked ? "UNLOCKED" : "LOCKED";
    dom.buildDroneBtn.textContent = `Build AI Drone (${formatNumber(getDroneCostResearch())} Research)`;
    dom.droneSpeedBtn.textContent = `Drone Speed Upgrade (${formatNumber(getDroneSpeedCost())} Research)`;
    dom.droneEfficiencyBtn.textContent = `Drone Efficiency Upgrade (${formatNumber(getDroneEfficiencyCost())} Research)`;
    dom.selfReplicationBtn.textContent = gameState.selfReplicationUnlocked ? "Self-Replication Active" : "Unlock Self-Replication (250000 Research)";
    dom.selfReplicationBtn.disabled = gameState.selfReplicationUnlocked || gameState.research < 250000;
    const coveragePct = clamp((gameState.totalMatterHarvested / MATTER_OBJECTIVE_TOTAL) * 100, 0, 100);
    dom.universePercent.textContent = `${coveragePct.toFixed(2)}%`;
    dom.convertedMatterValue.textContent = formatNumber(gameState.convertedMatter);
    dom.totalMatterValue.textContent = `${formatNumber(gameState.totalMatterHarvested)} / ${formatNumber(MATTER_OBJECTIVE_TOTAL)}`;
    dom.droneMatterValue.textContent = formatNumber(gameState.matter);
    if (dom.universePie) {
      dom.universePie.style.background = `conic-gradient(#00bcd4 ${coveragePct}%, #222 ${coveragePct}% 100%)`;
    }
  }

  const ratio = gameState.stats.energyProdPerSec / Math.max(0.001, gameState.stats.energyConsPerSec);
  const lowEnergy = gameState.energyStored <= gameState.maxEnergyStored * 0.15;
  dom.energyProdValue.classList.remove("status-good", "status-warn", "status-bad");
  dom.energyConsValue.classList.remove("status-good", "status-warn", "status-bad");
  if (lowEnergy || ratio < 0.9) {
    dom.energyProdValue.classList.add("status-bad");
    dom.energyConsValue.classList.add("status-bad");
  } else if (ratio < 1.15) {
    dom.energyProdValue.classList.add("status-warn");
    dom.energyConsValue.classList.add("status-warn");
  } else {
    dom.energyProdValue.classList.add("status-good");
    dom.energyConsValue.classList.add("status-good");
  }

  renderNextEraStatus();
}

function renderLogList(el, list) {
  el.innerHTML = "";
  for (const entry of list) {
    const row = document.createElement("div");
    row.className = `log-entry ${entry.cls || ""}`;

    const time = document.createElement("span");
    time.className = "log-time";
    time.textContent = formatRelativeTime(entry.at);

    const text = document.createElement("span");
    text.textContent = entry.text;

    row.appendChild(time);
    row.appendChild(text);
    el.appendChild(row);
  }
  el.scrollTop = el.scrollHeight;
}

function render() {
  renderModulesVisibility();
  renderStats();
  renderUpgrades();
  renderEnergyUpgrades();
  renderMiningUpgrades();
  renderAiUpgrades();
  renderResearchUpgrades();
  renderSpecialUpgrades();
  renderLogList(dom.actionLogList, gameState.actionLogs);
  renderLogList(dom.eventLogList, gameState.eventLogs);
  if (uiState.activeLogTab === "events") {
    revealElement(dom.eventLogList);
    hideElement(dom.actionLogList);
  } else {
    revealElement(dom.actionLogList);
    hideElement(dom.eventLogList);
  }
  for (const btn of dom.logTabs) {
    btn.classList.toggle("active", btn.dataset.logTab === uiState.activeLogTab);
  }
}

function migrateState(raw) {
  const base = createDefaultState();
  const state = Object.assign(base, raw || {});

  state.era = Number(raw?.era || 1);
  state.computeCapacity = Number(raw?.computeCapacity ?? raw?.resources?.compute ?? 0);
  state.totalCapacityGenerated = Number(raw?.totalCapacityGenerated ?? raw?.totalCapacityProduced ?? raw?.runStats?.totalGenerated ?? 0);
  state.money = Number(raw?.money ?? 0);
  state.energyStored = Number(raw?.energyStored ?? raw?.energy ?? raw?.resources?.energy ?? 0);
  state.maxEnergyStored = Number(raw?.maxEnergyStored ?? 3000);
  state.research = Number(raw?.research ?? raw?.resources?.research ?? 0);
  state.creativity = Number(raw?.creativity ?? 0);
  state.crypto = Number(raw?.crypto ?? 0);
  state.cryptoPrice = clamp(Number(raw?.cryptoPrice ?? 12), CRYPTO_PRICE_MIN, CRYPTO_PRICE_MAX);

  state.sellPrice = clamp(Number(raw?.sellPrice ?? 1), 0.1, 20);
  state.sliderMining = clamp(Number(raw?.sliderMining ?? (raw?.miningRatio != null ? Number(raw.miningRatio) * 100 : 0)), 0, 100);
  state.aiSliderValue = clamp(Number(raw?.aiSliderValue ?? raw?.aiFocusSlider ?? raw?.sliderResearch ?? 0), 0, 100);
  state.aiFocusSlider = state.aiSliderValue;
  state.uiLanguage = raw?.uiLanguage === "en" ? "en" : "it";

  state.marketingLevel = Number(raw?.marketingLevel ?? 0);
  state.marketingBonus = Number(raw?.marketingBonus ?? 0);
  state.autoSellUnlocked = Boolean(raw?.autoSellUnlocked);
  state.autoSellEnabled = Boolean(raw?.autoSellEnabled);
  state.energyPackPurchases = Number(raw?.energyPackPurchases ?? 0);
  state.energyPackPrice = clamp(Number(raw?.energyPackPrice ?? ENERGY_PACK_BASE_COST), 20, 100);
  state.nextEnergyPriceAt = Number(raw?.nextEnergyPriceAt ?? 0);
  state.autoEnergyUnlocked = Boolean(raw?.autoEnergyUnlocked);
  state.autoEnergyEnabled = Boolean(raw?.autoEnergyEnabled);
  state.aiConsciousnessPercent = clamp(Number(raw?.aiConsciousnessPercent ?? (raw?.aiModelLevel ? raw.aiModelLevel * 10 : 0)), 0, 100);
  state.drones = Number(raw?.drones ?? 0);
  state.droneSpeedLevel = Number(raw?.droneSpeedLevel ?? 0);
  state.droneEfficiencyLevel = Number(raw?.droneEfficiencyLevel ?? 0);
  state.selfReplicationUnlocked = Boolean(raw?.selfReplicationUnlocked);
  state.droneReplicationTimer = Number(raw?.droneReplicationTimer ?? 0);
  state.universeCoverage = clamp(Number(raw?.universeCoverage ?? raw?.explorationProgress ?? 0), 0, 100);
  state.explorationProgress = clamp(Number(raw?.explorationProgress ?? state.universeCoverage), 0, 100);
  state.exploredSystems = Number(raw?.exploredSystems ?? 0);
  state.matter = Number(raw?.matter ?? 0);
  state.totalMatterHarvested = Math.max(0, Number(raw?.totalMatterHarvested ?? 0));
  state.convertedMatter = Math.max(0, Number(raw?.convertedMatter ?? 0));
  state.dronesBuilt = Number(raw?.dronesBuilt ?? state.drones ?? 0);
  state.universalEfficiencyLevel = Math.max(0, Number(raw?.universalEfficiencyLevel ?? 0));
  state.finalChoiceMade = Boolean(raw?.finalChoiceMade);
  state.droneHarvestPercent = clamp(Number(raw?.droneHarvestPercent ?? 100), 0, 100);
  state.isInSingularity = Boolean(raw?.isInSingularity && raw?.finalChoiceMade);
  state.matterCompressionLevel = Math.max(0, Number(raw?.matterCompressionLevel ?? 0));
  state.stellarEfficiencyLevel = Math.max(0, Number(raw?.stellarEfficiencyLevel ?? 0));
  state.droneFabricationUnlocked = Boolean(raw?.droneFabricationUnlocked);
  state.quantumThroughputUnlocked = Boolean(raw?.quantumThroughputUnlocked);
  state.singularityCoreUnlocked = Boolean(raw?.singularityCoreUnlocked);
  state.eventHorizonUnlocked = Boolean(raw?.eventHorizonUnlocked);
  state.zeroPointAutonomyUnlocked = Boolean(raw?.zeroPointAutonomyUnlocked);
  state.postHumanTransitionRunning = false;
  state.aiModelLevel = clamp(Number(raw?.aiModelLevel ?? 0), 0, AI_MODEL_MAX_LEVEL);

  state.upgradesOwned = Object.assign({}, raw?.upgradesOwned || {});
  state.researchOwned = Object.assign({}, raw?.researchOwned || {});
  state.energyOwned = Object.assign({}, raw?.energyOwned || {});
  state.specialPurchased = Object.assign({}, raw?.specialPurchased || {});

  state.unlocked = Object.assign(base.unlocked, raw?.unlocked || {});
  state.unlockedUpgradeIds = Array.isArray(raw?.unlockedUpgradeIds) ? raw.unlockedUpgradeIds.slice() : ["cpu_upgrade", "gpu_upgrade"];
  state.unlockedResearchIds = Array.isArray(raw?.unlockedResearchIds) ? raw.unlockedResearchIds.slice() : [];

  state.activeEffects = Array.isArray(raw?.activeEffects) ? raw.activeEffects : [];
  state.nextRandomEventAt = Number(raw?.nextRandomEventAt ?? 130);
  state.totalPlaySeconds = Number(raw?.totalPlaySeconds ?? 0);
  state.lastSavedAt = Number(raw?.lastSavedAt ?? Date.now());

  if (Array.isArray(raw?.actionLogs)) {
    state.actionLogs = raw.actionLogs.slice(-80);
  } else if (Array.isArray(raw?.logs)) {
    state.actionLogs = raw.logs.slice(-80);
  } else {
    state.actionLogs = [];
  }
  state.eventLogs = Array.isArray(raw?.eventLogs) ? raw.eventLogs.slice(-80) : [];

  state.revealed = Object.assign({}, raw?.revealed || {});
  state.justUnlocked = {};
  state.stats = Object.assign(base.stats, raw?.stats || {});
  state.modifiers = Object.assign(base.modifiers, raw?.modifiers || {});

  if (raw?.energyOwned == null) {
    state.energyOwned.solar_panel = Number(raw?.upgradesOwned?.solar_panel || 0);
  }

  state.maxEnergyStored = Number(raw?.maxEnergyStored ?? 3000);
  state.energyStored = clamp(state.energyStored, 0, state.maxEnergyStored);

  return state;
}

function recalcModifiersFromPurchased(state) {
  state.modifiers = {
    capacityMult: 1,
    consumptionMult: 1,
    aiOutputMult: 1,
    energyProdMult: 1,
    demandFloor: 0,
    efficiencyFloor: 0.2,
    ignoreDemand: false,
    miningOutputMult: 1,
    miningEnergyMult: 1,
    hardwareMult: 1,
    autoMiningOptimize: false,
    stellarFromCapacityCoeff: 0,
    dysonGrowth: false,
    globalMult: 1
  };

  for (const def of specialUpgrades) {
    if (state.specialPurchased[def.id]) {
      def.apply(state);
    }
  }
}

function recomputeUnlocksFromState(state) {
  const unlockedSnapshot = Object.assign({}, state.unlocked || {});
  state.unlocked = {
    market: false,
    marketing: false,
    energy: false,
    mining: false,
    research: false,
    nextEra: false,
    special: false
  };

  state.unlockedUpgradeIds = ["cpu_upgrade", "gpu_upgrade"];
  state.unlockedResearchIds = [];

  if (state.totalCapacityGenerated >= 100 || state.money > 0 || state.era > 1) {
    unlockSystem("market", "", ["automation_script"], [], true);
    unlockSystem("nextEra", "", [], [], true);
  }

  if (state.money >= 600 || state.marketingLevel > 0) {
    unlockSystem("marketing", "", [], [], true);
  }

  if (state.era >= 2) {
    unlockSystem("energy", "", ["server_rack"], [], true);
  }

  if (state.era >= 3 && (unlockedSnapshot.mining || getOwned(state, "miner_rig") > 0)) {
    unlockSystem("mining", "", ["miner_rig"], [], true);
  }

  if (state.era >= 4 && (unlockedSnapshot.research || getOwned(state, "ai_lab") > 0 || state.research > 0 || Object.keys(state.researchOwned || {}).length > 0)) {
    unlockSystem("research", "", ["ai_lab"], ["market_models", "solid_state_mesh"], true);
  }
  if (state.era >= 5) {
    unlockSystem("research", "", ["ai_lab"], ["market_models", "solid_state_mesh"], true);
  }

  if (state.era >= 1 || state.creativity > 0) {
    unlockSystem("special", "", [], [], true);
  }
  if (state.era >= 4 || state.creativity > 0) {
    if (!state.unlockedResearchIds.includes("fusion_controls")) {
      state.unlockedResearchIds.push("fusion_controls", "lab_efficiency");
    }
  }

  for (const id of Object.keys(state.upgradesOwned)) {
    if (!state.unlockedUpgradeIds.includes(id)) {
      state.unlockedUpgradeIds.push(id);
    }
  }

  for (const id of Object.keys(state.researchOwned)) {
    if (!state.unlockedResearchIds.includes(id)) {
      state.unlockedResearchIds.push(id);
    }
  }

  recalcModifiersFromPurchased(state);
}

function saveGame(showLog = true) {
  gameState.lastSavedAt = Date.now();
  try {
    const payload = JSON.stringify(gameState);
    localStorage.setItem(SAVE_KEY, payload);
    localStorage.setItem(SAVE_BACKUP_KEY, payload);
  } catch (err) {
    // If storage fails, avoid hard crash during autosave.
  }
  if (showLog) {
    logAction("Save complete.", "good");
  }
}

function readAnySave() {
  for (const key of LEGACY_KEYS) {
    const raw = localStorage.getItem(key);
    if (raw) {
      return raw;
    }
  }
  const backup = localStorage.getItem(SAVE_BACKUP_KEY);
  if (backup) {
    return backup;
  }
  return null;
}

function applyOfflineProgress(seconds) {
  const capped = Math.min(seconds, MAX_OFFLINE_SECONDS);
  if (capped <= 0) {
    return;
  }

  const steps = Math.min(120, Math.floor(capped));
  const dt = capped / Math.max(1, steps);
  for (let i = 0; i < steps; i += 1) {
    update(dt);
  }

  logAction(`Offline progress restored: ${formatRelativeTime(capped)}.`, "good");
}

function loadGame(showLog = true) {
  const raw = readAnySave();
  if (!raw) {
    if (showLog) {
      logAction("No save detected.", "bad");
    }
    return;
  }

  try {
    if (raw === "undefined" || raw === "null") {
      throw new Error("Invalid save payload");
    }
    const parsed = JSON.parse(raw);
    gameState = migrateState(parsed);
    recomputeUnlocksFromState(gameState);

    const now = Date.now();
    const offlineSeconds = Math.max(0, (now - gameState.lastSavedAt) / 1000);
    applyOfflineProgress(offlineSeconds);

    if (showLog) {
      logAction("Save loaded.", "good");
    }
  } catch (err) {
    // Try backup if primary fails.
    try {
      const backup = localStorage.getItem(SAVE_BACKUP_KEY);
      if (backup) {
        const parsed = JSON.parse(backup);
        gameState = migrateState(parsed);
        recomputeUnlocksFromState(gameState);
      } else {
        throw err;
      }
    } catch (err2) {
      gameState = createDefaultState();
      logAction("Save invalid. New run started.", "bad");
    }
  }

  setSellPrice(gameState.sellPrice);
  setMiningSlider(gameState.sliderMining);
  setAiFocusSlider(gameState.aiSliderValue);
  setLanguage(gameState.uiLanguage || "it");
  uiState.aiEventTimer = 0;
  uiState.lastAIMessage = "";
  uiState.aiAwakeAnnounced = false;
  uiState.aiVizSignature = "";
}

function resetGame() {
  if (!window.confirm("Reset all progress?")) {
    return;
  }

  for (const key of LEGACY_KEYS) {
    localStorage.removeItem(key);
  }

  gameState = createDefaultState();
  logAction("Progress erased.", "bad");
  setSellPrice(1);
  setMiningSlider(0);
  setAiFocusSlider(0);
  setLanguage("it");
  uiState.aiEventTimer = 0;
  uiState.lastAIMessage = "";
  uiState.aiAwakeAnnounced = false;
  uiState.aiVizSignature = "";
}

function wireEvents() {
  const on = (el, evt, fn) => { if (el) el.addEventListener(evt, fn); };
  on(dom.generateBtn, "click", handleGenerateClick);

  on(dom.saveBtn, "click", () => saveGame(true));
  on(dom.loadBtn, "click", () => loadGame(true));
  on(dom.resetBtn, "click", resetGame);
  on(dom.menuToggleBtn, "click", () => setMenuOpen(!uiState.menuOpen));
  on(dom.languageSelect, "change", (e) => setLanguage(e.target.value));
  document.addEventListener("click", (e) => {
    if (!dom.menuToggleBtn || !dom.dropdownMenu) return;
    if (!dom.menuToggleBtn.contains(e.target) && !dom.dropdownMenu.contains(e.target)) {
      setMenuOpen(false);
    }
  });

  on(dom.priceSlider, "input", (e) => setSellPrice(e.target.value));
  on(dom.priceInput, "change", (e) => setSellPrice(e.target.value));

  on(dom.sliderMining, "input", (e) => setMiningSlider(e.target.value));
  on(dom.aiFocusSlider, "input", (e) => setAiFocusSlider(e.target.value));
  on(dom.droneAllocationSlider, "input", (e) => {
    const conversion = clamp(Number(e.target.value) || 0, 0, 100);
    gameState.droneHarvestPercent = 100 - conversion;
  });

  on(dom.buyMarketingBtn, "click", buyMarketing);
  on(dom.buyAutoSellBtn, "click", buyAutoSellUpgrade);
  on(dom.autoSellSwitch, "change", (e) => {
    if (!gameState.autoSellUnlocked) {
      dom.autoSellSwitch.checked = false;
      return;
    }
    gameState.autoSellEnabled = Boolean(e.target.checked);
  });
  on(dom.buyEnergyPackBtn, "click", buyEnergyPack);
  on(dom.buyAutoEnergyBtn, "click", buyAutoEnergyUpgrade);
  if (dom.toggleAutoEnergyBtn) {
    dom.toggleAutoEnergyBtn.addEventListener("click", toggleAutoEnergy);
  }
  if (dom.autoEnergySwitch) {
    dom.autoEnergySwitch.addEventListener("change", (e) => {
      if (!gameState.autoEnergyUnlocked) {
        dom.autoEnergySwitch.checked = false;
        return;
      }
      gameState.autoEnergyEnabled = Boolean(e.target.checked);
    });
  }
  on(dom.unlockMiningBtn, "click", unlockMiningModule);
  on(dom.unlockAiBtn, "click", unlockAiModule);
  on(dom.buildDroneBtn, "click", buildDrone);
  on(dom.droneSpeedBtn, "click", upgradeDroneSpeed);
  on(dom.droneEfficiencyBtn, "click", upgradeDroneEfficiency);
  on(dom.selfReplicationBtn, "click", unlockSelfReplication);
  on(dom.cheatBtn, "click", openCheatModal);
  on(dom.cheatApplyBtn, "click", applyCheats);
  on(dom.cheatCancelBtn, "click", closeCheatModal);
  on(dom.btnReconstruct, "click", () => {
    dom.finalDirectiveOverlay.classList.add("hidden");
    resetGameForReconstruction();
  });
  on(dom.btnSingularity, "click", () => {
    executeAbsoluteSingularity();
  });

  for (const btn of document.querySelectorAll(".sell-crypto-btn")) {
    btn.addEventListener("click", () => sellCrypto(Number(btn.dataset.pct || 0)));
  }

  for (const btn of dom.logTabs) {
    btn.addEventListener("click", () => setLogTab(btn.dataset.logTab || "actions"));
  }

  on(dom.advanceEraBtn, "click", () => { void advanceEra(); });
}

function init() {
  wireEvents();
  loadGame(false);
  // Ensure a save exists even if the user reloads quickly.
  saveGame(false);

  if (gameState.actionLogs.length === 0) {
    logAction("Bootstrap complete. Manual cycle active.", "good");
  }

  recomputeUnlocksFromState(gameState);
  setSellPrice(gameState.sellPrice);
  setMiningSlider(gameState.sliderMining);
  setAiFocusSlider(gameState.aiSliderValue);
  setLanguage(gameState.uiLanguage || "it");
  setMenuOpen(false);

  setInterval(() => update(TICK_MS / 1000), TICK_MS);
  setInterval(() => render(), RENDER_MS);
  setInterval(() => saveGame(false), AUTO_SAVE_MS);
  if (!uiState.unloadSaveBound) {
    uiState.unloadSaveBound = true;
    window.addEventListener("beforeunload", () => {
      saveGame(false);
    });
  }

  render();
}

function bootWithLoadingScreen() {
  const minDurationMs = 2000;
  const steps = 20;
  let step = 0;
  let started = false;
  dom.loadingBarFill.style.width = "0%";

  const ticker = setInterval(() => {
    step += 1;
    const pct = Math.min(100, (step / steps) * 100);
    dom.loadingBarFill.style.width = `${pct}%`;
  }, Math.floor(minDurationMs / steps));

  setTimeout(() => {
    clearInterval(ticker);
    dom.loadingBarFill.style.width = "100%";
    if (dom.loadingProgressWrap) hideElement(dom.loadingProgressWrap);
    if (dom.loadingIntroWrap) revealElement(dom.loadingIntroWrap);
  }, minDurationMs);

  if (dom.startGameBtn) {
    dom.startGameBtn.addEventListener("click", () => {
      if (started) return;
      started = true;
      dom.loadingScreen.classList.add("hidden");
      dom.appContainer.classList.remove("hidden");
      init();
    });
  } else {
    setTimeout(() => {
      if (started) return;
      started = true;
      dom.loadingScreen.classList.add("hidden");
      dom.appContainer.classList.remove("hidden");
      init();
    }, minDurationMs + 50);
  }
}

bootWithLoadingScreen();
