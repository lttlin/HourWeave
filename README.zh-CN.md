# HourWeave

[English](README.md)  ·  [三月的时差 ↗](https://lttlin.github.io/HourWeave/)

三地日期可能不同，排一场都在上班时间内的会议。

![三城会议时间对照](docs/preview.zh.png)

## 三月的时差

1. 保留纽约、伦敦和柏林。
2. 将 UTC 时间选在 14:00，对比 2026 年 3 月 1 日与 16 日。
3. 留意纽约的时间。大西洋两岸切换夏令时的日期不同。

## 对照半小时时区

选择孟买。列按 UTC 整点排列，右侧时钟会显示当地分钟数。

### 保存会发邀请吗？

只下载一小时的 ICS 文件，不带参会人，不发送邀请。 只核对设定的工作时段，不读取日历，也不排除节假日和周末。

## 本地运行

浏览器打开 \`index.html\` 即可。使用 Node.js 22 或更新版本可以运行 \`npm test\` 检查核心逻辑，或用 \`npm run build\` 生成静态目录 \`dist/\`。无需安装依赖。

灵感来自 [super-productivity/super-productivity](https://github.com/super-productivity/super-productivity)。本项目的实现和示例均独立编写。

[图文指南](https://lttlin.github.io/zh/tools/hourweave/) · [MIT](LICENSE)
