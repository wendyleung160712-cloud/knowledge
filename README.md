# 沪教牛津七上 U1–U4 周末刷词

沪教牛津 2024 七年级上册 Unit 1–Unit 4 周末刷词网页：先学后测（认识 → 跟读 → 英中/中英遮盖回忆），学完小批再测词性、意思、拼写/听写手写判对错。

## 在线访问（GitHub Pages）

- 七上刷词：https://wendyleung160712-cloud.github.io/knowledge/
- 三上刷词：https://wendyleung160712-cloud.github.io/knowledge/grade3/
- 知识小径（图谱诊断 + 背单词）：https://wendyleung160712-cloud.github.io/knowledge/study/

Pages 从 `gh-pages` 分支发布。推到 `main` 后，`.github/workflows/pages.yml` 会构建上面三个应用并更新 `gh-pages`。本地可以先跑 `bash scripts/build-pages.sh`。

## 本地运行

```bash
npm install
npm run dev
```

浏览器打开 http://localhost:8082/

## 构建

```bash
npm run build
```

产物在 `dist/`。仓库已配置 GitHub Actions：推送到 `main` 后自动部署到 GitHub Pages（`base` 为 `/knowledge/`）。
