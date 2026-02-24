/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Trophy, 
  Shield, 
  Zap, 
  Target, 
  Flame, 
  Info, 
  Keyboard,
  ChevronRight,
  X,
  Heart,
  Volume2,
  VolumeX
} from 'lucide-react';
import { EnemyType, PowerUpType, Achievement, INITIAL_ACHIEVEMENTS, GameMode, PlayerType, BulletType } from './types.ts';

// --- Constants ---
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 900;
const PLAYER_SPEED = 7;
const BULLET_SPEED = 10;
const INITIAL_PLAYER_LIVES = 3;
const INVINCIBILITY_DURATION = 2000; // 2 seconds

// Asset Paths (For local development)
const ASSETS = {
  PLAYER: '/assets/player.png',
  ENEMY_BASIC: '/assets/enemy_basic.png',
  ENEMY_FAST: '/assets/enemy_fast.png',
  ENEMY_HEAVY: '/assets/enemy_heavy.png',
  POWERUP_SHIELD: '/assets/shield.png',
  POWERUP_TRIPLE: '/assets/triple.png',
};

// --- Sound Manager ---
class SoundManager {
  ctx: AudioContext | null = null;
  masterGain: GainNode | null = null;

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
  }

  playLaser() {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  playExplosion() {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(100, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(10, this.ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.3);
  }

  playPowerUp() {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  setMute(muted: boolean) {
    if (this.masterGain) {
      this.masterGain.gain.value = muted ? 0 : 1;
    }
  }
}

const sounds = new SoundManager();

// --- Star Class ---
class Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  opacity: number;

  constructor(w: number, h: number, isFar: boolean = false) {
    this.x = Math.random() * w;
    this.y = Math.random() * h;
    this.size = isFar ? Math.random() * 1 + 0.5 : Math.random() * 2 + 1;
    this.speed = isFar ? Math.random() * 0.5 + 0.2 : Math.random() * 2 + 1;
    this.opacity = Math.random() * 0.5 + 0.3;
  }

  update(h: number) {
    this.y += this.speed;
    if (this.y > h) {
      this.y = -10;
      this.x = Math.random() * CANVAS_WIDTH;
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;
    ctx.fillRect(this.x, this.y, this.size, this.size);
  }
}

// --- Game Classes ---

class Bullet {
  x: number;
  y: number;
  width: number = 4;
  height: number = 20;
  speed: number = BULLET_SPEED;
  angle: number;
  type: BulletType;
  time: number = 0;

  constructor(x: number, y: number, angle: number = -Math.PI / 2, type: BulletType = BulletType.NORMAL) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.type = type;
    
    if (type === BulletType.THUNDER) {
      this.width = 6;
      this.height = 30;
    } else if (type === BulletType.FIREBALL) {
      this.width = 12;
      this.height = 12;
    } else if (type === BulletType.ICE) {
      this.width = 8;
      this.height = 16;
    }
  }

  update() {
    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed;
    this.time += 0.2;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle + Math.PI / 2);
    
    switch (this.type) {
      case BulletType.THUNDER:
        // Thunder bolt effect
        ctx.beginPath();
        ctx.moveTo(0, -this.height / 2);
        for (let i = 0; i < 5; i++) {
          const segmentY = -this.height / 2 + (i + 1) * (this.height / 5);
          const segmentX = (Math.random() - 0.5) * 10;
          ctx.lineTo(segmentX, segmentY);
        }
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00e5ff';
        ctx.stroke();
        break;

      case BulletType.FIREBALL:
        // Fireball effect
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, this.width);
        gradient.addColorStop(0, '#fff');
        gradient.addColorStop(0.4, '#ffeb3b');
        gradient.addColorStop(1, '#ff4e00');
        ctx.beginPath();
        ctx.arc(0, 0, this.width, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ff4e00';
        ctx.fill();
        
        // Flame particles
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc((Math.random() - 0.5) * 10, -Math.random() * 15, 2, 0, Math.PI * 2);
          ctx.fillStyle = '#ff4e00';
          ctx.fill();
        }
        break;

      case BulletType.ICE:
        // Ice crystal effect
        ctx.beginPath();
        ctx.moveTo(0, -this.height / 2);
        ctx.lineTo(this.width / 2, 0);
        ctx.lineTo(0, this.height / 2);
        ctx.lineTo(-this.width / 2, 0);
        ctx.closePath();
        ctx.fillStyle = '#e1f5fe';
        ctx.strokeStyle = '#00b0ff';
        ctx.lineWidth = 1;
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00b0ff';
        ctx.fill();
        ctx.stroke();
        break;

      default:
        // Laser core
        ctx.beginPath();
        ctx.rect(-this.width / 2, -this.height / 2, this.width, this.height);
        ctx.fillStyle = '#fff';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00f2ff';
        ctx.fill();
        
        // Laser glow
        ctx.beginPath();
        ctx.rect(-this.width, -this.height / 2, this.width * 2, this.height);
        ctx.fillStyle = 'rgba(0, 242, 255, 0.5)';
        ctx.fill();
    }
    
    ctx.restore();
  }
}

class IcePile {
  x: number;
  y: number;
  width: number = 60;
  height: number = 60;
  life: number = 3000; // 3 seconds
  startTime: number;

  constructor(x: number, y: number) {
    this.x = x - this.width / 2;
    this.y = y - this.height / 2;
    this.startTime = Date.now();
  }

  isExpired() {
    return Date.now() - this.startTime > this.life;
  }

  draw(ctx: CanvasRenderingContext2D) {
    const elapsed = Date.now() - this.startTime;
    const alpha = Math.max(0, 1 - (elapsed / this.life));
    
    ctx.save();
    ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
    
    // Ice pile base
    ctx.beginPath();
    ctx.moveTo(-this.width / 2, this.height / 2);
    ctx.lineTo(0, -this.height / 2);
    ctx.lineTo(this.width / 2, this.height / 2);
    ctx.closePath();
    ctx.fillStyle = `rgba(179, 229, 252, ${alpha * 0.8})`;
    ctx.strokeStyle = `rgba(1, 87, 155, ${alpha})`;
    ctx.lineWidth = 2;
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#00b0ff';
    ctx.fill();
    ctx.stroke();
    
    // Shards
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20);
      ctx.lineTo((Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40);
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.stroke();
    }
    
    ctx.restore();
  }
}

class DragonMissile {
  x: number;
  y: number;
  width: number = 20;
  height: number = 40;
  speed: number = 4;
  angle: number;
  time: number = 0;

  constructor(x: number, y: number, angle: number = Math.PI / 2) {
    this.x = x;
    this.y = y;
    this.angle = angle;
  }

  update() {
    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed;
    this.time += 0.1;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle - Math.PI / 2);

