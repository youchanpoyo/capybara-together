# 編集・保守ガイド（v1.0 / 旧版追補を含む）

原則：**開発・GitHub Pages公開は分割ソース、単体HTMLは補助の試遊用。**
編集箇所を局所化し、バグ修正・仕様変更で無関係なデータを再生成しない。

## データを編集するとき
v0.4から data/ 内のカテゴリ別JSONを正本とする。統合JSON・master.generated.js・試遊用HTMLはビルド生成物。二重編集しない。

| 変更内容 | 正本 |
|---|---|
| 武器 | data/weapons.json |
| 盾 | data/shields.json |
| 足輪 | data/accessories.json |
| 進化レシピ | data/evolutions.json |
| 敵 | data/monsters.json |
| 通常アイテム | data/items.json |
| 印 | data/marks.json |
| 罠 | data/traps.json |
| ダンジョン | data/dungeons.json |
| ドロップ内訳 | data/drop_tables.json |
| レア率・数値上限・状態異常持続時間・難易度・経験値・価格 | data/config.json |
| NPC・警備員・実績・テーマ | 各カテゴリJSON |
| 件数・版情報 | data/metadata.json（行を増減した場合は件数を更新） |

名前や説明、個別パラメータだけならコード変更は原則不要。IDを再利用・変更しない。変更後に python validate_data.py を実行し、python build.py で配布HTMLを更新する。

## JavaScriptの役割
| 変更内容 | ファイル |
|---|---|
| モジュール接続・定義／解放／持込条件・相対深度 | js/engine.js |
| 乱数・座標・地形連結・経路探索 | js/grid.js |
| フロア構築・敵/アイテム抽選・視界 | js/dungeon.js |
| 特殊地形・部屋・属性抵抗 | js/terrain.js |
| 商店・未精算台帳・盗難・警備員 | js/shop.js |
| 固定練習マップ・進捗・隔離 | js/tutorial.js |
| 図鑑・統計・実績・登録救済 | js/records.js |
| 攻撃・HP・経験値・死亡 | js/combat.js |
| 敵の行動優先順位・移動・逃走 | js/enemy.js |
| 敵特殊能力・誤射進化・盗難回収 | js/enemy-skills.js |
| 状態異常・耐性・解除・継続 | js/status.js |
| 罠の配置・発見・発動・効果 | js/traps.js |
| 食料・薬の効果 | js/consumables.js |
| 巻物の効果・対象検証・聖域 | js/scrolls.js |
| 杖・投擲・薬投擲・射線・身代わり | js/projectiles.js |
| 壺の収納・破壊・容量・階移動効果 | js/pots.js |
| 肉・変身・吸収能力の放出・掘削 | js/forms.js |
| 識別・仮名・呪い・祝福・個体状態 | js/identification.js |
| 期間付き攻防強化 | js/buffs.js |
| ターン順序・入力アクション | js/turn.js |
| 装備・アイテム個体・倉庫/銀行/合成 | js/gear.js |
| ゲーム状態・検証・セーブ変換 | js/state.js |
| 保存・復旧・旧版取込 | js/save.js |
| Canvas描画 | js/render.js |
| 拠点画面・施設操作 | js/hub-ui.js |
| 操作・メニュー・タイトル・画面更新 | js/ui.js |
| HTML構造・スタイル | index.html / style.css |

エンジン組立は依存関係を明示したモジュール方式。モジュールはctxで必要な値だけを受け取る。罠・杖/巻物/壺/投擲・識別はカテゴリ別ディスパッチと個体状態処理を維持する。既存アクションAPIとセーブ形式の互換性を維持。

## 検証とビルド（開発担当向け）
1. python validate_data.py
2. python build.py
3. node tests/p1a.test.cjs
4. node tests/p1b_status.test.cjs
5. node tests/p1c_traps.test.cjs
6. node tests/p1d_enemy.test.cjs
7. node tests/p1e1_scrolls.test.cjs
8. node tests/p1e2_projectiles.test.cjs
9. node tests/p1e3_pots.test.cjs
10. node tests/p1e4_forms.test.cjs
11. node tests/p1f_identification.test.cjs
12. node tests/p1g_integration.test.cjs
13. node tests/ui_smoke.test.cjs
14. node tests/p2a_dungeons.test.cjs
15. node tests/p2b_terrain.test.cjs
16. （Chromium実体・Playwright導入済み環境で任意）node tests/p1g_browser.test.cjs
ビルドは全カテゴリJSONから統合JSONとJS埋込データを生成し、index.htmlに宣言された順番でCSS/JSを統合する。単一HTMLはユーザーが開くだけで起動できる構成。
実ブラウザ確認とスマホ試遊は別工程。既存の試遊ファイルとセーブは削除しない。セーブのmodeを変える場合は旧データの読取専用変換を用意する。

