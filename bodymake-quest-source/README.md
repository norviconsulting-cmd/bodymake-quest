# 8週間ボディメイククエスト

8週間のダイエット習慣をゲーム感覚で続けるための、スマホファーストなReactアプリです。

## 開発

```bash
npm install
npm run dev
```

表示確認:

```text
http://localhost:5173/
```

スマホ実機で同じWi-Fiから確認する場合:

```bash
npm run dev:host
```

その後、MacのIPアドレスを使ってスマホから開きます。

```text
http://<MacのIPアドレス>:5173/
```

## 本番ビルド

```bash
npm run build
```

ビルド結果を確認する場合:

```bash
npm run preview
```

## 公開先の候補

最初の公開先はVercelかNetlifyがおすすめです。どちらもViteアプリをそのまま公開できます。

### Vercelの基本設定

- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Install Command: `npm install`

### Netlifyの基本設定

- Build command: `npm run build`
- Publish directory: `dist`

## 保存データ

現時点では、体重・タスク達成状況はブラウザのlocalStorageに保存します。

注意点:

- 同じ端末・同じブラウザではデータが残ります。
- ブラウザ変更、履歴削除、端末変更ではデータが引き継がれません。
- タスク構成を変える場合は、既存データの移行処理を入れてから公開します。
