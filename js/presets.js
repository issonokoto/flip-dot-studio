export const SIZE_PRESETS = [
  { id: '16:9', label: '16:9 横長', width: 1280, height: 720, cols: 56, rows: 32 },
  { id: '9:16', label: '9:16 縦長', width: 720, height: 1280, cols: 32, rows: 56 },
  { id: '1:1', label: '1:1 正方形', width: 1080, height: 1080, cols: 44, rows: 44 },
  { id: '4:3', label: '4:3 標識', width: 1024, height: 768, cols: 48, rows: 36 },
  { id: '21:9', label: '21:9 ワイド', width: 1440, height: 616, cols: 72, rows: 30 },
];

export const COLOR_PRESETS = [
  {
    id: 'sign-blue',
    name: '標識ブルー',
    onColor: '#1652d8',
    offColor: '#edf0f5',
    frameColor: '#111318',
    bgColor: '#0b0d11',
  },
  {
    id: 'classic-amber',
    name: '駅案内アンバー',
    onColor: '#f5b800',
    offColor: '#1c1f24',
    frameColor: '#0c0e12',
    bgColor: '#07080a',
  },
  {
    id: 'terminal-white',
    name: 'ターミナル白',
    onColor: '#f2f5f9',
    offColor: '#1a1d22',
    frameColor: '#0c0e12',
    bgColor: '#060709',
  },
  {
    id: 'signal-emerald',
    name: 'エメラルド',
    onColor: '#10d981',
    offColor: '#161b1e',
    frameColor: '#0a0e10',
    bgColor: '#060809',
  },
  {
    id: 'vermilion',
    name: '朱色フラップ',
    onColor: '#e84125',
    offColor: '#f4efe6',
    frameColor: '#151413',
    bgColor: '#0d0c0b',
  },
  {
    id: 'monochrome-light',
    name: '反転ブラック',
    onColor: '#14171d',
    offColor: '#f1f3f6',
    frameColor: '#cfd5de',
    bgColor: '#dfe4ec',
  },
];

export const SAMPLE_SCRIPTS = {
  speedSign: {
    name: '可変式速度標識（動画再現）',
    code: `# 可変式速度標識のパタパタ反転デモ
frame sign
shape grid
axis horizontal
color #1652d8 #edf0f5 #111318
wave top
speed 1.15
text "80" scale=0.92
wait 1.1
text "50" scale=0.92
wait 1.1
text "30" scale=0.92
wait 1.1
text "40" scale=0.92
wait 1.1
text "80" scale=0.92
wait 1.2`,
  },
  kanjiStation: {
    name: '漢字・行先案内板',
    code: `# 漢字対応の磁気反転表示器デモ
frame panel
shape disc
axis diagonal
color #f5b800 #1c1f24 #0c0e12
wave left
speed 1.1
text "東京" scale=0.84
wait 1.3
wave top
text "新大阪" scale=0.82
wait 1.3
wave diag
text "京都\\n特急" scale=0.84
wait 1.4
wave radial
text "発車" scale=0.84
wait 1.2`,
  },
  kanjiVertical: {
    name: '縦書き風・日本語メッセージ',
    code: `# 縦長でも横長でも映える漢字アニメーション
frame panel
shape square
axis horizontal
color #e84125 #f4efe6 #151413
wave top
speed 1.0
text "磁気\\n反転" scale=0.86
wait 1.3
wave diag
text "パタ\\nパタ" scale=0.86
wait 1.3
wave radial
text "漢字\\n対応" scale=0.86
wait 1.3
invert
wait 0.9
invert
wait 0.8`,
  },
  dotArt: {
    name: 'ドット制御・コード描画',
    code: `# dot / rect コマンドで直接ピクセルを制御
frame panel
shape disc
axis diagonal
color #10d981 #161b1e #0a0e10
speed 1.4
clear
wait 0.5
rect 4 4 12 8 1
wait 0.6
rect 20 8 16 10 1
wait 0.6
text "CODE" scale=0.8
wait 1.2
wave random
clear
wait 0.6`,
  },
};
