import type { ComponentType, LazyExoticComponent } from 'react';

export type ToolCategoryId =
  | 'json'
  | 'format'
  | 'common'
  | 'image'
  | 'network'
  | 'text'
  | 'crypto';

export interface ToolCategory {
  id: ToolCategoryId;
  label: string;
  description: string;
  iconName: string;
}

export type ToolStatus = 'ready' | 'coming_soon';

export interface ToolDefinition {
  id: string;
  name: string;
  shortName?: string;
  description: string;
  category: ToolCategoryId;
  path: string;
  keywords: string[];
  status: ToolStatus;
  badge?: string;
  isDefaultHome?: boolean;
  component?: LazyExoticComponent<ComponentType>;
}
