# かぴばらといっしょ
〜育成ローグライクゲーム〜

**Capybara Together · v1.0.1**

スマートフォン向けのブラウザゲーム。かぴばらを育て、装備を集め、ダンジョンを攻略しながら秘湯を目指します。

公開予定: https://youchanpoyo.github.io/capybara-together/

## 遊び方

- 最初にチュートリアルを修了し、拠点で行き先を選ぶ。
- 方向ボタンで移動し、近くの敵を攻撃。装備・道具を集め、階段を探す。
- 拠点では商店、鍛冶、倉庫、銀行、研究所、冒険管理局を利用できる。
- 難易度は EASY / NORMAL / HARD。死亡時の扱いは選択した難易度に従う。
- 日本語・English・한국어・ไทย・Español・Português (Brasil) に対応。

セーブは端末のブラウザ内に保存されます。端末・ブラウザや公開元を変える場合は、JSONを書き出してから新しい環境で読み込んでください。オンラインアカウント同期はありません。

## ソース構成

| パス | 内容 |
| --- | --- |
| `index.html` | ゲームの入口 |
| `style.css` | 画面デザイン |
| `js/` | 分割されたゲームエンジン・描画・UI・保存等 |
| `assets/` | 画像素材（906ファイル） |
| `data/` | 正本マスターデータ |
| `locales/` | 6言語の辞書 |
| `tools/` | ローカルビルド・検証ツール |
| `tests/` | 現行仕様の回帰試験・旧セーブ移行用fixture |
| `CHANGELOG.md` | 更新履歴 |
| `docs/RELEASE_NOTES.md` | リリース検証と未検証事項 |

## 開発・ローカル確認

Python 3、Node.js 24を用意。通常のゲーム起動にインストールやビルドは不要です。

```sh
python3 -m http.server 8000
```

ブラウザで http://localhost:8000/ を開く。

マスターデータ改修後は `python3 tools/build_runtime.py --verify-art` を実行。生成済みの `js/master.generated.js` と `capybara_master_v0.1.json` はマスターの派生出力です。ゲームの版番号とデータのファイル名・内部スキーマ番号は別管理です。

検証は `python3 tools/run_release_checks.py`。単体HTMLが必要な場合は `python3 build.py` で `capybara_LANG_preview.html` を生成できます（Git管理対象外）。

公開時は GitHub Pages の main ブランチ、ルート (/) を指定してください。既存の相対パスを維持し、フォルダ構造を変更しないでください。

本リリースは v0.36 FINAL-QA-03 のゲームエンジン、画像、マスター、既存機能を引き継いだものです。実機・翻訳の検証範囲はリリースノートをご確認ください。
