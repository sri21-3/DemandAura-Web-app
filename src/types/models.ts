export type CanonicalCountry =
  | 'Australia'
  | 'Brazil'
  | 'Canada'
  | 'China'
  | 'France'
  | 'India'
  | 'Kenya'
  | 'Mexico'
  | 'Nigeria'
  | 'Singapore'
  | 'South_Africa'
  | 'United_Arab_Emirates'
  | 'United_Kingdom'
  | 'United_States';

export type CanonicalCategory =
  | 'Fashion_Beauty'
  | 'Fitness_Wearables'
  | 'Nutrition_Diets';

export interface RootResponse {
  message: string;
  status: string;
  documentation: string;
  health_check: string;
}

export interface HealthResponse {
  status: string;
  loaded_artifacts: string[];
  loaded_dataframes: string[];
  loaded_reports: string[];
}

export interface DivergenceRequest {
  country_name: CanonicalCountry;
  category: CanonicalCategory;
}

export interface DivergenceResponse {
  country_name: string;
  category: string;
  record_date: string;
  predicted_divergence_score: number;
  status: string;
}

export interface ForecastRequest {
  country_name: CanonicalCountry;
  category: CanonicalCategory;
}

export interface WeeklyHistoricalPoint {
  week_date: string;
  search_interest: number;
}

export interface WeeklyForecastPoint {
  week_date: string;
  predicted_search_interest: number;
}

export interface ForecastLoadedFeatures {
  country_name?: string;
  category?: string;
  demand_to_hype_ratio?: number;
  inflation_rate?: number;
  gdp_per_capita?: number;
  holiday_count?: number;
  search_interest_lag_1?: number;
  search_interest_lag_2?: number;
  search_interest_lag_4?: number;
  search_velocity_lag?: number;
  search_acceleration_lag?: number;
  search_interest_roll_mean_4w?: number;
  search_interest_roll_std_4w?: number;
  media_volume_roll_mean_4w?: number;
  sin_week?: number;
  cos_week?: number;
  [key: string]: unknown;
}

export interface ForecastResponse {
  country_name: string;
  category: string;
  target_variable: string;
  historical_points?: WeeklyHistoricalPoint[];
  forecast_points: WeeklyForecastPoint[];
  loaded_features?: ForecastLoadedFeatures;
  status: string;
}

export interface SegmentationRecord {
  country_name: string;
  category: string;
  mean_search_interest: number;
  mean_media_volume: number;
  mean_demand_to_hype_ratio: number;
  search_interest_trend_slope: number;
  mean_net_sentiment: number;
  mean_gdp_per_capita: number;
  Cluster_Label?: number;
  Cluster_Name?: string;
}

export interface TableDataResponse {
  total_records: number;
  columns: string[];
  data: SegmentationRecord[];
}

export interface MarkdownReportResponse {
  report_title: string;
  content: string;
}

export type ModelTypeKey =
  | 'divergence'
  | 'forecast'
  | 'segmentation_overall'
  | 'segmentation_4w';

