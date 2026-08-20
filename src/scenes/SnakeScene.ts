import Phaser from 'phaser';

type GridPoint = {
  x: number;
  y: number;
};

type Direction = GridPoint;

const GAME_WIDTH = 1280;
const GAME_HEIGHT = 720;
const HUD_HEIGHT = 96;
const CELL_SIZE = 24;
const GRID_COLUMNS = 48;
const GRID_ROWS = 24;
const PLAYFIELD_X = 64;
const PLAYFIELD_Y = HUD_HEIGHT + 16;
const INITIAL_MOVE_DELAY = 160;
const SPEEDUP_PER_SEGMENT = 4;
const MIN_MOVE_DELAY = 70;
const INITIAL_SNAKE_LENGTH = 4;
const MAX_AD_INTERVAL = 30000;
const AD_CLOSE_LABELS = ['X', 'CLOSE', '閉じる', 'クローズ'];
const AD_COPY = [
  { title: 'SPECIAL OFFER', message: 'YOUR SNAKE JOURNEY CONTINUES' },
  { title: 'SNAKE BOOST', message: 'KEEP MOVING AND BEAT YOUR BEST' },
  { title: 'BONUS TIME', message: 'A NEW CHALLENGE IS WAITING' },
  { title: 'NICE RUN', message: 'CAN YOU REACH A NEW SCORE?' },
  { title: 'LEVEL UP', message: 'STAY SHARP AND KEEP GOING' },
] as const;
const INITIAL_SNAKE: GridPoint[] = [
  { x: 12, y: 12 },
  { x: 11, y: 12 },
  { x: 10, y: 12 },
  { x: 9, y: 12 },
];

export class SnakeScene extends Phaser.Scene {
  private snake: GridPoint[] = [];
  private snakeSegments: Phaser.GameObjects.Rectangle[] = [];
  private food!: Phaser.GameObjects.Arc;
  private direction: Direction = { x: 1, y: 0 };
  private nextDirection: Direction = { x: 1, y: 0 };
  private score = 0;
  private scoreLabel!: Phaser.GameObjects.Text;
  private lastMoveTime = 0;
  private nextAdTime = 0;
  private adVisible = false;
  private adBackground!: Phaser.GameObjects.Rectangle;
  private adTitle!: Phaser.GameObjects.Text;
  private adMessage!: Phaser.GameObjects.Text;
  private adCloseButton!: Phaser.GameObjects.Rectangle;
  private adCloseLabel!: Phaser.GameObjects.Text;
  private isFinished = false;

  constructor() {
    super('SnakeScene');
  }

  create(): void {
    this.snake = [];
    this.snakeSegments = [];
    this.direction = { x: 1, y: 0 };
    this.nextDirection = { x: 1, y: 0 };
    this.score = 0;
    this.lastMoveTime = this.time.now;
    this.nextAdTime = this.time.now + this.getNextAdInterval();
    this.adVisible = false;
    this.isFinished = false;

    this.drawBoard();
    this.scoreLabel = this.add.text(48, 32, 'SCORE: 0', {
      fontFamily: 'sans-serif',
      fontSize: '28px',
      color: '#f5f7fa',
    });

    this.add.text(GAME_WIDTH - 280, 32, 'ARROW KEYS: MOVE', {
      fontFamily: 'sans-serif',
      fontSize: '22px',
      color: '#b8c7d9',
    });

    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error('Keyboard input is unavailable.');
    }

