import type { Member } from './types';

// All people are fictional
export const FAMILY_NAME = 'Minjun\'s family';

export const members: Member[] = [
  {
    id: 'me',
    chip: 'Me',
    name: 'Kim Minjun',
    relation: 'Me',
    ageLabel: 'Age 38',
    avatar: '🙂',
    profile: 'couple',
    currentStage: 1,
    stateKey: 'couple',
    stageHint: 'The stage changes when the family changes',
    connectLabel: 'Connect my information',
  },
  {
    id: 'spouse',
    chip: 'Spouse',
    name: 'Park Jiwoo',
    relation: 'Spouse',
    ageLabel: 'Age 36',
    avatar: '😊',
    profile: 'couple',
    currentStage: 1,
    stateKey: 'couple',
    stageHint: 'The stage changes when the family changes',
    connectLabel: 'Connect my spouse\'s information',
  },
  {
    id: 'parents',
    chip: 'Parents',
    name: 'Father, Mother',
    relation: 'Parents',
    ageLabel: 'Ages 70, 70',
    avatar: '👫',
    profile: 'parent',
    currentStage: 0,
    stateKey: 'parents',
    stageHint: 'The stage changes when their health changes',
    connectLabel: 'Connect my parents\' information',
  },
  {
    id: 'first',
    chip: 'First child',
    name: 'Kim Haram',
    relation: 'First child',
    ageLabel: '8 months',
    avatar: '👶',
    profile: 'child',
    currentStage: 0,
    stateKey: 'first',
    connectLabel: 'Connect my first child\'s information',
  },
];

export const memberById = (id: string) => members.find((m) => m.id === id);