## P2d-1の仕様差分
P2d-1_SPEC_DELTA.md を参照。正式仕様・マスターの原本維持のため、金縛り上限は status.js で実行時に適用。grid.step は移動・隣接、grid.strictStep は射線の角制約。新規ゲーム入口は State.createNewGame（低レベル create は互換用に拠点を返す）。

## P2e 無限階
engine.js の finite/infinite/playable/noCarry と scaling がダンジョン種別・補間・上限を管理。有限の階数に null を混ぜて比較しないこと。D10/D11最深階は dungeonRecords、実績値は records.js を参照。数値設定はマスター indefinite_scaling、暫定挙動は P2e_README.md。

## P3a Assets
P3a_asset_manifest.json をビルドの画像パス・ハッシュ台帳にし、build.pyで実行用art.generated.jsと小型ドットのみ内包した単体HTMLを生成。静的index.htmlは全画像相対パス。詳細WebPは同じディレクトリに assets/detail/evolutions/ を置く。画像源／未採用理由はP3a_README.md。画像処理・追加採用は別工程。

## P3b-2 実行用アートと説明文（現行）
P3b-2_asset_manifest.json が現行557点のパス・ハッシュ台帳。P3aの台帳は過去の採用記録。build.pyは分割16カテゴリから統合マスター・生成JSを構築し、単体HTMLへ557点すべての原本バイトを内包する。分割index.htmlでは相対assetsを使用。CapyArt.source、CapyArt.itemKeyを介し、未識別・練習品の画像制限を一箇所で管理。詳細画像は明示閲覧時のみロードする。通常アイテムdescriptionはFLAVOR-01統合済みのdata/items.jsonで編集する。

## P3b-3 現行HDレンダラー
P3b-3_asset_manifest.json はP3b-2台帳全557点を保持し、hdグループ336点を追加。CapyArt.paintのquality引数highで必要時だけHD画像をロードし、低解像度へフォールバックする。CanvasのCapyView.tilePixels=64、描画関数内の論理16px座標はctx.scaleで変換するため、カメラ/入力のタイル座標と混同しないこと。GitHub用index.htmlは相対assets、単体HTMLは全画像内包。HD再生成は tools/rebuild_hd.py（元画像38枚、ART-PROD-02 ZIP、Pillow/numpy/scipyが必要）。

## v0.20 P3c 効果音・演出
- ルール処理と演出を分ける: js/engine.js の actWithEffects / fx / fxDamage / fxItem、js/effects.js の音・振動・表示フィルタ、js/ui.js と js/render.js の一時描画、style.css の表示。セーブには演出を入れない。
- `node tests/p3c_effects.test.cjs` および `node tests/ui_smoke.test.cjs` で演出とセーブ独立性を確認。

## v0.21 P3d バランス変更
- data/config.json と data/drop_tables.json の編集が正本。変更前後比較は P3d_SPEC_DELTA.md。build.py で統合JSON/HTMLを再生成する。
- テストは tests/p3d_balance.test.cjs。比較用スクリプトは tools/balance_benchmark.cjs と tools/balance_playthrough.cjs。旧セーブ内の生成済み敵・商店の価格は保持。価格・セーブ妥当性の範囲は不用意に変えない。

## v0.22 P3e — 修正しやすい分割配布
GitHub Pages用は別ZIPの分割ソースが正式。単一HTMLは試遊用。通常は対象のHTML/CSS/JSだけ変更する。data/ 正本の変更のみ `python tools/build_runtime.py` を実行（変更がある生成物だけ更新、全画像の再埋込不要）。開発側から配布フォルダを更新する場合は `python tools/prepare_pages.py ../publish`。差分コピー・削除なし・公開なし。同一テーマの修正で全ファイルを再作成する必要はない。GITHUB_PAGES_GUIDE.mdを参照。

## LANG-01/02
表示文章・言語ファイルは locales/ と js/i18n.js。翻訳追加・更新は LANG_GUIDE.md を参照。日本語の内部データを直接翻訳して保存しない。
