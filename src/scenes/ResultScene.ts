import Phaser from 'phaser';

type ResultData = {
  result: 'gameover';
  score: number;
  length: number;
};

export class ResultScene extends Phaser.Scene {
  private resultData!: ResultData;
  private restartKey!: Phaser.Input.Keyboard.Key;

  constructor() {
    super('ResultScene');
  }

  init(data: ResultData): void {
    this.resultData = data;
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#101827');

    this.add.text(640, 240, 'GAME OVER', {
      fontFamily: 'sans-serif',
      fontSize: '64px',
      color: '#f5f7fa',
    }).setOrigin(0.5);

    this.add.text(640, 340, `SCORE: ${this.resultData.score}`, {
      fontFamily: 'sans-serif',
      fontSize: '28px',
      color: '#f5f7fa',
    }).setOrigin(0.5);

    this.add.text(640, 390, `LENGTH: ${this.resultData.length}`, {
      fontFamily: 'sans-serif',
      fontSize: '28px',
      color: '#f5f7fa',
    }).setOrigin(0.5);

    this.add.text(640, 400, 'ENTER: RESTART', {
      fontFamily: 'sans-serif',
      fontSize: '28px',
      color: '#8fa7c2',
    }).setOrigin(0.5).setY(490);

    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error('Keyboard input is unavailable.');
    }

    keyboard.addCapture('ENTER');
    this.restartKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.restartKey.on('down', () => {
      this.scene.start('SnakeScene');
    });
  }
}
