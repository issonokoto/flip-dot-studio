export const SIZE_PRESETS = [
  { id: '16:9', label: '16:9 横長', width: 1280, height: 720, cols: 64, rows: 36 },
  { id: '9:16', label: '9:16 縦長', width: 720, height: 1280, cols: 36, rows: 64 },
  { id: '1:1', label: '1:1 正方形', width: 1080, height: 1080, cols: 48, rows: 48 },
  { id: '4:3', label: '4:3 標準', width: 1024, height: 768, cols: 56, rows: 42 },
  { id: '21:9', label: '21:9 ワイド', width: 1440, height: 616, cols: 80, rows: 34 },
];

export const COLOR_PRESETS = [
  {
    id: 'classic-amber',
    name: 'クラシック・アンバー',
    onColor: '#f5b800',
    offColor: '#1c1f24',
    frameColor: '#0c0e12',
    bgColor: '#07080a',
  },
  {
    id: 'sign-blue',
    name: 'シグナルブルー',
    onColor: '#1652d8',
    offColor: '#edf0f5',
    frameColor: '#111318',
    bgColor: '#0b0d11',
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
  kanjiStation: {
    name: '漢字・行先案内板（標準デモ）',
    code: `# 漢字対応の磁気反転表示器デモ
frame panel
shape disc
axis diagonal
color #f5b800 #1c1f24 #0c0e12 #07080a
wave top
speed 1.0
text "東京" scale=0.96
wait 1.5
wave left
text "新大阪" scale=0.96
wait 1.5
wave diag
text "京都\\n特急" scale=0.96
wait 1.5
wave radial
text "発車" scale=0.96
wait 1.5`,
  },
  kanjiVertical: {
    name: '日本語メッセージ切替',
    code: `# 縦長でも横長でも映える漢字アニメーション
frame panel
shape square
axis horizontal
color #e84125 #f4efe6 #151413 #0d0c0b
wave top
speed 1.0
text "磁気\\n反転" scale=0.96
wait 1.5
wave diag
text "パタ\\nパタ" scale=0.96
wait 1.5
wave radial
text "漢字\\n対応" scale=0.96
wait 1.5
invert
wait 1.0
invert
wait 1.0`,
  },
  dotArt: {
    name: 'ドット制御・コード描画',
    code: `# dot / rect コマンドで直接ピクセルを制御
frame panel
shape disc
axis diagonal
color #10d981 #161b1e #0a0e10 #060809
speed 1.3
clear
wait 0.6
rect 4 4 16 10 1
wait 0.7
rect 24 10 20 12 1
wait 0.7
text "CODE" scale=0.92
wait 1.4
wave random
clear
wait 0.7`,
  },
  speedSign: {
    name: '可変式速度標識（オプション）',
    code: `# 可変式速度標識のパタパタ反転デモ
frame sign
shape grid
axis horizontal
color #1652d8 #edf0f5 #111318 #0b0d11
wave top
speed 1.0
text "80" scale=0.98
wait 1.5
text "50" scale=0.98
wait 1.5
text "30" scale=0.98
wait 1.5
text "40" scale=0.98
wait 1.5
text "80" scale=0.98
wait 1.5`,
  },
};
