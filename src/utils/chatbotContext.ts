import {
  AppPage,
  ChatbotActivePageState,
  ChatbotContextPayload,
  MarkdownReportResponse,
  SegmentationRecord,
} from '../types/models';
import { parseSegmentationReport } from './reportParser';

export interface BuildChatbotContextInput {
  isLoggedIn: boolean;
  userDisplayName?: string;
  currentPage: AppPage;
  overallClusters: SegmentationRecord[];
  fourWeekClusters: SegmentationRecord[];
  overallReport: MarkdownReportResponse | null;
  fourWeekReport: MarkdownReportResponse | null;
  savedPredictionsCount: number;
  activePageSnapshot?: ChatbotActivePageState | null;
  preferredCountry?: string;
  preferredCategory?: string;
}

function roundNum(val: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

function getCurrentRouteString(page: AppPage): string {
  if (page === 'home') return '/';
  if (page === 'signin') return '/login';
  return `/${page}`;
}

export function buildChatbotContext(
  input: BuildChatbotContextInput
): ChatbotContextPayload {
  const {
    isLoggedIn,
    userDisplayName,
    currentPage,
    overallClusters,
    fourWeekClusters,
    overallReport,
    fourWeekReport,
    savedPredictionsCount,
    activePageSnapshot,
    preferredCountry,
    preferredCategory,
  } = input;

  const activeFilters: ChatbotContextPayload['activeFilters'] = {
    country: activePageSnapshot?.country || preferredCountry || undefined,
    category: activePageSnapshot?.category || preferredCategory || undefined,
    segment: activePageSnapshot?.segment || undefined,
    mode: activePageSnapshot?.segmentationMode || undefined,
  };

  const basePayload: ChatbotContextPayload = {
    isLoggedIn,
    userDisplayName: isLoggedIn ? userDisplayName : undefined,
    currentRoute: getCurrentRouteString(currentPage),
    currentPage,
    activeFilters,
  };

  // Unauthenticated users must not receive proprietary segmentation/forecast payloads
  if (!isLoggedIn) {
    return basePayload;
  }

  const parsedOverall = parseSegmentationReport(overallReport, overallClusters);
  const parsed4W = parseSegmentationReport(fourWeekReport, fourWeekClusters);

  const resolveSegmentName = (
    row: SegmentationRecord,
    parsed: ReturnType<typeof parseSegmentationReport>
  ): string => {
    const label = row.Cluster_Label ?? -1;
    return (
      parsed?.clusterMap[label]?.clusterName ||
      row.Cluster_Name ||
      'Market Segment'
    );
  };

  // 4-Week momentum sorting
  const sorted4WBySlope = [...fourWeekClusters].sort(
    (a, b) => b.search_interest_trend_slope - a.search_interest_trend_slope
  );
  const fastest4W = sorted4WBySlope[0] || null;

  // 3-Year underserved & top interest sorting
  const sorted3YByRatio = [...overallClusters].sort(
    (a, b) => b.mean_demand_to_hype_ratio - a.mean_demand_to_hype_ratio
  );
  const sorted3YBySearch = [...overallClusters].sort(
    (a, b) => b.mean_search_interest - a.mean_search_interest
  );
  const topUnderserved3Y = sorted3YByRatio[0] || null;

  // Compute per-country 4W momentum rankings so the assistant knows each country's best category and overall score
  const byCountry4W = new Map<string, SegmentationRecord[]>();
  for (const row of fourWeekClusters) {
    const list = byCountry4W.get(row.country_name) || [];
    list.push(row);
    byCountry4W.set(row.country_name, list);
  }

  const countryRankings = Array.from(byCountry4W.entries())
    .map(([country, rows]) => {
      const sorted = [...rows].sort(
        (a, b) => b.search_interest_trend_slope - a.search_interest_trend_slope
      );
      const best = sorted[0];
      const avgSlope =
        rows.reduce((sum, r) => sum + r.search_interest_trend_slope, 0) /
        rows.length;
      return {
        country,
        bestCategory: best.category,
        maxTrendSlope: roundNum(best.search_interest_trend_slope, 3),
        avgTrendSlope: roundNum(avgSlope, 3),
        bestCategorySearchInterest: roundNum(best.mean_search_interest, 2),
        bestCategorySegment: resolveSegmentName(best, parsed4W),
      };
    })
    .sort((a, b) => b.maxTrendSlope - a.maxTrendSlope);

  const dashboardKpis: ChatbotContextPayload['dashboardKpis'] = {
    totalMarkets: overallClusters.length || fourWeekClusters.length || 42,
    savedPredictionsCount,
    fastestRising4W: fastest4W
      ? {
          country: fastest4W.country_name,
          category: fastest4W.category,
          trendSlope: roundNum(fastest4W.search_interest_trend_slope, 3),
          meanSearchInterest: roundNum(fastest4W.mean_search_interest, 2),
          demandToMediaRatio: roundNum(fastest4W.mean_demand_to_hype_ratio, 2),
          segmentName: resolveSegmentName(fastest4W, parsed4W),
        }
      : null,
    topUnderserved3Y: topUnderserved3Y
      ? {
          country: topUnderserved3Y.country_name,
          category: topUnderserved3Y.category,
          demandToMediaRatio: roundNum(
            topUnderserved3Y.mean_demand_to_hype_ratio,
            2
          ),
          meanSearchInterest: roundNum(
            topUnderserved3Y.mean_search_interest,
            2
          ),
          segmentName: resolveSegmentName(topUnderserved3Y, parsedOverall),
        }
      : null,
  };

  const threeYearSummary: ChatbotContextPayload['threeYearSummary'] =
    overallClusters.length > 0 || parsedOverall
      ? {
          reportTitle:
            parsedOverall?.reportTitle ||
            'Long-Term Market Segmentation (3+ Years)',
          totalMarkets: overallClusters.length || 42,
          segments: (parsedOverall?.clusters || []).map((c) => ({
            label: c.clusterLabel,
            name: c.clusterName,
            marketCount: c.marketCount,
            keyInsight: c.keyInsightsSummary.slice(0, 220),
            businessUseCase: c.businessUseCase.slice(0, 180),
          })),
          topBySearchInterest: sorted3YBySearch.slice(0, 6).map((r) => ({
            country: r.country_name,
            category: r.category,
            meanSearchInterest: roundNum(r.mean_search_interest, 2),
            demandToMediaRatio: roundNum(r.mean_demand_to_hype_ratio, 2),
            trendSlope: roundNum(r.search_interest_trend_slope, 3),
            segmentName: resolveSegmentName(r, parsedOverall),
          })),
          topByDemandToMedia: sorted3YByRatio.slice(0, 6).map((r) => ({
            country: r.country_name,
            category: r.category,
            demandToMediaRatio: roundNum(r.mean_demand_to_hype_ratio, 2),
            meanSearchInterest: roundNum(r.mean_search_interest, 2),
            segmentName: resolveSegmentName(r, parsedOverall),
          })),
        }
      : null;

  const fourWeekSummary: ChatbotContextPayload['fourWeekSummary'] =
    fourWeekClusters.length > 0 || parsed4W
      ? {
          reportTitle:
            parsed4W?.reportTitle || 'Recent 4-Week Market Momentum Segmentation',
          totalMarkets: fourWeekClusters.length || 42,
          segments: (parsed4W?.clusters || []).map((c) => ({
            label: c.clusterLabel,
            name: c.clusterName,
            marketCount: c.marketCount,
            keyInsight: c.keyInsightsSummary.slice(0, 220),
          })),
          topRisingMarkets: sorted4WBySlope.slice(0, 10).map((r) => ({
            country: r.country_name,
            category: r.category,
            trendSlope: roundNum(r.search_interest_trend_slope, 3),
            meanSearchInterest: roundNum(r.mean_search_interest, 2),
            demandToMediaRatio: roundNum(r.mean_demand_to_hype_ratio, 2),
            meanMediaVolume: roundNum(r.mean_media_volume, 1),
            segmentName: resolveSegmentName(r, parsed4W),
          })),
          countryRankings,
        }
      : null;

  return {
    ...basePayload,
    dashboardKpis,
    threeYearSummary,
    fourWeekSummary,
    activePageSnapshot: activePageSnapshot || null,
  };
}