export interface UserProfile {
  uid: string;
  displayName: string;
  organization: string;
  jobTitle: string;
  preferredCountry: CanonicalCountry;
  preferredCategory: CanonicalCategory;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PredictionStatus = 'success' | 'error';

export interface PredictionRecord {
  id: string;
  uid: string;
  modelType: ModelTypeKey;
  modelDisplayName: string;
  countryName: string;
  category: string;
  summaryValue: string;
  numericResult: number;
  recordDate: string;
  predictionStatus: PredictionStatus;
  notes: string;
  createdAtIso: string;
}

export type InquiryTopic =
  | 'API Integration'
  | 'Custom Market Coverage'
  | 'Model Calibration'
  | 'Enterprise Licensing';

export interface ContactInquiry {
  id: string;
  uid: string;
  senderName: string;
  organization: string;
  topic: InquiryTopic;
  message: string;
  status: 'submitted' | 'resolved';
  createdAtIso: string;
}

export type LoginMethod = 'google' | 'password' | 'admin_quick';
export type LoginStatus = 'success' | 'failed';

export interface UserLoginLog {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  loginMethod: LoginMethod;
  status: LoginStatus;
  userAgent: string;
  platform: string;
  locationTimezone: string;
  screenResolution: string;
  createdAtIso: string;
}

export type AdminRole = 'super_admin' | 'admin' | 'analyst';

export interface AdminUser {
  id: string;
  uid: string;
  email: string;
  role: AdminRole;
  assignedBy: string;
  isActive: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

export type AppPage =
  | 'home'
  | 'dashboard'
  | 'divergence'
  | 'forecast'
  | 'segmentation'
  | 'retail-checkout'
  | 'emotion-detection'
  | 'history'
  | 'about'
  | 'contact'
  | 'signin'
  | 'signup'
  | 'profile'
  | 'admin'
  | 'privacy'
  | 'terms';

export type MlErrorCategory =
  | 'validation_error'
  | 'network_error'
  | 'backend_error'
  | 'invalid_response';

export interface PipelineExecutionMeta {
  endpoint: string;
  method: 'GET' | 'POST';
  constructedPayload: Record<string, string> | null;
  queryString?: string;
  durationMs: number;
  coldStartDetected: boolean;
  timestampIso: string;
  responseStatus: number;
}

export interface TopEmotion {
  emotion: string;
  percentage: number;
}

export interface EmotionPredictionResult {
  text: string;
  cleaned_text: string;
  final_emotions: string[];
  top_emotions: TopEmotion[];
  percentages: Record<string, number>;
}

export interface TxtVibsPredictRequest {
  texts: string[];
}

export interface TxtVibsPredictResponse {
  threshold_percent: number;
  classes: string[];
  results: EmotionPredictionResult[];
}

export interface RetailCheckoutHealthResponse {
  status: string;
  [key: string]: unknown;
}

export interface RetailCheckoutImageSize {
  width: number;
  height: number;
}

export interface RetailCheckoutDetection {
  width: number;
  height: number;
  x: number;
  y: number;
  confidence: number;
  class_id: number;
  class: string;
  detection_id: string;
  parent_id?: string;
}

export interface RetailCheckoutResponse {
  workspace_name?: string;
  workflow_id?: string;
  image_size: RetailCheckoutImageSize;
  total_detections: number;
  class_counts: Record<string, number>;
  detections: RetailCheckoutDetection[];
}

export type ChatbotActionType = 'NAVIGATE' | 'NONE';

export interface ChatbotActionParams {
  country?: CanonicalCountry | string;
  category?: CanonicalCategory | string;
}

export interface ChatbotAction {
  type: ChatbotActionType;
  route: string | null;
  params: ChatbotActionParams;
}

export interface ChatbotResponse {
  reply: string;
  action: ChatbotAction;
}

export interface ChatbotFilterOverride {
  country?: CanonicalCountry;
  category?: CanonicalCategory;
  key: number;
}

export interface ChatbotActivePageState {
  page: AppPage;
  country?: string;
  category?: string;
  segment?: string;
  segmentationMode?: 'overall' | '4w';
  segmentationTab?: 'table' | 'report';
  forecastViewTab?: 'all' | 'forecast' | 'divergence';
  filteredMarketsCount?: number;
  divergenceScore?: number | null;
  divergenceStatus?: string | null;
  historicalAvg?: number | null;
  forecastAvg?: number | null;
  peakWeek?: string | null;
  peakValue?: number | null;
  forecastPoints?: Array<{ week_date: string; predicted_search_interest: number }>;
  historicalPoints?: Array<{ week_date: string; search_interest: number }>;
  spotlightClusterName?: string | null;
}

export interface ChatbotContextPayload {
  isLoggedIn: boolean;
  userDisplayName?: string;
  currentRoute: string;
  currentPage: AppPage;
  activeFilters: {
    country?: string;
    category?: string;
    segment?: string;
    mode?: 'overall' | '4w';
  };
  dashboardKpis?: {
    totalMarkets: number;
    savedPredictionsCount: number;
    fastestRising4W: {
      country: string;
      category: string;
      trendSlope: number;
      meanSearchInterest: number;
      demandToMediaRatio: number;
      segmentName: string;
    } | null;
    topUnderserved3Y: {
      country: string;
      category: string;
      demandToMediaRatio: number;
      meanSearchInterest: number;
      segmentName: string;
    } | null;
  };
  threeYearSummary?: {
    reportTitle: string;
    totalMarkets: number;
    segments: Array<{
      label: number;
      name: string;
      marketCount: number;
      keyInsight: string;
      businessUseCase: string;
    }>;
    topBySearchInterest: Array<{
      country: string;
      category: string;
      meanSearchInterest: number;
      demandToMediaRatio: number;
      trendSlope: number;
      segmentName: string;
    }>;
    topByDemandToMedia: Array<{
      country: string;
      category: string;
      demandToMediaRatio: number;
      meanSearchInterest: number;
      segmentName: string;
    }>;
  } | null;
  fourWeekSummary?: {
    reportTitle: string;
    totalMarkets: number;
    segments: Array<{
      label: number;
      name: string;
      marketCount: number;
      keyInsight: string;
    }>;
    topRisingMarkets: Array<{
      country: string;
      category: string;
      trendSlope: number;
      meanSearchInterest: number;
      demandToMediaRatio: number;
      meanMediaVolume: number;
      segmentName: string;
    }>;
    countryRankings: Array<{
      country: string;
      bestCategory: string;
      maxTrendSlope: number;
      avgTrendSlope: number;
      bestCategorySearchInterest: number;
      bestCategorySegment: string;
    }>;
  } | null;
  activePageSnapshot?: ChatbotActivePageState | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  action?: ChatbotAction;
  createdAtIso: string;
  viaVoice?: boolean;
  error?: boolean;
}



