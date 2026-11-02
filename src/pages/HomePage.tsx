import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Compass,
  Cpu,
  Database,
  Globe,
  Layers,
  Pause,
  Play,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import categoryFashionBeauty from '../assets/images/category_fashion_beauty_1790750702602.jpg';
import categoryFitnessWearables from '../assets/images/category_fitness_wearables_1790750714853.jpg';
import categoryNutritionDiets from '../assets/images/category_nutrition_diets_1790750728244.jpg';
import heroImage from '../assets/images/hero_market_foresight_1790705585148.jpg';
import { DemandAuraLogo } from '../components/DemandAuraLogo';
import {
  VALID_CATEGORIES,
  VALID_COUNTRIES,
} from '../config/api';
import { AppPage, CanonicalCategory, CanonicalCountry, HealthResponse } from '../types/models';

interface HomePageProps {
  onNavigate: (page: AppPage) => void;
  health?: HealthResponse | null;
  healthLoading?: boolean;
}

const CATEGORY_IMAGES: Record<CanonicalCategory, string> = {
  Fashion_Beauty: categoryFashionBeauty,
  Fitness_Wearables: categoryFitnessWearables,
  Nutrition_Diets: categoryNutritionDiets,
};

const CATEGORY_ACCENTS: Record<
  CanonicalCategory,
  {
    topBar: string;
    borderActive: string;
    textAccent: string;
    cardBg: string;
  }
