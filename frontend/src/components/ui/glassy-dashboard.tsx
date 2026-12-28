"use client";

import {
  useId,
  useState,
  useMemo,
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
} from "react";
import {
  Activity,
  ArrowUpRight,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Cpu,
  Ellipsis,
  ExternalLink,
  FileCode2,
  Filter,
  Folder,
  FolderGit2,
  FolderTree,
  GitBranch,
  GitFork,
  Github,
  Home,
  LayoutGrid,
  Layers,
  LoaderCircle,
  MessageSquare,
  Moon,
  PanelLeft,
  Pin,
  PlayCircle,
  Route,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Users,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import type {
  AccountHistoryEntry,
  ActivityActionType,
  GithubSummary,
  Guide,
  RagSummary,
} from "../../types/api";
import { GithubExplorer } from "../workspace/GithubExplorer";
import { ImportantPaths } from "../workspace/ImportantPaths";

export interface RepoReportState {
  summary?: GithubSummary;
  summaryLoading?: boolean;
  summaryError?: unknown;
  ragSummary?: RagSummary;
  ragLoading?: boolean;
  guideData?: Guide;
  onRefresh?: () => void;
}

export interface GlassyDashboardProps {
  backgroundImage?: string;
  backgroundCredit?: { label: string; href: string };
  workspaceName?: string;
  accountHandle?: string;
  authEmail?: string;
  avatarUrl?: string;
  panelFrost?: number;
  initialTheme?: "light" | "dark";
  onThemeChange?: (next: "light" | "dark") => void;
  entries?: AccountHistoryEntry[];
  pinnedIds?: string[];
  isLoading?: boolean;
  onTogglePin?: (workspaceId: string) => void;
  onRemoveHistory?: (workspaceId: string) => void;
  onOpenAssistant?: (workspaceId: string) => void;
  initialSection?: "overview" | "board";
  selectedRepoId?: string | null;
  onSelectRepo?: (workspaceId: string | null) => void;
  repoReport?: RepoReportState;
  onAnalyzeRepoUrl?: (repoUrl: string) => Promise<string | void>;
  onNavigateAskAi?: () => void;
  onNavigateDashboard?: (targetSection?: "overview" | "board") => void;
  onOpenHome?: () => void;
}

const studioPhoto =
  "https://cdn.21st.dev/assets/mirror/ea/ea9270b3b7246283219ac52fa77a1213e9d1efb285d76348d3620609ba6cefa7.jpg";

const dashboardStyles = `
.gd-app {
  --gd-ink: #25201e;
  --gd-muted: #423731;
  --gd-line: rgb(74 49 33 / 15%);
  --gd-grid: rgb(74 49 33 / 19%);
  --gd-rim: rgb(255 253 246 / 51%);
  --gd-edge-light: rgb(255 254 247 / 84%);
  --gd-edge-shade: rgb(57 40 28 / 19%);
  --gd-gloss: rgb(255 251 242 / 45%);
  --gd-frame: rgb(247 234 219 / 23%);
  --gd-rail: rgb(241 222 206 / 48%);
  --gd-card: rgb(250 242 232 / 46%);
  --gd-card-light: rgb(255 251 245 / 34%);
  --gd-raised: rgb(255 249 243 / 81%);
  --gd-inner: rgb(255 250 245 / 37%);
  --gd-surface: #f6ece2;
  --gd-track: rgb(81 49 32 / 14%);
  --gd-primary: #261e1b;
  --gd-primary-ink: #fffaf5;
  --gd-pick: #fff9f3;
  --gd-pick-ink: #241b17;
  --gd-coral: #a43c27;
  --gd-teal: #09644f;
  --gd-ochre: #996300;
  --gd-graph-ink: #40332d;
  --gd-focus: #194b48;
  --gd-dark-shadow: 35 21 14;
  inline-size: 100%;
  min-inline-size: 0;
  flex: 1 1 100%;
  position: relative;
  isolation: isolate;
  min-block-size: 100svh;
  background: #ab8e76;
  color: var(--gd-ink);
  color-scheme: light;
  font-family: "Inter", sans-serif;
  font-size: 13px;
  font-weight: 550;
  font-variant-numeric: tabular-nums;
}
.gd-app[data-theme="dark"] {
  --gd-ink: #fff6e9;
  --gd-muted: #e5d5c7;
  --gd-line: rgb(243 221 198 / 19%);
  --gd-grid: rgb(243 221 198 / 19%);
  --gd-rim: rgb(255 236 212 / 31%);
  --gd-edge-light: rgb(255 242 225 / 49%);
  --gd-edge-shade: rgb(11 6 5 / 30%);
  --gd-gloss: rgb(255 237 213 / 13%);
  --gd-frame: rgb(42 31 29 / 52%);
  --gd-rail: rgb(45 32 30 / 59%);
  --gd-card: rgb(47 36 34 / 53%);
  --gd-card-light: rgb(106 88 81 / 30%);
  --gd-raised: rgb(80 67 61 / 82%);
  --gd-inner: rgb(78 61 56 / 49%);
  --gd-surface: #3b302c;
  --gd-track: rgb(245 226 212 / 16%);
  --gd-primary: #f3ddca;
  --gd-primary-ink: #231a16;
  --gd-pick: #f9eee0;
  --gd-pick-ink: #241b17;
  --gd-coral: #ff9177;
  --gd-teal: #75dac0;
  --gd-ochre: #f1be58;
  --gd-graph-ink: #e7d9cd;
  --gd-focus: #f9bf9b;
  --gd-dark-shadow: 10 4 3;
  background: #40322b;
  color-scheme: dark;
}

.gd-app *, .gd-app *::before, .gd-app *::after { box-sizing: border-box; }
.gd-app :where(button, input, select, textarea) { color: inherit; font: inherit; }
.gd-app :where(button, a, input, select, textarea):focus-visible { outline: 2px solid var(--gd-focus); outline-offset: 3px; }
.gd-app a { color: inherit; text-decoration: none; }
.gd-app button { cursor: pointer; }
.gd-app :where(h1, h2, h3, p, figure) { margin: 0; }
.gd-app svg { flex: none; }
.gd-sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.gd-background, .gd-app::before {
  position: fixed;
  z-index: -2;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  pointer-events: none;
}
.gd-background {
  object-fit: cover;
  object-position: center 60%;
  filter: sepia(.22) saturate(.78) brightness(.86);
}
.gd-app::before {
  content: "";
  z-index: -1;
  background: linear-gradient(116deg, rgb(73 48 37 / 35%), transparent 43%, rgb(162 101 63 / 24%) 76%, transparent 100%),
    linear-gradient(0deg, rgb(53 33 25 / 34%), transparent 58%);
}
.gd-app[data-theme="dark"] .gd-background { filter: sepia(.15) saturate(.75) brightness(.61); }
.gd-surround {
  inline-size: min(calc(100% - 72px), 1380px);
  margin-inline: auto;
  padding-block: 20px 18px;
}

.gd-top {
  border: 1px solid var(--gd-rim);
  background: linear-gradient(165deg, var(--gd-gloss), transparent 32% 73%, var(--gd-gloss)), var(--gd-rail);
  box-shadow: inset 1px 1px 1px var(--gd-edge-light), inset -1px -1px 1px var(--gd-edge-shade),
    inset 0 -2px 5px var(--gd-gloss), 0 7px 20px rgb(var(--gd-dark-shadow) / 17%);
  backdrop-filter: blur(15px) saturate(1.35);
  -webkit-backdrop-filter: blur(15px) saturate(1.35);
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 380px) auto;
  align-items: center;
  gap: 12px;
  min-block-size: 60px;
  border-radius: 999px;
  padding: 6px 9px 6px 13px;
}
.gd-brand { display: flex; align-items: center; gap: 10px; min-inline-size: 0; padding-inline-start: 3px; background: transparent; border: 0; text-align: start; }
.gd-brand > div { min-inline-size: 0; }
.gd-logo {
  inline-size: 35px; block-size: 35px; display: grid; place-items: center; flex: none; overflow: hidden;
  border-radius: 50%; background: var(--gd-pick); color: var(--gd-pick-ink);
  box-shadow: inset 0 0 0 1px var(--gd-gloss), 0 2px 7px rgb(var(--gd-dark-shadow) / 12%);
}
.gd-logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
.gd-logo svg { width: 20px; height: 20px; }
.gd-brand strong { display: block; font-size: 12px; letter-spacing: .12em; line-height: 1.1; font-weight: 850; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gd-brand small { display: block; margin-block-start: 3px; font-size: 10px; color: var(--gd-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gd-ask {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-block-size: 43px;
  max-inline-size: 100%;
  border: 1px solid var(--gd-line);
  border-radius: 999px;
  background: var(--gd-inner);
  box-shadow: inset 0 1px 0 var(--gd-gloss);
  padding: 4px 13px 4px 9px;
  text-align: start;
}
.gd-ask:hover, .gd-icon-button:hover { background: var(--gd-raised); }
.gd-orb {
  flex: none;
  inline-size: 25px;
  block-size: 25px;
  border-radius: 50%;
  background:
    radial-gradient(ellipse at 32% 24%, #faf7fe 5%, #72ecf1 25%, transparent 58%),
    radial-gradient(ellipse at 67% 54%, #e1b7f9, #815add 55%, #353467 79%);
  box-shadow: inset 0 0 0 .75px rgb(246 245 255 / 75%), inset 0 -2px 5px #604db4, 0 0 0 3px rgb(91 70 115 / 13%), 0 2px 8px rgb(71 46 113 / 35%);
}
.gd-prompt {
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
  font-size: 12px; font-weight: 750;
  animation: gd-prompt-in .74s steps(28, end) both;
}
@keyframes gd-prompt-in { from { clip-path: inset(0 100% 0 0); } }
.gd-ask-search { margin-inline-start: auto; width: 15px; height: 15px; color: var(--gd-muted); }
.gd-top-actions { display: flex; justify-content: flex-end; align-items: center; gap: 6px; }
.gd-icon-button {
  position: relative; min-inline-size: 38px; min-block-size: 38px; display: inline-grid; place-items: center;
  border-radius: 999px; border: 1px solid var(--gd-line); padding: 0; background: var(--gd-inner);
}
.gd-icon-button svg { width: 16px; height: 16px; stroke-width: 1.75; }
.gd-notices { background: var(--gd-raised); }
.gd-notices i {
  position: absolute; block-size: 6px; inline-size: 6px; inset: 8px 8px auto auto; border-radius: 50%;
  background: var(--gd-coral); box-shadow: 0 0 0 2px var(--gd-surface);
}

/* Spatial Glass Workspace Frame (Two-column matching screenshot) */
.gd-stage {
  margin-top: 12px;
  color: var(--gd-ink);
  border: 1px solid var(--gd-rim);
  border-radius: 28px;
  background:
    linear-gradient(148deg, var(--gd-gloss), transparent 19% 77%, color-mix(in srgb, var(--gd-gloss) 48%, transparent)),
    var(--gd-frame);
  box-shadow: inset 1px 1px 1px var(--gd-edge-light), inset -1px -1px 1px var(--gd-edge-shade),
    inset 0 0 7px var(--gd-gloss),
    0 1px 3px rgb(var(--gd-dark-shadow) / 17%), 0 22px 72px rgb(var(--gd-dark-shadow) / 22%);
  backdrop-filter: blur(var(--gd-panel-frost, 12px)) saturate(1.24);
  -webkit-backdrop-filter: blur(var(--gd-panel-frost, 12px)) saturate(1.24);
  overflow: hidden;
  display: flex;
  min-block-size: max(620px, calc(100svh - 148px));
}

.gd-sidebar {
  width: 248px;
  flex-shrink: 0;
  border-inline-end: 1px solid var(--gd-line);
  background: color-mix(in srgb, var(--gd-rail) 68%, transparent);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.gd-sidebar-top { padding: 16px 14px; display: grid; gap: 18px; }
.gd-side-identity { display: flex; align-items: center; gap: 10px; padding: 2px 4px; min-inline-size: 0; }
.gd-side-badge {
  width: 30px; height: 30px; border-radius: 9px; flex: none;
  display: grid; place-items: center; font-weight: 850; font-size: 13px;
  background: var(--gd-pick); color: var(--gd-pick-ink);
  box-shadow: inset 0 1px 0 var(--gd-gloss), 0 2px 6px rgb(var(--gd-dark-shadow) / 12%);
}
.gd-side-identity strong { display: block; font-size: 12.5px; font-weight: 810; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gd-side-identity small { display: block; font-size: 10.5px; color: var(--gd-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.gd-nav-group { display: grid; gap: 3px; }
.gd-nav-label { font-size: 10px; font-weight: 800; letter-spacing: .09em; text-transform: uppercase; color: var(--gd-muted); padding: 0 8px 4px; }
.gd-nav-item {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 10px; border-radius: 11px; border: 1px solid transparent;
  background: transparent; font-size: 12.5px; font-weight: 700; color: var(--gd-muted); text-align: start;
  transition: background-color .16s ease, color .16s ease;
}
.gd-nav-item:hover { background: var(--gd-inner); color: var(--gd-ink); }
.gd-nav-item[aria-current="page"] {
  background: var(--gd-raised); border-color: var(--gd-rim); color: var(--gd-ink);
  box-shadow: inset 0 1px 0 var(--gd-edge-light), 0 3px 10px rgb(var(--gd-dark-shadow) / 8%);
}
.gd-nav-left { display: flex; align-items: center; gap: 9px; min-inline-size: 0; }
.gd-nav-left svg { width: 15px; height: 15px; }
.gd-nav-count {
  font-size: 10.5px; font-weight: 800; padding: 1px 7px; border-radius: 999px;
  background: var(--gd-inner); color: var(--gd-ink);
}

.gd-tree-list {
  margin-left: 11px; padding-left: 10px; border-left: 1px solid var(--gd-line);
  display: grid; gap: 2px; max-block-size: 210px; overflow-y: auto;
}
.gd-tree-item {
  width: 100%; text-align: start; border: 0; background: transparent;
  padding: 6px 8px; border-radius: 8px; font-size: 12px; font-weight: 680;
  color: var(--gd-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.gd-tree-item:hover { background: var(--gd-inner); color: var(--gd-ink); }
.gd-tree-item[data-active="true"] { background: var(--gd-raised); color: var(--gd-ink); font-weight: 790; }

.gd-sidebar-bottom {
  padding: 12px 14px; border-top: 1px solid var(--gd-line);
  display: grid; gap: 10px;
}
.gd-user-foot { display: flex; align-items: center; gap: 9px; padding: 2px 4px; min-inline-size: 0; }
.gd-user-avatar {
  width: 28px; height: 28px; border-radius: 50%; flex: none; overflow: hidden;
  display: grid; place-items: center; font-size: 11px; font-weight: 800;
  background: color-mix(in srgb, var(--gd-teal) 18%, var(--gd-inner));
  color: var(--gd-teal); border: 1px solid color-mix(in srgb, var(--gd-teal) 35%, transparent);
}
.gd-user-avatar img { width: 100%; height: 100%; object-fit: cover; }
.gd-sync-dot { display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; color: var(--gd-muted); }
.gd-sync-dot i { width: 6px; height: 6px; border-radius: 50%; background: var(--gd-teal); display: inline-block; }

/* Right Main Workspace Panel */
.gd-main {
  flex: 1;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
}
.gd-breadcrumb-bar {
  padding: 12px 22px;
  border-bottom: 1px solid var(--gd-line);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  background: color-mix(in srgb, var(--gd-inner) 55%, transparent);
}
.gd-crumbs { display: flex; align-items: center; gap: 8px; font-size: 12px; min-inline-size: 0; }
.gd-crumbs button.gd-crumb-link { border: 0; background: transparent; padding: 0; color: var(--gd-muted); font-weight: 700; }
.gd-crumbs button.gd-crumb-link:hover { color: var(--gd-ink); }
.gd-crumb-sep { color: var(--gd-muted); opacity: .6; }
.gd-crumb-current { font-weight: 810; color: var(--gd-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gd-crumb-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.gd-main-body {
  flex: 1;
  padding: clamp(20px, 2.4vw, 32px) clamp(20px, 2.8vw, 34px) 34px;
  overflow-y: auto;
  display: grid;
  align-content: start;
  gap: 20px;
}

.gd-view-head {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 12px 20px;
}
.gd-view-head h1 {
  font-size: clamp(26px, 2.6vw, 36px);
  font-weight: 790;
  line-height: 1.08;
  letter-spacing: -.045em;
}
.gd-view-head p { color: var(--gd-muted); font-size: 12.5px; margin-top: 6px; }

.gd-primary, .gd-secondary {
  display: inline-flex; justify-content: center; align-items: center; gap: 7px;
  min-block-size: 36px; padding: 6px 13px;
  font-size: 11.5px; font-weight: 790; line-height: 1.2; border-radius: 999px;
  border: 1px solid transparent; white-space: nowrap;
}
.gd-primary { background: var(--gd-primary); color: var(--gd-primary-ink); }
.gd-secondary { background: var(--gd-raised); border-color: var(--gd-rim); color: var(--gd-ink); }
.gd-primary:hover { filter: brightness(1.12); }
.gd-primary:disabled { opacity: .5; cursor: not-allowed; }
.gd-secondary:hover { background: var(--gd-surface); }
.gd-primary svg, .gd-secondary svg { width: 14px; height: 14px; }
.gd-danger {
  display: inline-flex; justify-content: center; align-items: center; gap: 6px;
  min-block-size: 36px; padding: 6px 12px; border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--gd-coral) 35%, transparent);
  background: color-mix(in srgb, var(--gd-coral) 12%, var(--gd-inner));
  color: var(--gd-coral); font-size: 11.5px; font-weight: 790;
}
.gd-danger:hover { background: color-mix(in srgb, var(--gd-coral) 20%, var(--gd-inner)); }

/* 3-Column Metrics matching screenshot */
.gd-metrics-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.gd-panel, .gd-metric {
  min-inline-size: 0;
  border: 1px solid var(--gd-rim);
  border-radius: 18px;
  background: linear-gradient(144deg, var(--gd-card-light), transparent 66%), var(--gd-card);
  box-shadow: inset 0 1px 1px var(--gd-edge-light), inset 0 -1px 1px var(--gd-edge-shade), 0 6px 18px rgb(var(--gd-dark-shadow) / 9%);
}
.gd-metric { display: flex; flex-direction: column; justify-content: space-between; min-block-size: 102px; padding: 14px 16px; text-align: start; }
.gd-metric[data-tone="teal"] {
  --gd-muted: #e4f5ef;
  --gd-teal: #b8f1dd;
  color: #fff;
  border-color: rgb(196 248 231 / 55%);
  background: radial-gradient(ellipse at 5% -20%, #3a9381, transparent 68%), linear-gradient(145deg, #1e7461, #08443a);
  box-shadow: inset 0 1px 2px rgb(214 252 240 / 45%), 0 6px 14px rgb(19 78 64 / 17%);
}
.gd-metric-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 11.5px; font-weight: 740; color: var(--gd-muted); }
.gd-metric-icon {
  display: grid; place-items: center; flex: none; color: inherit;
  inline-size: 26px; block-size: 26px; border-radius: 9px;
  background: var(--gd-inner); box-shadow: inset 0 1px 0 var(--gd-gloss);
}
.gd-metric[data-tone="teal"] .gd-metric-icon { background: rgb(235 255 247 / 16%); }
.gd-metric-icon svg { width: 13px; height: 13px; }
.gd-metric-value { display: block; font-size: clamp(24px, 2.2vw, 32px); line-height: 1.05; margin-top: 8px; letter-spacing: -.045em; font-weight: 815; }

.gd-section-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.gd-section-bar h2 { font-size: 13px; font-weight: 800; letter-spacing: -.015em; }
.gd-section-bar span { font-size: 11px; color: var(--gd-muted); }

.gd-panel { padding: 15px 16px; }
.gd-panel-head {
  display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start;
  gap: 8px 12px; margin-block-end: 12px;
}
.gd-panel-head h2 { font-size: 14px; font-weight: 810; letter-spacing: -.024em; }
.gd-panel-head p { font-size: 11px; color: var(--gd-muted); margin-block-start: 3px; }

.gd-search, .gd-filter {
  display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--gd-line); border-radius: 10px;
  background: var(--gd-inner); min-block-size: 34px; padding: 0 9px;
}
.gd-search svg, .gd-filter svg { width: 13px; height: 13px; color: var(--gd-muted); }
.gd-search input { width: 135px; flex: 1; min-inline-size: 0; border: 0; background: transparent; min-block-size: 32px; }
.gd-search input::placeholder { color: var(--gd-muted); opacity: 1; }
.gd-search input, .gd-filter select { font-size: 11.5px; }
.gd-filter select { border: 0; background: transparent; padding: 4px 0; min-inline-size: 0; }
.gd-filter select option { color: var(--gd-ink); background: var(--gd-surface); }
.gd-search:focus-within, .gd-filter:focus-within { outline: 2px solid var(--gd-focus); }
.gd-app .gd-search input:focus-visible, .gd-app .gd-filter select:focus-visible { outline: none; }

.gd-repo-list { border-radius: 18px; border: 1px solid var(--gd-rim); background: var(--gd-card); overflow: hidden; }
.gd-repo-list-row {
  padding: 13px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px;
  border-top: 1px solid var(--gd-line); transition: background-color .15s ease;
}
.gd-repo-list-row:first-child { border-top: 0; }
.gd-repo-list-row:hover { background: color-mix(in srgb, var(--gd-inner) 75%, transparent); }
.gd-repo-cell { display: flex; align-items: center; gap: 11px; min-inline-size: 0; background: transparent; border: 0; padding: 0; text-align: start; flex: 1; }
.gd-repo-badge {
  inline-size: 30px; block-size: 30px; border-radius: 50%; display: grid; place-items: center; flex: none;
  font-size: 11.5px; font-weight: 820; background: var(--gd-primary); color: var(--gd-primary-ink);
}
.gd-repo-title { display: block; font-weight: 790; font-size: 13px; color: var(--gd-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gd-repo-sub { display: block; font-size: 11px; color: var(--gd-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 2px; }
.gd-row-actions { display: inline-flex; align-items: center; gap: 6px; shrink: 0; }
.gd-mini-btn {
  display: inline-grid; place-items: center; inline-size: 29px; block-size: 29px; border-radius: 8px;
  border: 1px solid var(--gd-line); background: var(--gd-inner); color: var(--gd-ink); padding: 0;
}
.gd-mini-btn:hover { background: var(--gd-raised); }
.gd-mini-btn[data-pinned="true"] { color: var(--gd-teal); border-color: color-mix(in srgb, var(--gd-teal) 45%, transparent); background: color-mix(in srgb, var(--gd-teal) 12%, var(--gd-inner)); }
.gd-mini-btn svg { width: 13px; height: 13px; }
.gd-status {
  --gd-status-color: var(--gd-graph-ink);
  display: inline-flex; align-items: center; gap: 5px;
  padding: 4px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 790;
  background: color-mix(in srgb, var(--gd-status-color) 11%, var(--gd-inner));
  color: var(--gd-status-color); white-space: nowrap;
}
.gd-status[data-state="teal"] { --gd-status-color: var(--gd-teal); }
.gd-status[data-state="coral"] { --gd-status-color: var(--gd-coral); }
.gd-status[data-state="ochre"] { --gd-status-color: var(--gd-ochre); }
.gd-status i { inline-size: 5px; block-size: 5px; border-radius: 50%; background: currentColor; }

.gd-empty { padding: 14px 3px; color: var(--gd-muted); font-size: 12px; }
.gd-empty-box {
  display: grid; place-items: center; text-align: center; gap: 8px; padding: 34px 18px;
  border: 1px solid var(--gd-rim); border-radius: 18px; background: var(--gd-inner);
}

/* Board Lanes */
.gd-lanes { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }
.gd-lanes[data-filtered="true"] { grid-template-columns: minmax(0, 1fr); }
.gd-lane { min-inline-size: 0; border: 1px solid var(--gd-line); background: var(--gd-inner); padding: 7px; border-radius: 14px; }
.gd-lane header { display: flex; align-items: center; gap: 5px; padding: 3px 4px 8px; }
.gd-lane header i { display: inline-grid; place-items: center; border-radius: 7px; width: 23px; height: 23px; color: var(--gd-series); background: color-mix(in srgb, var(--gd-series) 13%, transparent); }
.gd-lane header svg { width: 13px; height: 13px; }
.gd-lane header h3 { min-inline-size: 0; font-size: 11px; font-weight: 840; }
.gd-lane header span { margin-inline-start: auto; color: var(--gd-muted); font-size: 10px; }
.gd-app [data-tone="ink"] { --gd-series: var(--gd-graph-ink); }
.gd-app [data-tone="coral"] { --gd-series: var(--gd-coral); }
.gd-app [data-tone="teal"] { --gd-series: var(--gd-teal); }
.gd-app [data-tone="ochre"] { --gd-series: var(--gd-ochre); }
.gd-work-item {
  display: grid; gap: 5px; width: 100%; text-align: start; border-radius: 11px; padding: 9px;
  border: 1px solid var(--gd-rim); background: var(--gd-card);
  box-shadow: inset 0 1px 0 var(--gd-gloss);
}
.gd-work-item + .gd-work-item { margin-top: 6px; }
.gd-work-item:hover { background: var(--gd-raised); }
.gd-work-titlerow, .gd-work-meta { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
.gd-work-titlerow strong { font-size: 11.5px; font-weight: 820; overflow: hidden; text-overflow: ellipsis; }
.gd-work-titlerow svg { width: 14px; height: 14px; }
.gd-work-detail { font-size: 10.5px; line-height: 1.42; color: var(--gd-muted); overflow: hidden; text-overflow: ellipsis; }
.gd-work-meta { font-size: 9.5px; font-weight: 750; margin-top: 2px; color: var(--gd-muted); }

.gd-timeline { display: grid; gap: 8px; }
.gd-timeline-row {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 11px 14px; border-radius: 12px; border: 1px solid var(--gd-line); background: var(--gd-inner);
}

/* RepoMentor Guide & Info inside Glass Dashboard */
.gd-repo-meta-strip { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; }
.gd-repo-pill {
  display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px; border-radius: 999px;
  border: 1px solid var(--gd-line); background: var(--gd-inner); font-size: 11px; font-weight: 730; color: var(--gd-ink);
}
.gd-repo-pill svg { width: 12px; height: 12px; color: var(--gd-muted); }
.gd-repo-tabs {
  display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 14px;
  border: 1px solid var(--gd-rim); background: var(--gd-inner); align-self: flex-start;
}
.gd-repo-tabs button {
  display: inline-flex; align-items: center; gap: 6px; min-block-size: 32px; padding: 0 11px;
  border-radius: 10px; border: 0; background: transparent; font-size: 11.5px; font-weight: 760; color: var(--gd-muted);
}
.gd-repo-tabs button svg { width: 13px; height: 13px; }
.gd-repo-tabs button[aria-selected="true"] {
  background: var(--gd-primary); color: var(--gd-primary-ink);
}
.gd-repo-tabs button[aria-selected="false"]:hover { background: var(--gd-card); color: var(--gd-ink); }
.gd-info-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; }
.gd-info-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.gd-info-card {
  display: grid; gap: 8px; align-content: start; padding: 14px 16px; border-radius: 16px;
  border: 1px solid var(--gd-rim); background: linear-gradient(144deg, var(--gd-card-light), transparent 66%), var(--gd-card);
  box-shadow: inset 0 1px 1px var(--gd-edge-light), 0 4px 12px rgb(var(--gd-dark-shadow) / 6%);
}
.gd-info-head { display: flex; align-items: center; gap: 7px; padding-bottom: 8px; border-bottom: 1px solid var(--gd-line); }
.gd-info-head svg { width: 14px; height: 14px; color: var(--gd-teal); }
.gd-info-head h3 { font-size: 12.5px; font-weight: 820; letter-spacing: -.015em; }
.gd-info-body { font-size: 12px; line-height: 1.55; color: var(--gd-ink); }
.gd-step-list { display: grid; gap: 6px; }
.gd-step-item {
  display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border-radius: 10px;
  border: 1px solid var(--gd-line); background: var(--gd-inner); font-size: 11.5px; line-height: 1.48;
}
.gd-step-num {
  display: inline-grid; place-items: center; flex: none; min-inline-size: 20px; block-size: 20px; border-radius: 6px;
  background: color-mix(in srgb, var(--gd-teal) 14%, var(--gd-raised)); color: var(--gd-teal);
  font-size: 10.5px; font-weight: 850;
}
.gd-subbox {
  display: grid; gap: 5px; padding: 10px 12px; border-radius: 12px;
  border: 1px solid var(--gd-line); background: var(--gd-inner);
}
.gd-subbox-label { font-size: 10px; font-weight: 840; text-transform: uppercase; letter-spacing: .06em; color: var(--gd-teal); }
.gd-code-chip {
  display: inline-block; padding: 2px 7px; border-radius: 6px; border: 1px solid var(--gd-line);
  background: var(--gd-raised); font-family: "Inter", sans-serif; font-size: 11px;
}
.gd-count-badge {
  display: inline-flex; align-items: center; justify-content: center;
  padding: 1px 6px; border-radius: 6px; font-size: 10px; font-weight: 800;
  background: var(--gd-inner); border: 1px solid var(--gd-line); color: inherit;
}
.gd-stat-row-4 {
  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));
  border-radius: 16px; border: 1px solid var(--gd-rim);
  background: linear-gradient(144deg, var(--gd-card-light), transparent 66%), var(--gd-card);
  box-shadow: inset 0 1px 1px var(--gd-edge-light), 0 4px 12px rgb(var(--gd-dark-shadow) / 6%);
  overflow: hidden;
}
.gd-stat-cell {
  display: grid; gap: 4px; align-content: start; padding: 14px 16px; text-align: start;
  background: transparent; border: 0; border-inline-start: 1px solid var(--gd-line);
}
.gd-stat-cell:first-child { border-inline-start: 0; }
.gd-stat-cell[data-clickable="true"]:hover { background: var(--gd-inner); }
.gd-stat-label { font-size: 11px; color: var(--gd-muted); font-weight: 680; }
.gd-stat-val { font-size: 21px; font-weight: 820; letter-spacing: -.03em; color: var(--gd-ink); }
.gd-stat-sub { font-size: 11px; color: var(--gd-muted); }
.gd-bar-track {
  height: 6px; border-radius: 999px; background: var(--gd-track); overflow: hidden; flex: 1;
}
.gd-bar-fill { display: block; height: 100%; border-radius: inherit; background: var(--gd-teal); }
.gd-stage-grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.gd-stage-card {
  display: grid; gap: 7px; padding: 12px 14px; border-radius: 14px;
  border: 1px solid var(--gd-rim); background: var(--gd-card);
}
.gd-stage-card strong { font-size: 12px; font-weight: 780; color: var(--gd-ink); }
.gd-stage-card small { font-size: 11px; color: var(--gd-muted); }
.gd-repo-identity-bar {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
  padding: 15px 18px; border-radius: 16px; border: 1px solid var(--gd-rim);
  background: linear-gradient(144deg, var(--gd-card-light), transparent 66%), var(--gd-card);
}

/* Frosted-Glass Code Explorer & API Routes Theme */
.gd-explorer-shell, .gd-routes-shell {
  border-radius: 18px; border: 1px solid var(--gd-rim);
  background: linear-gradient(144deg, var(--gd-card-light), transparent 66%), var(--gd-card);
  box-shadow: inset 0 1px 1px var(--gd-edge-light), 0 6px 18px rgb(var(--gd-dark-shadow) / 7%);
  overflow: hidden;
  color: var(--gd-ink);
}
.gd-explorer-head {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
  padding: 14px 16px; border-bottom: 1px solid var(--gd-line); background: var(--gd-inner);
}
.gd-explorer-icon {
  inline-size: 30px; block-size: 30px; border-radius: 10px; display: grid; place-items: center; flex: none;
  background: color-mix(in srgb, var(--gd-teal) 14%, var(--gd-raised)); color: var(--gd-teal);
  border: 1px solid color-mix(in srgb, var(--gd-teal) 26%, transparent);
}
.gd-explorer-body { display: grid; grid-template-columns: minmax(220px, 310px) minmax(0, 1fr); min-block-size: 500px; }
.gd-explorer-tree-col {
  border-inline-end: 1px solid var(--gd-line); background: color-mix(in srgb, var(--gd-inner) 65%, transparent);
  display: flex; flex-direction: column; min-inline-size: 0;
}
.gd-explorer-search-wrap { padding: 10px; border-bottom: 1px solid var(--gd-line); }
.gd-explorer-search-box {
  display: flex; align-items: center; gap: 6px; border: 1px solid var(--gd-line); border-radius: 10px;
  background: var(--gd-raised); padding: 0 9px; min-block-size: 34px;
}
.gd-explorer-search-box svg { width: 13px; height: 13px; color: var(--gd-muted); flex: none; }
.gd-explorer-search-box input {
  flex: 1; min-inline-size: 0; border: 0; background: transparent; color: var(--gd-ink); font-size: 12px; outline: none;
}
.gd-explorer-search-box input::placeholder { color: var(--gd-muted); opacity: 0.85; }
.gd-explorer-tree-scroll { flex: 1; overflow-y: auto; padding: 8px; max-block-size: 520px; display: grid; align-content: start; gap: 2px; }
.gd-tree-row {
  width: 100%; display: flex; align-items: center; gap: 6px; padding: 6px 8px; border-radius: 9px;
  border: 1px solid transparent; background: transparent; color: var(--gd-ink);
  font-size: 12px; text-align: start; transition: background-color .15s ease;
}
.gd-tree-row:hover { background: var(--gd-inner); }
.gd-tree-row[data-selected="true"] {
  background: color-mix(in srgb, var(--gd-teal) 14%, var(--gd-raised));
  border-color: color-mix(in srgb, var(--gd-teal) 32%, transparent);
  color: var(--gd-teal); font-weight: 760;
}
.gd-explorer-viewer { display: flex; flex-direction: column; min-inline-size: 0; background: color-mix(in srgb, var(--gd-surface) 45%, transparent); }
.gd-explorer-toolbar {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 10px 14px; border-bottom: 1px solid var(--gd-line); background: var(--gd-inner);
}
.gd-explorer-tool-btn {
  display: inline-grid; place-items: center; inline-size: 28px; block-size: 28px; border-radius: 8px;
  border: 1px solid var(--gd-line); background: var(--gd-raised); color: var(--gd-ink); padding: 0;
}
.gd-explorer-tool-btn:hover { background: var(--gd-surface); }
.gd-explorer-empty {
  flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 36px 24px; text-align: center; gap: 8px; color: var(--gd-muted);
}

.gd-routes-shell { padding: 18px 20px; display: grid; gap: 14px; }
.gd-routes-header {
  display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px;
  padding-bottom: 14px; border-bottom: 1px solid var(--gd-line);
}
.gd-routes-controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.gd-routes-tabs {
  display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 3px; border-radius: 12px;
  border: 1px solid var(--gd-rim); background: var(--gd-inner);
}
.gd-routes-tab {
  display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 9px;
  border: 0; background: transparent; color: var(--gd-muted); font-size: 11.5px; font-weight: 740;
}
.gd-routes-tab[data-active="true"] { background: var(--gd-primary); color: var(--gd-primary-ink); }
.gd-routes-tab[data-active="false"]:hover { background: var(--gd-card); color: var(--gd-ink); }
.gd-routes-card {
  display: grid; gap: 11px; padding: 14px 16px; border-radius: 15px;
  border: 1px solid var(--gd-rim); background: var(--gd-inner);
}
.gd-routes-card:hover { background: color-mix(in srgb, var(--gd-raised) 72%, transparent); }
.gd-method-pill {
  display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px;
  font-size: 10.5px; font-weight: 840; letter-spacing: .04em; border: 1px solid transparent;
}
.gd-method-pill[data-method="GET"] { color: var(--gd-teal); background: color-mix(in srgb, var(--gd-teal) 13%, var(--gd-raised)); border-color: color-mix(in srgb, var(--gd-teal) 28%, transparent); }
.gd-method-pill[data-method="POST"] { color: #1f5f99; background: rgb(31 95 153 / 12%); border-color: rgb(31 95 153 / 28%); }
.gd-method-pill[data-method="PUT"], .gd-method-pill[data-method="PATCH"] { color: var(--gd-ochre); background: color-mix(in srgb, var(--gd-ochre) 14%, var(--gd-raised)); border-color: color-mix(in srgb, var(--gd-ochre) 28%, transparent); }
.gd-method-pill[data-method="DELETE"] { color: var(--gd-coral); background: color-mix(in srgb, var(--gd-coral) 13%, var(--gd-raised)); border-color: color-mix(in srgb, var(--gd-coral) 28%, transparent); }
.gd-method-pill[data-method="OTHER"] { color: var(--gd-ink); background: var(--gd-raised); border-color: var(--gd-line); }
.gd-app[data-theme="dark"] .gd-method-pill[data-method="POST"] { color: #9bc7f8; background: rgb(155 199 248 / 14%); border-color: rgb(155 199 248 / 28%); }
.gd-route-step-chip {
  display: inline-flex; align-items: center; gap: 7px; padding: 6px 10px; border-radius: 10px;
  border: 1px solid var(--gd-line); background: var(--gd-raised); color: var(--gd-ink); font-size: 11.5px; font-weight: 660;
}
.gd-route-step-idx {
  inline-size: 18px; block-size: 18px; border-radius: 999px; display: inline-grid; place-items: center;
  font-size: 10px; font-weight: 840; color: var(--gd-teal); background: color-mix(in srgb, var(--gd-teal) 14%, transparent);
}
@media (max-width: 820px) {
  .gd-explorer-body { grid-template-columns: minmax(0, 1fr); }
  .gd-explorer-tree-col { border-inline-end: 0; border-bottom: 1px solid var(--gd-line); }
}

.gd-quick-list { display: grid; gap: 6px; max-block-size: 320px; overflow-y: auto; overflow-x: hidden; }
.gd-quick-list button {
  display: flex; align-items: center; gap: 9px; width: 100%; min-inline-size: 0; padding: 9px 10px;
  text-align: start; border: 1px solid var(--gd-line); border-radius: 10px; background: var(--gd-inner);
}
.gd-quick-list button:hover { background: var(--gd-raised); }
.gd-quick-list button svg { width: 16px; height: 16px; color: var(--gd-muted); }
.gd-quick-list button div { flex: 1; min-inline-size: 0; }
.gd-quick-list strong, .gd-quick-list small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gd-quick-list small { color: var(--gd-muted); margin-top: 2px; font-size: 11px; }

.gd-dialog {
  max-inline-size: min(calc(100% - 26px), 520px); inline-size: 100%; overflow-x: hidden;
  border-radius: 23px; border: 1px solid var(--gd-rim); color: var(--gd-ink); padding: 0;
  background: var(--gd-surface); box-shadow: 0 20px 80px rgb(var(--gd-dark-shadow) / 38%);
}
.gd-dialog::backdrop { background: rgb(30 21 17 / 43%); backdrop-filter: blur(5px); }
.gd-dialog-inner { padding: 18px; min-inline-size: 0; }
.gd-dialog-inner > header { display: flex; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 13px; }
.gd-dialog-inner h2 { font-size: 22px; font-weight: 830; letter-spacing: -.04em; overflow: hidden; text-overflow: ellipsis; }
.gd-command-input { inline-size: 100%; padding-inline: 10px; margin-bottom: 10px; min-block-size: 44px; }
.gd-command-input input { min-block-size: 42px; font-size: 14px; }

.gd-footer { padding: 14px 4px 2px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.gd-footer > * {
  border-radius: 999px; padding: 5px 10px; color: var(--gd-ink); font-size: 10px; font-weight: 740;
  background: var(--gd-raised); min-block-size: 24px; display: flex; align-items: center; gap: 6px;
}
.gd-footer a:hover { text-decoration: underline; }
.gd-footer a svg { width: 10px; height: 10px; }

@media (max-width: 1020px) {
  .gd-surround { inline-size: calc(100% - 32px); }
  .gd-stage { flex-direction: column; min-block-size: auto; }
  .gd-sidebar { width: 100%; border-inline-end: 0; border-bottom: 1px solid var(--gd-line); }
  .gd-top-actions .gd-new-label { display: none; }
}
@media (max-width: 760px) {
  .gd-surround { padding-top: 11px; inline-size: calc(100% - 20px); }
  .gd-top { grid-template-columns: minmax(0, 1fr) auto; padding: 7px 9px; gap: 6px 12px; border-radius: 21px; }
  .gd-ask { grid-area: 2 / 1 / 3 / -1; min-block-size: 41px; }
  .gd-top-actions { grid-area: 1 / 2; }
  .gd-metrics-3, .gd-lanes, .gd-info-grid-2, .gd-info-grid-3, .gd-stat-row-4, .gd-stage-grid-4 { grid-template-columns: minmax(0, 1fr); }
  .gd-stat-cell { border-inline-start: 0; border-top: 1px solid var(--gd-line); }
  .gd-stat-cell:first-child { border-top: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .gd-app *, .gd-app *::before, .gd-app *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
`;

const numberFmt = new Intl.NumberFormat("en-US");
type ChartTone = "coral" | "ink" | "teal" | "ochre";

function formatRelativeTime(iso?: string) {
  if (!iso) return "Recently";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recently";
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function actionLabel(action: ActivityActionType) {
  switch (action) {
    case "assistant":
      return { label: "Assistant", state: "teal" as const, title: "Asked AI Assistant" };
    case "code_explorer":
      return { label: "Explorer", state: "ink" as const, title: "Inspected source code" };
    case "overview":
      return { label: "Analyzed", state: "teal" as const, title: "Viewed repository overview" };
    case "guide":
      return { label: "Guide", state: "ochre" as const, title: "Generated repository guide" };
    case "created":
      return { label: "Created", state: "ochre" as const, title: "Created workspace" };
    default:
      return { label: "Opened", state: "ink" as const, title: "Opened repository workspace" };
  }
}

function entryStatusInfo(entry: AccountHistoryEntry) {
  if (entry.state === "guide_generated" || entry.source_file_count > 0) {
    return { label: "Analyzed", state: "teal" as const };
  }
  if (entry.state === "source_ready") {
    return { label: "Indexed", state: "ochre" as const };
  }
  const act = actionLabel(entry.last_action);
  return { label: act.label, state: act.state };
}

function Badge({ label, state }: { label: string; state: "teal" | "coral" | "ochre" | "ink" }) {
  return (
    <span className="gd-status" data-state={state}>
      <i aria-hidden="true" />
      {label}
    </span>
  );
}

function Panel({
  title,
  subtitle,
  action,
  className = "",
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`gd-panel ${className}`} data-gd-enter>
      <header className="gd-panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function Metric({
  title,
  icon,
  value,
  tone,
}: {
  title: string;
  icon: ReactNode;
  value: number | string;
  tone?: "teal";
}) {
  const isNum = typeof value === "number";
  return (
    <article className="gd-metric" data-tone={tone} data-gd-enter>
      <div className="gd-metric-head">
        <span>{title}</span>
        <span className="gd-metric-icon" aria-hidden="true">
          {icon}
        </span>
      </div>
      <strong className="gd-metric-value">
        {isNum ? (
          <>
            <span data-gd-count={value} aria-hidden="true">
              {numberFmt.format(value)}
            </span>
            <span className="gd-sr">{numberFmt.format(value)}</span>
          </>
        ) : (
          value
        )}
      </strong>
    </article>
  );
}

type BoardLane = "Pinned" | "Analyzed" | "Indexed" | "Recent";
const boardLanes: BoardLane[] = ["Pinned", "Analyzed", "Indexed", "Recent"];
const laneMeta: Record<BoardLane, { icon: ReactNode; tone: ChartTone }> = {
  Pinned: { icon: <Pin />, tone: "teal" },
  Analyzed: { icon: <ShieldCheck />, tone: "coral" },
  Indexed: { icon: <Zap />, tone: "ochre" },
  Recent: { icon: <Clock3 />, tone: "ink" },
};

function laneForEntry(entry: AccountHistoryEntry, pinnedIds: string[]): BoardLane {
  if (pinnedIds.includes(entry.workspace_id)) return "Pinned";
  if (entry.state === "guide_generated" || entry.source_file_count > 0) return "Analyzed";
  if (entry.state === "source_ready") return "Indexed";
  return "Recent";
}

function BoardView({
  entries,
  pinnedIds,
  onSelectRepo,
}: {
  entries: AccountHistoryEntry[];
  pinnedIds: string[];
  onSelectRepo: (entry: AccountHistoryEntry) => void;
}) {
  const [filter, setFilter] = useState<BoardLane | "All lanes">("All lanes");
  const lanesToShow = filter === "All lanes" ? boardLanes : [filter];

  return (
    <Panel
      title="Repository Board"
      subtitle="Click any repository card to inspect usage history, open explorer, launch assistant, or pin."
      action={
        <label className="gd-filter">
          <Filter aria-hidden="true" />
          <select
            aria-label="Filter repository lanes"
            value={filter}
            onChange={(e) => setFilter(e.target.value as BoardLane | "All lanes")}
          >
            {["All lanes", ...boardLanes].map((lane) => (
              <option key={lane}>{lane}</option>
            ))}
          </select>
        </label>
      }
    >
      <div className="gd-lanes" data-filtered={filter !== "All lanes"}>
        {lanesToShow.map((lane) => {
          const items = entries.filter((e) => laneForEntry(e, pinnedIds) === lane);
          return (
            <section className="gd-lane" key={lane} aria-label={lane}>
              <header>
                <i data-tone={laneMeta[lane].tone} aria-hidden="true">
                  {laneMeta[lane].icon}
                </i>
                <h3>{lane}</h3>
                <span>{items.length}</span>
              </header>
              {items.map((item) => (
                <button
                  className="gd-work-item"
                  type="button"
                  onClick={() => onSelectRepo(item)}
                  key={item.workspace_id}
                >
                  <span className="gd-work-titlerow">
                    <strong>{item.repository_name}</strong>
                    <Ellipsis aria-hidden="true" />
                  </span>
                  <span className="gd-work-detail">
                    {item.last_detail || item.github_repository_url || "Repository snapshot"}
                  </span>
                  <span className="gd-work-meta">
                    <span>{item.language || `${item.source_file_count || 0} files`}</span>
                    <span>{formatRelativeTime(item.last_accessed_at)}</span>
                  </span>
                </button>
              ))}
              {items.length === 0 && <p className="gd-empty">None in {lane.toLowerCase()}.</p>}
            </section>
          );
        })}
      </div>
    </Panel>
  );
}

function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const label = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector("input")?.focus();
  }, []);
  return (
    <dialog
      className="gd-dialog"
      ref={ref}
      aria-labelledby={label}
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <section className="gd-dialog-inner">
        <header>
          <h2 id={label}>{title}</h2>
          <button
            type="button"
            className="gd-icon-button"
            aria-label="Close dialog"
            onClick={() => ref.current?.close()}
          >
            <X aria-hidden="true" />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}

