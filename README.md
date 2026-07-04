# plugin-moments

Halo 2.0 的瞬间管理插件，提供一个轻量级的内容发布功能，支持发布图文、视频、音频等内容。

![Preview](./images/plugin-moments-preview.png)

## 功能特性

- 支持发布图文、视频、音频等多媒体内容
- 支持 Live Photo：可上传 `.livp` 或图片+视频配对，并生成更适合 MinIO 带宽的预览 MP4
- 提供标签管理功能，支持按标签筛选瞬间
- 主题端 `/moments` 列表路由和 `/moments/{name}` 详情路由
- 提供匿名可访问的公共 REST API，方便前端框架构建客户端渲染瞬间列表
- RSS 订阅支持，路由为 `/moments/rss.xml`
- 支持将瞬间数据同步至 Halo 搜索系统

## 安装使用

1. 下载，目前提供以下两个下载方式：
    - Halo 应用市场：<https://halo.run/store/apps/app-SnwWD>
    - GitHub Releases：访问 [Releases](https://github.com/halo-sigs/plugin-moments/releases) 下载 Assets 中的 JAR 文件。
2. 安装，插件安装和更新方式可参考：<https://docs.halo.run/user-guide/plugins>
3. 安装完成之后，访问 Console 左侧的**瞬间**菜单项，即可进行管理。
4. 前台访问地址为 `/moments`，需要注意的是，此插件需要主题提供模板（`moments.html`）才能访问 `/moments`。
5. 此插件也提供了 RSS 订阅的路由，可以访问 `/moments/rss.xml`。
6. 此插件将数据同步至 Halo 搜索，type 为 `moment.moment.halo.run`。

## 主题适配

此插件为主题端提供了：

- **列表路由** `/moments`（模板 `moments.html`）和**详情路由** `/moments/{name}`（模板 `moment.html`）
- **Finder API**（`momentFinder`）：可在主题任意位置渲染瞬间列表，无需依赖路由页面
- **公共 REST API**：供前端框架构建客户端渲染瞬间列表使用
- **Live Photo 增强脚本**：按需加载预览视频，避免列表页一次性拉取所有视频

详细的主题适配文档请参考：

- [主题 API 文档](./dev/theme-api.md) — 模板路由、模板变量、Finder API、类型定义
- [REST API 文档](./dev/rest-api.md) — 公共 API 端点说明

### Live Photo 与 MinIO

Live Photo 上传时会优先调用服务器上的 `ffmpeg` 将视频转换为低码率 MP4 预览文件，再通过 Halo 附件系统写入当前存储（例如 MinIO）。如果服务器没有安装 `ffmpeg` 或转码失败，插件会自动降级为上传原视频，不影响发布。

前台建议通过脚本增强 Live Photo 交互：

```html
<script src="/plugins/PluginMoments/assets/static/js/live-photo.js"></script>
```

自建 MinIO 场景建议在 MinIO 前增加 Nginx 缓存或 CDN，并确认视频响应支持 `Range` 请求。插件会尽量只加载静态图和低码率预览视频，但无法通过代码本身扩大服务器出口带宽。

## 开发文档

- [开发环境搭建](./dev/development.md) — 本地开发、构建、测试
