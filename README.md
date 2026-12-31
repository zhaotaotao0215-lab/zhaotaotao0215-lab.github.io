# 赵涛涛 - 个人学术主页

这是赵涛涛的个人学术主页，发布在 GitHub Pages。主页采用简洁的传统学术网站结构，集中展示学术身份、研究动态、论文和引用文件。

公开主页：

```text
https://zhaotaotao0215-lab.github.io/
```

## 页面内容

- 固定侧栏与学术主页式信息排版
- 研究动态、正式论文链接与引用文件
- 独立的论文详情页、检索词和标准引用数据

## 研究成果

主页论文列表：

```text
https://zhaotaotao0215-lab.github.io/#publications
```

目前收录三篇英文论文，每篇都有独立页面、DOI、出版社链接、中英文检索摘要、规范主题词以及 BibTeX、RIS 和 JSON 引用数据：

- *Auditing digital-twin acceleration measurements for synthetic-to-real induction motor fault diagnosis*. [DOI](https://doi.org/10.1088/1361-6501/aea0f5)
- *Leader-actuated synchronization-herdability in chaotic networks*. [DOI](https://doi.org/10.1016/j.chaos.2026.119004)
- *Broadcast Herdability of Stochastic Swarm Densities*. [DOI](https://doi.org/10.1016/j.cnsns.2026.110727)

主页另设 Preprints，区分预印本与期刊论文：

- *Helly Numbers of Reach-Avoid Games*. Taotao Zhao, Zhijian Ji. [arXiv:2612.25999](https://arxiv.org/abs/2612.25999) [eess.SY]，v1 提交于 2026-12-16。元数据于 2026-12-31 按 arXiv 详情页核对；作者备注为已投稿 IEEE Transactions on Automatic Control，未作为期刊录用或出版记录。
- *Three-Dimensional Active Defense of a Surface Target*. Taotao Zhao, Zhijian Ji, Lanhao Zhao. [arXiv:2611.39327](https://arxiv.org/abs/2611.39327) [eess.SY]，v1 提交于 2026-11-29。元数据于 2026-12-01 按 arXiv 详情页核对，未作为期刊录用或出版记录。

中文期刊论文：

- 赵涛涛、赵兰浩、纪志坚、谭琳蓉、李基贺，《基于分层博弈的二阶多智能体系统分组编队》，《控制与决策》，2027，42(1)：111–122。[DOI](https://doi.org/10.13195/j.kzyjc.2026.0290)；[期刊官网](https://kzyjc.alljournals.cn/kzyjc/article/abstract/2026-0290)；[知网网络首发](https://link.cnki.net/urlid/21.1124.TP.20261116.1102.003)。知网首发时间为 **2026-11-16 15:44:58（北京时间）**；期刊官网在线发布日期为 2026-12-22，列示出版日期为 2027-01-10。2026-12-25 按期刊官网文章记录、期次目录和排版 PDF 核对正式卷期页码。

辅助入口：

- [研究主题与中英文关键词](https://zhaotaotao0215-lab.github.io/research/topics/)
- [标准引用与引用文件下载](https://zhaotaotao0215-lab.github.io/research/citations/)

## 项目结构

```text
.
├── index.html        # 学术主页、论文链接与 SEO 元信息
├── academic.css      # 学术主页排版与响应式样式
├── pageviews.js      # 公开主页浏览量与失败状态处理
├── assets/           # 个人头像
├── research/         # 主题索引、论文详情与引用文件；旧索引页跳转回主页
├── publications.bib  # 全部论文的 BibTeX 数据
├── llms.txt          # 面向检索工具的站点索引
├── llms-full.txt     # 机器可读的研究成果摘要
├── robots.txt        # 搜索引擎抓取规则
└── sitemap.xml       # 公开页面站点地图
```

## 本地预览

直接打开 `index.html`，或在当前目录运行：

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

然后访问：

```text
http://127.0.0.1:8765/
```

## 发布方式

本项目保持纯静态结构，不需要构建步骤。推送到 GitHub Pages 对应仓库后，
`index.html` 会作为公开主页入口。

## 内容维护

- 新增论文：在主页的 Publications 中补充条目，并在 `research/` 中添加独立论文页。
- 更新外链：保持 `target="_blank"` 和 `rel="noopener noreferrer"`。
- 更新主页样式：修改 `academic.css`。

## 浏览量与搜索展示

- 2026-12-03 将页脚计数更换为支持跨域 JSON 读取的 [CountAPI](https://countapi.mileshilliard.com/)（[官方源码](https://github.com/syntaxerror019/countapi)）。累计沿用专用标识 `zhaotaotao0215-lab-github-io-home-20261203`，不重置、不按查询参数或章节拆分；包含部署测试访问。
- 2026-12-09 恢复灰蓝色 GitHub `Views 今日 / 累计` 徽章。徽章由本站 HTML/CSS 显示真实接口数值，不依赖第三方徽章图片。GitHub 图标来自 [Simple Icons](https://cdn.jsdelivr.net/npm/simple-icons@v14/icons/github.svg)（CC0），本地保存，不额外加载远程图片。
- 今日按北京时间（UTC+8）使用 `{累计标识}-daily-YYYY-MM-DD` 独立键；恢复前当日的访问无法回补。跨过北京时间零点、重新聚焦或切回页面时会检查日期，只读新日期计数，不因跨日或重试增加访问。明确返回 `Key not found` 的日期只读接口表示该日尚无记录，可显示 0；累计缺失或其他错误不当作 0。
- 每次正式主页加载对累计、今日各请求一次 `/api/v1/hit/{key}`。单项失败或 10 秒超时，尝试一次同一键的只读 `/api/v1/get/{key}`；手动“重试”也只读，不会再次加一。两个计数不是原子事务；单项故障时保留另一项真实结果，缺失项显示破折号和明确提示，不相加或估算。
- 原 Hits Counter 从 2026-10-06 接入；2026-12-03 实测计数及历史接口均返回 HTTP 500。2026-12-09 只读历史接口恢复，返回旧累计 150，历史截至 2026-12-02；没有写入、重置或合并到现有累计中。[旧服务历史入口](https://hitscounter.dev/history?url=https%3A%2F%2Fzhaotaotao0215-lab.github.io%2F)保留供核对。
- 仅将接口确认的非负安全整数及确认时间缓存在本浏览器 `localStorage` 中。今日仅复用同一北京时间日期的缓存；固定缓存槽不会随日期无限增长。网络故障时注明哪一项为“最近确认”，提示中含北京时间；不把缓存值自行加一，不冒充实时计数。无有效缓存时如实提示故障并提供重试。禁用浏览器存储不影响在线读取。
- `pageviews.js` 只在 `zhaotaotao0215-lab.github.io` 请求计数，本地、文件和预览页面不计数。不加载第三方 JavaScript，不传送 Cookie 或页面 Referer；服务方仍会收到公开标识及正常网络请求信息。免费公共计数接口可被外部请求影响，不等于独立访客、论文阅读量或引用次数，也不是防篡改审计统计。第三方免费服务不提供永久可用性保证。
- 已移除与学术主页无关的 `nm/` 课程作品集，内容可从 Git 历史恢复；保留照片、论文详情、引用文件与检索验证文件。
- 网页标题、搜索摘要、分享标题和站点名称统一为学术主页信息， favicon 为 TZ 字母标识。旧版故事文字已经不在当前页面中。
- 搜索引擎决定最终展示的标题和摘要；发布后仍需等待重新抓取。可在 Google Search Console 使用网址检查请求重新编入索引，不能保证立即刷新或固定展示文字。参考 [Google 标题链接说明](https://developers.google.com/search/docs/appearance/title-link?hl=zh-cn)与[摘要说明](https://developers.google.com/search/docs/appearance/snippet?hl=zh-cn)。

## 维护检查清单

- 计数回归测试使用 Node.js 内置测试运行器：`node --test tests/pageviews.test.cjs`，所有计数请求均为模拟，不增加真实浏览量。
- 公开链接、论文链接和邮箱链接可以正常打开。
- 手机宽度下头像、个人信息和长论文标题不挤压。
- DOI、出版社页面与 BibTeX、RIS、CSL-JSON 文件保持可用。

## 书目信息核对（2026-10-06）

- [CNSNS 出版社条目](https://www.sciencedirect.com/science/article/abs/pii/S1007570426010816)列为 Volume 163, Part 6, November 2026, 110727，已同步主页、论文页及引用文件。
- [CCDC 官方 PDF](https://cmsweb.com.sg/rps2prod/ccdc2026/epro/pdf/SunCIS-31.pdf)印刷页码为 3361–3366，与之前提供的 3318–3323 不一致。主页暂不列页码；正式 IEEE 条目尚未重新核验。题名、作者及会议信息已与[会务官网](https://cmsweb.com.sg/rps2prod/ccdc2026/epro/html/SunCIS-31.html)核对。
- IOP、《控制与决策》和部分 Elsevier 页面访问受限；本次没有确认这些论文新增的卷期、文章号或正式出版状态，保留之前的数据。
- 作者当前机构为青岛大学系统科学研究院，当前兴趣为追逃博弈；论文原有署名及研究主题按其出版记录保留。