type ActiveSection =
  | { type: "overview" }
  | { type: "board" }
  | { type: "repo"; workspaceId: string };

function cleanReadableText(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanStepText(text: string): string {
  return cleanReadableText(text)
    .replace(/^\*{0,2}(?:step\s*)?\d+\s*[.:)\-–—]+\s*/i, "")
    .replace(/^[-*•]+\s*/, "")
    .trim();
}

function RepoDetailPanel({
  selectedRepo,
  report,
  onOpenAssistant,
}: {
  selectedRepo: AccountHistoryEntry;
  report?: RepoReportState;
  onOpenAssistant?: (workspaceId: string) => void;
}) {
  const [repoTab, setRepoTab] = useState<"overview" | "explorer" | "routes" | "guide" | "activity">("overview");
  const summary = report?.summary;
  const ragSummary = report?.ragSummary;
  const guideData = report?.guideData;
  const structured = summary?.structured_overview;
  const overview = summary?.project_overview;
  const analysis = summary?.analysis;

  const routeCount = analysis?.routes_and_endpoints?.length || 0;
  const fileCount =
    analysis?.files_analyzed?.length ||
    ragSummary?.total_files_indexed ||
    selectedRepo.source_file_count ||
    0;
  const modelCount = analysis?.data_models?.length || 0;
  const entryCount = analysis?.entry_points?.length || 0;
  const manifestCount = analysis?.dependency_manifests?.length || 0;

  const milestones = [
    { label: "Entry Points", detail: entryCount ? `${entryCount} detected` : "Scanned", done: entryCount > 0 },
    { label: "API Routes", detail: routeCount ? `${routeCount} endpoints` : "None", done: routeCount > 0 },
    { label: "Data Models", detail: modelCount ? `${modelCount} schemas` : "None", done: modelCount > 0 },
    { label: "Manifests", detail: manifestCount ? `${manifestCount} files` : "Checked", done: manifestCount > 0 },
  ];
  const completedStages = milestones.filter((m) => m.done).length;
  const coveragePct = Math.round((completedStages / milestones.length) * 100);

  const headline =
    summary?.description ||
    structured?.what_it_does?.content ||
    ragSummary?.what_is_this_project ||
    ragSummary?.headline ||
    summary?.plain_language ||
    "Analyzing repository structure, entry points, and architecture.";

  const techGroups = structured?.technologies;
  const fallbackTechs =
    ragSummary?.technologies_used && ragSummary.technologies_used.length > 0
      ? ragSummary.technologies_used
      : (ragSummary?.tech_stack || analysis?.technologies || []).map((t) => ({
          name: t,
          reason: "Detected in repository manifests and source files.",
        }));

  const folderExplanations =
    ragSummary?.folder_explanations && ragSummary.folder_explanations.length > 0
      ? ragSummary.folder_explanations
      : guideData?.guide?.repository_structure?.length
      ? guideData.guide.repository_structure.map((s) => ({
          path: s.file_path,
          responsibility: s.role_description,
        }))
      : (analysis?.directory_groups || []).map((g) => ({
          path: `${g.directory}/ (${g.count} files)`,
          responsibility: g.role,
        }));

  const flowSteps =
    ragSummary?.how_parts_work_together && ragSummary.how_parts_work_together.length > 0
      ? ragSummary.how_parts_work_together
      : (structured?.how_it_works?.steps || ragSummary?.how_data_flows || []).map((s, idx) => ({
          step: idx + 1,
          title: `Step ${idx + 1}`,
          explanation: s,
        }));

  const runSteps = ragSummary?.how_to_run_locally || [];
  const checklist = guideData?.guide?.setup_checklist || [];
  const repoFullTitle =
    summary?.owner && summary?.name ? `${summary.owner}/${summary.name}` : selectedRepo.repository_name;

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {/* Sub-navigation tabs matching RepoMentor screenshot */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div className="gd-repo-tabs" role="tablist" aria-label="Repository sections">
          <button
            type="button"
            role="tab"
            aria-selected={repoTab === "overview"}
            onClick={() => setRepoTab("overview")}
          >
            <LayoutGrid aria-hidden="true" />
            Overview
          </button>
          {selectedRepo.github_repository_url && (
            <button
              type="button"
              role="tab"
              aria-selected={repoTab === "explorer"}
              onClick={() => setRepoTab("explorer")}
            >
              <FolderTree aria-hidden="true" />
              Code Explorer
              {fileCount > 0 && <span className="gd-count-badge">{fileCount}</span>}
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={repoTab === "routes"}
            onClick={() => setRepoTab("routes")}
          >
            <Route aria-hidden="true" />
            API &amp; Routes
            {routeCount > 0 && <span className="gd-count-badge">{routeCount}</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={repoTab === "guide"}
            onClick={() => setRepoTab("guide")}
          >
            <BookOpen aria-hidden="true" />
            Guide &amp; Setup
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={false}
            onClick={() => onOpenAssistant?.(selectedRepo.workspace_id)}
          >
            <MessageSquare aria-hidden="true" />
            Ask Assistant
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={repoTab === "activity"}
            onClick={() => setRepoTab("activity")}
          >
            <Clock3 aria-hidden="true" />
            Activity
          </button>
        </div>

        {(report?.summaryLoading || report?.ragLoading) && (
          <span className="gd-repo-pill">
            <LoaderCircle aria-hidden="true" className="animate-spin" />
            Fetching repository info &amp; guide...
          </span>
        )}
      </div>

      {/* Tab 1: Overview matching RepoMentor analyzed screenshot */}
      {repoTab === "overview" && (
        <div style={{ display: "grid", gap: 14 }}>
          {/* Description & Analyzed Status Strip */}
          <div>
            <p className="gd-info-body" style={{ fontSize: 13.5, fontWeight: 560, maxWidth: "72ch" }}>
              {cleanReadableText(headline)}
            </p>
            <div className="gd-repo-meta-strip">
              <Badge
                label={summary?.available || ragSummary ? "Analyzed" : selectedRepo.state.replace(/_/g, " ")}
                state="teal"
              />
              {(summary?.language || selectedRepo.language) && (
                <span className="gd-repo-pill">
                  <Cpu aria-hidden="true" />
                  {summary?.language || selectedRepo.language}
                </span>
              )}
              {summary?.default_branch && (
                <span className="gd-repo-pill">
                  <GitBranch aria-hidden="true" />
                  {summary.default_branch}
                </span>
              )}
              {summary?.stars !== undefined && (
                <span className="gd-repo-pill">
                  <Star aria-hidden="true" />
                  {summary.stars.toLocaleString()}
                </span>
              )}
              {summary?.html_url && (
                <a
                  href={summary.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="gd-repo-pill"
                >
                  <Github aria-hidden="true" />
                  GitHub <ExternalLink aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {/* 4-Column Coverage / Files analyzed / API endpoints / Entry points Bar */}
          <div className="gd-stat-row-4">
            <div className="gd-stat-cell">
              <span className="gd-stat-label">Coverage</span>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="gd-stat-val">{coveragePct}%</span>
                <span className="gd-bar-track" aria-hidden="true">
                  <span className="gd-bar-fill" style={{ width: `${coveragePct}%` }} />
                </span>
              </div>
            </div>

            <button
              type="button"
              className="gd-stat-cell"
              data-clickable={Boolean(selectedRepo.github_repository_url)}
              onClick={() => selectedRepo.github_repository_url && setRepoTab("explorer")}
            >
              <span className="gd-stat-label">Files analyzed</span>
              <span className="gd-stat-val">{fileCount}</span>
              <span className="gd-stat-sub">Clean source index</span>
            </button>

            <button
              type="button"
              className="gd-stat-cell"
              data-clickable="true"
              onClick={() => setRepoTab("routes")}
            >
              <span className="gd-stat-label">API endpoints</span>
              <span className="gd-stat-val">{routeCount}</span>
              <span className="gd-stat-sub">{modelCount} data models</span>
            </button>

            <button
              type="button"
              className="gd-stat-cell"
              data-clickable="true"
              onClick={() => onOpenAssistant?.(selectedRepo.workspace_id)}
            >
              <span className="gd-stat-label">Entry points</span>
              <span className="gd-stat-val">{entryCount}</span>
              <span className="gd-stat-sub">{manifestCount} manifests</span>
            </button>
          </div>

          {/* Analysis Stages (4 of 4 detected) */}
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
              <strong style={{ fontWeight: 780 }}>Analysis Stages</strong>
              <span style={{ color: "var(--gd-muted)", fontSize: 11.5 }}>
                {completedStages} of {milestones.length} detected
              </span>
            </div>
            <div className="gd-stage-grid-4">
              {milestones.map((m) => (
                <div className="gd-stage-card" key={m.label}>
                  <div>
                    <strong style={{ display: "block" }}>{m.label}</strong>
                    <small>{m.detail}</small>
                  </div>
                  <span className="gd-bar-track" style={{ height: 4 }}>
                    <span
                      className="gd-bar-fill"
                      style={{
                        width: m.done ? "100%" : "25%",
                        opacity: m.done ? 1 : 0.35,
                      }}
                    />
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Repository Identity Card (owner/name + stars/forks/language/branch) */}
          <div className="gd-repo-identity-bar">
            <div style={{ display: "flex", alignItems: "center", gap: 11, minInlineSize: 0 }}>
              <span
                className="gd-repo-badge"
                style={{ borderRadius: 10, inlineSize: 36, blockSize: 36 }}
                aria-hidden="true"
              >
                <Github size={17} />
              </span>
              <div style={{ minInlineSize: 0 }}>
                <strong style={{ display: "block", fontSize: 14, fontWeight: 820 }}>{repoFullTitle}</strong>
                <span style={{ fontSize: 11.5, color: "var(--gd-muted)" }}>
                  {summary?.description
                    ? cleanReadableText(summary.description)
                    : "Repository summary and architecture"}
                </span>
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              {summary?.stars !== undefined && (
                <span className="gd-repo-pill">
                  <Star aria-hidden="true" />
                  {summary.stars.toLocaleString()}
                </span>
              )}
              {summary?.forks !== undefined && (
                <span className="gd-repo-pill">
                  <GitFork aria-hidden="true" />
                  {summary.forks.toLocaleString()}
                </span>
              )}
              {(summary?.language || selectedRepo.language) && (
                <span className="gd-repo-pill">{summary?.language || selectedRepo.language}</span>
              )}
              {summary?.default_branch && (
                <span className="gd-repo-pill">{summary.default_branch}</span>
              )}
            </div>
          </div>

          {/* Structured Question Grid */}
          {report?.summaryLoading && !summary && !ragSummary ? (
            <div className="gd-empty-box">
              <LoaderCircle size={22} className="animate-spin" style={{ color: "var(--gd-teal)" }} />
              <strong>Fetching repository analysis &amp; info...</strong>
              <p className="gd-empty" style={{ padding: 0 }}>
                Scanning repository structure, manifests, entry points, and README without running code.
              </p>
            </div>
          ) : (
            <>
              <div className="gd-info-grid-2">
                <article className="gd-info-card">
                  <div className="gd-info-head">
                    <Sparkles aria-hidden="true" />
                    <h3>What does this project do?</h3>
                  </div>
                  <p className="gd-info-body">
                    {cleanReadableText(
                      structured?.what_it_does?.content ||
                        summary?.project_description ||
                        ragSummary?.what_is_this_project ||
                        ragSummary?.headline ||
                        `${selectedRepo.repository_name} codebase analyzed by RepoMentor.`
                    )}
                  </p>
                </article>

                <article className="gd-info-card">
                  <div className="gd-info-head">
                    <ShieldAlert aria-hidden="true" />
                    <h3>What problem does it solve?</h3>
                  </div>
                  <p className="gd-info-body">
                    {cleanReadableText(
                      structured?.problem_it_solves?.content ||
                        overview?.problem_it_solves?.content ||
                        ragSummary?.problem_it_solves ||
                        "Organizes core modules, workflows, and data structures into an understandable system."
                    )}
                  </p>
                </article>

                <article className="gd-info-card">
                  <div className="gd-info-head">
                    <Users aria-hidden="true" />
                    <h3>Who is it built for?</h3>
                  </div>
                  <p className="gd-info-body">
                    {cleanReadableText(
                      structured?.who_it_is_for?.content ||
                        overview?.target_users?.content ||
                        ragSummary?.who_is_it_for ||
                        ragSummary?.target_audience ||
                        `Developers and contributors working with ${summary?.language || selectedRepo.language || "this codebase"}.`
                    )}
                  </p>
                </article>

                <article className="gd-info-card">
                  <div className="gd-info-head">
                    <Workflow aria-hidden="true" />
                    <h3>How does it work?</h3>
                  </div>
                  <div className="gd-step-list">
                    {(structured?.how_it_works?.steps ||
                      ragSummary?.how_data_flows || [
                        "Loads project configuration and initializes entry points.",
                        "Handles incoming requests or user actions through core modules.",
                      ]
                    )
                      .slice(0, 5)
                      .map((step, i) => (
                        <div className="gd-step-item" key={i}>
                          <span className="gd-step-num">{i + 1}</span>
                          <span>{cleanStepText(step)}</span>
                        </div>
                      ))}
                  </div>
                </article>
              </div>

              {/* Technologies Used */}
              {(techGroups || fallbackTechs.length > 0) && (
                <article className="gd-info-card">
                  <div className="gd-info-head">
                    <Cpu aria-hidden="true" />
                    <h3>Technologies Used</h3>
                  </div>
                  {techGroups ? (
                    <div className="gd-info-grid-3">
                      <div className="gd-subbox">
                        <span className="gd-subbox-label">Frontend</span>
                        {techGroups.frontend.length ? (
                          techGroups.frontend.map((t, i) => (
                            <div key={i} style={{ fontSize: 11.5 }}>
                              <strong>{t.name}</strong>
                              <p style={{ color: "var(--gd-muted)", fontSize: 11 }}>{t.purpose}</p>
                            </div>
                          ))
                        ) : (
                          <span style={{ fontSize: 11, color: "var(--gd-muted)" }}>
                            No frontend framework detected
                          </span>
                        )}
                      </div>
                      <div className="gd-subbox">
                        <span className="gd-subbox-label">Backend</span>
                        {techGroups.backend.length ? (
                          techGroups.backend.map((t, i) => (
                            <div key={i} style={{ fontSize: 11.5 }}>
                              <strong>{t.name}</strong>
                              <p style={{ color: "var(--gd-muted)", fontSize: 11 }}>{t.purpose}</p>
                            </div>
                          ))
                        ) : (
                          <span style={{ fontSize: 11, color: "var(--gd-muted)" }}>
                            {summary?.language || "Standard language modules"}
                          </span>
                        )}
                      </div>
                      <div className="gd-subbox">
                        <span className="gd-subbox-label">Database &amp; Infra</span>
                        {techGroups.database_or_infra.length ? (
                          techGroups.database_or_infra.map((t, i) => (
                            <div key={i} style={{ fontSize: 11.5 }}>
                              <strong>{t.name}</strong>
                              <p style={{ color: "var(--gd-muted)", fontSize: 11 }}>{t.purpose}</p>
                            </div>
                          ))
                        ) : (
                          <span style={{ fontSize: 11, color: "var(--gd-muted)" }}>
                            Local or file-based storage
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="gd-info-grid-3">
                      {fallbackTechs.map((t, i) => (
                        <div className="gd-subbox" key={i}>
                          <strong style={{ fontSize: 12 }}>{t.name}</strong>
                          <span style={{ fontSize: 11, color: "var(--gd-muted)" }}>{t.reason}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              )}

              {/* Key Features & Architecture */}
              {(overview?.key_features?.bullets?.length || ragSummary?.main_features?.length || overview?.architecture?.content) && (
                <div className="gd-info-grid-2">
                  {(overview?.key_features?.bullets?.length || ragSummary?.main_features?.length) && (
                    <article className="gd-info-card">
                      <div className="gd-info-head">
                        <CheckCircle2 aria-hidden="true" />
                        <h3>Key Features</h3>
                      </div>
                      <div className="gd-step-list">
                        {(ragSummary?.main_features || overview?.key_features?.bullets || [])
                          .slice(0, 6)
                          .map((feat, idx) => (
                            <div className="gd-step-item" key={idx}>
                              <CheckCircle2 size={13} style={{ color: "var(--gd-teal)", flex: "none", marginTop: 2 }} />
                              <span>{cleanReadableText(feat)}</span>
                            </div>
                          ))}
                      </div>
                    </article>
                  )}

                  {overview?.architecture?.content && (
                    <article className="gd-info-card">
                      <div className="gd-info-head">
                        <Layers aria-hidden="true" />
                        <h3>Architecture &amp; Component Flow</h3>
                      </div>
                      <p className="gd-info-body">{cleanReadableText(overview.architecture.content)}</p>
                      {overview.architecture.bullets?.slice(0, 4).map((b, i) => (
                        <div className="gd-step-item" key={i}>
                          <span className="gd-step-num">{i + 1}</span>
                          <span>{cleanStepText(b)}</span>
                        </div>
                      ))}
                    </article>
                  )}
                </div>
              )}

              {summary?.readme_excerpt && (
                <article className="gd-info-card">
                  <div className="gd-info-head">
                    <BookOpen aria-hidden="true" />
                    <h3>Official README Excerpt</h3>
                  </div>
                  <p className="gd-info-body" style={{ fontStyle: "italic", color: "var(--gd-muted)" }}>
                    “{cleanReadableText(summary.readme_excerpt)}”
                  </p>
                </article>
              )}
            </>
          )}
        </div>
      )}

      {/* Tab 2: Interactive GitHub Code Explorer */}
      {repoTab === "explorer" && selectedRepo.github_repository_url && (
        <GithubExplorer workspaceId={selectedRepo.workspace_id} />
      )}

      {/* Tab 3: API & Routes + Important Execution Paths */}
      {repoTab === "routes" && (
        <div style={{ display: "grid", gap: 12 }}>
          <ImportantPaths
            analysis={analysis}
            loading={report?.summaryLoading}
            error={report?.summaryError}
          />
          <div className="gd-info-grid-2">
            <article className="gd-info-card">
              <div className="gd-info-head">
                <Zap aria-hidden="true" />
                <h3>Entry Points ({analysis?.entry_points?.length || 0})</h3>
              </div>
              {analysis?.entry_points?.length ? (
                <div className="gd-step-list">
                  {analysis.entry_points.map((ep, i) => (
                    <span className="gd-code-chip" key={i}>{ep}</span>
                  ))}
                </div>
              ) : (
                <p className="gd-info-body" style={{ color: "var(--gd-muted)" }}>
                  No explicit entry point detected yet.
                </p>
              )}
            </article>

            <article className="gd-info-card">
              <div className="gd-info-head">
                <Route aria-hidden="true" />
                <h3>API Routes &amp; Endpoints ({analysis?.routes_and_endpoints?.length || 0})</h3>
              </div>
              {analysis?.routes_and_endpoints?.length ? (
                <div className="gd-step-list" style={{ maxBlockSize: 220, overflowY: "auto" }}>
                  {analysis.routes_and_endpoints.slice(0, 20).map((rt, i) => (
                    <span className="gd-code-chip" key={i}>{rt}</span>
                  ))}
                </div>
              ) : (
                <p className="gd-info-body" style={{ color: "var(--gd-muted)" }}>
                  No HTTP route declarations detected.
                </p>
              )}
            </article>
          </div>
        </div>
      )}

      {/* Tab 4: Beginner & Contributor Guide */}
      {repoTab === "guide" && (
        <div style={{ display: "grid", gap: 12 }}>
          {report?.ragLoading && !ragSummary && !guideData ? (
            <div className="gd-empty-box">
              <LoaderCircle size={22} className="animate-spin" style={{ color: "var(--gd-teal)" }} />
              <strong>Fetching repository guide &amp; setup steps...</strong>
              <p className="gd-empty" style={{ padding: 0 }}>
                Building beginner walkthrough, folder responsibilities, and local run steps.
              </p>
            </div>
          ) : (
            <>
              {(ragSummary || guideData) && (
                <article className="gd-info-card">
                  <div className="gd-info-head">
                    <BookOpen aria-hidden="true" />
                    <h3>{ragSummary?.title || `Guide to ${selectedRepo.repository_name}`}</h3>
                  </div>
                  <p className="gd-info-body">
                    {cleanReadableText(
                      ragSummary?.what_is_this_project ||
                        ragSummary?.headline ||
                        guideData?.guide?.overview_content ||
                        `${selectedRepo.repository_name} guide.`
                    )}
                  </p>
                </article>
              )}

              {folderExplanations.length > 0 && (
                <article className="gd-info-card">
                  <div className="gd-info-head">
                    <FolderTree aria-hidden="true" />
                    <h3>Folder Structure &amp; File Responsibilities</h3>
                  </div>
                  <div className="gd-info-grid-2">
                    {folderExplanations.slice(0, 10).map((f, i) => (
                      <div className="gd-subbox" key={i}>
                        <span className="gd-code-chip">{f.path}</span>
                        <span style={{ fontSize: 11.5, color: "var(--gd-muted)", lineHeight: 1.45 }}>
                          {cleanReadableText(f.responsibility)}
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              )}

              {flowSteps.length > 0 && (
                <article className="gd-info-card">
                  <div className="gd-info-head">
                    <Route aria-hidden="true" />
                    <h3>How Parts Work Together</h3>
                  </div>
                  <div className="gd-step-list">
                    {flowSteps.map((part, idx) => (
                      <div className="gd-step-item" key={idx}>
                        <span className="gd-step-num">{part.step || idx + 1}</span>
                        <div>
                          {part.title && <strong style={{ display: "block", marginBottom: 2 }}>{part.title}</strong>}
                          <span>{cleanReadableText(part.explanation)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              )}

              {(runSteps.length > 0 || checklist.length > 0 || guideData?.guide?.getting_started_content) && (
                <article className="gd-info-card">
                  <div className="gd-info-head">
                    <PlayCircle aria-hidden="true" />
                    <h3>How To Run &amp; Setup Locally</h3>
                  </div>
                  {runSteps.length > 0 && (
                    <div className="gd-step-list">
                      {runSteps.map((item, idx) => (
                        <div className="gd-subbox" key={idx}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                            <strong style={{ fontSize: 11 }}>Step {item.step || idx + 1}</strong>
                            <code className="gd-code-chip">{item.command}</code>
                          </div>
                          <span style={{ fontSize: 11.5, color: "var(--gd-muted)" }}>{item.explanation}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {checklist.length > 0 && (
                    <div className="gd-info-grid-2">
                      {checklist.map((item) => (
                        <div className="gd-subbox" key={item.id}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                            <strong style={{ fontSize: 11.5 }}>{item.label}</strong>
                            <Badge label={item.status} state={item.status === "found" ? "teal" : "ink"} />
                          </div>
                          <span style={{ fontSize: 11, color: "var(--gd-muted)" }}>{item.instructions}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {guideData?.guide?.getting_started_content && (
                    <p className="gd-info-body">{cleanReadableText(guideData.guide.getting_started_content)}</p>
                  )}
                </article>
              )}
            </>
          )}
        </div>
      )}

      {/* Tab 5: Usage History */}
      {repoTab === "activity" && (
        <div>
          <div className="gd-section-bar">
            <h2>Usage history</h2>
            <span>Recent workspace activity</span>
          </div>
          <div className="gd-timeline">
            {(selectedRepo.actions && selectedRepo.actions.length > 0
              ? selectedRepo.actions
              : [
                  {
                    action: selectedRepo.last_action,
                    detail: selectedRepo.last_detail,
                    at: selectedRepo.last_accessed_at,
                  },
                ]
            ).map((ev, idx) => {
              const info = actionLabel(ev.action);
              return (
                <div className="gd-timeline-row" key={idx}>
                  <div style={{ minInlineSize: 0 }}>
                    <strong style={{ display: "block", fontSize: 12.5 }}>{info.title}</strong>
                    {ev.detail && (
                      <small style={{ display: "block", fontSize: 11, color: "var(--gd-muted)" }}>
                        {ev.detail}
                      </small>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Badge label={info.label} state={info.state} />
                    <span style={{ fontSize: 11, color: "var(--gd-muted)" }}>
                      {formatRelativeTime(ev.at)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function GlassyDashboard({
  backgroundImage = studioPhoto,
  backgroundCredit =
    backgroundImage === studioPhoto
      ? { label: "Studio Atmosphere", href: "https://unsplash.com/photos/e0oJLc5FYsg" }
      : undefined,
  workspaceName = "REPOMENTOR",
  accountHandle = "Personal Workspace",
  authEmail,
  avatarUrl,
  panelFrost = 12,
  initialTheme = "light",
  onThemeChange,
  entries = [],
  pinnedIds = [],
  isLoading = false,
  onTogglePin,
  onRemoveHistory,
  onOpenAssistant,
  initialSection = "overview",
  selectedRepoId,
  onSelectRepo,
  repoReport,
  onAnalyzeRepoUrl,
  onNavigateAskAi,
  onNavigateDashboard,
  onOpenHome,
}: GlassyDashboardProps) {
  const [section, setSection] = useState<ActiveSection>(() =>
    selectedRepoId ? { type: "repo", workspaceId: selectedRepoId } : { type: initialSection }
  );
  useEffect(() => {
    if (selectedRepoId) {
      setSection({ type: "repo", workspaceId: selectedRepoId });
    } else {
      setSection({ type: initialSection });
    }
  }, [initialSection, selectedRepoId]);

  const openRepo = (workspaceId: string) => {
    setSection({ type: "repo", workspaceId });
    onSelectRepo?.(workspaceId);
  };

  const openAskAi = () => {
    onNavigateAskAi?.();
  };

  const openOverview = () => {
    setSection({ type: "overview" });
    onSelectRepo?.(null);
    onNavigateDashboard?.("overview");
  };

  const openBoard = () => {
    setSection({ type: "board" });
    onSelectRepo?.(null);
    onNavigateDashboard?.("board");
  };
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [reposOpen, setReposOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">(initialTheme);
  useEffect(() => setTheme(initialTheme), [initialTheme]);

  const [modal, setModal] = useState<"search" | "notifications" | null>(null);
  const [quickQuery, setQuickQuery] = useState("");
  const [analyzingQuickUrl, setAnalyzingQuickUrl] = useState(false);
  const [readNotices, setReadNotices] = useState(false);

  const trimmedQuickQuery = quickQuery.trim();
  const looksLikeGithubUrl =
    /^https?:\/\/github\.com\/[^/\s]+\/[^/\s]+/i.test(trimmedQuickQuery) ||
    /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(trimmedQuickQuery);

  const root = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const layer = contentRef.current;
      if (!layer) return;
      if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const counts = layer.querySelectorAll<HTMLElement>("[data-gd-count]");
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from("[data-gd-enter]", { y: 12, opacity: 0, stagger: 0.04, duration: 0.36, clearProps: "transform,opacity" }, 0);
      counts.forEach((el, idx) => {
        const target = Number(el.dataset.gdCount || 0);
        const obj = { v: 0 };
        tl.to(
          obj,
          {
            v: target,
            duration: 0.55,
            onUpdate: () => {
              el.textContent = numberFmt.format(Math.round(obj.v));
            },
          },
          0.05 + idx * 0.03
        );
      });
    },
    { scope: contentRef, dependencies: [section.type, section.type === "repo" ? section.workspaceId : ""], revertOnUpdate: true }
  );

  const pinnedEntries = useMemo(
    () => entries.filter((e) => pinnedIds.includes(e.workspace_id)),
    [entries, pinnedIds]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.repository_name.toLowerCase().includes(q) ||
        (e.github_repository_url || "").toLowerCase().includes(q) ||
        (e.language || "").toLowerCase().includes(q)
    );
  }, [entries, searchQuery]);

  const selectedRepo = useMemo(() => {
    if (section.type !== "repo") return null;
    return entries.find((e) => e.workspace_id === section.workspaceId) || null;
  }, [section, entries]);

  const totalFiles = entries.reduce((sum, e) => sum + (e.source_file_count || 0), 0);
  const totalSessions = entries.reduce((sum, e) => sum + (e.access_count || 1), 0);

  const breadcrumbLabel =
    section.type === "repo"
      ? selectedRepo?.repository_name || "Repository"
      : section.type === "board"
      ? "Repository Board"
      : "Overview";

  const headerPrompt =
    section.type === "board"
      ? "Jump to a pinned or recent repository..."
      : "Search repositories or switch sections...";

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    onThemeChange?.(next);
  };

  const quickFiltered = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return entries.slice(0, 6);
    return entries
      .filter((e) =>
        `${e.repository_name} ${e.language || ""} ${e.github_repository_url || ""}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [entries, quickQuery]);

  return (
    <div
      className="gd-app"
      data-theme={theme}
      ref={root}
      style={
        {
          "--gd-panel-frost": Math.max(0, Math.min(36, panelFrost)) + "px",
        } as CSSProperties
      }
    >
      <style>{dashboardStyles}</style>
      <img className="gd-background" src={backgroundImage} alt="" aria-hidden="true" fetchPriority="high" />
      <div className="gd-surround">
        {/* Top Floating Glass Bar */}
        <header className="gd-top">
          <button
            type="button"
            className="gd-brand"
            onClick={onOpenHome}
            title="Return to RepoMentor Home"
          >
            <span className="gd-logo" aria-hidden="true">
              {avatarUrl ? (
                <img src={avatarUrl} alt={accountHandle} />
              ) : (
                <img
                  src="/repomentor-icon.png"
                  alt="RepoMentor"
                  style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '4px' }}
                />
              )}
            </span>
            <div>
              <strong>{workspaceName}</strong>
              <small>{accountHandle} · Synced</small>
            </div>
          </button>

          <button
            type="button"
            className="gd-ask"
            aria-label={`Search ${workspaceName} repositories and sections`}
            onClick={() => setModal("search")}
          >
            <span className="gd-orb" aria-hidden="true" />
            <span className="gd-prompt" key={section.type}>
              {headerPrompt}
            </span>
            <Search aria-hidden="true" className="gd-ask-search" />
          </button>

          <div className="gd-top-actions">
            <button
              type="button"
              className="gd-secondary"
              onClick={openAskAi}
              title="Open Ask AI Assistant page"
            >
              <Sparkles aria-hidden="true" />
              <span className="gd-new-label">Ask AI</span>
            </button>
            <button
              type="button"
              className="gd-icon-button"
              title="Home"
              aria-label="Home"
              onClick={onOpenHome}
            >
              <Home aria-hidden="true" />
            </button>
            <button
              title={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              type="button"
              className="gd-icon-button"
              aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              onClick={toggleTheme}
            >
              {theme === "light" ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="gd-icon-button gd-notices"
              aria-label="Pinned and recent repositories"
              onClick={() => {
                setReadNotices(true);
                setModal("notifications");
              }}
            >
              <Bell aria-hidden="true" />
              {!readNotices && pinnedEntries.length > 0 && <i aria-hidden="true" />}
            </button>
          </div>
        </header>

        {/* Main Frosted Glass Dashboard Container (Left Sidebar + Right Workspace Panel matching screenshot) */}
        <div className="gd-stage">
          {sidebarOpen && (
            <aside className="gd-sidebar" aria-label="Workspace sidebar">
              <div className="gd-sidebar-top">
                <div className="gd-side-identity">
                  <span className="gd-side-badge">R</span>
                  <div style={{ minInlineSize: 0 }}>
                    <strong>{accountHandle}</strong>
                    <small>Personal Workspace</small>
                  </div>
                </div>

                <nav className="gd-nav-group" aria-label="Primary workspace navigation">
                  <button type="button" className="gd-nav-item" onClick={onOpenHome}>
                    <span className="gd-nav-left">
                      <Home aria-hidden="true" />
                      <span>Home</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="gd-nav-item"
                    aria-current={section.type === "overview" ? "page" : undefined}
                    onClick={openOverview}
                  >
                    <span className="gd-nav-left">
                      <Activity aria-hidden="true" />
                      <span>Activity</span>
                    </span>
                    <span className="gd-nav-count">{entries.length}</span>
                  </button>

                  <button
                    type="button"
                    className="gd-nav-item"
                    onClick={openAskAi}
                  >
                    <span className="gd-nav-left">
                      <Sparkles aria-hidden="true" />
                      <span>Ask AI</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="gd-nav-item"
                    aria-current={section.type === "board" ? "page" : undefined}
                    onClick={openBoard}
                  >
                    <span className="gd-nav-left">
                      <BriefcaseBusiness aria-hidden="true" />
                      <span>Board</span>
                    </span>
                  </button>
                </nav>

                <div>
                  <div className="gd-nav-label">Workspace</div>
                  <button
                    type="button"
                    className="gd-nav-item"
                    onClick={() => setReposOpen((v) => !v)}
                  >
                    <span className="gd-nav-left">
                      <Folder aria-hidden="true" />
                      <span>Repositories</span>
                    </span>
                    {reposOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </button>
                  {reposOpen && (
                    <div className="gd-tree-list">
                      {entries.length > 0 ? (
                        entries.map((entry) => (
                          <button
                            key={entry.workspace_id}
                            type="button"
                            className="gd-tree-item"
                            data-active={
                              section.type === "repo" && section.workspaceId === entry.workspace_id
                            }
                            onClick={() => openRepo(entry.workspace_id)}
                          >
                            {entry.repository_name}
                          </button>
                        ))
                      ) : (
                        <div style={{ padding: "6px 8px", fontSize: 11, color: "var(--gd-muted)", opacity: 0.75 }}>
                          No repositories yet
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <div className="gd-nav-label">Pinned</div>
                  <div className="gd-nav-group">
                    {pinnedEntries.length > 0 ? (
                      pinnedEntries.map((entry) => (
                        <button
                          key={entry.workspace_id}
                          type="button"
                          className="gd-nav-item"
                          aria-current={
                            section.type === "repo" && section.workspaceId === entry.workspace_id
                              ? "page"
                              : undefined
                          }
                          onClick={() => openRepo(entry.workspace_id)}
                        >
                          <span className="gd-nav-left">
                            <Pin aria-hidden="true" style={{ color: "var(--gd-teal)" }} />
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {entry.repository_name}
                            </span>
                          </span>
                        </button>
                      ))
                    ) : (
                      <div style={{ padding: "2px 8px", fontSize: 11, color: "var(--gd-muted)", opacity: 0.75 }}>
                        No pinned repos
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="gd-sidebar-bottom">
                <div className="gd-user-foot">
                  <div className="gd-user-avatar">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={accountHandle} />
                    ) : (
                      accountHandle.replace("@", "")[0]?.toUpperCase() || "R"
                    )}
                  </div>
                  <div style={{ minInlineSize: 0 }}>
                    <strong style={{ display: "block", fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {accountHandle}
                    </strong>
                    <span className="gd-sync-dot">
                      <i aria-hidden="true" />
                      History synced
                    </span>
                  </div>
                </div>
              </div>
            </aside>
          )}

          <main className="gd-main">
            {/* Top Breadcrumb Bar */}
            <header className="gd-breadcrumb-bar">
              <div className="gd-crumbs">
                <button
                  type="button"
                  className="gd-mini-btn"
                  title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
                  aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
                  onClick={() => setSidebarOpen((v) => !v)}
                >
                  <PanelLeft aria-hidden="true" />
                </button>
                <span className="gd-crumb-sep">Workspace</span>
                <span className="gd-crumb-sep">/</span>
                <button
                  type="button"
                  className="gd-crumb-link"
                  onClick={openOverview}
                >
                  Repositories
                </button>
                <span className="gd-crumb-sep">/</span>
                <span className="gd-crumb-current">{breadcrumbLabel}</span>
              </div>

              <div className="gd-crumb-tools">
                {section.type === "overview" && (
                  <label className="gd-search">
                    <Search aria-hidden="true" />
                    <input
                      type="search"
                      placeholder="Filter history..."
                      aria-label="Filter repository history"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </label>
                )}
                <button
                  type="button"
                  className="gd-primary"
                  onClick={openAskAi}
                >
                  <Sparkles aria-hidden="true" />
                  Ask AI
                </button>
              </div>
            </header>

            <div className="gd-main-body" ref={contentRef} key={section.type}>
              {section.type === "overview" && (
                <>
                  <header className="gd-view-head" data-gd-enter>
                    <div>
                      <h1>Accessed Repositories</h1>
                      <p>
                        Every repository you have opened, analyzed, or queried stays saved to{" "}
                        <strong>{authEmail || "your workspace"}</strong>.
                      </p>
                    </div>
                  </header>

                  {/* 3-Column Metrics matching screenshot */}
                  <div className="gd-metrics-3">
                    <Metric title="Repositories" icon={<FolderGit2 />} value={entries.length} />
                    <Metric title="Files indexed" icon={<FileCode2 />} value={totalFiles} tone="teal" />
                    <Metric title="Total sessions" icon={<Activity />} value={totalSessions} />
                  </div>

                  {/* Recent Repositories Section */}
                  <div data-gd-enter>
                    <div className="gd-section-bar">
                      <h2>Recent repositories</h2>
                      <span>Sorted by last accessed</span>
                    </div>

                    {isLoading && entries.length === 0 ? (
                      <div className="gd-empty-box">Loading your workspace repository history...</div>
                    ) : filteredEntries.length > 0 ? (
                      <div className="gd-repo-list">
                        {filteredEntries.map((entry) => {
                          const status = entryStatusInfo(entry);
                          const isPinned = pinnedIds.includes(entry.workspace_id);
                          return (
                            <div className="gd-repo-list-row" key={entry.workspace_id}>
                              <button
                                type="button"
                                className="gd-repo-cell"
                                onClick={() => openRepo(entry.workspace_id)}
                              >
                                <span className="gd-repo-badge">
                                  {entry.repository_name[0]?.toUpperCase() || "R"}
                                </span>
                                <span style={{ minInlineSize: 0 }}>
                                  <span className="gd-repo-title">{entry.repository_name}</span>
                                  <span className="gd-repo-sub">
                                    {entry.last_detail
                                      ? `${entry.last_detail} · ${entry.source_file_count || 0} files`
                                      : entry.github_repository_url ||
                                        `${entry.source_file_count || 0} files indexed`}
                                  </span>
                                </span>
                              </button>

                              <div className="gd-row-actions">
                                <Badge label={status.label} state={status.state} />
                                <span style={{ fontSize: 11, color: "var(--gd-muted)", minInlineSize: 56, textAlign: "end" }}>
                                  {formatRelativeTime(entry.last_accessed_at)}
                                </span>
                                <button
                                  type="button"
                                  className="gd-mini-btn"
                                  data-pinned={isPinned}
                                  aria-label={isPinned ? "Unpin repository" : "Pin repository"}
                                  title={isPinned ? "Unpin repository" : "Pin repository"}
                                  onClick={() => onTogglePin?.(entry.workspace_id)}
                                >
                                  <Pin aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="gd-mini-btn"
                                  aria-label="Ask Assistant"
                                  title="Ask Assistant"
                                  onClick={() => onOpenAssistant?.(entry.workspace_id)}
                                >
                                  <MessageSquare aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="gd-mini-btn"
                                  aria-label="Open Guide & Info"
                                  title="Open Guide & Info"
                                  onClick={() => openRepo(entry.workspace_id)}
                                >
                                  <ArrowUpRight aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="gd-empty-box">
                        <FolderGit2 size={24} style={{ opacity: 0.65 }} />
                        <strong>
                          {entries.length === 0
                            ? "No repositories accessed yet"
                            : "No matching repositories"}
                        </strong>
                        <p className="gd-empty" style={{ padding: 0, maxWidth: 420 }}>
                          Open Ask AI or inspect any workspace—your accessed history stays saved here.
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}

              {section.type === "board" && (
                <>
                  <header className="gd-view-head" data-gd-enter>
                    <div>
                      <h1>Repository Board</h1>
                      <p>Browse pinned, analyzed, indexed, and recent repositories across lanes.</p>
                    </div>
                  </header>
                  <BoardView
                    entries={entries}
                    pinnedIds={pinnedIds}
                    onSelectRepo={(entry) => openRepo(entry.workspace_id)}
                  />
                </>
              )}

              {section.type === "repo" && selectedRepo && (
                <>
                  <header className="gd-view-head" data-gd-enter>
                    <div style={{ minInlineSize: 0 }}>
                      <h1>{selectedRepo.repository_name}</h1>
                      <p>
                        {selectedRepo.github_repository_url || "Local Repository Snapshot"}
                        {selectedRepo.language ? ` · ${selectedRepo.language}` : ""}
                      </p>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                      <button
                        type="button"
                        className="gd-secondary"
                        onClick={() => onTogglePin?.(selectedRepo.workspace_id)}
                      >
                        <Pin aria-hidden="true" />
                        {pinnedIds.includes(selectedRepo.workspace_id) ? "Pinned" : "Pin"}
                      </button>
                      <button
                        type="button"
                        className="gd-primary"
                        onClick={() => onOpenAssistant?.(selectedRepo.workspace_id)}
                      >
                        <MessageSquare aria-hidden="true" />
                        Ask Assistant
                      </button>
                      <button
                        type="button"
                        className="gd-danger"
                        title="Remove from history"
                        aria-label="Remove from history"
                        onClick={() => {
                          onRemoveHistory?.(selectedRepo.workspace_id);
                          openOverview();
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </div>
                  </header>

                  <RepoDetailPanel
                    selectedRepo={selectedRepo}
                    report={repoReport}
                    onOpenAssistant={onOpenAssistant}
                  />
                </>
              )}
            </div>
          </main>
        </div>

        <footer className="gd-footer">
          <span>{authEmail ? `History synced · ${authEmail}` : "Recent Workspaces"}</span>
          {backgroundCredit && (
            <a href={backgroundCredit.href} target="_blank" rel="noreferrer">
              {backgroundCredit.label}
              <ArrowUpRight aria-hidden="true" />
            </a>
          )}
        </footer>
      </div>

      {modal === "search" && (
        <Dialog title={`Search ${workspaceName}`} close={() => setModal(null)}>
          <label className="gd-search gd-command-input">
            <Search aria-hidden="true" />
            <input
              type="search"
              aria-label="Search repositories or paste GitHub URL to analyze"
              placeholder="Search repositories or paste github.com/owner/repo..."
              value={quickQuery}
              onChange={(event) => setQuickQuery(event.target.value)}
            />
          </label>
          <div className="gd-quick-list">
            {looksLikeGithubUrl && onAnalyzeRepoUrl && (
              <button
                type="button"
                disabled={analyzingQuickUrl}
                onClick={async () => {
                  const normalizedUrl = /^https?:\/\//i.test(trimmedQuickQuery)
                    ? trimmedQuickQuery
                    : `https://github.com/${trimmedQuickQuery}`;
                  setAnalyzingQuickUrl(true);
                  try {
                    const createdId = await onAnalyzeRepoUrl(normalizedUrl);
                    setModal(null);
                    setQuickQuery("");
                    if (createdId) openRepo(createdId);
                  } finally {
                    setAnalyzingQuickUrl(false);
                  }
                }}
              >
                {analyzingQuickUrl ? (
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                ) : (
                  <Sparkles aria-hidden="true" style={{ color: "var(--gd-teal)" }} />
                )}
                <div>
                  <strong>
                    {analyzingQuickUrl
                      ? "Analyzing repository..."
                      : `Analyze ${trimmedQuickQuery.replace(/^https?:\/\/github\.com\//i, "")}`}
                  </strong>
                  <small>Fetch RepoMentor guide, overview &amp; architecture info</small>
                </div>
                <ChevronRight aria-hidden="true" />
              </button>
            )}
            {quickFiltered.map((repo) => (
              <button
                key={repo.workspace_id}
                type="button"
                onClick={() => {
                  setModal(null);
                  openRepo(repo.workspace_id);
                }}
              >
                <FolderGit2 aria-hidden="true" />
                <div>
                  <strong>{repo.repository_name}</strong>
                  <small>
                    {repo.source_file_count || 0} files · {formatRelativeTime(repo.last_accessed_at)}
                  </small>
                </div>
                <ChevronRight aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setModal(null);
                openOverview();
              }}
            >
              <Activity aria-hidden="true" />
              <div>
                <strong>Accessed Repositories</strong>
                <small>Overview &amp; recent repository activity</small>
              </div>
              <ChevronRight aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setModal(null);
                openAskAi();
              }}
            >
              <Sparkles aria-hidden="true" />
              <div>
                <strong>Ask AI</strong>
                <small>Query repositories with LangChain FAISS + BM25</small>
              </div>
              <ChevronRight aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setModal(null);
                openBoard();
              }}
            >
              <BriefcaseBusiness aria-hidden="true" />
              <div>
                <strong>Repository Board</strong>
                <small>Browse pinned, analyzed, indexed, and recent lanes</small>
              </div>
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
        </Dialog>
      )}

      {modal === "notifications" && (
        <Dialog title="Pinned & Recent" close={() => setModal(null)}>
          <div className="gd-quick-list">
            {(pinnedEntries.length > 0 ? pinnedEntries : entries.slice(0, 5)).map((item) => (
              <button
                type="button"
                key={item.workspace_id}
                onClick={() => {
                  setModal(null);
                  openRepo(item.workspace_id);
                }}
              >
                {pinnedIds.includes(item.workspace_id) ? (
                  <Pin aria-hidden="true" />
                ) : (
                  <FolderGit2 aria-hidden="true" />
                )}
                <div>
                  <strong>{item.repository_name}</strong>
                  <small>
                    {item.source_file_count || 0} files · {formatRelativeTime(item.last_accessed_at)}
                  </small>
                </div>
                <ChevronRight aria-hidden="true" />
              </button>
            ))}
            {entries.length === 0 && (
              <p className="gd-empty">No recent repository activity yet.</p>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}

export default GlassyDashboard;
