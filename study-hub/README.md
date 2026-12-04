# 知识小径

一个页面里做两件事：沿着知识图谱的先修关系做诊断，以及用课本词表背单词闯关。进度只存在这台设备的浏览器里。

合并后的 Pages 地址：

https://wendyleung160712-cloud.github.io/knowledge/study/

七上刷词仍在 https://wendyleung160712-cloud.github.io/knowledge/ ，三上刷词仍在 https://wendyleung160712-cloud.github.io/knowledge/grade3/ 。

## 本地运行

在仓库根目录：

```bash
cd study-hub
npm install
npm test
npm run dev
```

浏览器打开 http://localhost:8084/knowledge/study/

`base` 是 `/knowledge/study/`，所以地址里要带这个前缀。诊断会按学科加载 `public/data/` 里的 JSON。

三个应用一起构建（和 Pages 上的目录一样）：

```bash
bash scripts/build-pages.sh
```

产物在仓库根目录的 `site/`：`site/index.html` 是七上，`site/grade3/` 是三上，`site/study/` 是知识小径。

## 数据

知识点、先修关系和题目来自 [xiaoyang111222/cn-math-taxonomy](https://github.com/xiaoyang111222/cn-math-taxonomy)，许可 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)。压缩文件和许可全文在 `public/data/`。本站只供个人学习，不用于商业，也不代表原作者。题目未经教师审核。

词表用的是本仓库里已有的沪教牛津 2024 七上 U1–U4，以及广州版三上 U1–U4。没有收入中考、高考词书：参考项目的单词表许可不够清楚，不能干净地再发布。

刷新数据（需要能访问 GitHub，并且本地已有或会使用 `/tmp/tax` 里的原始 JSON）：

```bash
python3 study-hub/scripts/compact_taxonomy.py /tmp/tax
```