    keyboard.addCapture(['UP', 'DOWN', 'LEFT', 'RIGHT']);
    keyboard.on('keydown', (event: KeyboardEvent) => {
      const directions: Record<string, Direction> = {
        ArrowUp: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 },
      };
      const direction = directions[event.key];
      if (direction) {
        this.setDirection(direction);
      }
    });

    this.snake = INITIAL_SNAKE.map((segment) => ({ ...segment }));
    this.renderSnake();
    this.spawnFood();
    this.createAdOverlay();
  }

  update(): void {
    if (this.isFinished) {
      return;
    }

    if (this.time.now >= this.nextAdTime) {
      if (!this.adVisible) {
        this.showAdOverlay();
      }
    }

    const moveDelay = this.getMoveDelay();
    if (this.time.now - this.lastMoveTime >= moveDelay) {
      this.lastMoveTime = this.time.now;
      this.advanceSnake();
    }
  }

  private drawBoard(): void {
    this.add.rectangle(640, 360, GAME_WIDTH, GAME_HEIGHT, 0x101827);
    this.add.rectangle(640, HUD_HEIGHT / 2, GAME_WIDTH - 32, HUD_HEIGHT - 16, 0x1f3047);
    this.add.rectangle(
      PLAYFIELD_X + (GRID_COLUMNS * CELL_SIZE) / 2,
      PLAYFIELD_Y + (GRID_ROWS * CELL_SIZE) / 2,
      GRID_COLUMNS * CELL_SIZE,
      GRID_ROWS * CELL_SIZE,
      0x17263a,
    );

    const grid = this.add.graphics();
    grid.lineStyle(1, 0x20364e, 0.45);
    for (let column = 0; column <= GRID_COLUMNS; column += 1) {
      const x = PLAYFIELD_X + column * CELL_SIZE;
      grid.lineBetween(x, PLAYFIELD_Y, x, PLAYFIELD_Y + GRID_ROWS * CELL_SIZE);
    }
    for (let row = 0; row <= GRID_ROWS; row += 1) {
      const y = PLAYFIELD_Y + row * CELL_SIZE;
      grid.lineBetween(PLAYFIELD_X, y, PLAYFIELD_X + GRID_COLUMNS * CELL_SIZE, y);
    }
  }

  private createAdOverlay(): void {
    this.adBackground = this.add.rectangle(640, 360, GAME_WIDTH, GAME_HEIGHT, 0x05070b, 0.94)
      .setDepth(100)
      .setVisible(false);
    this.adTitle = this.add.text(640, 250, 'SPECIAL OFFER', {
      fontFamily: 'sans-serif',
      fontSize: '56px',
      color: '#f5f7fa',
    }).setOrigin(0.5).setDepth(101).setVisible(false);
    this.adMessage = this.add.text(640, 330, 'YOUR SNAKE JOURNEY CONTINUES', {
      fontFamily: 'sans-serif',
      fontSize: '24px',
      color: '#b8c7d9',
    }).setOrigin(0.5).setDepth(101).setVisible(false);
    this.adCloseButton = this.add.rectangle(1160, 112, 112, 32, 0x17202b, 0.45)
      .setDepth(101)
      .setVisible(false)
      .setInteractive({ useHandCursor: true });
    this.adCloseLabel = this.add.text(1160, 112, 'X', {
      fontFamily: 'sans-serif',
      fontSize: '13px',
      color: '#526070',
    }).setOrigin(0.5).setDepth(102).setVisible(false);
    this.adCloseButton.on('pointerdown', this.closeAdOverlay, this);
  }

  private showAdOverlay(): void {
    this.adVisible = true;
    const buttonX = Phaser.Math.Between(80, GAME_WIDTH - 80);
    const buttonY = Phaser.Math.Between(112, GAME_HEIGHT - 48);
    const closeLabel = Phaser.Math.RND.pick(AD_CLOSE_LABELS);
    const adCopy = AD_COPY[Phaser.Math.Between(0, AD_COPY.length - 1)];
    this.adCloseButton.setPosition(buttonX, buttonY);
    this.adCloseLabel.setPosition(buttonX, buttonY).setText(closeLabel);
    this.adTitle.setText(adCopy.title);
    this.adMessage.setText(adCopy.message);
    this.adBackground.setVisible(true);
    this.adTitle.setVisible(true);
    this.adMessage.setVisible(true);
    this.adCloseButton.setVisible(true);
    this.adCloseLabel.setVisible(true);
  }

  private closeAdOverlay(): void {
    if (!this.adVisible) {
      return;
    }

    this.adVisible = false;
    this.adBackground.setVisible(false);
    this.adTitle.setVisible(false);
    this.adMessage.setVisible(false);
    this.adCloseButton.setVisible(false);
    this.adCloseLabel.setVisible(false);
    this.lastMoveTime = this.time.now;
    this.nextAdTime = this.time.now + this.getNextAdInterval();
  }

  private getNextAdInterval(): number {
    return Phaser.Math.Between(1, MAX_AD_INTERVAL);
  }

  private setDirection(direction: Direction): void {
    if (direction.x === -this.direction.x && direction.y === -this.direction.y) {
      return;
    }

    this.nextDirection = direction;
  }

  private advanceSnake(): void {
    if (this.isFinished) {
      return;
    }

    this.direction = this.nextDirection;
    const head = this.snake[0];
    const nextHead = {
      x: head.x + this.direction.x,
      y: head.y + this.direction.y,
    };
    const ateFood = nextHead.x === this.food.getData('gridX')
      && nextHead.y === this.food.getData('gridY');

    if (this.isOutsideBoard(nextHead) || this.isSnake(nextHead, ateFood)) {
      this.finishGame();
      return;
    }

    this.snake.unshift(nextHead);
    if (ateFood) {
      this.score += 1;
      this.scoreLabel.setText(`SCORE: ${this.score}`);
      this.spawnFood();
    } else {
      this.snake.pop();
    }
    this.renderSnake();
  }

  private isOutsideBoard(point: GridPoint): boolean {
    return point.x < 0 || point.x >= GRID_COLUMNS || point.y < 0 || point.y >= GRID_ROWS;
  }

  private isSnake(point: GridPoint, includesTail: boolean): boolean {
    const body = includesTail ? this.snake : this.snake.slice(0, -1);
    return body.some((segment) => segment.x === point.x && segment.y === point.y);
  }

  private spawnFood(): void {
    const availableCells: GridPoint[] = [];
    for (let y = 0; y < GRID_ROWS; y += 1) {
      for (let x = 0; x < GRID_COLUMNS; x += 1) {
        if (!this.isSnake({ x, y }, true)) {
          availableCells.push({ x, y });
        }
      }
    }

    const position = Phaser.Math.RND.pick(availableCells);
    if (this.food?.active) {
      this.food.setPosition(this.gridToWorldX(position.x), this.gridToWorldY(position.y));
      this.food.setData('gridX', position.x);
      this.food.setData('gridY', position.y);
      this.food.setVisible(true);
      return;
    }

    this.food = this.add.circle(
      this.gridToWorldX(position.x),
      this.gridToWorldY(position.y),
      CELL_SIZE * 0.34,
      0xffd166,
    );
    this.food.setData('gridX', position.x);
    this.food.setData('gridY', position.y);
  }

  private renderSnake(): void {
    this.snakeSegments.forEach((segment) => segment.destroy());
    this.snakeSegments = this.snake.map((segment, index) => this.add.rectangle(
      this.gridToWorldX(segment.x),
      this.gridToWorldY(segment.y),
      CELL_SIZE - 3,
      CELL_SIZE - 3,
      index === 0 ? 0x62d394 : 0x3eaa76,
    ));
  }

  private getMoveDelay(): number {
    const lengthBonus = this.snake.length - INITIAL_SNAKE_LENGTH;
    return Math.max(MIN_MOVE_DELAY, INITIAL_MOVE_DELAY - lengthBonus * SPEEDUP_PER_SEGMENT);
  }

  private gridToWorldX(x: number): number {
    return PLAYFIELD_X + x * CELL_SIZE + CELL_SIZE / 2;
  }

  private gridToWorldY(y: number): number {
    return PLAYFIELD_Y + y * CELL_SIZE + CELL_SIZE / 2;
  }

  private finishGame(): void {
    if (this.isFinished) {
      return;
    }

    this.isFinished = true;
    this.scene.start('ResultScene', {
      result: 'gameover',
      score: this.score,
      length: this.snake.length,
    });
  }
}
