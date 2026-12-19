# GitHub Pages用・分割ソース版 v1.0 RELEASE-01
このZIPを新規専用リポジトリに展開する。専用リポジトリ youchanpoyo/capybara-together を使用する。公開は所有者の承認後にのみ行う。初回だけ全ファイルを配置し、以後は変更したファイルだけコミットする。
## 修正するファイル
|変更|対象|
|---|---|
|色・余白・画面レイアウト|style.css / index.html|
|戦闘|js/combat.js / js/enemy-skills.js|
|入力、カメラ、描画|js/input.js / js/render.js / js/ui.js|
|効果音・演出|js/effects.js|
|セーブ|js/save.js / js/state.js（互換検証必須）|
|バランス|data/config.json / data/drop_tables.json|
|個別アイテム・敵・装備|data/items.json / data/monsters.json / data/weapons.json 等|
|画像|assets/ の該当ID（今回は一切変更なし）|
画面・ロジック修正は対応する1～数ファイルのみを修正。バランスや個別マスター変更時だけ Python 3 で `python tools/build_runtime.py` を実行すると、変更された統合JSONおよび実行用JSのみを更新する。画像変更の場合は正式マニフェストの見直しが必要（今回は不要）。生成JSや統合JSONは直接編集しない。
v1.0.2以降、JS・CSS・辞書の変更後は必ず `python tools/build_runtime.py` を実行し、生成された index.html も一緒にコミットする。キャッシュ識別子は内容から自動計算し、`python tools/cache_urls.py --check` で検証する。`python build.py` でも更新される。配布フォルダを別途持つ場合、開発ZIPで `python tools/prepare_pages.py ../publish` を実行すると変更されたファイルだけコピーする（削除・Git操作・公開は行わない）。
## 多言語
日本語原文は locales/ja.json、他言語は locales/en.json 等の独立ファイル（LANG-03で5言語導入済み）。通信失敗時は日本語に戻る。言語変更はタイトルで行い、ゲームセーブは変えない。翻訳ZIPの導入は開発版の LANG_GUIDE.md を参照。
## 配布
index.html、style.css、js/、assets/ の相対パスを維持。data/・編集ツールも保守用に同梱（実行時には読まない）。.nojekyll あり。Pagesで選ぶフォルダーはリポジトリのルート。別リポを使い同一URL/オリジンで更新すること。旧試遊HTMLからは管理画面のJSON書き出し/読み込みで引継ぐ。異なるURLのlocalStorageは自動同期されない。
## 初回公開前
ZIPを解凍し、新規専用リポジトリに内容を配置。公開承認後、Pagesの公開元として main ブランチのルートを指定する想定。既存セーブは公開先に自動移行しないため、旧画面からJSONを書き出し、公開先で読み込む。
## 実機受入
iOS Safari / Android Chromeでタイトル・新規・チュートリアル・ダンジョン・長押し・カメラ・ミニマップ・音設定、背景復帰、再読込、JSON出入・破損予備復元を確認。v0.36以降の追加実機確認は未実施。旧版のiPhone試遊済み。Service Worker/PWAは未導入（更新キャッシュ事故回避のため、初回オンラインロード後もオフライン再起動は保証しない）。オフラインでは単一HTML試遊版を利用できるがブラウザ実機受入は別途必要。
