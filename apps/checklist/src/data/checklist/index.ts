import type { ChecklistItem, ProfileType } from '../types';
import { parentItems } from './parent';
import { coupleItems } from './couple';
import { childItems } from './child';

export const allItems: ChecklistItem[] = [...parentItems, ...coupleItems, ...childItems];

export const itemById = (id: string) => allItems.find((i) => i.id === id);

export const itemsFor = (profile: ProfileType, stageIndex: number) =>
  allItems.filter((i) => i.profile === profile && i.stageIndex === stageIndex);
