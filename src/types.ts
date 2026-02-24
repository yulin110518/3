/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Point {
  x: number;
  y: number;
}

export interface Entity {
  x: number;
  y: number;
  width: number;
  height: number;
}

export enum EnemyType {
  BASIC = 'BASIC',
  FAST = 'FAST',
  HEAVY = 'HEAVY'
}

export enum PowerUpType {
  TRIPLE_SHOT = 'TRIPLE_SHOT',
  SHIELD = 'SHIELD'
}

export enum PlayerType {
  DEFAULT = 'DEFAULT',
  THOR = 'THOR',
  FLAME = 'FLAME',
  FROZEN = 'FROZEN'
}

export enum BulletType {
  NORMAL = 'NORMAL',
  THUNDER = 'THUNDER',
  FIREBALL = 'FIREBALL',
  ICE = 'ICE'
}

export enum GameMode {
  ENDLESS = 'ENDLESS',
  LEVELS = 'LEVELS',
  JOURNEY = 'JOURNEY'
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  unlocked: boolean;
  icon: string;
}

export const INITIAL_ACHIEVEMENTS: Achievement[] = [
  { id: 'first_blood', name: '第一滴血', description: '击毁第一架敌机', unlocked: false, icon: 'Target' },
  { id: 'survivor', name: '生存者', description: '在单场游戏中坚持超过60秒', unlocked: false, icon: 'Shield' },
  { id: 'ace', name: '王牌飞行员', description: '得分超过5000分', unlocked: false, icon: 'Trophy' },
  { id: 'power_user', name: '道具达人', description: '同时拥有两种道具效果', unlocked: false, icon: 'Zap' },
  { id: 'unstoppable', name: '势不可挡', description: '达到第5关', unlocked: false, icon: 'Flame' },
];
