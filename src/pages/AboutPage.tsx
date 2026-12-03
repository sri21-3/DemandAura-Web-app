import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Database,
  Globe,
  Layers,
  LineChart,
  MessageSquareText,
  Newspaper,
  ScanBarcode,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import aboutImage from '../assets/images/about_pipeline_architecture_1790705597994.jpg';
import { DemandAuraLogo } from '../components/DemandAuraLogo';
import {
  FEATURE_DESCRIPTIONS,
  RETAIL_CHECKOUT_PRODUCT_CLASSES,
  VALID_CATEGORIES,
} from '../config/api';
import { AppPage, CanonicalCategory } from '../types/models';

interface AboutPageProps {
  onNavigate: (page: AppPage) => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ onNavigate }) => {
  const [selectedGlossaryFilter, setSelectedGlossaryFilter] = useState<
    'all' | 'demand' | 'media' | 'macro'
  >('all');
  const [selectedCategoryTaxonomy, setSelectedCategoryTaxonomy] =
    useState<CanonicalCategory>('Fashion_Beauty');
  const [showRetailClasses, setShowRetailClasses] = useState<boolean>(false);

  const activeCategory =
    VALID_CATEGORIES.find((c) => c.value === selectedCategoryTaxonomy) ||
    VALID_CATEGORIES[0];

  const glossaryEntries = Object.entries(FEATURE_DESCRIPTIONS).filter(
    ([, item]) => {
      if (selectedGlossaryFilter === 'all') return true;
      if (selectedGlossaryFilter === 'demand')
        return (
          item.group.toLowerCase().includes('demand') ||
          item.group.toLowerCase().includes('search')
        );
      if (selectedGlossaryFilter === 'media')
        return (
          item.group.toLowerCase().includes('media') ||
          item.group.toLowerCase().includes('sentiment')
        );
      if (selectedGlossaryFilter === 'macro')
        return (
          item.group.toLowerCase().includes('macro') ||
          item.group.toLowerCase().includes('seasonal') ||
          item.group.toLowerCase().includes('calendar')
        );
      return true;
    }
  );

  return (
    <div className="space-y-12 pb-12">
      {/* Atmospheric Hero Overview */}
      <section className="bg-aura-hero text-white border-b border-slate-800">
        <div className="max-w-[1400px] mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300 font-medium">
              <DemandAuraLogo size={26} />
              <span className="font-mono text-cyan-300 font-semibold uppercase tracking-wider">
                Predictive Demand Intelligence
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-300">14 Economies · 3 Consumer Sectors</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-400">Continuous Demand Intelligence</span>
            </div>

            <h1
              className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Turning Global Search &amp; Media Signals into Confident Market Decisions
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              DemandAura is a predictive Consumer Demand Intelligence Platform. By analyzing
              multi-year consumer search behavior alongside global news media coverage, editorial
              sentiment, and macroeconomic indicators across 14 countries and 3 consumer lifestyle
              categories, the platform detects authentic market momentum, filters out transient
              media hype, and forecasts 4-week forward demand trajectories—now complemented by
              Retail checkout object detection and TxtVibs-Emotion Detection for social feedback.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <div className="flex items-center gap-1.5 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Multi-Signal Intelligence</span>
              </div>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <div className="flex items-center gap-1.5 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-cyan-400" />
                <span>4-Week Forward Horizon</span>
              </div>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <div className="flex items-center gap-1.5 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-teal-400" />
                <span>Retail Vision &amp; Emotion Analysis</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-cyan-400/30 bg-slate-900 aspect-video lg:aspect-4/3 shadow-[0_20px_50px_-15px_rgba(6,182,212,0.3)]">
              <img
                src={aboutImage}
                alt="DemandAura Global Market Foresight Overview"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1400px] mx-auto px-6 space-y-12">
        {/* Section 01: Four Strategic Pillars */}
        <section className="space-y-5">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Market Intelligence Architecture
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              01. Four Strategic Pillars Behind Every Market Insight
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Analyzed continuously across 14 countries and 3 lifestyle verticals (42 regional markets tracked continuously).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-aura rounded-xl p-5 space-y-2.5 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-400 to-cyan-500" />
              <div className="flex items-center justify-between text-xs text-teal-700 font-semibold">
                <span>Pillar 01 · Shopper Intent</span>
                <LineChart className="w-4 h-4 text-teal-600" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                Consumer Search Trends
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Tracks weekly consumer search popularity and momentum across 63 curated consumer
                keywords in Fashion &amp; Beauty, Fitness &amp; Wearables, and Nutrition &amp; Diets
                to measure authentic buyer intent.
              </p>
              <div className="text-[11px] text-slate-400 font-mono pt-1 border-t border-slate-100">
                Signal Type: Consumer Search Intent Patterns
              </div>
            </div>

            <div className="card-aura rounded-xl p-5 space-y-2.5 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500 to-blue-600" />
              <div className="flex items-center justify-between text-xs text-blue-700 font-semibold">
                <span>Pillar 02 · Media Volume</span>
                <Newspaper className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                Global News &amp; Sentiment
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Measures how heavily news publishers and media outlets cover each lifestyle vertical,
                along with natural language sentiment polarity (positive, neutral, or critical).
              </p>
              <div className="text-[11px] text-slate-400 font-mono pt-1 border-t border-slate-100">
                Signal Type: Editorial News Volume &amp; Sentiment
              </div>
            </div>

            <div className="card-aura rounded-xl p-5 space-y-2.5 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-purple-600" />
              <div className="flex items-center justify-between text-xs text-indigo-700 font-semibold">
                <span>Pillar 03 · Macro Context</span>
                <Database className="w-4 h-4 text-indigo-600" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                Purchasing Power &amp; Inflation
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Accounts for local household purchasing power (GDP per capita), consumer price
                inflation rates, and digital internet penetration in each of the 14 national economies.
              </p>
              <div className="text-[11px] text-slate-400 font-mono pt-1 border-t border-slate-100">
                Signal Type: Macroeconomic Purchasing Power &amp; Inflation
              </div>
            </div>

            <div className="card-aura rounded-xl p-5 space-y-2.5 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
              <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold">
                <span>Pillar 04 · Seasonality</span>
                <Calendar className="w-4 h-4 text-emerald-600" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                Holidays &amp; Cyclical Encodings
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Synchronizes national shopping holidays and annual harmonic seasonal cycles
                (sine/cosine calendar encodings) so forecasts reflect authentic retail seasonality.
              </p>
              <div className="text-[11px] text-slate-400 font-mono pt-1 border-t border-slate-100">
                Signal Type: National Retail &amp; Statutory Calendars
              </div>
            </div>
          </div>
        </section>

        {/* Section 02: Consumer Taxonomy */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                Domain Lexicon &amp; Taxonomy
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                02. Consumer Category &amp; Keyword Taxonomy
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Each lifestyle vertical tracks 5 structured topic themes (21 keywords per category, 63 keywords across all 14 countries).
              </p>
            </div>

            {/* Category Selector Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs shrink-0">
              {VALID_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setSelectedCategoryTaxonomy(cat.value)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                    selectedCategoryTaxonomy === cat.value
                      ? 'bg-white text-slate-950 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card-aura rounded-2xl p-6 border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {activeCategory.label}
                </h3>
                <p className="text-xs text-slate-500">{activeCategory.description}</p>
              </div>
              <div className="text-xs font-mono text-teal-800 font-semibold bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200/60">
                5 Themes · 21 Search Queries Tracked
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeCategory.keywordBatches.map((batch, idx) => (
                <div
                  key={batch.theme}
                  className="p-3.5 bg-slate-50/80 border border-slate-200 rounded-xl space-y-1.5 text-xs"
                >
                  <div className="font-semibold text-slate-900 flex items-center justify-between">
                    <span>0{idx + 1}. {batch.theme}</span>
                    <span className="text-[10px] text-slate-400 font-mono">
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
        </section>

        {/* Section 03: Six Intelligence Capabilities & Strategic Playbook */}
        <section className="space-y-5">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Commercial Capability Matrix
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              03. How Our Six Intelligence Tools Guide Your Decisions
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Each capability answers a distinct commercial question for marketing, merchandising, retail operations, and international expansion teams.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card-aura rounded-2xl p-6 space-y-4 border border-slate-200 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-400 to-teal-500" />
              <div className="flex items-center justify-between text-xs text-emerald-800 font-semibold">
                <span>Capability 01 · Media Attention vs. Consumer Intent</span>
                <span className="font-mono text-[11px]">-1.00 to +1.00 Scale</span>
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Attention-Intent Divergence Score ($Search - Media$)
              </h3>
              <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                <div>
                  <strong className="text-slate-900">What it reveals:</strong> Quantifies the gap between media coverage and genuine consumer search queries.
                  <div className="mt-1.5 space-y-1 text-[11px]">
                    <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-100">
                      <strong className="text-emerald-800">Positive Divergence (+0.20 to +1.00):</strong> Organic / Consumer-Led Demand. Consumer search interest significantly outpaces media coverage — an untapped grassroots opportunity ready for expansion.
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                      <strong className="text-slate-800">Balanced Range (-0.05 to +0.20):</strong> Synchronized Market. Media attention and consumer search are well-aligned in healthy market equilibrium.
                    </div>
                    <div className="p-2 rounded-lg bg-amber-50/70 border border-amber-100">
                      <strong className="text-amber-800">Negative Divergence (-1.00 to -0.05):</strong> Press-Heavy / Editorial Noise. Media volume significantly outpaces consumer search interest, representing saturated noise not translating into buyer intent.
                    </div>
                  </div>
                </div>
                <div className="pt-1">
                  <strong className="text-slate-900">Commercial Playbook:</strong> In positive-divergence regions, deploy ad budget and inventory where real consumers are actively searching before mainstream press catches on. In negative-divergence markets, protect capital from ungrounded PR buzz.
                </div>
              </div>
            </div>

            <div className="card-aura rounded-2xl p-6 space-y-4 border border-slate-200 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-400 to-blue-500" />
              <div className="flex items-center justify-between text-xs text-cyan-800 font-semibold">
                <span>Capability 02 · Trajectory Modeling</span>
                <span className="font-mono text-[11px]">4 Forward 7-Day Weeks</span>
              </div>
              <h3 className="text-base font-bold text-slate-900">
                4-Week Consumer Search Forecast
              </h3>
              <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                <div>
                  <strong className="text-slate-900">What it reveals:</strong> Projected week-by-week
                  consumer search interest (0–100 scale) formatted in exact 7-day week periods
                  (startDate – endDate ending prior to next week start).
                </div>
                <div>
                  <strong className="text-slate-900">Commercial Playbook:</strong> Pre-position regional
                  inventory 10 to 14 days ahead of a projected demand inflection, and synchronize
                  promotional campaigns with the identified peak week.
                </div>
              </div>
            </div>

            <div className="card-aura rounded-2xl p-6 space-y-4 border border-slate-200 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-400 to-purple-500" />
              <div className="flex items-center justify-between text-xs text-indigo-800 font-semibold">
                <span>Capability 03 · Structural Foundations</span>
                <span className="font-mono text-[11px]">3+ Years Multi-Year Baseline</span>
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Long-Term Strategic Market Segmentation
              </h3>
              <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                <div>
                  <strong className="text-slate-900">What it reveals:</strong> Unsupervised clustering
                  grouping all 42 global markets into enduring strategic profiles using multi-year
                  search volume, sentiment, and purchasing power.
                </div>
                <div>
                  <strong className="text-slate-900">Commercial Playbook:</strong> Tailor long-term
                  pricing structures, SKU assortments, and expansion roadmaps according to structural
                  market maturity.
                </div>
              </div>
            </div>

            <div className="card-aura rounded-2xl p-6 space-y-4 border border-slate-200 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-400 to-pink-500" />
              <div className="flex items-center justify-between text-xs text-purple-800 font-semibold">
                <span>Capability 04 · High-Velocity Momentum</span>
                <span className="font-mono text-[11px]">Recent 4-Week Window</span>
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Recent 4-Week Momentum Segmentation
              </h3>
              <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                <div>
                  <strong className="text-slate-900">What it reveals:</strong> Groups the same 42
                  markets into short-term momentum clusters based on the most recent 4 weeks of search
                  and media acceleration.
                </div>
                <div>
                  <strong className="text-slate-900">Commercial Playbook:</strong> Contrast a market&apos;s
                  long-term structural group against its latest 4-week momentum profile to detect
                  early-stage breakouts or demand fatigue.
                </div>
              </div>
            </div>

            <div className="card-aura rounded-2xl p-6 space-y-4 border border-slate-200 relative overflow-hidden flex flex-col justify-between">
              <div className="space-y-4">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-400 via-cyan-500 to-blue-600" />
                <div className="flex items-center justify-between text-xs text-teal-800 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <ScanBarcode className="w-3.5 h-3.5 text-teal-600" />
                    <span>Capability 05 · Retail Vision</span>
                  </span>
                  <span className="font-mono text-[11px]">
                    {RETAIL_CHECKOUT_PRODUCT_CLASSES.length} Product Classes
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Retail checkout — Product &amp; Basket Detection
                </h3>
                <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                  <div>
                    <strong className="text-slate-900">What it reveals:</strong> Uses a
                    checkout workflow configured to detect and count{' '}
                    {RETAIL_CHECKOUT_PRODUCT_CLASSES.length} types of packaged
                    retail products, returning product labels, confidence scores,
                    and basket counts.
                  </div>
                  <div>
                    <strong className="text-slate-900">Commercial Playbook:</strong> Validate
                    basket mix and audit point-of-sale product recognition across all{' '}
                    {RETAIL_CHECKOUT_PRODUCT_CLASSES.length} supported packaged retail products.
                  </div>
                </div>
                {showRetailClasses && (
                  <ol className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-slate-700 max-h-56 overflow-y-auto pr-1">
                    {RETAIL_CHECKOUT_PRODUCT_CLASSES.map((item, idx) => (
                      <li key={item} className="flex items-baseline gap-1.5">
                        <span className="font-mono-tabular text-teal-700 font-semibold shrink-0">
                          {idx + 1}.
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('retail-checkout')}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Open Retail checkout</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowRetailClasses((prev) => !prev)}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
                >
                  {showRetailClasses
                    ? 'Hide 45 product classes'
                    : `View all ${RETAIL_CHECKOUT_PRODUCT_CLASSES.length} product classes`}
                </button>
              </div>
            </div>

            <div className="card-aura rounded-2xl p-6 space-y-4 border border-slate-200 relative overflow-hidden flex flex-col justify-between">
              <div className="space-y-4">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-400 via-teal-500 to-indigo-500" />
                <div className="flex items-center justify-between text-xs text-emerald-800 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquareText className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Capability 06 · Social Media Emotion Classifier</span>
                  </span>
                  <span className="font-mono text-[11px]">6 Emotions</span>
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  TxtVibs-Emotion Detection
                </h3>
                <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                  <div>
                    <strong className="text-slate-900">What it reveals:</strong> Scores batch social
                    media comments and buyer feedback across 6 Emotions (😠 Anger, 😨 Fear, 😊 Joy,
                    😐 Neutral, 😢 Sadness, 😲 Surprise) and highlights the top emotional signals per
                    comment.
                  </div>
                  <div>
                    <strong className="text-slate-900">Commercial Playbook:</strong> Pair quantitative
                    search demand with qualitative emotional tone from product launches and customer
                    communities.
                  </div>
                </div>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('emotion-detection')}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Open TxtVibs-Emotion Detection</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 04: Plain-Language Indicator Glossary */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                Signal Glossary
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                04. Market Indicators Explained
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Plain-language definitions for the demand, media, macroeconomic, and calendar features.
              </p>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setSelectedGlossaryFilter('all')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  selectedGlossaryFilter === 'all'
                    ? 'bg-white text-slate-950 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({Object.keys(FEATURE_DESCRIPTIONS).length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedGlossaryFilter('demand')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  selectedGlossaryFilter === 'demand'
                    ? 'bg-white text-slate-950 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Demand Signals
              </button>
              <button
                type="button"
                onClick={() => setSelectedGlossaryFilter('media')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  selectedGlossaryFilter === 'media'
                    ? 'bg-white text-slate-950 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Media &amp; Press
              </button>
              <button
                type="button"
                onClick={() => setSelectedGlossaryFilter('macro')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  selectedGlossaryFilter === 'macro'
                    ? 'bg-white text-slate-950 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Macro &amp; Calendar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {glossaryEntries.map(([key, item]) => (
              <div
                key={key}
                className="card-aura rounded-xl p-4 space-y-1.5 bg-white border border-slate-200 text-xs"
              >
                <div className="text-[11px] font-mono text-teal-700 font-semibold">
                  {item.group}
                </div>
                <div className="font-bold text-slate-900 text-sm">{item.label}</div>
                <p className="text-slate-600 leading-relaxed text-[11px]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Platform Exploration CTA Banner */}
        <section className="bg-aura-banner text-white rounded-2xl p-7 lg:p-9 border border-slate-800 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Demand Intelligence Engine
            </div>
            <h2 className="text-2xl font-bold text-white">
              Ready to explore genuine consumer trends?
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Empowering commercial teams with consumer demand foresight across
              14 global economies alongside retail checkout vision detection and
              social media emotion classification.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-5 py-2.5 text-xs font-semibold btn-aura-primary rounded-xl transition-all whitespace-nowrap cursor-pointer shadow-md"
            >
              Launch Intelligence Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="px-5 py-2.5 text-xs font-medium text-white bg-slate-900/80 border border-slate-700 rounded-xl hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              Contact Platform Desk
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
