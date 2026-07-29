# WorkspaceTabs Electron

[tyaso777/workspace-tabs](https://github.com/tyaso777/workspace-tabs) の画面と主要機能を、
Windows向けElectronアプリとして移植した派生版です。Local Web版は含みません。

## 主な機能

- Projectの作成、編集、複数選択、並べ替え、一括削除、Undo
- Projectごとの複数Note
- Folder TabとLinks Tabの追加、編集、並べ替え、一括削除、Undo
- フォルダ内のFile／Folder表示、複数チェック、外部アプリで開く
- テキストファイルのPreviewとフォルダ変更監視
- Linkの追加、編集、複数チェック、一括削除、並べ替え
- ウィンドウサイズ、サイドバー、Notes、選択状態の復元

## Electron版の構成

- Renderer: Vanilla TypeScript 6 + Vite 8
- Main process: Electron 43 + TypeScript
- Preload: 許可リスト方式の限定IPC API
- Persistence: portable向け`workspace.json`
- Test: Vitest + Playwright Electron
- Package: electron-builderのWindows x64 portable target

既存UIと多数のテストを安全網として再利用するため、RendererをReactへ書き換えてはいません。
Electron化に必要なOS操作と永続化はmain processへ分離しています。

## ビルド

Windows、Node.js 24、npm 11を推奨します。プロジェクト直下で実行します。

```powershell
.\build.cmd
```

内部では次を実行します。

```powershell
cd explorer-shell
npm.cmd ci
npm.cmd run dist
```

生成物:

```text
explorer-shell/
  release/
    workspace-tabs-electron-0.1.0-portable.exe
```

インストーラーは生成しません。

## 開発とテスト

```powershell
cd explorer-shell

# Unit / DOM tests
npm.cmd run test:ui

# Renderer + main + preload build
npm.cmd run build

# 実際のElectronプロセスを使うE2E
npm.cmd run test:e2e:electron

# portable EXE
npm.cmd run dist
```

TDDのテストリストは[`docs/TEST_LIST.md`](docs/TEST_LIST.md)にあります。

## 保存先

portable EXEでは、EXEと同じフォルダの`data`配下へ保存します。

```text
WorkspaceTabs/
  workspace-tabs-electron-0.1.0-portable.exe
  data/
    workspace.json
```

開発実行ではElectronの`userData`フォルダへ`workspace.json`を保存します。

元のTauri版が使用するSQLiteとの互換性はありません。SQLiteを読み込んだり自動移行したり
する機能もありません。

## セキュリティ

- `contextIsolation: true`
- `nodeIntegration: false`
- Renderer sandbox有効
- Rendererから呼べるIPC commandを許可リストで制限
- `http://`と`https://`以外の外部URLを拒否
- Renderer内の新規WindowとNavigationを拒否
- JSON保存は一時ファイルからの置換で行い、破損ファイルを黙って上書きしない

## License

MIT Licenseです。元プロジェクトの著作権表示とライセンスは[`LICENSE`](LICENSE)を参照してください。
