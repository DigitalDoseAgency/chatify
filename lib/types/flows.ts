import { type Flow, type FlowNode, type FlowEdge, type FlowStatus } from "../db/schema";

export type { FlowStatus };

/**
 * Node Types Enum / Identifiers
 */
export type FlowNodeType =
  | "start"
  | "ad_referral"
  | "text_message"
  | "image"
  | "video"
  | "document"
  | "carousel"
  | "buttons"
  | "selection_list";

export interface BaseNodeData {
  [key: string]: any;
}

/**
 * On Ad Referral Trigger Node Payload Content
 */
export interface AdReferralTriggerNodeData extends BaseNodeData {
  triggerMode: "all" | "specific";
  adIdFilter?: string;
  campaignNameFilter?: string;
}

/**
 * Start Node Payload Content
 * Contains up to 4 trigger keywords/phrases
 */
export interface StartNodeData extends BaseNodeData {
  triggers: string[];
}

/**
 * Text Message Node Payload Content
 * Required body text
 */
export interface TextMessageNodeData extends BaseNodeData {
  bodyText: string;
}

/**
 * Image Media Node Payload Content
 */
export interface ImageNodeData extends BaseNodeData {
  mediaId?: string;
  mediaUrl?: string;
  filename?: string;
  caption?: string;
}

/**
 * Video Media Node Payload Content
 */
export interface VideoNodeData extends BaseNodeData {
  mediaId?: string;
  mediaUrl?: string;
  filename?: string;
  caption?: string;
}

/**
 * Document Media Node Payload Content
 * Must include documentName with file extension
 */
export interface DocumentNodeData extends BaseNodeData {
  mediaId?: string;
  mediaUrl?: string;
  filename?: string;
  documentName: string;
  caption?: string;
}

/**
 * Carousel Card Item
 */
export interface CarouselCard {
  id: string;
  mediaId?: string;
  mediaUrl?: string;
  filename?: string;
  description?: string;
  buttonText?: string;
  url?: string;
}

/**
 * Carousel Node Payload Content
 * Body text + min 2 cards
 */
export interface CarouselNodeData extends BaseNodeData {
  bodyText: string;
  cards: CarouselCard[];
}

/**
 * Buttons Node Header Types
 */
export type ButtonHeaderType = "none" | "text" | "image" | "video" | "document";

export interface ButtonItem {
  id: string;
  label: string;
}

/**
 * Choice Buttons Node Payload Content
 * Header (text/media/none), body text, optional footer, exactly 3 buttons
 */
export interface ButtonsNodeData extends BaseNodeData {
  headerType: ButtonHeaderType;
  headerText?: string;
  headerMediaId?: string;
  headerMediaUrl?: string;
  headerFilename?: string;
  bodyText: string;
  footerText?: string;
  buttons: ButtonItem[];
}

/**
 * Selection List Section & Items
 */
export interface SelectionListItem {
  id: string;
  title: string; // required, max 24 chars
  description?: string; // optional, max 72 chars
}

export interface SelectionListSection {
  id: string;
  title: string; // required
  items: SelectionListItem[];
}

/**
 * Selection List Node Payload Content
 */
export interface SelectionListNodeData extends BaseNodeData {
  headerText: string; // required
  bodyText: string; // required
  buttonText: string; // required list trigger button text (max 20 chars)
  footerText?: string; // optional
  sections: SelectionListSection[];
}

/**
 * Combined Node Data Type Map
 */
export type AnyNodeData =
  | StartNodeData
  | AdReferralTriggerNodeData
  | TextMessageNodeData
  | ImageNodeData
  | VideoNodeData
  | DocumentNodeData
  | CarouselNodeData
  | ButtonsNodeData
  | SelectionListNodeData;

/**
 * Canvas Node representation matching ReactFlow & Drizzle
 */
export interface FlowCanvasNode {
  id: string;
  type: FlowNodeType;
  position: { x: number; y: number };
  data: AnyNodeData;
  deletable?: boolean;
}

/**
 * Canvas Edge representation matching ReactFlow & Drizzle
 */
export interface FlowCanvasEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  label?: string;
  type?: string;
  animated?: boolean;
  data?: {
    conditionType?: string;
    conditionValue?: string;
  };
}

/**
 * Flow with Graph payload
 */
export interface FlowWithGraph {
  flow: Flow;
  nodes: FlowCanvasNode[];
  edges: FlowCanvasEdge[];
}

/**
 * Flow Filter & Pagination Options
 */
export interface FlowFilterOptions {
  page?: number;
  limit?: number;
  search?: string;
  status?: "all" | FlowStatus;
}

/**
 * Flow Card Summary (for lists)
 */
export interface FlowSummary extends Flow {
  nodeCount: number;
  edgeCount: number;
  triggers: string[];
}

/**
 * Flows List Response
 */
export interface FlowsListResponse {
  flows: FlowSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