    // Fire Trail (Background)
    for (let i = 0; i < 5; i++) {
      const px = (Math.random() - 0.5) * 15;
      const py = -Math.random() * 40;
      ctx.beginPath();
      ctx.arc(px, py, 3 + Math.random() * 5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, ${Math.floor(Math.random() * 150)}, 0, 0.6)`;
      ctx.fill();
    }

    // Dragon Body (Wavy segments)
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#ff4e00';
    
    for (let i = 0; i < 40; i += 8) {
      const offset = Math.sin(this.time + i * 0.4) * 8;
      const size = 10 - (i / 40) * 8;
      
      ctx.beginPath();
      ctx.arc(offset, -i, size, 0, Math.PI * 2);
      ctx.fillStyle = i < 10 ? '#ff8c00' : '#ff4e00';
      ctx.fill();
      
      // Scales/Spikes
      if (i > 10) {
        ctx.beginPath();
        ctx.moveTo(offset - size, -i);
        ctx.lineTo(offset - size - 5, -i + 5);
        ctx.lineTo(offset - size, -i + 10);
        ctx.fillStyle = '#b71c1c';
        ctx.fill();
      }
    }

    // Dragon Head (More detailed)
    ctx.save();
    ctx.translate(Math.sin(this.time) * 5, 0);
    
    // Snout
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, -5);
    ctx.closePath();
    ctx.fillStyle = '#ff8c00';
    ctx.fill();
    ctx.strokeStyle = '#b71c1c';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Horns
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-12, -10);
    ctx.moveTo(6, -2);
    ctx.lineTo(12, -10);
    ctx.strokeStyle = '#ffeb3b';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Eyes (Glowing)
    ctx.beginPath();
    ctx.arc(-4, 4, 3, 0, Math.PI * 2);
    ctx.arc(4, 4, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#fff';
    ctx.fill();
    
    ctx.restore();

    ctx.restore();
  }
}

class Explosion {
  x: number;
  y: number;
  radius: number = 0;
  maxRadius: number = 80;
  life: number = 1.0;
  color: string = '#00f2ff';

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  update() {
    this.radius += 4;
    this.life -= 0.04;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = this.life;
    ctx.shadowBlur = 20;
    ctx.shadowColor = this.color;
    ctx.stroke();
    
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * 0.7, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.globalAlpha = this.life * 0.4;
    ctx.fill();
    ctx.restore();
  }
}

class Enemy {
  x: number;
  y: number;
  width: number;
  height: number;
  type: EnemyType;
  speed: number;
  hp: number;
  color: string;

  constructor(canvasWidth: number, type: EnemyType, level: number, isJourney: boolean = false) {
    this.type = type;
    switch (type) {
      case EnemyType.FAST:
        this.width = 30;
        this.height = 30;
        this.speed = 4 + level * 0.5;
        this.hp = 1;
        this.color = isJourney ? '#b2ff59' : '#ffd740'; // Green glow in Journey
        break;
      case EnemyType.HEAVY:
        this.width = 60;
        this.height = 50;
        this.speed = 1.5 + level * 0.2;
        this.hp = 3 + Math.floor(level / 2);
        this.color = isJourney ? '#7c4dff' : '#ff6d00'; // Purple glow in Journey
        break;
      default: // BASIC
        this.width = 40;
        this.height = 40;
        this.speed = 2.5 + level * 0.3;
        this.hp = 1;
        this.color = isJourney ? '#00e5ff' : '#ff5252'; // Cyan glow in Journey
        break;
    }
    this.x = Math.random() * (canvasWidth - this.width);
    this.y = -this.height;
  }

  update() {
    this.y += this.speed;
  }

  draw(ctx: CanvasRenderingContext2D, images?: Record<string, HTMLImageElement | null>) {
    ctx.save();
    ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
    
    const w = this.width;
    const h = this.height;

    // Try to draw image if provided
    const img = images ? images[this.type] : null;
    if (img && img.complete && img.naturalWidth !== 0) {
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else {
      // Fallback to vector drawing (Existing cool design)
      // Main Hull (Dark Metallic)
      ctx.beginPath();
      ctx.moveTo(0, h / 2); 
      ctx.lineTo(-w / 2, -h / 4);
      ctx.lineTo(-w / 3, -h / 2);
      ctx.lineTo(w / 3, -h / 2);
      ctx.lineTo(w / 2, -h / 4);
      ctx.closePath();
      ctx.fillStyle = '#1a237e';
      ctx.fill();
      ctx.strokeStyle = '#3949ab';
      ctx.lineWidth = 1;
      ctx.stroke();

      // ... (rest of the vector drawing logic)
      const drawEngine = (ex: number, ey: number, size: number) => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.beginPath();
        ctx.roundRect(-size/2, -size/2, size, size, 2);
        ctx.fillStyle = '#0d47a1';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -size/2, size/3, 0, Math.PI * 2);
        ctx.fillStyle = '#ff6f00';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff6f00';
        ctx.fill();
        ctx.restore();
      };

      if (this.type === EnemyType.HEAVY) {
        drawEngine(-w/2.5, -h/3, w/4);
        drawEngine(w/2.5, -h/3, w/4);
        drawEngine(0, -h/2.5, w/3);
      } else {
        drawEngine(-w/3, -h/3, w/4);
        drawEngine(w/3, -h/3, w/4);
      }

      ctx.beginPath();
      ctx.moveTo(-w/4, 0);
      ctx.lineTo(0, h/3);
      ctx.lineTo(w/4, 0);
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 2;
      ctx.shadowBlur = 5;
      ctx.shadowColor = this.color;
      ctx.stroke();
    }

    ctx.restore();
  }
}

class PowerUp {
  x: number;
  y: number;
  width: number = 30;
  height: number = 30;
  type: PowerUpType;
  speed: number = 2;

  constructor(canvasWidth: number) {
    this.x = Math.random() * (canvasWidth - this.width);
    this.y = -this.height;
    this.type = Math.random() > 0.5 ? PowerUpType.TRIPLE_SHOT : PowerUpType.SHIELD;
  }

  update() {
    this.y += this.speed;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
    
    // Rotate effect
    const time = Date.now() / 500;
    ctx.rotate(time);
    
    ctx.beginPath();
    ctx.rect(-this.width / 2, -this.height / 2, this.width, this.height);
    ctx.strokeStyle = this.type === PowerUpType.SHIELD ? '#00e5ff' : '#ffea00';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    ctx.fillStyle = this.type === PowerUpType.SHIELD ? 'rgba(0, 229, 255, 0.2)' : 'rgba(255, 234, 0, 0.2)';
    ctx.fill();
    
    // Icon placeholder
    ctx.fillStyle = 'white';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.type === PowerUpType.SHIELD ? 'S' : 'T', 0, 0);
    
    ctx.restore();
  }
}

class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;

  constructor(x: number, y: number, color: string) {
    this.x = x;
    this.y = y;
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 4 + 1;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = 1.0;
    this.color = color;
    this.size = Math.random() * 3 + 1;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 0.02;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// --- Main Component ---

const IntroCinematic = ({ onComplete }: { onComplete: () => void }) => {
  return (
    <motion.div 
      className="absolute inset-0 z-[100] bg-black flex items-center justify-center overflow-hidden"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1 }}
    >
      <div className="relative w-full h-full flex items-center justify-center">
        {/* Ship 1 (Human) */}
        <motion.div
          className="absolute"
          initial={{ x: -500, opacity: 1 }}
          animate={{ x: -20 }}
          transition={{ duration: 2.5, ease: "circIn" }}
        >
          <div className="w-32 h-8 bg-gradient-to-r from-cyan-600 to-cyan-400 rounded-full shadow-[0_0_40px_rgba(6,182,212,0.8)] flex items-center justify-end pr-4">
            <div className="w-4 h-4 bg-white rounded-full animate-pulse" />
          </div>
        </motion.div>

        {/* Ship 2 (Trisolaran) */}
        <motion.div
          className="absolute"
          initial={{ x: 500, opacity: 1 }}
          animate={{ x: 20 }}
          transition={{ duration: 2.5, ease: "circIn" }}
        >
          <div className="w-32 h-8 bg-gradient-to-l from-red-600 to-red-400 rounded-full shadow-[0_0_40px_rgba(239,68,68,0.8)] flex items-center justify-start pl-4">
            <div className="w-4 h-4 bg-white rounded-full animate-pulse" />
          </div>
        </motion.div>

        {/* Collision Flash */}
        <motion.div
          className="absolute w-4 h-4 bg-white rounded-full z-10"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ 
            scale: [0, 200], 
            opacity: [0, 1, 1, 0] 
          }}
          transition={{ 
            delay: 2.4, 
            duration: 1.2, 
            times: [0, 0.1, 0.5, 1],
            ease: "easeOut" 
          }}
          onAnimationComplete={onComplete}
        />

        {/* Screen Shake Effect */}
        <motion.div
          className="absolute inset-0 pointer-events-none"
          animate={{ 
            x: [0, -10, 10, -10, 10, 0],
            y: [0, 10, -10, 10, -10, 0]
          }}
          transition={{ delay: 2.4, duration: 0.5 }}
        />
      </div>
    </motion.div>
  );
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Game State
  const [gameState, setGameState] = useState<'INTRO' | 'START' | 'PLAYING' | 'PAUSED' | 'GAMEOVER' | 'WIN'>('INTRO');
  const [gameMode, setGameMode] = useState<GameMode>(GameMode.LEVELS);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(INITIAL_PLAYER_LIVES);
  const [isMuted, setIsMuted] = useState(false);
  const [achievements, setAchievements] = useState<Achievement[]>(INITIAL_ACHIEVEMENTS);
  const [showAchievement, setShowAchievement] = useState<Achievement | null>(null);
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const [showGameInfo, setShowGameInfo] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [coins, setCoins] = useState(0);
  const [playerType, setPlayerType] = useState<PlayerType>(PlayerType.DEFAULT);
  const [purchasedItems, setPurchasedItems] = useState<string[]>([]);

  // Refs for game loop (to avoid closure issues)
  const gameData = useRef({
    player: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 80, width: 70, height: 50, invincibility: 0 },
    bullets: [] as Bullet[],
    enemyBullets: [] as DragonMissile[],
    enemies: [] as Enemy[],
    powerUps: [] as PowerUp[],
    particles: [] as Particle[],
    explosions: [] as Explosion[],
    keys: {} as Record<string, boolean>,
    lastShot: 0,
    startTime: 0,
    activePowerUps: {
      tripleShot: 0,
      shield: 0
    },
    gameMode: GameMode.LEVELS,
    alliedShip: null as { x: number, y: number, width: number, height: number } | null,
    levelEnemiesKilled: 0,
    levelTarget: 20,
    enemySpawnTimer: 0,
    powerUpSpawnTimer: 0,
    score: 0,
    level: 1,
    lives: INITIAL_PLAYER_LIVES,
    escapedEnemies: 0,
    canvasSize: { width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
    stars: [] as Star[],
    icePiles: [] as IcePile[],
    playerType: PlayerType.DEFAULT,
    coins: 0
  });

  const musicRef = useRef<HTMLAudioElement | null>(null);
  const playerImageRef = useRef<HTMLImageElement | null>(null);
  const enemyImagesRef = useRef<Record<string, HTMLImageElement | null>>({});

  // Load Images
  useEffect(() => {
    const loadImage = (src: string) => {
      const img = new Image();
      img.src = src;
      return img;
    };

    playerImageRef.current = loadImage(ASSETS.PLAYER);
    enemyImagesRef.current = {
      [EnemyType.BASIC]: loadImage(ASSETS.ENEMY_BASIC),
      [EnemyType.FAST]: loadImage(ASSETS.ENEMY_FAST),
      [EnemyType.HEAVY]: loadImage(ASSETS.ENEMY_HEAVY),
    };
  }, []);

  // Initialize Stars
  useEffect(() => {
    const stars: Star[] = [];
    for (let i = 0; i < 100; i++) stars.push(new Star(CANVAS_WIDTH, CANVAS_HEIGHT, true));
    for (let i = 0; i < 50; i++) stars.push(new Star(CANVAS_WIDTH, CANVAS_HEIGHT, false));
    gameData.current.stars = stars;
  }, []);

  // Initialize Music
  useEffect(() => {
    const audio = new Audio('https://cdn.pixabay.com/download/audio/2022/03/10/audio_c8c8a7315b.mp3?filename=space-ambience-5622.mp3');
    audio.loop = true;
    audio.volume = 0.4;
    musicRef.current = audio;
    
    return () => {
      audio.pause();
      audio.src = '';
    };
  }, []);

  useEffect(() => {
    if (musicRef.current) {
      if (gameState === 'PLAYING' && !isMuted) {
        musicRef.current.play().catch(() => {});
      } else if (gameState === 'PAUSED' || gameState === 'GAMEOVER' || isMuted) {
        musicRef.current.pause();
      }
    }
    sounds.setMute(isMuted);
  }, [gameState, isMuted]);

  // --- Helper Functions ---

  const unlockAchievement = useCallback((id: string) => {
    setAchievements(prev => {
      const achievement = prev.find(a => a.id === id);
      if (achievement && !achievement.unlocked) {
        const updated = prev.map(a => a.id === id ? { ...a, unlocked: true } : a);
        setShowAchievement(achievement);
        setTimeout(() => setShowAchievement(null), 3000);
        return updated;
      }
      return prev;
    });
  }, []);

  const resetGame = (mode: GameMode) => {
    setGameMode(mode);
    gameData.current = {
      ...gameData.current,
      player: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 80, width: 70, height: 50, invincibility: 0 },
      bullets: [],
      enemyBullets: [],
      enemies: [],
      powerUps: [],
      particles: [],
      explosions: [],
      lastShot: 0,
      startTime: Date.now(),
      activePowerUps: { tripleShot: 0, shield: 0 },
      gameMode: mode,
      alliedShip: mode === GameMode.JOURNEY ? { x: CANVAS_WIDTH / 2 - 100, y: CANVAS_HEIGHT - 80, width: 60, height: 40 } : null,
      levelEnemiesKilled: 0,
      levelTarget: 20,
      enemySpawnTimer: 0,
      powerUpSpawnTimer: 0,
      score: 0,
      level: 1,
      lives: INITIAL_PLAYER_LIVES,
      escapedEnemies: 0,
      icePiles: [],
      playerType: playerType,
      coins: coins
    };
    setScore(0);
    setLevel(1);
    setLives(INITIAL_PLAYER_LIVES);
    setGameState('PLAYING');
  };

  // --- Game Loop ---

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const update = () => {
      if (gameState !== 'PLAYING') return;

      const data = gameData.current;
      const now = Date.now();

      // 1. Handle Input
      if (data.keys['ArrowLeft'] || data.keys['a']) data.player.x -= PLAYER_SPEED;
      if (data.keys['ArrowRight'] || data.keys['d']) data.player.x += PLAYER_SPEED;
      if (data.keys['ArrowUp'] || data.keys['w']) data.player.y -= PLAYER_SPEED;
      if (data.keys['ArrowDown'] || data.keys['s']) data.player.y += PLAYER_SPEED;

      // Boundaries
      data.player.x = Math.max(0, Math.min(data.canvasSize.width - data.player.width, data.player.x));
      data.player.y = Math.max(0, Math.min(data.canvasSize.height - data.player.height, data.player.y));

      // Allied Ship Logic (Journey Mode)
      if (data.gameMode === GameMode.JOURNEY && data.alliedShip) {
        // Allied ship follows player with some lag
        const targetX = data.player.x - 80;
        const targetY = data.player.y + 20;
        data.alliedShip.x += (targetX - data.alliedShip.x) * 0.1;
        data.alliedShip.y += (targetY - data.alliedShip.y) * 0.1;

        // Allied ship shoots automatically
        if (now % 1000 < 20) { // Shoot every ~1 second
          data.bullets.push(new Bullet(data.alliedShip.x + data.alliedShip.width / 2, data.alliedShip.y));
          sounds.playLaser();
        }
      }

      // Shooting
      if (data.keys[' '] && now - data.lastShot > 200) {
        const centerX = data.player.x + data.player.width / 2;
        const centerY = data.player.y;
        
        let bType = BulletType.NORMAL;
        if (data.playerType === PlayerType.THOR) bType = BulletType.THUNDER;
        else if (data.playerType === PlayerType.FLAME) bType = BulletType.FIREBALL;
        else if (data.playerType === PlayerType.FROZEN) bType = BulletType.ICE;

        if (data.activePowerUps.tripleShot > now) {
          data.bullets.push(new Bullet(centerX, centerY, -Math.PI / 2, bType));
          data.bullets.push(new Bullet(centerX, centerY, -Math.PI / 2 - 0.2, bType));
          data.bullets.push(new Bullet(centerX, centerY, -Math.PI / 2 + 0.2, bType));
        } else {
          data.bullets.push(new Bullet(centerX, centerY, -Math.PI / 2, bType));
        }
        data.lastShot = now;
        sounds.playLaser();
      }

      // 2. Spawning
      data.enemySpawnTimer++;
      const spawnRate = Math.max(20, 60 - data.level * 5);
      if (data.enemySpawnTimer > spawnRate) {
        const types = [EnemyType.BASIC, EnemyType.BASIC, EnemyType.BASIC, EnemyType.FAST, EnemyType.HEAVY];
        const type = types[Math.floor(Math.random() * types.length)];
        data.enemies.push(new Enemy(data.canvasSize.width, type, data.level, data.gameMode === GameMode.JOURNEY));
        data.enemySpawnTimer = 0;
      }

      data.powerUpSpawnTimer++;
      if (data.powerUpSpawnTimer > 600) { // Every ~10 seconds
        data.powerUps.push(new PowerUp(data.canvasSize.width));
        data.powerUpSpawnTimer = 0;
      }

      // 3. Update Entities
      data.bullets.forEach((b, i) => {
        b.update();
        if (b.y < -10 || b.x < -10 || b.x > data.canvasSize.width + 10) data.bullets.splice(i, 1);
      });

      data.enemies.forEach((e, i) => {
        e.update();
        
        // Enemy firing logic
        if (now % 2000 < 20 && e.y > 0 && e.y < data.canvasSize.height / 2) {
          data.enemyBullets.push(new DragonMissile(e.x + e.width / 2, e.y + e.height));
        }

        if (e.y > data.canvasSize.height) {
          data.enemies.splice(i, 1);
          data.score = Math.max(0, data.score - 50);
          setScore(data.score);
          setShowWarning(true);
          setTimeout(() => setShowWarning(false), 1000);
        }
      });

      data.powerUps.forEach((p, i) => {
        p.update();
        if (p.y > data.canvasSize.height) data.powerUps.splice(i, 1);
      });

      data.enemyBullets.forEach((eb, i) => {
        eb.update();
        if (eb.y > data.canvasSize.height + 50) data.enemyBullets.splice(i, 1);
      });

      data.particles.forEach((p, i) => {
        p.update();
        if (p.life <= 0) data.particles.splice(i, 1);
      });

      data.explosions.forEach((ex, i) => {
        ex.update();
        if (ex.life <= 0) data.explosions.splice(i, 1);
      });

      data.icePiles.forEach((ip, i) => {
        if (ip.isExpired()) data.icePiles.splice(i, 1);
      });

      // 4. Collision Detection
      
      // Bullets vs Enemies (Laser Impact + AOE)
      for (let bi = data.bullets.length - 1; bi >= 0; bi--) {
        const b = data.bullets[bi];
        let hit = false;
        
        for (let ei = data.enemies.length - 1; ei >= 0; ei--) {
          const e = data.enemies[ei];
          if (
            b.x > e.x && b.x < e.x + e.width &&
            b.y > e.y && b.y < e.y + e.height
          ) {
            hit = true;
            // Create AOE Explosion
            const explosion = new Explosion(b.x, b.y);
            
            if (b.type === BulletType.ICE) {
              data.icePiles.push(new IcePile(b.x, b.y));
            }
            
            data.explosions.push(explosion);
            data.bullets.splice(bi, 1);
            
            // Apply AOE Damage to all enemies in range
            for (let targetEi = data.enemies.length - 1; targetEi >= 0; targetEi--) {
              const targetE = data.enemies[targetEi];
              const dx = (targetE.x + targetE.width / 2) - b.x;
              const dy = (targetE.y + targetE.height / 2) - b.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              
              if (dist < explosion.maxRadius) {
                targetE.hp--;
                if (targetE.hp <= 0) {
                  // Handle enemy death
                  for (let j = 0; j < 15; j++) {
                    data.particles.push(new Particle(targetE.x + targetE.width / 2, targetE.y + targetE.height / 2, targetE.color));
                  }
                  const points = targetE.type === EnemyType.HEAVY ? 300 : (targetE.type === EnemyType.FAST ? 200 : 100);
                  data.score += points;
                  data.coins += Math.floor(points / 10);
                  setScore(data.score);
                  setCoins(data.coins);
                  data.levelEnemiesKilled++;
                  data.enemies.splice(targetEi, 1);
                  sounds.playExplosion();
                  unlockAchievement('first_blood');
                }
              }
            }
            break; // Bullet is gone
          }
        }
      }

      // Player vs Enemies
      if (now > data.player.invincibility) {
        // Player vs Enemy Bullets (Dragon Missiles)
        data.enemyBullets.forEach((eb, i) => {
          if (
            eb.x > data.player.x && eb.x < data.player.x + data.player.width &&
            eb.y > data.player.y && eb.y < data.player.y + data.player.height
          ) {
            if (data.activePowerUps.shield > now) {
              data.activePowerUps.shield = 0;
              for (let j = 0; j < 20; j++) {
                data.particles.push(new Particle(data.player.x + data.player.width / 2, data.player.y + data.player.height / 2, '#00e5ff'));
              }
            } else {
              data.lives--;
              setLives(data.lives);
              data.player.invincibility = now + INVINCIBILITY_DURATION;
              for (let j = 0; j < 20; j++) {
                data.particles.push(new Particle(data.player.x + data.player.width / 2, data.player.y + data.player.height / 2, '#ff4e00'));
              }
              if (data.lives <= 0) setGameState('GAMEOVER');
            }
            data.enemyBullets.splice(i, 1);
          }
        });

        data.enemies.forEach((e, ei) => {
          // Check collision with ice piles
          data.icePiles.forEach(ip => {
            if (
              e.x < ip.x + ip.width &&
              e.x + e.width > ip.x &&
              e.y < ip.y + ip.height &&
              e.y + e.height > ip.y
            ) {
              e.hp -= 0.05; // Continuous damage from ice
            }
          });

          const px = data.player.x + 10;
          const py = data.player.y + 10;
          const pw = data.player.width - 20;
          const ph = data.player.height - 20;

          if (
            px < e.x + e.width &&
            px + pw > e.x &&
            py < e.y + e.height &&
            py + ph > e.y
          ) {
            if (data.activePowerUps.shield > now) {
              // Shield absorbed hit
              data.activePowerUps.shield = 0;
              for (let j = 0; j < 20; j++) {
                data.particles.push(new Particle(data.player.x + data.player.width / 2, data.player.y + data.player.height / 2, '#00e5ff'));
              }
            } else {
              // Hit
              data.lives--;
              setLives(data.lives);
              data.player.invincibility = now + INVINCIBILITY_DURATION;
              
              for (let j = 0; j < 20; j++) {
                data.particles.push(new Particle(data.player.x + data.player.width / 2, data.player.y + data.player.height / 2, '#ff0000'));
              }

              if (data.lives <= 0) {
                setGameState('GAMEOVER');
              }
            }
            data.enemies.splice(ei, 1);
          }
        });
      }

      // Player vs PowerUps
      data.powerUps.forEach((p, i) => {
        if (
          data.player.x < p.x + p.width &&
          data.player.x + data.player.width > p.x &&
          data.player.y < p.y + p.height &&
          data.player.y + data.player.height > p.y
        ) {
          if (p.type === PowerUpType.TRIPLE_SHOT) {
            data.activePowerUps.tripleShot = now + 10000;
          } else {
            data.activePowerUps.shield = now + 15000;
          }
          data.powerUps.splice(i, 1);
          sounds.playPowerUp();
          
          // Achievement: Power User
          if (data.activePowerUps.tripleShot > now && data.activePowerUps.shield > now) {
            unlockAchievement('power_user');
          }
        }
      });

      // 5. Level Progression
      if (data.gameMode === GameMode.LEVELS) {
        if (data.levelEnemiesKilled >= data.levelTarget) {
          if (data.level >= 6) {
            setGameState('WIN');
          } else {
            data.level++;
            setLevel(data.level);
            setShowLevelUp(true);
            data.enemies = [];
            data.levelEnemiesKilled = 0;
            data.levelTarget = 20 + data.level * 10;
            setTimeout(() => setShowLevelUp(false), 2000);
          }
        }
      } else {
        // Endless or Journey: Progress by score
        const nextLevelScore = data.level * 2000;
        if (data.score >= nextLevelScore) {
          data.level++;
          setLevel(data.level);
          setShowLevelUp(true);
          data.enemies = []; // Clear screen
          setTimeout(() => setShowLevelUp(false), 2000);
          
          if (data.level === 5) unlockAchievement('unstoppable');
        }
      }

      // 6. Achievement Checks
      if (data.score >= 5000) unlockAchievement('ace');
      if (now - data.startTime > 60000) unlockAchievement('survivor');
    };

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const data = gameData.current;
      const now = Date.now();

      // Background Stars (Parallax)
      data.stars.forEach(s => {
        s.update(canvas.height);
        s.draw(ctx);
      });

      data.explosions.forEach(ex => ex.draw(ctx));
      data.icePiles.forEach(ip => ip.draw(ctx));

      // Draw Entities
      data.particles.forEach(p => p.draw(ctx));
      data.bullets.forEach(b => b.draw(ctx));
      data.enemyBullets.forEach(eb => eb.draw(ctx));
      data.enemies.forEach(e => e.draw(ctx, enemyImagesRef.current));
      data.powerUps.forEach(p => p.draw(ctx));

      // Draw Player
      const isInvincible = now < data.player.invincibility;
      const flash = isInvincible && Math.floor(now / 100) % 2 === 0;

      if (!flash) {
        ctx.save();
        ctx.translate(data.player.x + data.player.width / 2, data.player.y + data.player.height / 2);
        
        // Shield Effect
        if (data.activePowerUps.shield > now) {
          ctx.beginPath();
          ctx.arc(0, 0, data.player.width * 0.8, 0, Math.PI * 2);
          ctx.strokeStyle = '#00e5ff';
          ctx.lineWidth = 2;
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#00e5ff';
          ctx.stroke();
          ctx.fillStyle = 'rgba(0, 229, 255, 0.1)';
          ctx.fill();
        }

        const w = data.player.width;
        const h = data.player.height;

        // Try to draw Player Image
        const pImg = playerImageRef.current;
        if (pImg && pImg.complete && pImg.naturalWidth !== 0) {
          ctx.drawImage(pImg, -w / 2, -h / 2, w, h);
        } else {
          // Fallback to vector drawing (Existing cool design)
          // Main Wings (Swept back)
          ctx.beginPath();
          ctx.moveTo(0, -h/4); 
          ctx.lineTo(-w/2, h/2); 
          ctx.lineTo(-w/4, h/4); 
          ctx.lineTo(w/4, h/4); 
          ctx.lineTo(w/2, h/2); 
          ctx.closePath();
          ctx.fillStyle = '#455a64'; 
          ctx.fill();
          ctx.strokeStyle = '#90a4ae';
          ctx.lineWidth = 1;
          ctx.stroke();

          // ... (rest of the vector drawing logic)
          const podWidth = w / 5;
          const podHeight = h / 2;
          const drawPod = (px: number, py: number) => {
            ctx.save();
            ctx.translate(px, py);
            ctx.beginPath();
            ctx.roundRect(-podWidth/2, -podHeight/2, podWidth, podHeight, 4);
            ctx.fillStyle = '#263238';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(0, podHeight/2, podWidth/3, 0, Math.PI * 2);
            ctx.fillStyle = '#00e5ff';
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#00e5ff';
            ctx.fill();
            ctx.restore();
          };
          drawPod(-w/3, h/4);
          drawPod(w/3, h/4);
          drawPod(0, h/6);

          ctx.beginPath();
          ctx.moveTo(0, -h/2);
          ctx.lineTo(-w/8, -h/4);
          ctx.lineTo(-w/8, h/4);
          ctx.lineTo(w/8, h/4);
          ctx.lineTo(w/8, -h/4);
          ctx.closePath();
          ctx.fillStyle = '#37474f';
          ctx.fill();
        }

        // Thruster particles (Always show for effect)
        const thrusterHeight = 5 + Math.random() * 10;
        const drawThruster = (tx: number, ty: number) => {
          ctx.beginPath();
          ctx.moveTo(tx - 4, ty);
          ctx.lineTo(tx, ty + thrusterHeight);
          ctx.lineTo(tx + 4, ty);
          ctx.fillStyle = 'rgba(0, 229, 255, 0.6)';
          ctx.fill();
        };
        drawThruster(-w/3, h/2);
        drawThruster(w/3, h/2);
        drawThruster(0, h/2 - 5);

        ctx.restore();
      }

      // Draw Allied Ship (Journey Mode)
      if (data.gameMode === GameMode.JOURNEY && data.alliedShip) {
        ctx.save();
        ctx.translate(data.alliedShip.x + data.alliedShip.width / 2, data.alliedShip.y + data.alliedShip.height / 2);
        
        const aw = data.alliedShip.width;
        const ah = data.alliedShip.height;

        // Simple allied ship design
        ctx.beginPath();
        ctx.moveTo(0, -ah/2);
        ctx.lineTo(-aw/2, ah/2);
        ctx.lineTo(aw/2, ah/2);
        ctx.closePath();
        ctx.fillStyle = '#7e57c2'; // Purple metallic
        ctx.fill();
        ctx.strokeStyle = '#b39ddb';
        ctx.stroke();

        // Engine glow
        ctx.beginPath();
        ctx.arc(0, ah/2, aw/4, 0, Math.PI * 2);
        ctx.fillStyle = '#ffeb3b';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ffeb3b';
        ctx.fill();

        ctx.restore();
      }
    };

    const loop = () => {
      update();
      draw();
      animationFrameId = requestAnimationFrame(loop);
    };

    loop();

    return () => cancelAnimationFrame(animationFrameId);
  }, [gameState, unlockAchievement]);

  // --- Event Listeners ---

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      gameData.current.keys[e.key] = true;
      if (e.key === 'p' || e.key === 'P') {
        setGameState(prev => prev === 'PLAYING' ? 'PAUSED' : (prev === 'PAUSED' ? 'PLAYING' : prev));
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      gameData.current.keys[e.key] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // --- Touch Controls ---
  const handleTouchMove = (e: React.TouchEvent) => {
    if (gameState !== 'PLAYING') return;
    const touch = e.touches[0];
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      const x = (touch.clientX - rect.left) * (CANVAS_WIDTH / rect.width);
      const y = (touch.clientY - rect.top) * (CANVAS_HEIGHT / rect.height);
      gameData.current.player.x = x - gameData.current.player.width / 2;
      gameData.current.player.y = y - gameData.current.player.height / 2;
    }
  };

  const handleTouchStart = () => {
    if (gameState === 'PLAYING') {
      gameData.current.keys[' '] = true;
    }
  };

  const handleTouchEnd = () => {
    gameData.current.keys[' '] = false;
  };

  // --- Render Helpers ---

  const AchievementIcon = ({ name }: { name: string }) => {
    switch (name) {
      case 'Target': return <Target className="w-6 h-6" />;
      case 'Shield': return <Shield className="w-6 h-6" />;
      case 'Trophy': return <Trophy className="w-6 h-6" />;
      case 'Zap': return <Zap className="w-6 h-6" />;
      case 'Flame': return <Flame className="w-6 h-6" />;
      default: return <Trophy className="w-6 h-6" />;
    }
  };

  return (
    <div className="relative w-full h-screen bg-black flex flex-col items-center justify-center overflow-hidden font-sans select-none" ref={containerRef}>
      
      {/* Background Starfield (Static Layer) */}
      <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-black to-black"></div>
      </div>

      {/* Main Game Container */}
      <div className="relative z-10 flex flex-col lg:flex-row gap-8 items-start max-w-7xl w-full px-4">
        
        {/* Left Sidebar (Desktop) */}
        <div className="hidden lg:flex flex-col gap-6 w-64">
          <div className="glass p-6 rounded-2xl">
            <h3 className="font-display text-lg font-bold mb-4 flex items-center gap-2 text-cyan-400">
              <Keyboard className="w-5 h-5" /> 操作指南
            </h3>
            <ul className="space-y-3 text-sm text-gray-300">
              <li className="flex justify-between"><span>移动</span> <span className="text-white font-mono">WASD / 方向键</span></li>
              <li className="flex justify-between"><span>射击</span> <span className="text-white font-mono">空格键</span></li>
              <li className="flex justify-between"><span>暂停</span> <span className="text-white font-mono">P 键</span></li>
            </ul>
          </div>

          <div className="glass p-6 rounded-2xl">
            <h3 className="font-display text-lg font-bold mb-4 flex items-center gap-2 text-yellow-400">
              <Zap className="w-5 h-5" /> 道具说明
            </h3>
            <div className="space-y-4">
              <div className="flex gap-3 items-start">
                <div className="w-8 h-8 rounded bg-yellow-400/20 flex items-center justify-center text-yellow-400 shrink-0">T</div>
                <div>
                  <p className="text-sm font-bold">三向子弹</p>
                  <p className="text-xs text-gray-400">火力全开，持续10秒</p>
                </div>
              </div>
              <div className="flex gap-3 items-start">
                <div className="w-8 h-8 rounded bg-cyan-400/20 flex items-center justify-center text-cyan-400 shrink-0">S</div>
                <div>
                  <p className="text-sm font-bold">能量护盾</p>
                  <p className="text-xs text-gray-400">抵挡一次伤害，持续15秒</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Game Canvas Area */}
        <div className="relative flex-1 flex flex-col items-center">
          
          {/* HUD */}
          <div className="w-full max-w-[800px] flex justify-between items-center mb-4 px-2">
            <div className="flex items-center gap-4">
              <div className="flex flex-col">
                <span className="text-xs uppercase tracking-widest text-gray-500 font-display">Score</span>
                <span className="text-2xl font-display font-black text-white tabular-nums">{score.toLocaleString()}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs uppercase tracking-widest text-gray-500 font-display">Coins</span>
                <span className="text-2xl font-display font-black text-yellow-400 tabular-nums">{coins.toLocaleString()}</span>
              </div>
              <button 
                onClick={() => setIsMuted(!isMuted)}
                className="glass p-2 rounded-lg text-gray-400 hover:text-white transition-colors"
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            </div>
            
            <div className="flex items-center gap-6">
              <div className="flex flex-col items-center">
                <span className="text-xs uppercase tracking-widest text-gray-500 font-display">Level</span>
                <span className="text-2xl font-display font-black text-cyan-400">{level}</span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xs uppercase tracking-widest text-gray-500 font-display">Lives</span>
                <div className="flex gap-1 mt-1">
                  {[...Array(INITIAL_PLAYER_LIVES)].map((_, i) => (
                    <Heart 
                      key={i} 
                      className={`w-5 h-5 ${i < lives ? 'fill-red-500 text-red-500' : 'text-gray-700'}`} 
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Canvas */}
          <div className="relative glass-dark rounded-2xl overflow-hidden shadow-2xl shadow-cyan-500/10 border-white/5">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              className="max-w-full h-auto touch-none cursor-crosshair"
              onTouchMove={handleTouchMove}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            />

            {/* Overlays */}
            <AnimatePresence>
              {gameState === 'INTRO' && (
                <IntroCinematic onComplete={() => {
                  setGameState('START');
                  setShowGameInfo(true);
                }} />
              )}

              {gameState === 'START' && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm p-8 text-center"
                >
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="mb-8"
                  >
                    <motion.h1 
                      initial={{ y: -20 }}
                      animate={{ y: 0 }}
                      className="text-6xl md:text-8xl font-display font-black mb-4 tracking-tighter bg-gradient-to-b from-white via-cyan-400 to-blue-600 bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(6,182,212,0.3)]"
                    >
                      星系争霸
                    </motion.h1>
                    <div className="h-1 w-32 bg-cyan-500 mx-auto rounded-full shadow-[0_0_15px_rgba(6,182,212,1)]" />
                  </motion.div>

                  <div className="glass p-8 rounded-3xl border-cyan-500/30 max-w-2xl mb-12 relative overflow-hidden group">
                    <div className="absolute inset-0 bg-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <p className="text-gray-300 text-lg leading-relaxed font-medium">
                      三体世界陷入危机，三体人不得不寻找新的家园，他们把目标放在地球。
                      <br /><br />
                      地球人为了进行防御，组织了防线。带着地球人守护家园的使命，准备好迎接这些强大的敌人了吗？
                      <br /><br />
                      <span className="text-cyan-400 font-bold text-xl tracking-widest animate-pulse">
                        祝您好运，先锋官！
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-col md:flex-row items-center gap-6">
                    {[
                      { id: GameMode.ENDLESS, name: '无尽模式', desc: '进攻一轮接一轮', color: 'bg-cyan-500' },
                      { id: GameMode.LEVELS, name: '关卡模式', desc: '挑战六大关卡', color: 'bg-blue-500' },
                      { id: GameMode.JOURNEY, name: '走向星空', desc: '并肩作战，迎接强敌', color: 'bg-indigo-500' },
                    ].map((mode) => (
                      <button 
                        key={mode.id}
                        onClick={() => {
                          sounds.init();
                          resetGame(mode.id);
                        }}
                        className={`group relative w-48 py-6 ${mode.color} hover:brightness-110 text-black font-display font-black rounded-2xl transition-all hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(0,0,0,0.3)] overflow-hidden flex flex-col items-center gap-1`}
                      >
                        <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-500 skew-x-12" />
                        <span className="text-xl relative z-10">{mode.name}</span>
                        <span className="text-[10px] opacity-70 relative z-10 uppercase tracking-tighter">{mode.desc}</span>
                      </button>
                    ))}
                  </div>

                  <div className="mt-8 flex gap-4">
                    <button 
                      onClick={() => setShowShop(true)}
                      className="flex items-center gap-2 px-8 py-3 bg-yellow-500 hover:bg-yellow-400 text-black font-display font-black rounded-xl transition-all hover:scale-105 active:scale-95"
                    >
                      <Zap className="w-5 h-5" /> 战机商店
                    </button>
                    <span className="text-cyan-400/40 text-sm font-display tracking-widest uppercase self-center">
                      地球联合防卫总部 (UED)
                    </span>
                  </div>
                </motion.div>
              )}

              {gameState === 'PAUSED' && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm"
                >
                  <h2 className="text-4xl font-display font-black mb-8">游戏暂停</h2>
                  <div className="flex gap-4">
                    <button 
                      onClick={() => setGameState('PLAYING')}
                      className="px-8 py-3 bg-white text-black font-display font-bold rounded-full hover:bg-cyan-400 transition-colors"
                    >
                      继续游戏
                    </button>
                    <button 
                      onClick={() => setGameState('START')}
                      className="px-8 py-3 glass text-white font-display font-bold rounded-full hover:bg-white/20 transition-colors"
                    >
                      退出
                    </button>
                  </div>
                </motion.div>
              )}

              {gameState === 'GAMEOVER' && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 backdrop-blur-md p-8 text-center"
                >
                  <h2 className="text-5xl font-display font-black mb-2 text-red-500">任务失败</h2>
                  <p className="text-gray-300 mb-8 italic">“地球人主动进入低光速黑域，保住了火苗，但丧失了，迈向星空的希望”</p>
                  
                  <div className="grid grid-cols-2 gap-4 w-full max-w-sm mb-12">
                    <div className="glass p-4 rounded-xl">
                      <p className="text-xs text-gray-500 uppercase">最终得分</p>
                      <p className="text-2xl font-display font-bold">{score.toLocaleString()}</p>
                    </div>
                    <div className="glass p-4 rounded-xl">
                      <p className="text-xs text-gray-500 uppercase">最高关卡</p>
                      <p className="text-2xl font-display font-bold">{level}</p>
                    </div>
                  </div>

                  <div className="w-full max-w-sm mb-12">
                    <p className="text-sm font-display text-gray-500 mb-4 uppercase tracking-widest">已解锁成就</p>
                    <div className="flex flex-wrap justify-center gap-3">
                      {achievements.filter(a => a.unlocked).map(a => (
                        <div key={a.id} className="w-10 h-10 rounded-lg bg-cyan-500/20 flex items-center justify-center text-cyan-400 border border-cyan-500/30" title={a.name}>
                          <AchievementIcon name={a.icon} />
                        </div>
                      ))}
                      {achievements.filter(a => a.unlocked).length === 0 && (
                        <p className="text-gray-600 italic">暂无成就</p>
                      )}
                    </div>
                  </div>

                  <button 
                    onClick={() => resetGame(gameMode)}
                    className="flex items-center gap-2 px-12 py-4 bg-white text-black font-display font-black text-xl rounded-full hover:bg-cyan-400 transition-all hover:scale-105"
                  >
                    <RotateCcw /> 重新开始
                  </button>
                </motion.div>
              )}

              {gameState === 'WIN' && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 backdrop-blur-md p-8 text-center"
                >
                  <Trophy className="w-20 h-20 text-yellow-400 mb-6 drop-shadow-[0_0_20px_rgba(250,204,21,0.5)]" />
                  <h2 className="text-5xl font-display font-black mb-2 text-yellow-400">任务成功</h2>
                  <p className="text-gray-300 mb-8 italic">“地球人由此走向了星空，在星空中留下了火苗。”</p>
                  
                  <div className="grid grid-cols-2 gap-4 w-full max-w-sm mb-12">
                    <div className="glass p-4 rounded-xl">
                      <p className="text-xs text-gray-500 uppercase">最终得分</p>
                      <p className="text-2xl font-display font-bold">{score.toLocaleString()}</p>
                    </div>
                    <div className="glass p-4 rounded-xl">
                      <p className="text-xs text-gray-500 uppercase">模式</p>
                      <p className="text-2xl font-display font-bold">关卡模式</p>
                    </div>
                  </div>

                  <button 
                    onClick={() => setGameState('START')}
                    className="px-12 py-4 bg-yellow-400 hover:bg-yellow-300 text-black font-display font-black text-xl rounded-full transition-all hover:scale-105 active:scale-95"
                  >
                    返回主菜单
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* In-game Notifications */}
            <div className="absolute top-8 left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-4">
              <AnimatePresence>
                {showLevelUp && (
                  <motion.div 
                    initial={{ opacity: 0, y: 20, scale: 0.5 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.5 }}
                    className="px-8 py-3 bg-cyan-500 text-black font-display font-black text-2xl rounded-full shadow-[0_0_40px_rgba(6,182,212,0.8)]"
                  >
                    LEVEL UP!
                  </motion.div>
                )}
                {showWarning && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="px-6 py-2 bg-red-600/80 text-white font-display font-bold text-sm rounded-lg border border-red-500 animate-pulse"
                  >
                    敌机逃脱！扣分警告
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Achievement Popup */}
            <AnimatePresence>
              {showAchievement && (
                <motion.div 
                  initial={{ x: 300, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: 300, opacity: 0 }}
                  className="absolute bottom-8 right-8 glass p-4 rounded-xl flex items-center gap-4 max-w-xs shadow-2xl border-cyan-500/50"
                >
                  <div className="w-12 h-12 rounded-lg bg-cyan-500 flex items-center justify-center text-black shrink-0">
                    <AchievementIcon name={showAchievement.icon} />
                  </div>
                  <div>
                    <p className="text-xs text-cyan-400 font-bold uppercase tracking-tighter">成就解锁</p>
                    <p className="font-bold text-white">{showAchievement.name}</p>
                    <p className="text-xs text-gray-400">{showAchievement.description}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Shop Dialog */}
            <AnimatePresence>
              {showShop && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[400] flex items-center justify-center bg-black/80 backdrop-blur-lg p-6"
                >
                  <motion.div 
                    initial={{ scale: 0.9, y: 20 }}
                    animate={{ scale: 1, y: 0 }}
                    className="glass p-8 rounded-3xl border-cyan-500/30 max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-[0_0_50px_rgba(6,182,212,0.2)]"
                  >
                    <div className="flex justify-between items-center mb-8">
                      <h3 className="text-3xl font-display font-black text-white flex items-center gap-3">
                        <Zap className="text-yellow-400" /> 战备中心
                      </h3>
                      <div className="flex items-center gap-4">
                        <div className="bg-yellow-400/20 px-4 py-2 rounded-xl border border-yellow-400/30 flex items-center gap-2">
                          <span className="text-yellow-400 font-bold">{coins}</span>
                          <span className="text-xs text-yellow-400/60 uppercase font-black">Coins</span>
                        </div>
                        <button 
                          onClick={() => setShowShop(false)}
                          className="p-2 hover:bg-white/10 rounded-full transition-colors"
                        >
                          <X className="w-6 h-6" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {/* Powerups */}
                      {[
                        { id: 'triple', name: '三倍导弹', desc: '火力全开，覆盖更广', price: 500, icon: <Zap /> },
                        { id: 'shield', name: '防御护盾', desc: '抵挡一次致命伤害', price: 300, icon: <Shield /> },
                      ].map(item => (
                        <div key={item.id} className="glass p-6 rounded-2xl border-white/5 flex flex-col">
                          <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center mb-4 text-cyan-400">
                            {item.icon}
                          </div>
                          <h4 className="text-xl font-bold mb-1">{item.name}</h4>
                          <p className="text-xs text-gray-400 mb-6 flex-1">{item.desc}</p>
                          <button 
                            onClick={() => {
                              if (coins >= item.price) {
                                setCoins(prev => prev - item.price);
                                gameData.current.coins -= item.price;
                                if (item.id === 'triple') gameData.current.activePowerUps.tripleShot = Date.now() + 30000;
                                else gameData.current.activePowerUps.shield = Date.now() + 30000;
                                sounds.playPowerUp();
                              }
                            }}
                            disabled={coins < item.price}
                            className={`w-full py-3 rounded-xl font-bold transition-all ${coins >= item.price ? 'bg-cyan-500 text-black hover:scale-105' : 'bg-white/5 text-gray-500 cursor-not-allowed'}`}
                          >
                            {item.price} Coins
                          </button>
                        </div>
                      ))}

                      {/* Planes */}
                      {[
                        { id: PlayerType.THOR, name: '雷神之怒', desc: '导弹化为雷霆，穿透力极强', price: 2000, color: 'text-blue-400' },
                        { id: PlayerType.FLAME, name: '火焰骑士', desc: '发射炽热火焰弹，造成范围灼烧', price: 2500, color: 'text-orange-400' },
                        { id: PlayerType.FROZEN, name: '冰封万里', desc: '导弹爆炸后留下冰堆，持续减速', price: 3000, color: 'text-cyan-200' },
                      ].map(plane => (
                        <div key={plane.id} className="glass p-6 rounded-2xl border-white/5 flex flex-col">
                          <div className={`w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center mb-4 ${plane.color}`}>
                            <Flame />
                          </div>
                          <h4 className="text-xl font-bold mb-1">{plane.name}</h4>
                          <p className="text-xs text-gray-400 mb-6 flex-1">{plane.desc}</p>
                          {purchasedItems.includes(plane.id) ? (
                            <button 
                              onClick={() => {
                                setPlayerType(plane.id as PlayerType);
                                gameData.current.playerType = plane.id as PlayerType;
                              }}
                              className={`w-full py-3 rounded-xl font-bold transition-all ${playerType === plane.id ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
                            >
                              {playerType === plane.id ? '已装备' : '装备'}
                            </button>
                          ) : (
                            <button 
                              onClick={() => {
                                if (coins >= plane.price) {
                                  setCoins(prev => prev - plane.price);
                                  gameData.current.coins -= plane.price;
                                  setPurchasedItems(prev => [...prev, plane.id]);
                                  sounds.playPowerUp();
                                }
                              }}
                              disabled={coins < plane.price}
                              className={`w-full py-3 rounded-xl font-bold transition-all ${coins >= plane.price ? 'bg-yellow-500 text-black hover:scale-105' : 'bg-white/5 text-gray-500 cursor-not-allowed'}`}
                            >
                              {plane.price} Coins
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Game Info Dialog */}
            <AnimatePresence>
              {showGameInfo && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-md p-6"
                >
                  <motion.div 
                    initial={{ scale: 0.9, y: 20 }}
                    animate={{ scale: 1, y: 0 }}
                    className="glass p-8 rounded-3xl border-cyan-500/30 max-w-xl w-full text-center shadow-[0_0_50px_rgba(6,182,212,0.2)]"
                  >
                    <div className="w-16 h-16 bg-cyan-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6 text-cyan-400">
                      <Info className="w-8 h-8" />
                    </div>
                    <h3 className="text-2xl font-display font-black mb-4 text-white">战备与生存指南</h3>
                    <div className="text-gray-300 text-sm leading-relaxed mb-8 space-y-4 text-left">
                      <p>本游戏采用星空特色，借用三体典故，来应对外星危机。</p>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="glass p-4 rounded-xl border-white/5">
                          <h4 className="text-cyan-400 font-bold mb-2 flex items-center gap-2"><Zap className="w-4 h-4" /> 战备商店</h4>
                          <p className="text-xs opacity-80">击毁敌机获取金币，在主界面进入<span className="text-yellow-400">战备中心</span>购买强力战机与补给。</p>
                        </div>
                        <div className="glass p-4 rounded-xl border-white/5">
                          <h4 className="text-red-400 font-bold mb-2 flex items-center gap-2"><Target className="w-4 h-4" /> 敌方威胁</h4>
                          <p className="text-xs opacity-80">小心敌方的<span className="text-orange-500">火龙导弹</span>，它们拥有诡异的飞行轨迹与强大的破坏力。</p>
                        </div>
                      </div>

                      <div className="glass p-4 rounded-xl border-white/5">
                        <h4 className="text-indigo-400 font-bold mb-2 flex items-center gap-2"><Flame className="w-4 h-4" /> 战机特色</h4>
                        <ul className="text-xs space-y-1 opacity-80">
                          <li>• <span className="text-blue-400">雷神之怒</span>：发射穿透一切的<span className="text-blue-300">雷霆</span>。</li>
                          <li>• <span className="text-orange-400">火焰骑士</span>：发射造成范围伤害的<span className="text-orange-300">火焰弹</span>。</li>
                          <li>• <span className="text-cyan-200">冰封万里</span>：导弹爆炸后留下<span className="text-cyan-100">冰堆</span>，持续冻结经过的敌人。</li>
                        </ul>
                      </div>

                      <div className="pt-2 border-t border-white/10">
                        <span className="text-[10px] text-gray-500 uppercase tracking-widest block mb-1">人类的命运</span>
                        <p className="text-xs italic text-yellow-400/80">“地球人由此走向了星空，在星空中留下了火苗。”</p>
                        <p className="text-xs italic text-red-400/80">“地球人主动进入低光速黑域，保住了火苗，但丧失了迈向星空的希望。”</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => setShowGameInfo(false)}
                      className="w-full py-4 bg-cyan-500 hover:bg-cyan-400 text-black font-display font-black rounded-xl transition-all active:scale-95"
                    >
                      准备战斗
                    </button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Sidebar (Desktop) - Achievements */}
        <div className="hidden xl:flex flex-col gap-6 w-64">
          <div className="glass p-6 rounded-2xl">
            <h3 className="font-display text-lg font-bold mb-4 flex items-center gap-2 text-purple-400">
              <Trophy className="w-5 h-5" /> 成就系统
            </h3>
            <div className="space-y-4">
              {achievements.map(a => (
                <div key={a.id} className={`flex gap-3 items-center ${a.unlocked ? 'opacity-100' : 'opacity-30 grayscale'}`}>
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${a.unlocked ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' : 'bg-white/5 text-gray-500'}`}>
                    <AchievementIcon name={a.icon} />
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-sm font-bold truncate">{a.name}</p>
                    <p className="text-[10px] text-gray-500 leading-tight">{a.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* Mobile Footer Info */}
      <div className="lg:hidden mt-8 flex gap-4">
        <button className="glass p-3 rounded-full text-gray-400 hover:text-white transition-colors">
          <Info className="w-6 h-6" />
        </button>
        <button className="glass p-3 rounded-full text-gray-400 hover:text-white transition-colors">
          <Trophy className="w-6 h-6" />
        </button>
      </div>

      {/* Screen Size Warning */}
      <div className="fixed inset-0 z-[100] bg-black flex items-center justify-center p-8 text-center md:hidden pointer-events-none opacity-0">
        {/* Note: In a real app we might want to handle small screens better, but for this demo we'll just scale the canvas */}
      </div>
    </div>
  );
}