> = {
  Fashion_Beauty: {
    topBar: 'from-pink-500 via-purple-500 to-indigo-500',
    borderActive: 'border-purple-500',
    textAccent: 'text-purple-700',
    cardBg: 'bg-purple-50/40 border-purple-100',
  },
  Fitness_Wearables: {
    topBar: 'from-teal-400 via-cyan-500 to-blue-600',
    borderActive: 'border-cyan-500',
    textAccent: 'text-cyan-800',
    cardBg: 'bg-cyan-50/40 border-cyan-100',
  },
  Nutrition_Diets: {
    topBar: 'from-emerald-400 via-teal-500 to-cyan-600',
    borderActive: 'border-emerald-500',
    textAccent: 'text-emerald-800',
    cardBg: 'bg-emerald-50/40 border-emerald-100',
  },
};

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const [selectedCategoryTab, setSelectedCategoryTab] =
    useState<CanonicalCategory>('Fashion_Beauty');
  const [selectedCountryKey, setSelectedCountryKey] =
    useState<CanonicalCountry>('United_States');
  const [isAutoPlay, setIsAutoPlay] = useState<boolean>(true);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [cycleProgress, setCycleProgress] = useState<number>(0);

  // 10-second automatic category carousel with pause on hover
  useEffect(() => {
    if (!isAutoPlay || isHovered) return;

    const DURATION_MS = 10000;
    const STEP_MS = 100;

    const interval = setInterval(() => {
      setCycleProgress((prev) => {
        if (prev >= 100) {
          setSelectedCategoryTab((currentTab) => {
            const idx = VALID_CATEGORIES.findIndex((c) => c.value === currentTab);
            const nextIdx = (idx + 1) % VALID_CATEGORIES.length;
            return VALID_CATEGORIES[nextIdx].value;
          });
          return 0;
        }
        return prev + (STEP_MS / DURATION_MS) * 100;
      });
    }, STEP_MS);

    return () => clearInterval(interval);
  }, [isAutoPlay, isHovered]);

  const handleSelectCategory = (val: CanonicalCategory) => {
    setSelectedCategoryTab(val);
    setCycleProgress(0);
  };

  const activeCategory =
    VALID_CATEGORIES.find((c) => c.value === selectedCategoryTab) ||
    VALID_CATEGORIES[0];
  const activeCountry =
    VALID_COUNTRIES.find((c) => c.value === selectedCountryKey) ||
    VALID_COUNTRIES[0];

  return (
    <div className="space-y-12 lg:space-y-16 pb-12">
      {/* Hero Section */}
      <section className="bg-aura-hero text-white border-b border-slate-800/80 relative overflow-hidden">
        <div className="max-w-[1400px] mx-auto px-6 py-12 lg:py-18 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center relative z-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300/90 font-medium tracking-wide">
              <span className="font-mono text-cyan-300 font-semibold uppercase tracking-wider">
                Predictive Demand Intelligence
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-300">14 Global Economies</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-300">3 Consumer Lifestyle Sectors</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">Continuous Signal Synthesis</span>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3.5">
                <DemandAuraLogo
                  size={52}
                  className="rounded-full shadow-[0_0_24px_rgba(34,211,238,0.35)] shrink-0"
                />
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
                  DemandAura
                </h1>
              </div>
              <p
                className="text-xl sm:text-2xl font-semibold text-aura-light-gradient tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Sense the Future of Global Consumer Demand.
              </p>
            </div>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Uncover genuine market interest, filter out transient media hype, and
              forecast 4-week demand trends across 14 countries in Fashion &amp; Beauty,
              Fitness &amp; Wearables, and Nutrition &amp; Diets.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="px-6 py-3 text-sm font-semibold btn-aura-primary rounded-xl inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-md hover:shadow-cyan-500/20 transition-all"
              >
                <span>Open Intelligence Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Macro Radar Strip */}
            <div className="pt-3 border-t border-slate-800/80 grid grid-cols-3 gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="text-slate-400 font-mono text-[11px]">Consumer Signals</div>
                <div className="font-semibold text-white">Search Intent Queries</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-slate-400 font-mono text-[11px]">Media Intelligence</div>
                <div className="font-semibold text-white">News Volume &amp; Sentiment</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-slate-400 font-mono text-[11px]">Macro Environment</div>
                <div className="font-semibold text-white">Purchasing Power &amp; Inflation</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative rounded-2xl overflow-hidden border border-cyan-400/30 bg-slate-950 aspect-video lg:aspect-4/3 shadow-[0_20px_50px_-15px_rgba(6,182,212,0.3)]">
              <img
                src={heroImage}
                alt="DemandAura Global Consumer Demand and Market Foresight"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060B1E]/95 via-[#060B1E]/40 to-transparent flex items-end p-5">
                <div className="flex items-center gap-3">
                  <DemandAuraLogo size={34} />
                  <div className="space-y-0.5">
                    <div className="text-xs text-white font-semibold">
                      DemandAura Global Market Foresight
                    </div>
                    <div className="text-[11px] text-cyan-200/80">
                      Weekly Updated Signals Across 14 Economies &amp; 3 Consumer Verticals
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Executive Overview Strip: 4 KPI Cards */}
      <section className="max-w-[1400px] mx-auto px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="card-aura rounded-2xl p-5 relative overflow-hidden space-y-2">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-400 to-cyan-500" />
            <div className="flex items-center justify-between text-xs font-semibold text-teal-700">
              <span>Global Market Coverage</span>
              <Globe className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
              14 Countries × 3 Verticals
            </div>
            <div className="text-xs text-slate-600">
              42 regional consumer lifestyle markets continuously monitored
            </div>
          </div>

          <div className="card-aura rounded-2xl p-5 relative overflow-hidden space-y-2">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
              <span>Attention-Intent Divergence</span>
              <Activity className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
              -1.00 to +1.00
            </div>
            <div className="text-xs text-slate-600">
              Measures consumer search intent (+0.20 to +1.00) vs. media attention (-1.00 to -0.05)
            </div>
          </div>

          <div className="card-aura rounded-2xl p-5 relative overflow-hidden space-y-2">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500 to-blue-600" />
            <div className="flex items-center justify-between text-xs font-semibold text-blue-700">
              <span>Search Interest Forecast</span>
              <TrendingUp className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
              4-Week Horizon
            </div>
            <div className="text-xs text-slate-600">
              7-day week spans with projected forward consumer interest trajectories
            </div>
          </div>

          <div className="card-aura rounded-2xl p-5 relative overflow-hidden space-y-2">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-purple-600" />
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-700">
              <span>Multi-Horizon Segmentation</span>
              <Layers className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
              3+ Years &amp; Last 4 Weeks
            </div>
            <div className="text-xs text-slate-600">
              Compares long-term structural baselines alongside recent momentum breakouts
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Consumer Lifestyle Explorer */}
      <section
        className="max-w-[1400px] mx-auto px-6 space-y-6"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 flex items-center gap-2">
              <span>Consumer Lifestyle Taxonomy · 14 Global Economies</span>
              {isAutoPlay && (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono bg-teal-50 text-teal-700 border border-teal-200/80">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isHovered ? 'bg-amber-500' : 'bg-teal-500 animate-pulse'
                    }`}
                  />
                  {isHovered ? 'Paused on hover' : '10s Auto-Cycle'}
                </span>
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Three High-Velocity Consumer Categories Tracked Continuously
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              Synthesizing consumer search demand, media coverage volume, editorial sentiment,
              and household purchasing power across 5 core topic themes (21 keywords per sector).
            </p>
          </div>

          {/* Interactive Category Tabs with 10s Auto-Cycle Indicator & Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs">
              {VALID_CATEGORIES.map((cat) => {
                const isSelected = selectedCategoryTab === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => handleSelectCategory(cat.value)}
                    className={`relative px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer overflow-hidden ${
                      isSelected
                        ? 'bg-white text-slate-950 font-semibold shadow-xs ring-1 ring-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="relative z-10">{cat.label}</span>
                    {isSelected && isAutoPlay && (
                      <span
                        className="absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-teal-500 to-cyan-500 transition-[width] duration-100 ease-linear pointer-events-none"
                        style={{
                          width: `${cycleProgress}%`,
                          opacity: isHovered ? 0.6 : 1,
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsAutoPlay((prev) => !prev)}
              title={isAutoPlay ? 'Pause auto-switching' : 'Enable 10s auto-switching'}
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors flex items-center justify-center cursor-pointer shadow-xs"
              aria-label={isAutoPlay ? 'Pause auto-switching' : 'Play auto-switching'}
            >
              {isAutoPlay ? (
                <Pause className="w-4 h-4 text-cyan-700" />
              ) : (
                <Play className="w-4 h-4 text-slate-600" />
              )}
            </button>
          </div>
        </div>

        {/* Selected Category Feature Spotlight */}
        <div className="card-aura rounded-2xl overflow-hidden border border-slate-200 transition-all duration-300">
          <div
            className={`h-1.5 w-full bg-gradient-to-r ${CATEGORY_ACCENTS[activeCategory.value].topBar}`}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 lg:p-8">
            <div className="lg:col-span-5 space-y-4">
              <div className="relative aspect-16/10 rounded-xl overflow-hidden bg-slate-950 shadow-md">
                <img
                  src={CATEGORY_IMAGES[activeCategory.value]}
                  alt={`${activeCategory.label} consumer category`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent flex items-end p-4">
                  <div className="text-white space-y-0.5">
                    <div className="text-xs text-cyan-300 font-mono">
                      21 Tracked Keywords · 5 Themes
                    </div>
                    <div className="text-lg font-bold">{activeCategory.label}</div>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {activeCategory.description}
              </p>

              <div className="grid grid-cols-3 gap-2.5 pt-2 text-xs">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500 text-[10px]">Markets</div>
                  <div className="font-bold text-slate-900">14 Countries</div>
                </div>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500 text-[10px]">Cadence</div>
                  <div className="font-bold text-slate-900">Weekly Refresh</div>
                </div>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500 text-[10px]">Forecast Span</div>
                  <div className="font-bold text-slate-900">4 Forward Weeks</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <div className="text-xs font-semibold text-slate-900 flex items-center justify-between">
                <span>5 Monitored Consumer Topic Themes &amp; Search Keywords</span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {activeCategory.keywordBatches.reduce((acc, b) => acc + b.keywords.length, 0)} Keywords Total
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeCategory.keywordBatches.map((batch, idx) => (
                  <div
                    key={batch.theme}
                    className={`p-3.5 rounded-xl border text-xs space-y-1.5 transition-all ${
                      idx === 0
                        ? 'bg-slate-50 border-slate-200 sm:col-span-2'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="font-semibold text-slate-900 flex items-center justify-between">
                      <span>{batch.theme}</span>
                      <span className="text-[10px] text-teal-700 font-mono">
                        {batch.keywords.length} terms
                      </span>
                    </div>
                    <div className="text-slate-600 leading-relaxed text-[11px]">
                      {batch.keywords.join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* End-to-End Decision Workflow */}
      <section className="max-w-[1400px] mx-auto px-6">
        <div className="bg-aura-banner text-white rounded-2xl p-7 lg:p-9 space-y-6 border border-slate-800 shadow-xl">
          <div className="max-w-3xl space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Commercial Decision Architecture
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-white">
              How Commercial Teams Use DemandAura in Practice
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Connect multi-year structural market foundations with 4-week short-term momentum,
              divergence diagnostics, and forward search forecasts to execute high-conviction decisions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-slate-900/80 border border-cyan-500/30 rounded-xl p-5 space-y-2.5">
              <div className="text-xs text-cyan-300 font-mono font-semibold">
                Phase 01 · Structural &amp; Short-Term Comparison
              </div>
              <div className="text-sm font-bold text-white">
                Spot Breakout Momentum vs. Historical Foundation
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Compare a country&apos;s 3+ year macro profile against its latest 4-week trend slope
                to isolate regions undergoing rapid demand acceleration.
              </p>
            </div>

            <div className="bg-slate-900/80 border border-teal-500/30 rounded-xl p-5 space-y-2.5">
              <div className="text-xs text-teal-300 font-mono font-semibold">
                Phase 02 · Attention-Intent Divergence
              </div>
              <div className="text-sm font-bold text-white">
                Media Attention vs. Consumer Intent ($Search - Media$)
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Filter out short-lived press buzz. A positive divergence score (+0.20 to +1.00) reveals
                organic consumer-led demand outpacing media coverage, exposing untapped commercial opportunity.
              </p>
            </div>

            <div className="bg-slate-900/80 border border-indigo-500/30 rounded-xl p-5 space-y-2.5">
              <div className="text-xs text-indigo-300 font-mono font-semibold">
                Phase 03 · 4-Week Forward Projection
              </div>
              <div className="text-sm font-bold text-white">
                Pre-Position Inventory &amp; Promotional Timing
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Inspect 7-day week periods to pinpoint peak demand weeks and align regional replenishment,
                wholesale shipping schedules, and paid search budgets.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Global Market Coverage Explorer */}
      <section className="max-w-[1400px] mx-auto px-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Worldwide Regional Intelligence
            </div>
            <h3 className="text-xl font-bold text-slate-900">
              14 Global Economies Monitored Every Week
            </h3>
            <p className="text-xs sm:text-sm text-slate-600">
              Click any country to review its regional economic tier and active lifestyle coverage.
            </p>
          </div>

          <div className="text-xs text-slate-500 font-mono">
            Selected: <strong className="text-slate-900">{activeCountry.label}</strong> ({activeCountry.iso2})
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {VALID_COUNTRIES.map((c) => {
            const isSelected = c.value === selectedCountryKey;
            return (
              <button
                key={c.value}
                type="button"
                onClick={() => setSelectedCountryKey(c.value)}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-cyan-400/50'
                    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs truncate">{c.label}</span>
                  <span
                    className={`text-[10px] font-mono font-semibold ${
                      isSelected ? 'text-cyan-300' : 'text-teal-700'
                    }`}
                  >
                    {c.iso2}
                  </span>
                </div>
                <div
                  className={`text-[11px] truncate mt-0.5 ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {c.region}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Country Context Card */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-teal-100/80 text-teal-800 flex items-center justify-center font-bold font-mono">
              {activeCountry.iso2}
            </div>
            <div className="space-y-0.5">
              <div className="font-bold text-slate-900 text-sm">
                {activeCountry.label} · {activeCountry.region}
              </div>
              <div className="text-slate-500 text-[11px]">
                3 Core Lifestyle Sectors · Multi-Signal Search &amp; Media Tracking · Holiday Calendar Synchronized
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-slate-600 font-mono">
            <div>
              <span className="text-slate-400">Tracked Sectors:</span> 3/3
            </div>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <div>
              <span className="text-slate-400">Update Cycle:</span> Weekly
            </div>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <div>
              <span className="text-slate-400">Baseline:</span> 3+ Years
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
